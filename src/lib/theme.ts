/**
 * Motyw: jasny, ciemny albo jak w systemie. Wybór jest zapisany na tym urządzeniu
 * (telefon może być ciemny, a komputer jasny). Wczesne ustawienie robi skrypt w index.html, żeby nie mignęło.
 */
export type Theme = 'system' | 'light' | 'dark';
export const THEME_KEY = 'spokojny-dzien:theme';

export function getTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

const systemDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export function applyTheme(t: Theme) {
  const root = document.documentElement;
  if (t === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'system' && systemDark());
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1f1c19' : '#f6f1ea');
}

export function setTheme(t: Theme) {
  try {
    if (t === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {
    /* bez zapisu – motyw działa do zamknięcia karty */
  }
  applyTheme(t);
  window.dispatchEvent(new Event('themechange'));
}

/** Czy teraz widać ciemny motyw (wybrany albo systemowy). */
export const isDarkNow = (t: Theme = getTheme()) => t === 'dark' || (t === 'system' && systemDark());

/** Gdy wybrane „jak w systemie”, reaguj na zmianę motywu systemu (np. wieczorem). */
export function watchSystemTheme() {
  if (typeof matchMedia !== 'function') return;
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (getTheme() === 'system') {
      applyTheme('system');
      window.dispatchEvent(new Event('themechange'));
    }
  });
}
