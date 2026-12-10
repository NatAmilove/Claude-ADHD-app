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
  },
  {
    id: 'think',
    name: 'Do przemyślenia',
    description: 'Miejsce na sprawy, nad którymi trzeba dłużej pomyśleć. Wracają, kiedy przyjdzie pora.',
  },
  {
    id: 'collections',
    name: 'Kolekcje',
    description: 'Książki, kursy, pomysły na prezenty i co tylko zechcesz. Półki z książkami i notatka, na czym stanęło.',
  },
  {
    id: 'dates',
    name: 'Kalendarz',
    description: 'Wydarzenia, sprawy cykliczne (rachunki, podlewanie kwiatów), urodziny i rocznice z odliczaniem. Sprawy z datą pokazują się tu same.',
  },
  {
    id: 'wishlist',
    name: 'Chcę kupić',
    description: 'Lista rzeczy, które chcesz albo potrzebujesz kupić – z linkiem, ceną i datą promocji. Najpierw czas do namysłu, potem decyzja.',
  },
  {
    id: 'shopping',
    name: 'Lista zakupów',
    description: 'Co kupić – osobno dla każdego sklepu albo „gdziekolwiek”. W sklepie odhaczasz do koszyka, a stałe zakupy dopiszesz jednym dotknięciem.',
  },
  {
    id: 'gratitude',
    name: 'Wdzięczność',
    description: 'Codziennie jedna, dwie, trzy rzeczy: „Dziś dziękuję za…”. Czasem wraca wspomnienie z wcześniejszych dni.',
  },
  {
    id: 'prayer',
    name: 'Modlitwa',
    description: 'Intencje, o które chcesz się modlić. Wysłuchane przechodzą na osobną listę – żeby pamiętać.',
  },
  {
    id: 'work',
    name: 'Praca',
    description: 'Mierzenie czasu pracy stoperem, projekty i klienci, podsumowania tygodnia i miesiąca ze stawką godzinową i eksportem do Excela.',
  },
  { id: 'home', name: 'Dom', description: 'Powtarzalne obowiązki domowe.', soon: true },
  { id: 'cooking', name: 'Gotowanie', description: 'Plan posiłków.', soon: true },
  { id: 'rest', name: 'Odpoczynek', description: 'Pomysły na odpoczynek, który się liczy.', soon: true },
];

export function moduleOn(state: AppData, id: ModuleId): boolean {
  return !!state.settings?.modules[id];
}
