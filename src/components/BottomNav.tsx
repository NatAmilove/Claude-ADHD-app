import type { Route } from '../lib/router';
import { href } from '../lib/router';
import { Icon } from './Icon';

export function BottomNav({
  route,
  inboxCount,
  habits,
  companion,
}: {
  route: Route;
  inboxCount: number;
  habits: boolean;
  companion: boolean;
}) {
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
      {habits && (
        <a href={href({ name: 'habits' })} className={route.name === 'habits' ? 'active' : ''}>
          <Icon name="habit" />
          <span>Nawyki</span>
        </a>
      )}
      {companion && (
        <a href={href({ name: 'companion' })} className={route.name === 'companion' ? 'active' : ''}>
          <Icon name="paw" />
          <span>Towarzysz</span>
        </a>
      )}
    </nav>
  );
}
