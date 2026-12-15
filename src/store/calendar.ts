import type { AppData, CalEntry, DateKind, DateStr, ImportantDate, Recurrence, Task } from '../data/types';
import { addDays, daysBetween, parseDateStr, toDateStr } from '../lib/date';
import { plural } from '../lib/plural';
import { isOpen } from './selectors';
import { daysUntil, kindInfo, nextOccurrence, upcomingDates, yearsLabel } from './dates';
import { moduleOn } from '../data/modules';

// Kalendarz: wydarzenia, sprawy cykliczne, ważne daty i sprawy z datą – liczone przy wyświetlaniu, bez kopiowania.

/** 0 = poniedziałek … 6 = niedziela. */
export const weekday = (d: DateStr) => (parseDateStr(d).getDay() + 6) % 7;
const daysInMonth = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();

/** Czy wpis ma odsłonę w danym dniu. */
export function occursOn(e: CalEntry, date: DateStr): boolean {
  if (date < e.date) return false;
  if (e.endedOn && date >= e.endedOn) return false;
  const r = e.repeat;
  if (!r) return date === e.date;
  if (r.until && date > r.until) return false;
  const n = Math.max(1, r.interval || 1);
  const start = parseDateStr(e.date);
  const d = parseDateStr(date);
  switch (r.freq) {
    case 'day':
      return daysBetween(e.date, date) % n === 0;
    case 'week': {
      const days = r.byDay && r.byDay.length > 0 ? r.byDay : [weekday(e.date)];
      if (!days.includes(weekday(date))) return false;
      const weeks = Math.floor(daysBetween(addDays(e.date, -weekday(e.date)), addDays(date, -weekday(date))) / 7);
      return weeks % n === 0;
    }
    case 'month': {
      const months = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth();
      if (months % n !== 0) return false;
      const dim = daysInMonth(d.getFullYear(), d.getMonth());
      const want = r.monthDay === -1 ? dim : Math.min(r.monthDay ?? start.getDate(), dim);
      return d.getDate() === want;
    }
    case 'year': {
      if ((d.getFullYear() - start.getFullYear()) % n !== 0) return false;
      if (d.getMonth() !== start.getMonth()) return false;
      const want = Math.min(start.getDate(), daysInMonth(d.getFullYear(), d.getMonth()));
      return d.getDate() === want;
    }
  }
}

/** Następna odsłona od danego dnia (włącznie), najdalej rok do przodu. */
export function nextOn(e: CalEntry, from: DateStr): DateStr | undefined {
  let d = from < e.date ? e.date : from;
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) if (occursOn(e, d)) return d;
  return undefined;
}

const mark = (e: CalEntry, d: DateStr) => e.marks?.find((m) => m.d === d);
const lastHandled = (e: CalEntry) => (e.marks ?? []).reduce<DateStr | undefined>((max, m) => (!max || m.d > max ? m.d : max), undefined);

export interface Pending {
  entry: CalEntry;
  /** Odsłona, której dotyczy (najnowsza niezałatwiona). */
  date: DateStr;
  /** Od kiedy czeka (pierwsza niezałatwiona odsłona). */
  since: DateStr;
}

/**
 * Sprawa cykliczna do zrobienia dziś. „Czeka, aż zrobię”: najnowsza niezałatwiona odsłona przechodzi dalej
 * (starsze się nie piętrzą). „Wraca w następnym terminie”: tylko odsłona z dzisiaj.
 */
export function pendingRoutine(e: CalEntry, today: DateStr): Pending | undefined {
  if (e.type !== 'routine') return undefined;
  if (e.ifMissed === 'next') return occursOn(e, today) && !mark(e, today) ? { entry: e, date: today, since: today } : undefined;
  const handled = lastHandled(e);
  let latest: DateStr | undefined;
  let since: DateStr | undefined;
  let d = today;
  // Nie liczymy odsłon sprzed dodania wpisu – nic nie „czeka” z czasów, gdy go jeszcze nie było.
  const added = e.createdAt ? e.createdAt.slice(0, 10) : e.date;
  const floor = added > e.date ? added : e.date;
  for (let i = 0; i < 400 && d >= floor && (!handled || d > handled); i++, d = addDays(d, -1)) {
    if (occursOn(e, d)) {
      latest ??= d;
      since = d;
    }
  }
  return latest ? { entry: e, date: latest, since: since! } : undefined;
}

export const routinesToday = (state: AppData, today: DateStr): Pending[] =>
  calOn(state)
    ? (state.events ?? [])
        .map((e) => pendingRoutine(e, today))
        .filter((p): p is Pending => !!p)
        .sort((a, b) => (a.entry.time ?? '99').localeCompare(b.entry.time ?? '99') || a.since.localeCompare(b.since))
    : [];

/** Sprawy cykliczne zrobione dziś (żeby było widać, co się udało). */
export const routinesDoneOn = (state: AppData, date: DateStr) =>
  (state.events ?? []).filter((e) => e.type === 'routine' && e.marks?.some((m) => m.d === date && m.s === 'done'));

export const calOn = (state: AppData) => moduleOn(state, 'dates');

/** Zapis odsłony: zrobione / odpuszczone ten raz / cofnięcie. Trzymamy najwyżej 120 ostatnich wpisów. */
export function withMark(e: CalEntry, d: DateStr, s: 'done' | 'skip' | null): CalEntry {
  const rest = (e.marks ?? []).filter((m) => m.d !== d);
  const marks = s ? [...rest, { d, s, at: new Date().toISOString() }] : rest;
  return { ...e, marks: marks.sort((a, b) => a.d.localeCompare(b.d)).slice(-120) };
}

// ---------- Elementy dnia ----------

export type DayItemKind = 'event' | 'date' | 'due' | 'planned' | 'routine';
export interface DayItem {
  key: string;
  kind: DayItemKind;
  title: string;
  meta: string;
  time?: string;
  endTime?: string;
  allDay?: boolean;
  done?: boolean;
  entry?: CalEntry;
  task?: Task;
  date?: ImportantDate;
}

export const KIND_LABEL: Record<DayItemKind, string> = {
  event: 'Wydarzenie',
  date: 'Ważna data',
  due: 'Termin',
  planned: 'Zaplanowane',
  routine: 'Cykliczne',
};

const LABEL: Record<NonNullable<CalEntry['label']>, string> = { work: 'Praca', personal: 'Osobiste' };

const inYear = (d: ImportantDate, y: number) => {
  const day = Math.min(d.day, daysInMonth(y, d.month - 1));
  return toDateStr(new Date(y, d.month - 1, day));
};

/** „16:00–16:45” albo samo „16:00”. */
export const timeRange = (a?: string, b?: string) => (a ? (b ? `${a}–${b}` : a) : undefined);
export const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const fromMin = (m: number) => {
  const c = Math.max(0, Math.min(24 * 60 - 1, m));
  return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
};
export const addMinutes = (t: string, m: number) => fromMin(toMin(t) + m);
/** Ile trwa blok na osi dnia (minuty): koniec wydarzenia, szacunek zadania albo domyślnie. */
export const blockLength = (i: DayItem) => (i.time && i.endTime && toMin(i.endTime) > toMin(i.time) ? toMin(i.endTime) - toMin(i.time) : i.kind === 'event' ? 60 : 30);
/** Czas w minutach po ludzku: „45 min”, „1 h 20 min”. */
export const minutesLabel = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

/** Wszystko, co przypada na dany dzień. */
export function dayItems(state: AppData, date: DateStr, today: DateStr): DayItem[] {
  const out: DayItem[] = [];
  const y = parseDateStr(date).getFullYear();
  for (const d of state.dates ?? []) {
    if (inYear(d, y) === date) {
      const yl = yearsLabel(d, date);
      out.push({ key: `d${d.id}`, kind: 'date', title: d.title, meta: [kindInfo(d.kind).label, yl].filter(Boolean).join(' · '), date: d });
    }
  }
  for (const e of state.events ?? []) {
    if (!occursOn(e, date)) continue;
    const m = mark(e, date);
    out.push({
      key: `e${e.id}`,
      kind: e.type === 'event' ? 'event' : 'routine',
      title: e.title,
      time: e.allDay ? undefined : e.time,
      endTime: e.allDay ? undefined : e.endTime,
      allDay: e.allDay,
      meta: [e.allDay ? 'cały dzień' : timeRange(e.time, e.endTime), e.location, e.repeat ? repeatLabel(e.repeat, e.date) : undefined, e.type === 'routine' ? (e.ifMissed === 'next' ? 'wraca w następnym terminie' : 'czeka, aż zrobię') : undefined, m?.s === 'done' ? 'zrobione' : m?.s === 'skip' ? 'odpuszczone ten raz' : undefined, e.label ? LABEL[e.label] : undefined]
        .filter(Boolean)
        .join(' · '),
      done: !!m,
      entry: e,
    });
  }
  for (const t of state.tasks) {
    if (t.kind !== 'task' || t.droppedAt) continue;
    if (t.due === date) out.push({ key: `t${t.id}`, kind: 'due', title: t.title, meta: t.status === 'done' ? 'zrobione' : 'termin', done: t.status === 'done', task: t });
    else if (t.plannedFor === date && (isOpen(t) || date < today)) {
      const time = t.plannedTime;
      const meta = [time && timeRange(time, addMinutes(time, t.estimateMin ?? 30)), t.status === 'done' ? 'zrobione' : time ? undefined : 'zaplanowane na ten dzień', t.estimateMin ? `ok. ${t.estimateMin} min` : undefined];
      out.push({ key: `p${t.id}`, kind: 'planned', title: t.title, time, endTime: time ? addMinutes(time, t.estimateMin ?? 30) : undefined, meta: meta.filter(Boolean).join(' · '), done: t.status === 'done', task: t });
    }
  }
  const order: Record<DayItemKind, number> = { date: 0, event: 1, routine: 2, due: 3, planned: 4 };
  return out.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || order[a.kind] - order[b.kind]);
}

/** Najbliższe dni z wpisami (od jutra albo od dziś), do listy „Najbliższe”. */
export function upcomingItems(state: AppData, today: DateStr, days = 14, limit = 8): { date: DateStr; item: DayItem }[] {
  const out: { date: DateStr; item: DayItem }[] = [];
  for (let i = 0; i <= days && out.length < limit; i++) {
    const d = addDays(today, i);
    for (const item of dayItems(state, d, today)) if (!item.done) out.push({ date: d, item });
  }
  return out.slice(0, limit);
}

/** Wydarzenia na najbliższe dni – do „Na horyzoncie” na ekranie Dzisiaj. */
export function upcomingEvents(state: AppData, today: DateStr, days = 7): { date: DateStr; entry: CalEntry }[] {
  if (!calOn(state)) return [];
  const out: { date: DateStr; entry: CalEntry }[] = [];
  for (const e of state.events ?? []) {
    if (e.type !== 'event') continue;
    const d = nextOn(e, today);
    if (d && daysBetween(today, d) <= days) out.push({ date: d, entry: e });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.entry.time ?? '').localeCompare(b.entry.time ?? ''));
}

// ---------- Opisy ----------

const WD_SHORT = ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'];
const WD_EVERY = ['poniedziałek', 'wtorek', 'środę', 'czwartek', 'piątek', 'sobotę', 'niedzielę'];

export function repeatLabel(r: Recurrence, start: DateStr): string {
  const n = Math.max(1, r.interval || 1);
  const s = parseDateStr(start);
  let base: string;
  switch (r.freq) {
    case 'day':
      base = n === 1 ? 'codziennie' : `co ${n} ${plural(n, ['dzień', 'dni', 'dni'])}`;
      break;
    case 'week': {
      const days = (r.byDay && r.byDay.length ? r.byDay : [weekday(start)]).slice().sort();
      const list = days.length === 1 ? `w ${WD_EVERY[days[0]]}` : days.map((d) => WD_SHORT[d]).join(', ');
      base = `${n === 1 ? 'co tydzień' : `co ${n} tygodnie`} ${list}`;
      break;
    }
    case 'month':
      base = `${n === 1 ? 'co miesiąc' : `co ${n} ${plural(n, ['miesiąc', 'miesiące', 'miesięcy'])}`}, ${r.monthDay === -1 ? 'ostatniego dnia' : `${r.monthDay ?? s.getDate()}. dnia`}`;
      break;
    case 'year':
      base = n === 1 ? 'co roku' : `co ${n} lata`;
      break;
  }
  return r.until ? `${base}, do ${shortDate(r.until)}` : base;
}

export const shortDate = (d: DateStr) => parseDateStr(d).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });

export function sinceLabel(since: DateStr, today: DateStr): string | undefined {
  const n = daysBetween(since, today);
  if (n <= 0) return undefined;
  if (n === 1) return 'z wczoraj';
  return `z ${shortDate(since)}`;
}

// ---------- „Co z tym?” ----------

export const ASK_AFTER_DAYS = 3;

export type AskReason = 'carried' | 'overdue';
export interface AskTask {
  task: Task;
  reason: AskReason;
  days: number;
}

/** Zadania, przy których pytamy „Co z tym?”: przechodzą od 3 dni albo minął ich termin. „Nadal aktualne” wycisza pytanie na 3 dni. */
export function askTasks(state: AppData, today: DateStr): AskTask[] {
  const out: AskTask[] = [];
  for (const t of state.tasks) {
    if (t.kind !== 'task' || !isOpen(t)) continue;
    if (t.askedOn && daysBetween(t.askedOn, today) < ASK_AFTER_DAYS) continue;
    if (t.due && t.due < today) out.push({ task: t, reason: 'overdue', days: daysBetween(t.due, today) });
    else if (t.plannedFor && daysBetween(t.plannedFor, today) >= ASK_AFTER_DAYS) out.push({ task: t, reason: 'carried', days: daysBetween(t.plannedFor, today) });
  }
  return out.sort((a, b) => b.days - a.days);
}

/** Sprawa cykliczna, która czeka od wcześniejszego dnia – tu też pytamy (chyba że wyciszone). */
export const routineAsks = (state: AppData, today: DateStr) => routinesToday(state, today).filter((p) => p.since < today);

// ---------- Szybkie dodawanie ----------

const MONTHS: Record<string, number> = {
  sty: 1, lut: 2, mar: 3, kwi: 4, maj: 5, cze: 6, lip: 7, sie: 8, wrz: 9, paź: 10, paz: 10, lis: 11, gru: 12,
};
const WEEKDAYS: [RegExp, number][] = [
  [/^(pn|pon|poniedziałek|poniedzialek|poniedziałki)$/, 0],
  [/^(wt|wto|wtorek|wtorki)$/, 1],
  [/^(śr|sr|śro|środa|środę|sroda|srode|środy)$/, 2],
  [/^(czw|cz|czwartek|czwartki)$/, 3],
  [/^(pt|pią|pia|piątek|piatek|piątki)$/, 4],
  [/^(sb|sob|sobota|sobotę|sobote|soboty)$/, 5],
  [/^(nd|ndz|niedz|niedziela|niedzielę|niedziele|niedziele)$/, 6],
];
const wdOf = (w: string) => WEEKDAYS.find(([re]) => re.test(w))?.[1];

export type QuickKind = 'event' | 'routine' | 'date' | 'task';
export interface QuickParse {
  kind: QuickKind;
  title: string;
  date?: DateStr;
  time?: string;
  endTime?: string;
  repeat?: Recurrence;
  dateKind?: DateKind;
  label?: CalEntry['label'];
  /** Rok podany wprost (np. urodziny z rokiem). */
  year?: number;
}

const EVENT_WORDS = /(?<!\p{L})(spotkani|szkoleni|webinar|wizyt|dentyst|lekarz|ortodont|stomatolog|fryzjer|kosmetyczk|manicure|badani|rezonans|usg|terapi|terapeut|psycholog|psychiatr|fizjoterap|rehabilitac|weterynarz|kurs|koncert|wyjazd|urlop|zebrani|konferencj|warsztat|kino|teatr|mecz|rozmow)\p{L}*/iu;

/** Rozpoznaje datę, godzinę, powtarzanie i rodzaj wpisu z jednej linijki. Zawsze pokazujemy podgląd przed zapisem. */
/**
 * `day` – dzień zaznaczony w kalendarzu: na niego trafia wpis bez daty w tekście.
 * Zadanie bez daty trafia na niego tylko wtedy, gdy to nie dziś (inaczej zostaje w Skrzynce bez dnia).
 * „dziś”, „jutro”, „w piątek” dalej liczą się od prawdziwego dzisiaj.
 */
export function parseCalendarQuick(text: string, today: DateStr, day: DateStr = today): QuickParse {
  let rest = ` ${text.trim()} `;
  const take = (re: RegExp) => {
    const m = rest.match(re);
    if (m) rest = rest.replace(m[0], ' ');
    return m;
  };
  const peek = (re: RegExp) => rest.match(re);
  const q: QuickParse = { kind: 'task', title: '' };

  if (take(/\s#?(praca|służbowe|sluzbowe)\b/i)) q.label = 'work';
  else if (take(/\s#?(osobiste|prywatne)\b/i)) q.label = 'personal';

  // Powtarzanie
  let m: RegExpMatchArray | null;
  if ((m = take(/\s(\d{1,2})\.?\s*(?:dnia\s+)?(?:każdego\s+miesiąca|co\s+miesiąc)\b/i))) q.repeat = { freq: 'month', interval: 1, monthDay: Math.min(31, +m[1]) };
  else if (take(/\s(?:ostatniego\s+dnia\s+(?:każdego\s+)?miesiąca|co\s+miesiąc\s+ostatniego\s+dnia)\b/i)) q.repeat = { freq: 'month', interval: 1, monthDay: -1 };
  else if (take(/\s(codziennie|co\s+dzień|każdego\s+dnia)\b/i)) q.repeat = { freq: 'day', interval: 1 };
  else if ((m = take(/\sco\s+(\d+)\s+(dni|dzień)\b/i))) q.repeat = { freq: 'day', interval: Math.max(1, +m[1]) };
  else if ((m = take(/\sco\s+(\d+)\s+tygodni[e]?\b/i))) q.repeat = { freq: 'week', interval: Math.max(1, +m[1]) };
  else if ((m = peek(/\s(?:co|w\s+każdy|w\s+każdą|każdy|każdą)\s+(\p{L}+)(?=\s)/iu)) && wdOf(m[1].toLowerCase()) !== undefined) {
    take(/\s(?:co|w\s+każdy|w\s+każdą|każdy|każdą)\s+(\p{L}+)(?=\s)/iu);
    const wd = wdOf(m[1].toLowerCase())!;
    q.repeat = { freq: 'week', interval: 1, byDay: [wd] };
    q.date = addDays(today, (wd - weekday(today) + 7) % 7);
  } else {
    if (take(/\s(co\s+tydzień|co\s+tydzien|raz\s+w\s+tygodniu)\b/i)) q.repeat = { freq: 'week', interval: 1 };
    else if (take(/\s(co\s+miesiąc|co\s+miesiac|raz\s+w\s+miesiącu)\b/i)) q.repeat = { freq: 'month', interval: 1 };
    else if (take(/\s(co\s+rok|co\s+roku|raz\s+w\s+roku)\b/i)) q.repeat = { freq: 'year', interval: 1 };
  }

  // Godzina: najpierw zakres „16–16:45”, „od 9 do 10:30”
  const RANGE = /\s(?:od\s+|o\s+|godz\.?\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|—|do)\s*(\d{1,2})(?:[:.](\d{2}))?(?=\s)/i;
  const rng = peek(RANGE);
  if (rng && +rng[1] < 24 && +rng[3] < 24 && +(rng[2] ?? 0) < 60 && +(rng[4] ?? 0) < 60 && (rng[2] || rng[4] || /^\s(od|o|godz)/i.test(rng[0]))) {
    take(RANGE);
    q.time = `${rng[1].padStart(2, '0')}:${rng[2] ?? '00'}`;
    q.endTime = `${rng[3].padStart(2, '0')}:${rng[4] ?? '00'}`;
    if (q.endTime <= q.time) q.endTime = undefined;
  }
  if (q.time) {
    /* zakres już rozpoznany */
  } else if (((m = take(/\s(?:o|godz\.?)\s*(\d{1,2})[:.](\d{2})\b/i)) || (m = take(/\s(\d{1,2}):(\d{2})\b/))) && +m[1] < 24 && +m[2] < 60) q.time = `${m[1].padStart(2, '0')}:${m[2]}`;
  else if ((m = take(/\so\s+(\d{1,2})\b/i)) && +m[1] < 24) q.time = `${m[1].padStart(2, '0')}:00`;

  // Data
  const ty = parseDateStr(today).getFullYear();
  const future = (mo: number, d: number, y?: number) => {
    const dim = daysInMonth(y ?? ty, mo - 1);
    let s = toDateStr(new Date(y ?? ty, mo - 1, Math.min(d, dim)));
    if (!y && s < today) s = toDateStr(new Date(ty + 1, mo - 1, Math.min(d, daysInMonth(ty + 1, mo - 1))));
    return s;
  };
  if (!q.date) {
    if ((m = take(/\s(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b/)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) {
      const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : undefined;
      q.date = future(+m[2], +m[1], y);
      if (y) q.year = y;
    } else if ((m = take(/\s(\d{1,2})\s+(sty|lut|mar|kwi|maj|cze|lip|sie|wrz|paź|paz|lis|gru)\p{L}*\.?(?:\s+(\d{4}))?/iu))) {
      q.date = future(MONTHS[m[2].toLowerCase()], +m[1], m[3] ? +m[3] : undefined);
    } else if (take(/\s(dziś|dzis|dzisiaj)(?=\s)/i)) q.date = today;
    else if (take(/\s(jutro)\b/i)) q.date = addDays(today, 1);
    else if (take(/\s(pojutrze)\b/i)) q.date = addDays(today, 2);
    else {
      for (const w of rest.matchAll(/\s(?:(?:w|we)\s+)?(\p{L}{2,12})\.?(?=\s)/gu)) {
        const wd = wdOf(w[1].toLowerCase());
        if (wd === undefined) continue;
        rest = rest.replace(w[0], ' ');
        q.date = addDays(today, (wd - weekday(today) + 7) % 7 || 7);
        break;
      }
    }
  }

  // Rodzaj
  const dk = rest.match(/\s(urodziny|imieniny|rocznica|rocznicę)\b/i);
  if (dk && q.date) {
    q.kind = 'date';
    const w = dk[1].toLowerCase();
    q.dateKind = w === 'urodziny' ? 'birthday' : w === 'imieniny' ? 'nameday' : 'anniversary';
  } else if (q.repeat && q.repeat.freq === 'year' && q.date && !q.time && !EVENT_WORDS.test(rest)) {
    q.kind = 'date';
    q.dateKind = 'other';
  } else if (q.repeat) q.kind = EVENT_WORDS.test(rest) ? 'event' : 'routine';
  // „Zadzwonić do mamy o 12” – czynność do zrobienia z godziną to zadanie z zarezerwowanym czasem.
  else if (q.time && !EVENT_WORDS.test(rest) && /^\s*\p{L}+(ć|c)(?=\s)/u.test(rest)) q.kind = 'task';
  else if (q.time || EVENT_WORDS.test(rest)) q.kind = 'event';
  else q.kind = 'task';
  if (q.repeat && !q.date) q.date = firstFrom(q.repeat, day);
  if (!q.date && (q.kind !== 'task' || day !== today)) q.date = day;

  q.title = rest.replace(/\s+/g, ' ').trim().replace(/^[-–,:]\s*/, '');
  return q;
}

/** Pierwszy dzień powtarzania od dziś (np. „10. co miesiąc” → najbliższy 10.). */
function firstFrom(r: Recurrence, today: DateStr): DateStr {
  const probe: CalEntry = { id: '', title: '', type: 'routine', date: today, repeat: r, createdAt: '', updatedAt: '' };
  if (r.freq === 'month' && r.monthDay) {
    const t = parseDateStr(today);
    probe.date = toDateStr(new Date(t.getFullYear(), t.getMonth(), 1));
    probe.repeat = { ...r };
  }
  return nextOn(probe, today) ?? today;
}

export const QUICK_KIND_LABEL: Record<QuickKind, string> = {
  event: 'Wydarzenie',
  routine: 'Sprawa cykliczna',
  date: 'Ważna data',
  task: 'Zadanie z datą',
};

export { daysUntil, nextOccurrence, upcomingDates };
