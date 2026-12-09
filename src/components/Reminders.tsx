import { useEffect, useRef } from 'react';
import { useStore } from '../store/StoreContext';
import { dueNow, remindersFor, type Reminder } from '../lib/reminders';
import { navigate } from '../lib/router';
import { todayStr } from '../lib/date';
import { useToast } from './Toast';

const SHOWN_KEY = 'spokojny-dzien:reminded';

function loadShown(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
function saveShown(s: Set<string>) {
  try {
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...s].slice(-200)));
  } catch {
    /* bez zapisu – najwyżej przypomnienie pokaże się drugi raz */
  }
}

export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window;

/**
 * Przypomnienia, gdy aplikacja jest otwarta: spokojny komunikat w aplikacji,
 * a gdy karta jest w tle i jest zgoda – powiadomienie przeglądarki.
 */
export function Reminders() {
  const { state } = useStore();
  const toast = useToast();
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const tick = () => {
      const shown = loadShown();
      const due = dueNow(remindersFor(stateRef.current, todayStr()), Date.now(), shown);
      if (!due.length) return;
      for (const r of due) shown.add(r.key);
      saveShown(shown);
      show(due[due.length - 1]);
    };
    const show = (r: Reminder) => {
      const mins = Math.round((r.start - Date.now()) / 60_000);
      const when = mins > 90 ? `jutro o ${r.time}` : mins > 0 ? `za ${mins} min (${r.time})` : `teraz (${r.time})`;
      const text = `${r.title} – ${when}`;
      const open = () => (r.taskId ? navigate({ name: 'focus', id: r.taskId }) : navigate({ name: 'dates' }));
      toast({ text, actionLabel: r.taskId ? 'Zacznij teraz' : 'Kalendarz', onAction: open, duration: 20_000 });
      if (notifySupported() && Notification.permission === 'granted' && document.hidden) {
        try {
          const n = new Notification('Spokojny dzień', { body: text, icon: './icon.svg', tag: r.key });
          n.onclick = () => {
            window.focus();
            open();
          };
        } catch {
          /* niektóre przeglądarki wymagają service workera – wtedy zostaje komunikat w aplikacji */
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [toast]);

  return null;
}
