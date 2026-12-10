import type { AppData, DateStr } from '../data/types';
import type { Route } from './router';
import { navigate } from './router';
import { navLayout } from '../components/BottomNav';
import { isPlannedOn } from '../store/selectors';

export interface Parent {
  route: Route;
  label: string;
}

const TODAY: Parent = { route: { name: 'today' }, label: 'Dzisiaj' };
const INBOX: Parent = { route: { name: 'inbox' }, label: 'Skrzynka' };
const MORE: Parent = { route: { name: 'more' }, label: 'Więcej' };

/**
 * Gdzie prowadzi „wstecz” – według struktury aplikacji, nie historii przeglądarki.
 * Dzisiaj jest korzeniem; zakładki prowadzą do Dzisiaj; ekrany schowane w „Więcej” – do „Więcej”;
 * szczegóły prowadzą do swojej listy.
 */
export function parentOf(route: Route, state: AppData, today: DateStr): Parent | null {
  const { tabs, more } = navLayout(state);
  const hub = more ? MORE : TODAY;
  switch (route.name) {
    case 'today':
      return null;
    case 'inbox':
    case 'more':
      return TODAY;
    case 'task': {
      const t = state.tasks.find((x) => x.id === route.id);
      return t && isPlannedOn(t, today) ? TODAY : INBOX;
    }
    case 'focus':
      return { route: { name: 'task', id: route.id }, label: 'Zadanie' };
    case 'modules':
    case 'account':
    case 'tadam':
      return hub;
    case 'habits':
    case 'companion':
    case 'collections':
    case 'dates':
    case 'think':
    case 'wishlist':
    case 'shopping':
    case 'work':
    case 'gratitude':
    case 'prayer':
      return tabs.some((m) => m.route === route.name) ? TODAY : hub;
    case 'feedback':
    case 'admin':
      return { route: { name: 'account' }, label: 'Mój panel' };
    case 'welcome':
      return null;
    case 'join':
      return { route: { name: 'shopping' }, label: 'Lista zakupów' };
    case 'collection':
      return { route: { name: 'collections' }, label: 'Kolekcje' };
    case 'thought':
      return { route: { name: 'think' }, label: 'Do przemyślenia' };
  }
}

/** Przejście „w górę” po akcji (np. po usunięciu zadania). */
export function goUp(route: Route, state: AppData, today: DateStr): void {
  navigate(parentOf(route, state, today)?.route ?? { name: 'today' });
}
