import raw from '../../CHANGELOG.md?raw';

// „Co nowego”: wersje i zmiany czytane z CHANGELOG.md (jedno źródło dla repozytorium i aplikacji).

export interface Release {
  version: string;
  date: string;
  items: string[];
}

export function parseChangelog(text: string): Release[] {
  const out: Release[] = [];
  for (const line of text.split(/\r?\n/)) {
    const head = /^##\s+([^\s·]+)\s*·?\s*(.*)$/.exec(line);
    if (head) {
      out.push({ version: head[1], date: head[2].trim(), items: [] });
      continue;
    }
    const item = /^-\s+(.*)$/.exec(line);
    if (item && out.length) out[out.length - 1].items.push(item[1].trim());
  }
  return out;
}

export const RELEASES = parseChangelog(raw);

export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
export const BUILD_DATE = typeof __BUILD_DATE__ === 'string' ? __BUILD_DATE__ : '';

/** Ostatnio obejrzana wersja „Co nowego” – zapisana na tym urządzeniu. */
const SEEN_KEY = 'spokojny-dzien:seen-version';

export function seenVersion(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

export function markVersionSeen(v = APP_VERSION): void {
  try {
    localStorage.setItem(SEEN_KEY, v);
  } catch {
    // tryb prywatny – trudno
  }
}
