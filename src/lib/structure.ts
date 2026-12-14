import type { AppData, DateStr } from '../data/types';
import type { Route } from './router';
import { navigate } from './router';
import { navLayout } from '../components/BottomNav';
import { isPlannedOn } from '../store/selectors';
import { isSimple } from '../store/collections';

export interface Parent {
  route: Route;
  label: string;
}

const TODAY: Parent = { route: { name: 'today' }, label: 'Dzisiaj' };
const INBOX: Parent = { route: { name: 'inbox' }, label: 'Skrzynka' };
const MORE: Parent = { route: { name: 'more' }, label: 'Więcej' };
const LISTS: Parent = { route: { name: 'lists' }, label: 'Moje listy' };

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
    case 'lists':
      return TODAY;
    case 'project':
      return INBOX;
    case 'task': {
      const t = state.tasks.find((x) => x.id === route.id);
      if (t && isPlannedOn(t, today)) return TODAY;
      const p = t?.projectId ? state.projects?.find((x) => x.id === t.projectId) : undefined;
      return p ? { route: { name: 'project', id: p.id }, label: p.name } : INBOX;
    }
    case 'focus':
      return { route: { name: 'task', id: route.id }, label: 'Zadanie' };
    case 'modules':
    case 'account':
    case 'tadam':
      return hub;
    case 'collections':
    case 'wishlist':
    case 'shopping':
      return LISTS;
    case 'work':
      return MORE;
    case 'habits':
    case 'companion':
    case 'dates':
    case 'think':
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
    case 'collection': {
      const c = (state.collections ?? []).find((x) => x.id === route.id);
      return c && isSimple(c) ? { route: { name: 'lists' }, label: 'Moje listy' } : { route: { name: 'collections' }, label: 'Kolekcje' };
    }
    case 'thought':
      return { route: { name: 'think' }, label: 'Do przemyślenia' };
  }
}

/** Przejście „w górę” po akcji (np. po usunięciu zadania). */
export function goUp(route: Route, state: AppData, today: DateStr): void {
  navigate(parentOf(route, state, today)?.route ?? { name: 'today' });
}
