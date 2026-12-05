import type { DateStr } from '../data/types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateStr(d: Date): DateStr {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayStr(now: Date = new Date()): DateStr {
  return toDateStr(now);
}

export function parseDateStr(s: DateStr): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: DateStr, days: number): DateStr {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

/** Liczba dni od `from` do `to` (może być ujemna). */
export function daysBetween(from: DateStr, to: DateStr): number {
  const ms = parseDateStr(to).getTime() - parseDateStr(from).getTime();
  return Math.round(ms / 86_400_000);
}

export function formatLongDate(s: DateStr): string {
  return parseDateStr(s).toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/** Przyjazny, neutralny opis terminu – bez „po terminie!” i bez czerwieni. */
export function formatDue(due: DateStr, today: DateStr): string {
  const diff = daysBetween(today, due);
  if (diff === 0) return 'dziś';
  if (diff === 1) return 'jutro';
  if (diff === -1) return 'termin był wczoraj';
  if (diff < -1) return `termin był ${parseDateStr(due).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}`;
  if (diff < 7) return parseDateStr(due).toLocaleDateString('pl-PL', { weekday: 'long' });
  return parseDateStr(due).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
}
