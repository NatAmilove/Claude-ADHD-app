import type { AppData, DateStr, Habit, HabitGoal } from '../data/types';
import { addDays, parseDateStr } from '../lib/date';
import { plural } from '../lib/plural';
import { logKey } from './reducer';

// Nawyki liczymy w obrębie dnia i tygodnia. Nie ma serii: każdy tydzień zaczyna się od nowa i niczego nie „traci się”.

/** Poniedziałek tygodnia, w którym jest `date`. */
export function weekStart(date: DateStr): DateStr {
  const dow = (parseDateStr(date).getDay() + 6) % 7; // 0 = poniedziałek
  return addDays(date, -dow);
}

export function weekDays(date: DateStr): DateStr[] {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function countOn(state: AppData, habitId: string, date: DateStr): number {
  return state.habitLogs?.[logKey(habitId, date)]?.count ?? 0;
}

/** Ile razy danego dnia, żeby dzień był „odhaczony”. */
export const dayTarget = (h: Habit) => (h.goal.per === 'day' ? h.goal.times : 1);

export const doneOn = (state: AppData, h: Habit, date: DateStr) => countOn(state, h.id, date) >= dayTarget(h);

export interface WeekSummary {
  /** Dla celu tygodniowego: ile razy w tym tygodniu. Dla dziennego: ile dni z odhaczonym celem. */
  value: number;
  target: number;
  met: boolean;
}

export function weekSummary(state: AppData, h: Habit, today: DateStr): WeekSummary {
  const days = weekDays(today);
  if (h.goal.per === 'week') {
    const value = days.reduce((sum, d) => sum + countOn(state, h.id, d), 0);
    return { value, target: h.goal.times, met: value >= h.goal.times };
  }
  const value = days.filter((d) => doneOn(state, h, d)).length;
  return { value, target: 7, met: value >= 7 };
}

/** Gotowe jednostki z polską odmianą (1 szklanka, 2 szklanki, 5 szklanek). Własne słowo zostaje bez odmiany. */
export const UNITS: { id: string; forms: [string, string, string] }[] = [
  { id: 'glass', forms: ['szklanka', 'szklanki', 'szklanek'] },
  { id: 'pill', forms: ['tabletka', 'tabletki', 'tabletek'] },
  { id: 'page', forms: ['strona', 'strony', 'stron'] },
  { id: 'chapter', forms: ['rozdział', 'rozdziały', 'rozdziałów'] },
  { id: 'portion', forms: ['porcja', 'porcje', 'porcji'] },
  { id: 'break', forms: ['przerwa', 'przerwy', 'przerw'] },
];

export function unitWord(unit: string, n: number): string {
  const u = UNITS.find((x) => x.id === unit);
  return u ? plural(n, u.forms) : unit;
}

/** „3 z 6 szklanek” (po „z” zawsze dopełniacz liczby mnogiej). */
export function unitCount(unit: string, count: number, target: number): string {
  if (target <= 1) return `${count} ${unitWord(unit, count)}`;
  const u = UNITS.find((x) => x.id === unit);
  return `${count} z ${target} ${u ? u.forms[2] : unit}`;
}

export function goalLabel(g: HabitGoal, unit?: string): string {
  if (g.per === 'day' && unit) return `${g.times} ${unitWord(unit, g.times)} dziennie`;
  if (g.per === 'day') return g.times === 1 ? 'codziennie' : `${g.times} ${plural(g.times, ['raz', 'razy', 'razy'])} dziennie`;
  return `${g.times} ${plural(g.times, ['raz', 'razy', 'razy'])} w tygodniu`;
}

export interface HabitSuggestion {
  name: string;
  emoji: string;
  goal: HabitGoal;
  unit?: string;
}

export const HABIT_SUGGESTIONS: HabitSuggestion[] = [
  { name: 'Woda', emoji: '💧', goal: { times: 6, per: 'day' }, unit: 'glass' },
  { name: 'Spacer', emoji: '🚶', goal: { times: 3, per: 'week' } },
  { name: 'Czytanie', emoji: '📖', goal: { times: 4, per: 'week' } },
  { name: 'Rozciąganie', emoji: '🧘', goal: { times: 3, per: 'week' } },
  { name: 'Chwila na powietrzu', emoji: '🌿', goal: { times: 1, per: 'day' } },
];
