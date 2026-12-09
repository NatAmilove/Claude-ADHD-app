import { useState } from 'react';
import { notifySupported } from './Reminders';

/** Krótka informacja, jak działają przypomnienia, i (jeśli trzeba) prośba o zgodę na powiadomienia. */
export function NotifyHint() {
  const [perm, setPerm] = useState(() => (notifySupported() ? Notification.permission : 'denied'));
  if (!notifySupported() || perm === 'denied')
    return <span className="muted small">Przypomnienie pokaże się w aplikacji, gdy będzie otwarta.</span>;
  if (perm === 'granted') return <span className="muted small">Przypomnę w aplikacji, a gdy będzie w tle – powiadomieniem przeglądarki.</span>;
  return (
    <span className="muted small">
      Przypomnę w aplikacji, gdy będzie otwarta.{' '}
      <button type="button" className="link-like small" onClick={() => void Notification.requestPermission().then(setPerm)}>
        Włącz też powiadomienia przeglądarki
      </button>
    </span>
  );
}
