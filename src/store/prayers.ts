import type { AppData, DateStr, PrayerIntention, PrayerUpdate } from '../data/types';
import { toDateStr } from '../lib/date';
import { newId } from '../lib/id';

export function newPrayer(text: string, person?: string, added?: DateStr): PrayerIntention {
  const at = new Date().toISOString();
  return { id: newId(), text: text.trim(), person: person?.trim() || undefined, status: 'open', addedOn: added || toDateStr(new Date()), createdAt: at, updatedAt: at };
}

export const openPrayers = (state: AppData) =>
  (state.prayers ?? []).filter((p) => p.status === 'open').sort((a, b) => addedOn(a).localeCompare(addedOn(b)));

export const answeredPrayers = (state: AppData) =>
  (state.prayers ?? []).filter((p) => p.status === 'answered').sort((a, b) => (answeredOn(b) ?? '').localeCompare(answeredOn(a) ?? ''));

/** Historia modlitw: wysłuchane i zamknięte tematy, najnowsze na górze. */
export const historyPrayers = (state: AppData, filter: 'all' | 'answered' | 'closed' = 'all') =>
  (state.prayers ?? [])
    .filter((p) => p.status !== 'open' && (filter === 'all' || p.status === filter))
    .sort((a, b) => (answeredOn(b) ?? '').localeCompare(answeredOn(a) ?? ''));

/** Aktualizacje od najnowszej. */
export const prayerUpdates = (p: PrayerIntention): PrayerUpdate[] => [...(p.updates ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

export function withUpdate(p: PrayerIntention, text: string, date: DateStr): PrayerIntention {
  return { ...p, updates: [...(p.updates ?? []), { id: newId(), date, text: text.trim().slice(0, 1000) }] };
}

/** Data dodania (starsze wpisy: z chwili utworzenia). */
export const addedOn = (p: PrayerIntention): DateStr => p.addedOn ?? toDateStr(new Date(p.createdAt));
export const answeredOn = (p: PrayerIntention): DateStr | undefined => p.answeredOn ?? (p.answeredAt ? toDateStr(new Date(p.answeredAt)) : undefined);
