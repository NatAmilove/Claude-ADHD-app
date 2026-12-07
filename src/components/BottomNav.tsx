import type { AppData } from '../data/types';
import type { Route } from '../lib/router';
import { href } from '../lib/router';
import { moduleOn } from '../data/modules';
import { Icon, type IconName } from './Icon';

type NavRoute = 'habits' | 'companion' | 'collections' | 'dates' | 'think' | 'wishlist' | 'gratitude' | 'prayer';
interface NavModule {
  route: NavRoute;
  label: string;
  icon: IconName;
  match: Route['name'][];
}

const NAV_MODULES: (NavModule & { module: Parameters<typeof moduleOn>[1] })[] = [
  { module: 'habits', route: 'habits', label: 'Nawyki', icon: 'habit', match: ['habits'] },
  { module: 'companion', route: 'companion', label: 'Towarzysz', icon: 'paw', match: ['companion'] },
  { module: 'collections', route: 'collections', label: 'Kolekcje', icon: 'shelf', match: ['collections', 'collection'] },
  { module: 'dates', route: 'dates', label: 'Ważne daty', icon: 'calendar', match: ['dates'] },
  { module: 'think', route: 'think', label: 'Do przemyślenia', icon: 'thought', match: ['think', 'thought'] },
  { module: 'wishlist', route: 'wishlist', label: 'Chcę kupić', icon: 'bag', match: ['wishlist'] },
  { module: 'gratitude', route: 'gratitude', label: 'Wdzięczność', icon: 'heart', match: ['gratitude'] },
  { module: 'prayer', route: 'prayer', label: 'Modlitwa', icon: 'candle', match: ['prayer'] },
];

/** Włączone moduły, które mają własny ekran – w kolejności ważności. */
export const navModules = (state: AppData): NavModule[] => NAV_MODULES.filter((m) => moduleOn(state, m.module));

/** Dzisiaj i Skrzynka zawsze; do dwóch modułów jako zakładki, przy większej liczbie – pierwszy moduł i „Więcej”. */
export function navLayout(state: AppData) {
  const mods = navModules(state);
  return { mods, tabs: mods.length <= 2 ? mods : mods.slice(0, 1), more: mods.length > 2 };
}

export function BottomNav({ route, inboxCount, state }: { route: Route; inboxCount: number; state: AppData }) {
  const { mods, tabs, more } = navLayout(state);
  const inMore = more && (route.name === 'more' || mods.slice(1).some((m) => m.match.includes(route.name)));
  return (
    <nav className="bottom-nav" aria-label="Główna nawigacja">
      <a href={href({ name: 'today' })} className={route.name === 'today' ? 'active' : ''}>
        <Icon name="sun" />
        <span>Dzisiaj</span>
      </a>
      <a href={href({ name: 'inbox' })} className={route.name === 'inbox' ? 'active' : ''}>
        <Icon name="inbox" />
        <span>
          Skrzynka{inboxCount > 0 && <span className="nav-count"> {inboxCount}</span>}
        </span>
      </a>
      {tabs.map((m) => (
        <a key={m.route} href={href({ name: m.route })} className={m.match.includes(route.name) ? 'active' : ''}>
          <Icon name={m.icon} />
          <span>{m.label}</span>
        </a>
      ))}
      {more && (
        <a href={href({ name: 'more' })} className={inMore ? 'active' : ''}>
          <Icon name="grid" />
          <span>Więcej</span>
        </a>
      )}
    </nav>
  );
}
