import type { AppData, DateStr, GratitudeEntry } from '../data/types';
import { newId } from '../lib/id';

export function newGratitude(date: DateStr, text: string): GratitudeEntry {
  const at = new Date().toISOString();
  return { id: newId(), date, text: text.trim(), createdAt: at, updatedAt: at };
}

export const gratitudeOn = (state: AppData, date: DateStr) =>
  (state.gratitude ?? []).filter((g) => g.date === date).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

/** Dni z wpisami, od najnowszych. */
export function gratitudeDays(state: AppData): DateStr[] {
  return [...new Set((state.gratitude ?? []).map((g) => g.date))].sort().reverse();
}

/** Jedno wspomnienie z wcześniejszych dni – zmienia się codziennie, ale nie przy każdym odświeżeniu. */
export function gratitudeMemory(state: AppData, today: DateStr): GratitudeEntry | undefined {
  const past = (state.gratitude ?? []).filter((g) => g.date < today).sort((a, b) => a.id.localeCompare(b.id));
  if (past.length === 0) return undefined;
  const seed = [...today].reduce((n, c) => n + c.charCodeAt(0), 0);
  return past[seed % past.length];
}

export const GRATITUDE_PROMPTS = ['osobę', 'coś małego', 'coś, co mi dziś wyszło', 'moje ciało', 'miejsce', 'chwilę spokoju'];
