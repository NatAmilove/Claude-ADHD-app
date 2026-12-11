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
    id: 'dates',
    name: 'Kalendarz',
    description: 'Wydarzenia, sprawy cykliczne (rachunki, podlewanie kwiatów), urodziny i rocznice z odliczaniem. Sprawy z datą pokazują się tu same.',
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
  { id: 'rest', name: 'Odpoczynek', description: 'Pomysły na odpoczynek, który się liczy.', soon: true },
];

/** Te dawne moduły są teraz zawsze dostępne w Moich listach. */
const ALWAYS_ON: ModuleId[] = ['shopping', 'collections', 'wishlist'];

export function moduleOn(state: AppData, id: ModuleId): boolean {
  if (ALWAYS_ON.includes(id)) return true;
  return !!state.settings?.modules?.[id];
}
