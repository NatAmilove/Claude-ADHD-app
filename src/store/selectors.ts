import type { AppData, DateStr, Step, Task } from '../data/types';
import { taskAreas } from './areas';
import { MAX_PRIORITIES } from '../data/types';
import { addDays, daysBetween, toDateStr } from '../lib/date';

/** Otwarte = ani zrobione, ani świadomie odpuszczone. */
export const isOpen = (t: Task) => t.status !== 'done' && !t.droppedAt;

export const isSnoozed = (t: Task, today: DateStr) => !!t.snoozedUntil && t.snoozedUntil > today;

const byPlanOrder = (a: Task, b: Task) => (a.planOrder ?? 0) - (b.planOrder ?? 0);

/**
 * Niezrobione zadanie z wcześniejszego dnia przechodzi na kolejny dzień (aż do zrobienia albo odesłania do Skrzynki).
 * Liczone przy wyświetlaniu, bez zapisu – dzięki temu nie ma konfliktów między urządzeniami.
 */
export const isCarried = (t: Task, date: DateStr) => t.kind === 'task' && isOpen(t) && !!t.plannedFor && t.plannedFor < date;

/** Zadanie jest w planie dnia: zaplanowane na ten dzień albo przeniesione z poprzednich. */
export const isPlannedOn = (t: Task, date: DateStr) => t.kind === 'task' && !t.droppedAt && (t.plannedFor === date || isCarried(t, date));

/** Najpierw sprawy zaplanowane na ten dzień, potem przeniesione (od najstarszych), dalej w kolejności dodania. */
const byDayThenOrder = (date: DateStr) => (a: Task, b: Task) =>
  Number(a.plannedFor !== date) - Number(b.plannedFor !== date) || (a.plannedFor ?? '').localeCompare(b.plannedFor ?? '') || byPlanOrder(a, b);

/** Priorytety na dany dzień (maks. 3). Nadmiar przeniesionych priorytetów trafia do „jeśli starczy sił”. */
export function prioritiesFor(state: AppData, date: DateStr): Task[] {
  return state.tasks
    .filter((t) => isPlannedOn(t, date) && t.priority)
    .sort(byDayThenOrder(date))
    .slice(0, MAX_PRIORITIES);
}

/** Zadania w planie dnia, które nie są priorytetami („jeśli starczy sił”). */
export function extrasFor(state: AppData, date: DateStr): Task[] {
  const top = new Set(prioritiesFor(state, date).map((t) => t.id));
  return state.tasks.filter((t) => isPlannedOn(t, date) && !top.has(t.id)).sort(byDayThenOrder(date));
}

/** Wszystko, co w planie dnia (także zrobione – żeby było widać, co się udało). */
export function plannedFor(state: AppData, date: DateStr): Task[] {
  return [...prioritiesFor(state, date), ...extrasFor(state, date)];
}

/** Sprawy przeniesione z poprzednich dni. */
export const carriedTasks = (state: AppData, date: DateStr) => state.tasks.filter((t) => isCarried(t, date));

/** Pierwszy niezrobiony krok – „mój następny mały krok”. */
export function nextStep(t: Task): Step | undefined {
  return t.steps.find((s) => !s.done);
}

export function progress(t: Task): { done: number; total: number } {
  return { done: t.steps.filter((s) => s.done).length, total: t.steps.length };
}

/**
 * Zadanie, od którego najłatwiej teraz zacząć:
 * 1) ostatnio przerwane zadanie zaplanowane na dziś,
 * 2) pierwszy niezrobiony priorytet,
 * 3) pierwsze niezrobione zadanie „jeśli starczy sił”.
 */
export function suggestedTask(state: AppData, date: DateStr): Task | undefined {
  const today = plannedFor(state, date).filter(isOpen);
  const paused = today
    .filter((t) => t.pausedAt)
    .sort((a, b) => (b.pausedAt ?? '').localeCompare(a.pausedAt ?? ''))[0];
  return paused ?? today.find((t) => t.priority) ?? today[0];
}

/** Ostatnio przerwane zadanie spoza dzisiejszego planu – do kafelka „Wróć do zadania”. */
export function lastPaused(state: AppData, date: DateStr): Task | undefined {
  return state.tasks
    .filter((t) => isOpen(t) && t.pausedAt && !isPlannedOn(t, date) && t.kind === 'task')
    .sort((a, b) => (b.pausedAt ?? '').localeCompare(a.pausedAt ?? ''))[0];
}

/** Najbliższe terminy (od dziś do 7 dni). Przeszłych terminów nie wyciągamy na ekran Dzisiaj. */
export function upcomingDue(state: AppData, date: DateStr, days = 7, limit = 3): Task[] {
  const end = addDays(date, days);
  return state.tasks
    .filter((t) => isOpen(t) && t.due && t.due >= date && t.due <= end)
    .sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : 0))
    .slice(0, limit);
}

/**
 * Wersja minimum na dzień z małą ilością energii: tylko lekkie sprawy z dzisiejszego planu (maks. 3).
 * Gdy żadna nie jest oznaczona jako lekka – jedno sugerowane zadanie.
 */
export function minimumPlan(state: AppData, date: DateStr): Task[] {
  const open = plannedFor(state, date).filter(isOpen);
  const light = open.filter((t) => t.effort === 'low').slice(0, 3);
  if (light.length > 0) return light;
  const first = suggestedTask(state, date);
  return first ? [first] : [];
}

export interface InboxFilter {
  query: string;
  /** 'all' | 'projects' | 'notes' | 'done' | 'dropped' | `a:<id obszaru>` */
  category: InboxView;
  /** Z datą (termin) / bez daty. */
  dated?: 'all' | 'dated' | 'undated';
}

/** Skrzynka: wszystko otwarte, czego nie ma w dzisiejszym planie i co nie jest odłożone. */
export type InboxView = 'all' | 'projects' | 'notes' | 'done' | 'dropped' | `a:${string}`;
export const areaOfView = (v: InboxView) => (v.startsWith('a:') ? v.slice(2) : undefined);

export function inboxItems(state: AppData, today: DateStr, f: InboxFilter): Task[] {
  const area = areaOfView(f.category);
  const q = f.query.trim().toLowerCase();
  return state.tasks.filter((t) => {
    if (f.category === 'done') {
      if (t.status !== 'done') return false;
    } else if (f.category === 'dropped') {
      if (!t.droppedAt) return false;
    } else {
      if (f.dated === 'dated' && !t.due) return false;
      if (f.dated === 'undated' && t.due) return false;
      if (!isOpen(t)) return false;
      if (t.plannedFor && t.kind === 'task') return false; // w planie dnia (także przeniesione) albo zaplanowane na później
      if (t.projectId && (state.projects ?? []).some((p) => p.id === t.projectId)) return false; // etap – widać go w projekcie
      if (f.category === 'projects') return false;
      if (isSnoozed(t, today)) return false;
      if (f.category === 'notes' && t.kind !== 'note') return false;
      if (area && !taskAreas(t).includes(area)) return false;
    }
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      (t.description ?? '').toLowerCase().includes(q) ||
      t.steps.some((s) => s.text.toLowerCase().includes(q))
    );
  });
}

/** Zadania zaplanowane na kolejne dni (od jutra), w kolejności dat. */
export function scheduledItems(state: AppData, today: DateStr): Task[] {
  return state.tasks
    .filter((t) => isOpen(t) && t.kind === 'task' && !!t.plannedFor && t.plannedFor > today)
    .sort((a, b) => a.plannedFor!.localeCompare(b.plannedFor!) || byPlanOrder(a, b));
}

export function snoozedCount(state: AppData, today: DateStr): number {
  return state.tasks.filter((t) => isOpen(t) && isSnoozed(t, today)).length;
}

export function isDueSoon(t: Task, today: DateStr): boolean {
  return !!t.due && daysBetween(today, t.due) >= 0 && daysBetween(today, t.due) <= 2;
}

/** Dzień (lokalny), w którym zadanie zostało zrobione. Starsze zadania bez `doneAt` – według ostatniej zmiany. */
export function doneDate(t: Task): DateStr | undefined {
  if (t.status !== 'done') return undefined;
  return toDateStr(new Date(t.doneAt ?? t.updatedAt));
}

/** Lista ta-dam: co zostało zrobione danego dnia, najnowsze na górze. */
export function tadamFor(state: AppData, date: DateStr): Task[] {
  return state.tasks
    .filter((t) => t.kind === 'task' && doneDate(t) === date)
    .sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt));
}

export interface TadamExtra {
  id: string;
  title: string;
  mark: string;
  href: string;
}

/** Wpisy ta-dam z modułów: skończone pozycje kolekcji i domknięte sprawy „do przemyślenia”. */
export function tadamExtras(state: AppData, date: DateStr): TadamExtra[] {
  const out: TadamExtra[] = [];
  const colls = new Map((state.collections ?? []).map((c) => [c.id, c] as const));
  for (const i of state.items ?? []) {
    if (i.doneAt && toDateStr(new Date(i.doneAt)) === date) {
      const c = colls.get(i.collectionId);
      out.push({ id: i.id, title: i.title, mark: c?.emoji ?? '✓', href: `#/collections/${i.collectionId}` });
    }
  }
  for (const w of state.wishes ?? []) {
    if (w.status === 'skipped' && w.closedAt && toDateStr(new Date(w.closedAt)) === date) {
      out.push({ id: w.id, title: `Odpuszczony zakup: ${w.title}`, mark: '🛍️', href: '#/wishlist' });
    }
  }
  const grat = (state.gratitude ?? []).filter((g) => g.date === date);
  if (grat.length > 0) {
    out.push({ id: `grat-${date}`, title: `Wdzięczność: ${grat.map((g) => g.text).join(', ')}`, mark: '🙏', href: '#/gratitude' });
  }
  for (const t of state.tasks) {
    if (t.droppedAt && toDateStr(new Date(t.droppedAt)) === date) {
      out.push({ id: `drop-${t.id}`, title: `Świadomie odpuszczone: ${t.title}`, mark: '↷', href: `#/task/${t.id}` });
    }
  }
  for (const e of state.events ?? []) {
    for (const m of e.marks ?? []) {
      if (m.s === 'done' && toDateStr(new Date(m.at)) === date) out.push({ id: `cal-${e.id}-${m.d}`, title: e.title, mark: '🔁', href: '#/dates' });
    }
  }
  for (const t of state.thoughts ?? []) {
    if (t.status !== 'open' && t.closedAt && toDateStr(new Date(t.closedAt)) === date) {
      out.push({ id: t.id, title: t.status === 'decided' ? `Decyzja: ${t.title}` : `Odpuszczone: ${t.title}`, mark: '💭', href: `#/think/${t.id}` });
    }
  }
  return out;
}
