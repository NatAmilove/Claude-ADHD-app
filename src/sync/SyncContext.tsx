import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { emptyData } from '../data/storage';
import { useStore } from '../store/StoreContext';
import { reducer, type Action } from '../store/reducer';
import { api, ApiError, syncAvailable } from './api';
import { collectChanges, markSynced, splitRemote } from './changes';
import { loadSession, newSession, saveSession, type Session } from './session';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'ok' | 'offline' | 'error';

interface SyncApi {
  available: boolean;
  session: Session | null;
  loggedIn: boolean;
  isAdmin: boolean;
  /** Nowe zgłoszenia w skrzynce admina (odświeżane przy starcie i po zmianach w skrzynce). */
  inboxNew: number;
  refreshMe: () => void;
  status: SyncStatus;
  error?: string;
  syncNow: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, invite: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}

const Ctx = createContext<SyncApi | null>(null);
const BATCH = 400;
const DEBOUNCE_MS = 1500;
const POLL_MS = 30_000;

/**
 * Synchronizacja w tle: dane zawsze są najpierw zapisywane w urządzeniu,
 * a gdy jest połączenie i konto – wysyłane na serwer i pobierane z innych urządzeń.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore();
  const [session, setSessionState] = useState<Session | null>(() => (syncAvailable ? loadSession() : null));
  const [status, setStatus] = useState<SyncStatus>(syncAvailable ? 'idle' : 'off');
  const [error, setError] = useState<string>();

  const stateRef = useRef(state);
  stateRef.current = state;
  const sessionRef = useRef(session);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  /**
   * Akcja od razu stosowana także do lokalnej kopii stanu w ref – kolejna runda synchronizacji
   * nie może pracować na nieaktualnym stanie (React renderuje asynchronicznie).
   */
  const apply = useCallback(
    (action: Action) => {
      stateRef.current = reducer(stateRef.current, action);
      dispatch(action);
    },
    [dispatch],
  );

  const setSession = useCallback((s: Session | null) => {
    sessionRef.current = s;
    saveSession(s);
    setSessionState(s);
  }, []);

  const runSync = useCallback(async () => {
    let s = sessionRef.current;
    if (!syncAvailable || !s?.token) return;
    setStatus('syncing');
    try {
      let changes = collectChanges(stateRef.current, s.synced);
      let more = true;
      // Wysyłamy partiami, a potem pobieramy wszystko, czego jeszcze nie mamy.
      while (changes.length > 0 || more) {
        const batch = changes.slice(0, BATCH);
        changes = changes.slice(BATCH);
        const res = await api.sync(s.token!, s.cursor, batch);
        const remote = splitRemote(res.changes);
        apply({ type: 'mergeRemote', ...remote });
        s = {
          ...s,
          cursor: res.cursor,
          synced: markSynced(markSynced(s.synced, batch), res.changes),
          lastSyncAt: new Date().toISOString(),
        };
        setSession(s);
        more = res.more || changes.length > 0;
        if (!res.more && changes.length === 0) break;
      }
      setError(undefined);
      setStatus('ok');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setSession({ ...s, token: null });
        setError('Sesja wygasła. Zaloguj się ponownie – dane na tym urządzeniu są bezpieczne.');
        setStatus('error');
      } else if (e instanceof ApiError && e.status === 0) {
        setStatus('offline');
      } else {
        setError(e instanceof Error ? e.message : 'Nie udało się zsynchronizować.');
        setStatus('error');
      }
    }
  }, [apply, setSession]);

  /** Jedna synchronizacja naraz; prośba w trakcie = jeszcze jedna runda po zakończeniu. */
  const syncNow = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return running.current;
    }
    running.current = (async () => {
      do {
        again.current = false;
        await runSync();
      } while (again.current);
    })().finally(() => {
      running.current = null;
    });
    return running.current;
  }, [runSync]);

  // Po każdej lokalnej zmianie: wyślij po chwili ciszy.
  useEffect(() => {
    if (!session?.token) return;
    if (collectChanges(state, session.synced).length === 0) return;
    const id = window.setTimeout(() => void syncNow(), DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [state, session, syncNow]);

  // Pobieranie zmian z innych urządzeń: przy starcie, po powrocie do aplikacji, po odzyskaniu sieci i co minutę.
  const loggedIn = !!session?.token;
  useEffect(() => {
    if (!loggedIn) return;
    void syncNow();
    const onVisible = () => document.visibilityState === 'visible' && void syncNow();
    const onOnline = () => void syncNow();
    // „focus”: powrót do okna przeglądarki na komputerze (zmiana karty to „visibilitychange”).
    window.addEventListener('focus', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    const id = window.setInterval(() => document.visibilityState === 'visible' && void syncNow(), POLL_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onOnline);
      window.clearInterval(id);
    };
  }, [loggedIn, syncNow]);

  // Rola może się zmienić na serwerze (admin nadał lub odebrał uprawnienia) – odświeżamy ją przy starcie.
  const [inboxNew, setInboxNew] = useState(0);
  const [meTick, setMeTick] = useState(0);
  const refreshMe = useCallback(() => setMeTick((n) => n + 1), []);
  useEffect(() => {
    const s = sessionRef.current;
    if (!loggedIn || !s?.token) return;
    let alive = true;
    api
      .me(s.token)
      .then(({ user, inbox_new }) => {
        const cur = sessionRef.current;
        if (!alive) return;
        setInboxNew(inbox_new ?? 0);
        if (cur && cur.role !== (user.role ?? 'user')) setSession({ ...cur, role: user.role ?? 'user' });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [loggedIn, setSession, meTick]);

  const startSession = useCallback(
    async (token: string, email: string, role?: 'admin' | 'user') => {
      // Przykładowe dane nie trafiają na konto. Własne sprawy z tego urządzenia – tak.
      apply({ type: 'clearDemo' });
      setError(undefined);
      setSession(newSession(token, email, role));
      await syncNow();
    },
    [apply, setSession, syncNow],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      await startSession(res.token, res.user.email, res.user.role);
    },
    [startSession],
  );

  const register = useCallback(
    async (email: string, password: string, invite: string) => {
      const res = await api.register(email, password, invite);
      await startSession(res.token, res.user.email, res.user.role);
    },
    [startSession],
  );

  const endSession = useCallback(() => {
    setSession(null);
    setError(undefined);
    setStatus(syncAvailable ? 'idle' : 'off');
    // Po wylogowaniu dane znikają z tego urządzenia (zostają na serwerze).
    apply({ type: 'replaceAll', data: emptyData() });
  }, [apply, setSession]);

  const logout = useCallback(async () => {
    const s = sessionRef.current;
    if (s?.token) {
      // Najpierw wyślij to, co jeszcze nie dotarło na serwer.
      await syncNow();
      await api.logout(s.token).catch(() => undefined);
    }
    endSession();
  }, [endSession, syncNow]);

  const deleteAccount = useCallback(
    async (password: string) => {
      const s = sessionRef.current;
      if (!s?.token) return;
      await api.deleteAccount(s.token, password);
      endSession();
    },
    [endSession],
  );

  return (
    <Ctx.Provider
      value={{
        available: syncAvailable,
        session,
        loggedIn,
        isAdmin: loggedIn && session?.role === 'admin',
        inboxNew: loggedIn && session?.role === 'admin' ? inboxNew : 0,
        refreshMe,
        status: loggedIn ? status : syncAvailable ? 'idle' : 'off',
        error,
        syncNow,
        login,
        register,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useSync(): SyncApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSync musi być użyty wewnątrz SyncProvider');
  return v;
}
