import { useEffect, useState } from 'react';
import { getTheme, isDarkNow, setTheme, type Theme } from '../lib/theme';
import { Icon } from './Icon';

/** Aktualny motyw; odświeża się, gdy zmieni go przełącznik albo system. */
export function useTheme(): Theme {
  const [t, setT] = useState<Theme>(getTheme);
  useEffect(() => {
    const on = () => setT(getTheme());
    window.addEventListener('themechange', on);
    return () => window.removeEventListener('themechange', on);
  }, []);
  return t;
}

/** Szybki przełącznik jasny ↔ ciemny. Słońce i księżyc oznaczają tylko motyw. */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  useTheme();
  const dark = isDarkNow();
  const label = dark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw';
  return (
    <button type="button" className={withLabel ? 'theme-toggle-row' : 'icon-btn'} onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={label} title={label}>
      <Icon name={dark ? 'sun' : 'moon'} size={withLabel ? 18 : 22} />
      {withLabel && <span>{dark ? 'Jasny motyw' : 'Ciemny motyw'}</span>}
    </button>
  );
}
