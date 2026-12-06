import type { AppData, DateKind, DateStr, ImportantDate } from '../data/types';
import { daysBetween, parseDateStr, toDateStr } from '../lib/date';
import { plural } from '../lib/plural';

export const DATE_KINDS: { id: DateKind; label: string; emoji: string }[] = [
  { id: 'birthday', label: 'Urodziny', emoji: '🎂' },
  { id: 'nameday', label: 'Imieniny', emoji: '💐' },
  { id: 'anniversary', label: 'Rocznica', emoji: '💞' },
  { id: 'other', label: 'Inna data', emoji: '📌' },
];

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Data w danym roku (29 lutego w zwykłym roku → 28 lutego). */
function inYear(d: ImportantDate, year: number): DateStr {
  const day = d.month === 2 && d.day === 29 && !isLeap(year) ? 28 : d.day;
  return toDateStr(new Date(year, d.month - 1, day));
}

/** Najbliższe wystąpienie (dziś lub później). */
export function nextOccurrence(d: ImportantDate, today: DateStr): DateStr {
  const y = parseDateStr(today).getFullYear();
  const thisYear = inYear(d, y);
  return thisYear >= today ? thisYear : inYear(d, y + 1);
}

export const daysUntil = (d: ImportantDate, today: DateStr) => daysBetween(today, nextOccurrence(d, today));

export function whenLabel(days: number): string {
  if (days === 0) return 'dziś';
  if (days === 1) return 'jutro';
  return `za ${days} ${plural(days, ['dzień', 'dni', 'dni'])}`;
}

/** „kończy 35 lat”, „10. rocznica” – tylko gdy znany jest rok. */
export function yearsLabel(d: ImportantDate, today: DateStr): string | undefined {
  if (!d.year) return undefined;
  const n = parseDateStr(nextOccurrence(d, today)).getFullYear() - d.year;
  if (n <= 0) return undefined;
  if (d.kind === 'birthday') return `kończy ${n} ${plural(n, ['rok', 'lata', 'lat'])}`;
  if (d.kind === 'anniversary') return `${n}. rocznica`;
  return undefined;
}

export const sortedDates = (state: AppData, today: DateStr) =>
  [...(state.dates ?? [])].sort((a, b) => daysUntil(a, today) - daysUntil(b, today));

/** Daty, o których warto już przypomnieć (w okresie przypomnienia). */
export const upcomingDates = (state: AppData, today: DateStr) =>
  sortedDates(state, today).filter((d) => daysUntil(d, today) <= d.remindDays);

/** Urodziny i imieniny – pole „Pomysły na prezent”; rocznice i inne daty – „Szczegóły”. */
export const isGiftKind = (k: DateKind) => k === 'birthday' || k === 'nameday';
export const notesLabel = (k: DateKind) => (isGiftKind(k) ? 'Pomysły na prezent' : 'Opis, szczegóły');

export function kindInfo(k: DateKind) {
  return DATE_KINDS.find((x) => x.id === k)!;
}
