import { emptySynced, normalizeSynced, type SyncedMap } from './changes';
import type { SharedList } from './api';

export interface Session {
  token: string | null;
  email: string;
  /** Rola na serwerze; „admin” widzi panel admina. */
  role?: 'admin' | 'user';
  cursor: number;
  synced: SyncedMap;
  lastSyncAt?: string;
  /** Kursory wspólnych list zakupów (id listy → numer zmiany). */
  listCursors?: Record<string, number>;
  /** Wspólne listy, do których należysz (z ostatniej synchronizacji). */
  shared?: SharedList[];
}

const KEY = 'spokojny-dzien:session';

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return { ...s, synced: normalizeSynced(s.synced) };
  } catch {
    return null;
  }
}

export function saveSession(s: Session | null): void {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    // brak dostępu do pamięci – sesja tylko w tej karcie
  }
}

export const newSession = (token: string, email: string, role?: 'admin' | 'user'): Session => ({
  token,
  email,
  role,
  cursor: 0,
  synced: emptySynced(),
});
