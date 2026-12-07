import type { AppData, DateStr, PrayerIntention } from '../data/types';
import { toDateStr } from '../lib/date';
import { newId } from '../lib/id';

export function newPrayer(text: string, person?: string): PrayerIntention {
  const at = new Date().toISOString();
  return { id: newId(), text: text.trim(), person: person?.trim() || undefined, status: 'open', addedOn: toDateStr(new Date()), createdAt: at, updatedAt: at };
}

export const openPrayers = (state: AppData) =>
  (state.prayers ?? []).filter((p) => p.status === 'open').sort((a, b) => addedOn(a).localeCompare(addedOn(b)));

export const answeredPrayers = (state: AppData) =>
  (state.prayers ?? []).filter((p) => p.status === 'answered').sort((a, b) => (answeredOn(b) ?? '').localeCompare(answeredOn(a) ?? ''));

/** Data dodania (starsze wpisy: z chwili utworzenia). */
export const addedOn = (p: PrayerIntention): DateStr => p.addedOn ?? toDateStr(new Date(p.createdAt));
export const answeredOn = (p: PrayerIntention): DateStr | undefined => p.answeredOn ?? (p.answeredAt ? toDateStr(new Date(p.answeredAt)) : undefined);
