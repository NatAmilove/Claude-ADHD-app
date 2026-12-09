import { useEffect, useState } from 'react';
import type { DateStr } from '../data/types';
import { blockLength, fromMin, timeRange, toMin, type DayItem } from '../store/calendar';

const PX_PER_HOUR = 48;

/** Układa nachodzące na siebie bloki obok siebie (kolumny w obrębie grupy). */
function layout(items: DayItem[]) {
  const sorted = [...items].sort((a, b) => toMin(a.time!) - toMin(b.time!));
  const out: { item: DayItem; start: number; end: number; lane: number; lanes: number }[] = [];
  let cluster: typeof out = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    for (const c of cluster) c.lanes = lanes;
    out.push(...cluster);
    cluster = [];
  };
  for (const item of sorted) {
    const start = toMin(item.time!);
    const end = start + blockLength(item);
    if (start >= clusterEnd && cluster.length) flush();
    const used = cluster.filter((c) => c.end > start).map((c) => c.lane);
    let lane = 0;
    while (used.includes(lane)) lane++;
    cluster.push({ item, start, end, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, end);
  }
  if (cluster.length) flush();
  return out;
}

function useMinuteNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now.getHours() * 60 + now.getMinutes();
}

/**
 * Oś godzin dnia: wydarzenia i zadania z godziną jako bloki. Widać, ile wolnego czasu naprawdę zostaje.
 * Dotknięcie pustej godziny dodaje wpis na tę godzinę.
 */
export function DayTimeline({ items, date, today, full, onItem, onSlot }: { items: DayItem[]; date: DateStr; today: DateStr; full: boolean; onItem: (i: DayItem) => void; onSlot: (time: string) => void }) {
  const nowMin = useMinuteNow();
  const blocks = layout(items.filter((i) => i.time));
  const first = blocks.length ? Math.min(...blocks.map((b) => b.start)) : 9 * 60;
  const last = blocks.length ? Math.max(...blocks.map((b) => b.end)) : 17 * 60;
  const h0 = full ? Math.min(6, Math.floor(first / 60)) : Math.max(0, Math.min(Math.floor(first / 60) - 1, 8));
  const h1 = full ? Math.max(23, Math.ceil(last / 60)) : Math.min(24, Math.max(Math.ceil(last / 60) + 1, h0 + 5, 18));
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const y = (m: number) => ((m - h0 * 60) / 60) * PX_PER_HOUR;
  const showNow = date === today && nowMin >= h0 * 60 && nowMin <= h1 * 60;

  return (
    <div className="timeline" style={{ height: hours.length * PX_PER_HOUR }}>
      {hours.map((h) => (
        <button key={h} type="button" className="tl-hour" style={{ top: y(h * 60), height: PX_PER_HOUR }} onClick={() => onSlot(fromMin(h * 60))} aria-label={`Dodaj o ${h}:00`}>
          <span className="tl-label">{String(h).padStart(2, '0')}:00</span>
        </button>
      ))}
      <div className="tl-blocks">
        {blocks.map(({ item, start, end, lane, lanes }) => {
          const h = Math.max(y(end) - y(start), 28);
          return (
            <button
              key={item.key}
              type="button"
              className={`tl-block k-${item.kind}${item.done ? ' done' : ''}${h < 40 ? ' short' : ''}`}
              style={{ top: y(start), height: h - 2, left: `${(lane / lanes) * 100}%`, width: `calc(${100 / lanes}% - 4px)` }}
              onClick={() => onItem(item)}
            >
              <strong>{item.title}</strong>
              <span>{timeRange(item.time, item.endTime ?? fromMin(end))}</span>
            </button>
          );
        })}
      </div>
      {showNow && (
        <div className="tl-now" style={{ top: y(nowMin) }} aria-hidden="true">
          <i />
        </div>
      )}
    </div>
  );
}
