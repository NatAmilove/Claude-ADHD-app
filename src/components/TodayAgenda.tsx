import { useEffect, useState } from 'react';
import type { DateStr } from '../data/types';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { blockLength, dayItems, fromMin, timeRange, toMin, type DayItem } from '../store/calendar';

function useNowMin() {
  const [n, setN] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setN(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return n.getHours() * 60 + n.getMinutes();
}

/** „Dziś o godzinie”: wydarzenia i zadania z godziną, w kolejności. Widać, co teraz, a co później. */
export function TodayAgenda({ today }: { today: DateStr }) {
  const { state } = useStore();
  const now = useNowMin();
  const all = dayItems(state, today, today);
  const allDay = all.filter((i) => i.allDay);
  const timed = all.filter((i) => i.time && (i.kind === 'event' || i.kind === 'routine' || i.kind === 'planned'));
  if (timed.length === 0 && allDay.length === 0) return null;
  const status = (i: DayItem) => {
    const s = toMin(i.time!);
    const e = s + blockLength(i);
    if (i.done) return 'done';
    if (now >= e) return 'past';
    if (now >= s) return 'now';
    return s - now <= 60 ? 'soon' : '';
  };
  const when = (i: DayItem, st: string) => {
    if (st === 'now') return 'teraz';
    if (st === 'soon') return `za ${toMin(i.time!) - now} min`;
    return '';
  };
  return (
    <section className="widget agenda" aria-label="Dziś o godzinie">
      <div className="widget-head">
        <h2>Dziś o godzinie</h2>
        <a className="link-like small" href={href({ name: 'dates' })}>
          Kalendarz
        </a>
      </div>
      {allDay.length > 0 && <p className="small muted">Cały dzień: {allDay.map((i) => i.title).join(', ')}</p>}
      <ul className="agenda-list">
        {timed.map((i) => {
          const st = status(i);
          return (
            <li key={i.key} className={`agenda-row ${st}`}>
              <button type="button" className="as-button agenda-btn" onClick={() => (i.task ? navigate({ name: 'task', id: i.task.id }) : navigate({ name: 'dates' }))}>
                <span className="agenda-time">{timeRange(i.time, i.endTime ?? fromMin(toMin(i.time!) + blockLength(i)))}</span>
                <i className={`kind-mark k-${i.kind}`} aria-hidden="true" />
                <span className="grow">{i.title}</span>
                {when(i, st) && <span className={`pill${st === 'now' ? ' accent' : ''}`}>{when(i, st)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
