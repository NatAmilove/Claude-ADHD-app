import type { AppData, DateStr } from '../data/types';
import { occursOn } from '../store/calendar';
import { isOpen } from '../store/selectors';
import { addDays, parseDateStr } from './date';

export interface Reminder {
  /** Unikalny klucz – to samo przypomnienie pokazujemy tylko raz. */
  key: string;
  title: string;
  /** Kiedy przypomnieć (ms). */
  at: number;
  /** Kiedy się zaczyna (ms). */
  start: number;
  time: string;
  date: DateStr;
  taskId?: string;
  entryId?: string;
}

export const REMIND_OPTIONS: [number | undefined, string][] = [
  [undefined, 'bez przypomnienia'],
  [0, 'o czasie'],
  [5, '5 min przed'],
  [15, '15 min przed'],
  [30, '30 min przed'],
  [60, '1 h przed'],
  [1440, 'dzień wcześniej'],
];
export const remindLabel = (m?: number) => REMIND_OPTIONS.find(([v]) => v === m)?.[1] ?? `${m} min przed`;

const at = (d: DateStr, time: string) => {
  const x = parseDateStr(d);
  x.setHours(+time.slice(0, 2), +time.slice(3, 5), 0, 0);
  return x.getTime();
};

/** Przypomnienia na dziś i jutro (jutro – dla „dzień wcześniej”). */
export function remindersFor(state: AppData, today: DateStr): Reminder[] {
  const out: Reminder[] = [];
  for (const d of [today, addDays(today, 1)]) {
    for (const e of state.events ?? []) {
      if (!e.time || e.allDay || e.remindMin === undefined || !occursOn(e, d)) continue;
      if (e.marks?.some((m) => m.d === d)) continue;
      const start = at(d, e.time);
      out.push({ key: `e:${e.id}:${d}:${e.time}:${e.remindMin}`, title: e.title, at: start - e.remindMin * 60_000, start, time: e.time, date: d, entryId: e.id });
    }
  }
  for (const t of state.tasks) {
    if (t.kind !== 'task' || !isOpen(t) || t.plannedFor !== today || !t.plannedTime) continue;
    const start = at(today, t.plannedTime);
    out.push({ key: `t:${t.id}:${today}:${t.plannedTime}`, title: t.title, at: start, start, time: t.plannedTime, date: today, taskId: t.id });
  }
  return out;
}

/** Które przypomnienia pokazać teraz: czas przypomnienia minął, a wydarzenie jeszcze trwa (do 10 min po starcie). */
export const dueNow = (list: Reminder[], now: number, shown: Set<string>) => list.filter((r) => !shown.has(r.key) && now >= r.at && now <= r.start + 10 * 60_000);
