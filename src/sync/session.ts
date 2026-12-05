import { emptySynced, type SyncedMap } from './changes';

export interface Session {
  token: string | null;
  email: string;
  cursor: number;
  synced: SyncedMap;
  lastSyncAt?: string;
}

const KEY = 'spokojny-dzien:session';

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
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

export const newSession = (token: string, email: string): Session => ({
  token,
  email,
  cursor: 0,
  synced: emptySynced(),
});
