import { useEffect, useState } from 'react';

// Minimalny router na hashu: #/ , #/inbox , #/account , #/task/:id , #/focus/:id
export type Route =
  | { name: 'today' }
  | { name: 'inbox' }
  | { name: 'account' }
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
  | { name: 'task'; id: string }
  | { name: 'focus'; id: string };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'inbox') return { name: 'inbox' };
  if (parts[0] === 'account') return { name: 'account' };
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
      return '#/account';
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
    case 'task':
      return `#/task/${r.id}`;
    case 'focus':
      return `#/focus/${r.id}`;
  }
}

export function navigate(r: Route): void {
  window.location.hash = href(r);
}

export function goBack(fallback: Route = { name: 'today' }): void {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback);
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
