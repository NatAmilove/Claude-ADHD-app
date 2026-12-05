import type { Route } from '../lib/router';
import { href } from '../lib/router';
import { Icon } from './Icon';

export function BottomNav({ route, inboxCount }: { route: Route; inboxCount: number }) {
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
    </nav>
  );
}
