import type { AppData, PrayerIntention } from '../data/types';
import { newId } from '../lib/id';

export function newPrayer(text: string, person?: string): PrayerIntention {
  const at = new Date().toISOString();
  return { id: newId(), text: text.trim(), person: person?.trim() || undefined, status: 'open', createdAt: at, updatedAt: at };
}

export const openPrayers = (state: AppData) =>
  (state.prayers ?? []).filter((p) => p.status === 'open').sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export const answeredPrayers = (state: AppData) =>
  (state.prayers ?? []).filter((p) => p.status === 'answered').sort((a, b) => (b.answeredAt ?? '').localeCompare(a.answeredAt ?? ''));
