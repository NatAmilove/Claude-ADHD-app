import { useToast } from '../components/Toast';
import { backupToBundle } from '../store/backup';
import { AboutApp } from '../components/AboutApp';
import { PENDING_JOIN } from './JoinScreen';
import { NotifyHint } from '../components/NotifyHint';
import { setTheme, type Theme } from '../lib/theme';
import { useTheme } from '../components/ThemeToggle';
import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { useSync, type SyncStatus } from '../sync/SyncContext';
import { collectChanges } from '../sync/changes';
import { plural } from '../lib/plural';
import { Icon } from '../components/Icon';

const STATUS_TEXT: Record<SyncStatus, string> = {
  off: 'Synchronizacja niedostępna w tej wersji.',
  idle: 'Zapisane na tym urządzeniu.',
  syncing: 'Synchronizuję…',
  ok: 'Zsynchronizowane.',
  offline: 'Brak internetu – zmiany są zapisane na urządzeniu i wyślą się same.',
  error: 'Nie udało się zsynchronizować.',
};

export function AccountScreen({ mode }: { mode?: 'login' | 'register' }) {
  const sync = useSync();
  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Mój panel</p>
        <h1>{sync.loggedIn ? 'Twoje konto' : 'Te same sprawy wszędzie'}</h1>
      </header>
      {!sync.available ? (
        <p className="note">
          To jest wersja podglądowa – dane zapisują się tylko na tym urządzeniu. Synchronizacja działa w wersji na
          serwerze.
        </p>
      ) : sync.loggedIn ? (
        <AccountPanel />
      ) : (
        <AuthForm key={mode} initialMode={mode} />
      )}
      <ThemePicker />
      <section className="section" aria-labelledby="remind-head">
        <h2 id="remind-head">Przypomnienia</h2>
        <p className="small">
          Przypomnienia o wydarzeniach i zadaniach z godziną pokazują się, gdy aplikacja jest otwarta (także w tle w przeglądarce). Gdy aplikacja jest zamknięta, nie przyjdą.
        </p>
        <NotifyHint />
      </section>
      <div className="panel-links">
        <a className="card link-card" href={href({ name: 'modules' })}>
          <span>
            <strong>Moje moduły</strong>
            <span className="muted small"> – włącz Nawyki i inne dodatki</span>
          </span>
          <Icon name="arrow" size={18} />
        </a>
        <a className="card link-card" href={href({ name: 'welcome' })}>
          <span>
            <strong>Ankieta startowa i samouczek</strong>
            <span className="muted small"> – dopasuj moduły jeszcze raz</span>
          </span>
          <Icon name="arrow" size={18} />
        </a>
        <a className="card link-card" href={href({ name: 'feedback' })}>
          <span>
            <strong>Zgłoś uwagę</strong>
            <span className="muted small"> – pomysł, wniosek albo coś nie działa</span>
          </span>
          <Icon name="arrow" size={18} />
        </a>
        {sync.isAdmin && (
          <a className="card link-card" href={href({ name: 'admin' })}>
            <span>
              <strong>Panel admina</strong>
              <span className="muted small"> – skrzynka zgłoszeń, użytkownicy i uprawnienia</span>
              {sync.inboxNew > 0 && <span className="pill accent">nowe: {sync.inboxNew}</span>}
            </span>
            <Icon name="arrow" size={18} />
          </a>
        )}
      </div>
      <BackupBox />
      <AboutApp />
    </main>
  );
}

/** Logowanie / zakładanie konta. onDone – co dalej po sukcesie (domyślnie ekran Dzisiaj). */
export function AuthForm({ initialMode = 'login', onDone, intro = true }: { initialMode?: 'login' | 'register'; onDone?: (mode: 'login' | 'register') => void; intro?: boolean }) {
  const sync = useSync();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState(sync.session?.email ?? '');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  // Link do wspólnej listy otwarty przed zalogowaniem – po zalogowaniu wracamy do zaproszenia.
  const pendingJoin = localStorage.getItem(PENDING_JOIN) ?? undefined;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | undefined>(sync.error);

  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      if (mode === 'login') await sync.login(email, password);
      else await sync.register(email, password, invite, pendingJoin);
      if (pendingJoin) navigate({ name: 'join', token: pendingJoin });
      else if (onDone) onDone(mode);
      else navigate({ name: 'today' });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Coś poszło nie tak.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="auth-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {intro && (
        <p className="muted">
          Zaloguj się, żeby mieć te same sprawy na telefonie i komputerze. Aplikacja dalej działa bez internetu – zmiany
          wyślą się, gdy połączenie wróci.
        </p>
      )}
      <div className="chips" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={`chip${mode === 'login' ? ' selected' : ''}`}
          onClick={() => setMode('login')}
        >
          Mam konto
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={`chip${mode === 'register' ? ' selected' : ''}`}
          onClick={() => setMode('register')}
        >
          Załóż konto
        </button>
      </div>
      <label className="field">
        <span className="field-label">E-mail</span>
        <input className="text-input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span className="field-label">Hasło{mode === 'register' ? ' (min. 8 znaków)' : ''}</span>
        <input
          className="text-input"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
          minLength={mode === 'register' ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {mode === 'register' && pendingJoin && <p className="small muted">Masz link do wspólnej listy – kod zaproszenia nie jest potrzebny.</p>}
      {mode === 'register' && !pendingJoin && (
        <label className="field">
          <span className="field-label">Kod zaproszenia</span>
          <input className="text-input" autoComplete="off" value={invite} onChange={(e) => setInvite(e.target.value)} />
        </label>
      )}
      {err && <p className="note">{err}</p>}
      <button className="btn primary block" type="submit" disabled={busy}>
        {busy ? 'Chwileczkę…' : mode === 'login' ? 'Zaloguj się' : 'Załóż konto'}
      </button>
      <p className="hint">Przykładowe sprawy nie zostaną zapisane na koncie. Twoje własne z tego urządzenia – tak.</p>
    </form>
  );
}

function AccountPanel() {
  const sync = useSync();
  const { state } = useStore();
  const pending = sync.session ? collectChanges(state, sync.session.synced).length : 0;
  const [confirm, setConfirm] = useState<'none' | 'logout' | 'delete'>('none');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string>();
  const last = sync.session?.lastSyncAt;

  return (
    <>
      <section className="card">
        <span className="eyebrow">Zalogowano jako</span>
        <strong>{sync.session?.email}</strong>
        <p className="muted small">
          {STATUS_TEXT[sync.status]}
          {last && sync.status !== 'syncing'
            ? ` Ostatnio: ${new Date(last).toLocaleString('pl-PL', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}.`
            : ''}
        </p>
        {pending > 0 && sync.status !== 'syncing' && (
          <p className="muted small">
            Czeka na wysłanie: {pending} {plural(pending, ['zmiana', 'zmiany', 'zmian'])}.
          </p>
        )}
        {sync.error && <p className="note">{sync.error}</p>}
        <button className="btn soft" onClick={() => void sync.syncNow()} disabled={sync.status === 'syncing'}>
          Synchronizuj teraz
        </button>
      </section>

      {confirm === 'logout' ? (
        <div className="card soft">
          <p>Po wylogowaniu sprawy znikną z tego urządzenia. Na koncie zostają – wrócą po zalogowaniu.</p>
          <div className="row gap">
            <button className="btn ghost small" onClick={() => setConfirm('none')}>
              Zostań
            </button>
            <button className="btn soft small" onClick={() => void sync.logout()}>
              Wyloguj
            </button>
          </div>
        </div>
      ) : confirm === 'delete' ? (
        <form
          className="card soft"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(undefined);
            try {
              await sync.deleteAccount(password);
            } catch (x) {
              setErr(x instanceof Error ? x.message : 'Nie udało się usunąć konta.');
            }
          }}
        >
          <p>Konto i wszystkie sprawy zostaną trwale usunięte z serwera. Tego nie da się cofnąć.</p>
          <input
            className="text-input"
            type="password"
            placeholder="Hasło, żeby potwierdzić"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {err && <p className="note">{err}</p>}
          <div className="row gap">
            <button type="button" className="btn ghost small" onClick={() => setConfirm('none')}>
              Anuluj
            </button>
            <button type="submit" className="btn soft small" disabled={!password}>
              Usuń konto na zawsze
            </button>
          </div>
        </form>
      ) : (
        <div className="row gap wrap-row">
          <button className="btn ghost" onClick={() => setConfirm('logout')}>
            Wyloguj
          </button>
          <button className="btn ghost quiet" onClick={() => setConfirm('delete')}>
            Usuń konto
          </button>
        </div>
      )}
    </>
  );
}

/** Kopia zapasowa do pliku i wczytanie jej z powrotem – działa także bez konta. */
function BackupBox() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [msg, setMsg] = useState<string>();
  const download = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `spokojny-dzien-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async (file: File | undefined) => {
    if (!file) return;
    setMsg(undefined);
    try {
      const parsed = backupToBundle(JSON.parse(await file.text()));
      if (!parsed) {
        setMsg('To nie wygląda na kopię ze Spokojnego dnia.');
        return;
      }
      dispatch({ type: 'mergeRemote', ...parsed.bundle });
      toast({ text: 'Kopia wczytana.' });
      setMsg(`Sprawdzono ${parsed.count} ${plural(parsed.count, ['wpis', 'wpisy', 'wpisów'])}. Brakujące zostały dodane, a nowsze wersje z tego urządzenia zostały bez zmian.`);
    } catch {
      setMsg('Nie udało się odczytać pliku.');
    }
  };
  return (
    <section className="section">
      <h2>Kopia zapasowa</h2>
      <p className="muted small">Plik z wszystkimi sprawami z tego urządzenia. Możesz go wczytać na innym urządzeniu albo w przyszłej aplikacji na telefon – nic nie zostanie nadpisane.</p>
      <div className="row gap wrap">
        <button className="btn ghost" onClick={download}>
          Pobierz kopię
        </button>
        <label className="btn ghost file-btn">
          Wczytaj kopię z pliku
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              void load(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {msg && <p className="note subtle">{msg}</p>}
    </section>
  );
}

const THEMES: { id: Theme; label: string; hint: string }[] = [
  { id: 'system', label: 'Jak w systemie', hint: 'zmienia się razem z telefonem lub komputerem' },
  { id: 'light', label: 'Jasny', hint: 'zawsze jasny' },
  { id: 'dark', label: 'Ciemny', hint: 'zawsze ciemny' },
];

/** Wygląd: jasny, ciemny albo jak w systemie. Zapisuje się na tym urządzeniu. */
function ThemePicker() {
  const theme = useTheme();
  const pick = (t: Theme) => setTheme(t);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = THEMES[(i + d + THEMES.length) % THEMES.length].id;
    pick(next);
    (e.currentTarget.parentElement?.querySelector(`[data-theme-id="${next}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <section className="section" aria-labelledby="theme-head">
      <h2 id="theme-head">Wygląd</h2>
      <div className="theme-opts" role="radiogroup" aria-labelledby="theme-head">
        {THEMES.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            data-theme-id={t.id}
            aria-checked={theme === t.id}
            aria-describedby={`theme-hint-${t.id}`}
            tabIndex={theme === t.id ? 0 : -1}
            className="theme-opt"
            onClick={() => pick(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <span className={`theme-swatch ${t.id}`} aria-hidden="true" />
            {t.label}
            <span id={`theme-hint-${t.id}`} className="sr-only">
              {t.hint}
            </span>
          </button>
        ))}
      </div>
      <p className="muted small">Kolory spełniają wytyczne dostępności WCAG (kontrast tekstu min. 4,5:1). Wybór zapisuje się na tym urządzeniu.</p>
    </section>
  );
}
