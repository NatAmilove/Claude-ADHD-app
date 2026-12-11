import type { AppData } from '../data/types';
import type { Route } from '../lib/router';
import { href } from '../lib/router';
import { moduleOn } from '../data/modules';
import { Icon, type IconName } from './Icon';
import { useSync } from '../sync/SyncContext';
import { ThemeToggle } from './ThemeToggle';

type NavRoute = 'habits' | 'companion' | 'dates' | 'think' | 'gratitude' | 'prayer';
interface NavModule {
  route: NavRoute;
  label: string;
  icon: IconName;
  match: Route['name'][];
}

const NAV_MODULES: (NavModule & { module: Parameters<typeof moduleOn>[1] })[] = [
  { module: 'dates', route: 'dates', label: 'Kalendarz', icon: 'calendar', match: ['dates'] },
  { module: 'habits', route: 'habits', label: 'Nawyki', icon: 'habit', match: ['habits'] },
  { module: 'companion', route: 'companion', label: 'Towarzysz', icon: 'paw', match: ['companion'] },
  { module: 'think', route: 'think', label: 'Do przemyślenia', icon: 'thought', match: ['think', 'thought'] },
  { module: 'gratitude', route: 'gratitude', label: 'Wdzięczność', icon: 'heart', match: ['gratitude'] },
  { module: 'prayer', route: 'prayer', label: 'Modlitwa', icon: 'candle', match: ['prayer'] },
];

/** Włączone moduły, które mają własny ekran – w kolejności ważności. */
export const navModules = (state: AppData): NavModule[] => NAV_MODULES.filter((m) => moduleOn(state, m.module));

/** Ekrany Moich list – zakładka „Listy” jest aktywna na każdym z nich. */
export const LIST_ROUTES: Route['name'][] = ['lists', 'shopping', 'collections', 'collection', 'wishlist', 'join'];

/** Telefon: Dzisiaj, Skrzynka, Kalendarz (gdy włączony), Listy i Więcej – reszta modułów jest w „Więcej”. */
export function navLayout(state: AppData) {
  const mods = navModules(state);
  return { mods, tabs: mods.filter((m) => m.route === 'dates'), more: true };
}

export function BottomNav({ route, inboxCount, state }: { route: Route; inboxCount: number; state: AppData }) {
  const { mods, tabs, more } = navLayout(state);
  const inMore = more && (route.name === 'more' || route.name === 'work' || mods.some((m) => !tabs.includes(m) && m.match.includes(route.name)));
  return (
    <nav className="bottom-nav" aria-label="Główna nawigacja">
      <a href={href({ name: 'today' })} className={route.name === 'today' ? 'active' : ''}>
        <Icon name="home" />
        <span>Dzisiaj</span>
      </a>
      <a href={href({ name: 'inbox' })} className={route.name === 'inbox' || route.name === 'project' ? 'active' : ''}>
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
      <a href={href({ name: 'lists' })} className={LIST_ROUTES.includes(route.name) ? 'active' : ''}>
        <Icon name="list" />
        <span>Listy</span>
      </a>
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
      {link('inbox', href({ name: 'inbox' }), 'inbox', 'Skrzynka', inboxCount, ['inbox', 'project'])}
      {link('lists', href({ name: 'lists' }), 'list', 'Moje listy', undefined, LIST_ROUTES)}
      {mods.length > 0 && <p className="side-label">Moduły</p>}
      {mods.map((m) => (
        <span key={m.route}>{link(m.route, href({ name: m.route }), m.icon, m.label, undefined, m.match)}</span>
      ))}
      <p className="side-label">Ty</p>
      {link('work', href({ name: 'work' }), 'clock', 'Czas pracy')}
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
