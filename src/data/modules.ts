import type { AppData, ModuleId } from './types';

export interface ModuleInfo {
  id: ModuleId;
  name: string;
  description: string;
  /** Moduł jeszcze w budowie – widoczny, ale nie do włączenia. */
  soon?: boolean;
}

// Trzon aplikacji (Dzisiaj, Skrzynka, kroki, „Zacznij teraz”) działa zawsze. Moduły tylko dokładają widoki.
export const MODULES: ModuleInfo[] = [
  {
    id: 'habits',
    name: 'Nawyki',
    description: 'Woda, spacer, czytanie. Odhaczasz jednym dotknięciem. Bez serii, przerwa niczego nie psuje.',
  },
  {
    id: 'numbers',
    name: 'Liczby i postęp',
    description: 'Pokazuje liczby, np. „3 z 4 w tym tygodniu”. Dla tych, których cyfry motywują.',
  },
  {
    id: 'companion',
    name: 'Towarzysz',
    description: 'Sympatyczny zwierzak, który cieszy się z Twojego dnia. Nigdy nie choruje i nie jest smutny przez Ciebie.',
    soon: true,
  },
  {
    id: 'think',
    name: 'Do przemyślenia',
    description: 'Miejsce na sprawy, nad którymi trzeba dłużej pomyśleć. Wracają, kiedy przyjdzie pora.',
    soon: true,
  },
  {
    id: 'collections',
    name: 'Kolekcje',
    description: 'Książki, kursy, pomysły na prezenty i co tylko zechcesz. Półki z książkami i notatka, gdzie skończyłam.',
    soon: true,
  },
  {
    id: 'dates',
    name: 'Ważne daty',
    description: 'Urodziny, imieniny, rocznice. Przypomnienie kilka dni wcześniej, razem z pomysłami na prezent.',
    soon: true,
  },
  { id: 'work', name: 'Praca', description: 'Projekty i zadania zawodowe.', soon: true },
  { id: 'home', name: 'Dom', description: 'Powtarzalne obowiązki domowe.', soon: true },
  { id: 'cooking', name: 'Gotowanie', description: 'Plan posiłków i lista zakupów.', soon: true },
  { id: 'rest', name: 'Odpoczynek', description: 'Pomysły na odpoczynek, który się liczy.', soon: true },
];

export function moduleOn(state: AppData, id: ModuleId): boolean {
  return !!state.settings?.modules[id];
}
