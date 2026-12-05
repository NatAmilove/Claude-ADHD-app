import type { AppData } from './types';

// Warstwa zapisu. Teraz localStorage; później można podmienić na IndexedDB
// lub synchronizację z serwerem bez zmian w reszcie aplikacji.

const KEY = 'spokojny-dzien:v1';

export function emptyData(): AppData {
  return { version: 1, tasks: [], days: {} };
}

export function isAppData(x: unknown): x is AppData {
  if (!x || typeof x !== 'object') return false;
  const d = x as Partial<AppData>;
  return d.version === 1 && Array.isArray(d.tasks) && !!d.days && typeof d.days === 'object';
}

export function loadData(): AppData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isAppData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Brak miejsca lub tryb prywatny – aplikacja dalej działa w pamięci.
  }
}
