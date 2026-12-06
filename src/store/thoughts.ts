import type { AppData, DateStr, Thought } from '../data/types';
import { newId } from '../lib/id';

export function newThought(title: string): Thought {
  const at = new Date().toISOString();
  return { id: newId(), title: title.trim(), toCheck: [], options: [], status: 'open', createdAt: at, updatedAt: at };
}

export const openThoughts = (state: AppData) =>
  (state.thoughts ?? [])
    .filter((t) => t.status === 'open')
    .sort((a, b) => (a.revisitOn ?? '9999').localeCompare(b.revisitOn ?? '9999') || b.updatedAt.localeCompare(a.updatedAt));

/** Sprawy, do których przyszła pora wrócić. */
export const thoughtsDue = (state: AppData, today: DateStr) =>
  openThoughts(state).filter((t) => t.revisitOn && t.revisitOn <= today);

export const closedThoughts = (state: AppData) =>
  (state.thoughts ?? []).filter((t) => t.status !== 'open').sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
