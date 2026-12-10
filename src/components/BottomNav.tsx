import type { AppData } from '../data/types';
import type { Route } from '../lib/router';
import { href } from '../lib/router';
import { moduleOn } from '../data/modules';
import { Icon, type IconName } from './Icon';
import { useSync } from '../sync/SyncContext';
import { ThemeToggle } from './ThemeToggle';

type NavRoute = 'habits' | 'companion' | 'collections' | 'dates' | 'think' | 'wishlist' | 'shopping' | 'work' | 'gratitude' | 'prayer';
interface NavModule {
  route: NavRoute;
  label: string;
  icon: IconName;
  match: Route['name'][];
}

const NAV_MODULES: (NavModule & { module: Parameters<typeof moduleOn>[1] })[] = [
  { module: 'dates', route: 'dates', label: 'Kalendarz', icon: 'calendar', match: ['dates'] },
  { module: 'habits', route: 'habits', label: 'Nawyki', icon: 'habit', match: ['habits'] },
  { module: 'work', route: 'work', label: 'Praca', icon: 'briefcase', match: ['work'] },
  { module: 'shopping', route: 'shopping', label: 'Zakupy', icon: 'cart', match: ['shopping'] },
  { module: 'companion', route: 'companion', label: 'Towarzysz', icon: 'paw', match: ['companion'] },
  { module: 'collections', route: 'collections', label: 'Kolekcje', icon: 'shelf', match: ['collections', 'collection'] },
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
        <Icon name="home" />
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

/** Na komputerze: boczny pasek zamiast dolnej nawigacji. Pokazuje wszystkie włączone moduły. */
export function SideNav({ route, inboxCount, state }: { route: Route; inboxCount: number; state: AppData }) {
  const sync = useSync();
  const mods = navModules(state);
  const link = (name: Route['name'], to: string, icon: IconName, label: string, extra?: number, match: Route['name'][] = [name]) => (
    <a href={to} className={match.includes(route.name) ? 'active' : ''}>
      <Icon name={icon} size={18} />
      <span className="grow">{label}</span>
      {!!extra && <span className="nav-count">{extra}</span>}
    </a>
  );
  return (
    <nav className="side-nav" aria-label="Główna nawigacja">
      <p className="side-brand">Spokojny dzień</p>
      {link('today', href({ name: 'today' }), 'home', 'Dzisiaj')}
      {link('inbox', href({ name: 'inbox' }), 'inbox', 'Skrzynka', inboxCount)}
      {mods.length > 0 && <p className="side-label">Moduły</p>}
      {mods.map((m) => (
        <span key={m.route}>{link(m.route, href({ name: m.route }), m.icon, m.label, undefined, m.match)}</span>
      ))}
      <p className="side-label">Ty</p>
      {link('tadam', href({ name: 'tadam' }), 'star', 'Ta-dam')}
      {link('modules', href({ name: 'modules' }), 'grid', 'Moje moduły')}
      {link('account', href({ name: 'account' }), 'user', 'Mój panel', undefined, ['account', 'welcome'])}
      {link('feedback', href({ name: 'feedback' }), 'chat', 'Zgłoś uwagę')}
      {sync.isAdmin && link('admin', href({ name: 'admin' }), 'shield', 'Panel admina', sync.inboxNew)}
      <div className="side-bottom">
        <ThemeToggle withLabel />
      </div>
    </nav>
  );
}
