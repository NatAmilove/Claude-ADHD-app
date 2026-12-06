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

export function goalLabel(g: HabitGoal): string {
  if (g.per === 'day') return g.times === 1 ? 'codziennie' : `${g.times} ${plural(g.times, ['raz', 'razy', 'razy'])} dziennie`;
  return `${g.times} ${plural(g.times, ['raz', 'razy', 'razy'])} w tygodniu`;
}

export interface HabitSuggestion {
  name: string;
  emoji: string;
  goal: HabitGoal;
}

export const HABIT_SUGGESTIONS: HabitSuggestion[] = [
  { name: 'Woda', emoji: '💧', goal: { times: 6, per: 'day' } },
  { name: 'Spacer', emoji: '🚶', goal: { times: 3, per: 'week' } },
  { name: 'Czytanie', emoji: '📖', goal: { times: 4, per: 'week' } },
  { name: 'Rozciąganie', emoji: '🧘', goal: { times: 3, per: 'week' } },
  { name: 'Chwila na powietrzu', emoji: '🌿', goal: { times: 1, per: 'day' } },
];
