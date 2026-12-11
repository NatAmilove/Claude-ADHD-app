import { useEffect, useState } from 'react';

// Minimalny router na hashu: #/ , #/inbox , #/account , #/task/:id , #/focus/:id
export type Route =
  | { name: 'today' }
  | { name: 'inbox' }
  | { name: 'account'; mode?: 'login' | 'register' }
  | { name: 'modules' }
  | { name: 'habits' }
  | { name: 'tadam' }
  | { name: 'companion' }
  | { name: 'collections' }
  | { name: 'collection'; id: string }
  | { name: 'dates' }
  | { name: 'think' }
  | { name: 'thought'; id: string }
  | { name: 'more' }
  | { name: 'admin' }
  | { name: 'feedback' }
  | { name: 'welcome' }
  | { name: 'wishlist' }
  | { name: 'shopping' }
  | { name: 'work' }
  | { name: 'lists' }
  | { name: 'project'; id: string }
  | { name: 'join'; token: string }
  | { name: 'prayer' }
  | { name: 'gratitude' }
  | { name: 'task'; id: string }
  | { name: 'focus'; id: string };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'inbox') return { name: 'inbox' };
  if (parts[0] === 'account') return parts[1] === 'register' || parts[1] === 'login' ? { name: 'account', mode: parts[1] } : { name: 'account' };
  if (parts[0] === 'modules') return { name: 'modules' };
  if (parts[0] === 'habits') return { name: 'habits' };
  if (parts[0] === 'tadam') return { name: 'tadam' };
  if (parts[0] === 'companion') return { name: 'companion' };
  if (parts[0] === 'collections' && parts[1]) return { name: 'collection', id: parts[1] };
  if (parts[0] === 'collections') return { name: 'collections' };
  if (parts[0] === 'dates') return { name: 'dates' };
  if (parts[0] === 'think' && parts[1]) return { name: 'thought', id: parts[1] };
  if (parts[0] === 'think') return { name: 'think' };
  if (parts[0] === 'more') return { name: 'more' };
  if (parts[0] === 'admin') return { name: 'admin' };
  if (parts[0] === 'feedback') return { name: 'feedback' };
  if (parts[0] === 'welcome') return { name: 'welcome' };
  if (parts[0] === 'wishlist') return { name: 'wishlist' };
  if (parts[0] === 'shopping') return { name: 'shopping' };
  if (parts[0] === 'work' || parts[0] === 'time') return { name: 'work' };
  if (parts[0] === 'lists') return { name: 'lists' };
  if (parts[0] === 'project' && parts[1]) return { name: 'project', id: parts[1] };
  if (parts[0] === 'join' && parts[1]) return { name: 'join', token: parts[1] };
  if (parts[0] === 'prayer') return { name: 'prayer' };
  if (parts[0] === 'gratitude') return { name: 'gratitude' };
  if (parts[0] === 'task' && parts[1]) return { name: 'task', id: parts[1] };
  if (parts[0] === 'focus' && parts[1]) return { name: 'focus', id: parts[1] };
  return { name: 'today' };
}

export function href(r: Route): string {
  switch (r.name) {
    case 'today':
      return '#/';
    case 'inbox':
      return '#/inbox';
    case 'account':
      return r.mode ? `#/account/${r.mode}` : '#/account';
    case 'modules':
      return '#/modules';
    case 'habits':
      return '#/habits';
    case 'tadam':
      return '#/tadam';
    case 'companion':
      return '#/companion';
    case 'collections':
      return '#/collections';
    case 'collection':
      return `#/collections/${r.id}`;
    case 'dates':
      return '#/dates';
    case 'think':
      return '#/think';
    case 'thought':
      return `#/think/${r.id}`;
    case 'more':
      return '#/more';
    case 'admin':
      return '#/admin';
    case 'feedback':
      return '#/feedback';
    case 'welcome':
      return '#/welcome';
    case 'wishlist':
      return '#/wishlist';
    case 'work':
      return '#/time';
    case 'lists':
      return '#/lists';
    case 'project':
      return `#/project/${r.id}`;
    case 'shopping':
      return '#/shopping';
    case 'join':
      return `#/join/${r.token}`;
    case 'prayer':
      return '#/prayer';
    case 'gratitude':
      return '#/gratitude';
    case 'task':
      return `#/task/${r.id}`;
    case 'focus':
      return `#/focus/${r.id}`;
  }
}

export function navigate(r: Route, opts?: { replace?: boolean }): void {
  if (opts?.replace) window.location.replace(href(r));
  else window.location.hash = href(r);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
