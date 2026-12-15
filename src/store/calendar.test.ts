import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import type { AppData, CalEntry, Task } from '../data/types';
import { collectChanges, emptySynced, splitRemote } from '../sync/changes';
import { askTasks, nextOn, occursOn, parseCalendarQuick, pendingRoutine, withMark } from './calendar';
import { mergeRemote, reducer } from './reducer';
import { isOpen } from './selectors';

const T = '2026-12-08'; // wtorek
const now = '2026-12-08T10:00:00.000Z';
const entry = (p: Partial<CalEntry>): CalEntry => ({ id: 'e', title: 'X', type: 'routine', date: '2026-12-01', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: now, ...p });
const task = (p: Partial<Task>): Task => ({ id: 't', title: 'Zad', kind: 'task', status: 'open', createdAt: now, updatedAt: now, ...p }) as Task;

describe('Powtarzanie', () => {
  it('co dzień, co 2 dni, co tydzień w wybrane dni', () => {
    expect(occursOn(entry({ repeat: { freq: 'day', interval: 1 } }), T)).toBe(true);
    expect(occursOn(entry({ repeat: { freq: 'day', interval: 2 } }), '2026-12-03')).toBe(true);
    expect(occursOn(entry({ repeat: { freq: 'day', interval: 2 } }), '2026-12-04')).toBe(false);
    const wk = entry({ repeat: { freq: 'week', interval: 1, byDay: [0, 3] } }); // pon, czw
    expect(occursOn(wk, '2026-12-07')).toBe(true);
    expect(occursOn(wk, T)).toBe(false);
    expect(nextOn(wk, T)).toBe('2026-12-10');
  });
  it('co miesiąc (10. dnia, ostatni dzień) i co rok', () => {
    expect(occursOn(entry({ date: '2026-01-10', repeat: { freq: 'month', interval: 1, monthDay: 10 } }), '2026-12-10')).toBe(true);
    const last = entry({ date: '2026-01-31', repeat: { freq: 'month', interval: 1, monthDay: -1 } });
    expect(occursOn(last, '2027-02-28')).toBe(true);
    expect(occursOn(last, '2027-02-27')).toBe(false);
    expect(occursOn(entry({ date: '2020-12-24', repeat: { freq: 'year', interval: 1 } }), '2026-12-24')).toBe(true);
  });
  it('przed startem, po „do kiedy” i po zakończeniu – nic', () => {
    const e = entry({ repeat: { freq: 'day', interval: 1, until: '2026-12-05' } });
    expect(occursOn(e, '2026-11-30')).toBe(false);
    expect(occursOn(e, '2026-12-06')).toBe(false);
    expect(occursOn(entry({ repeat: { freq: 'day', interval: 1 }, endedOn: '2026-12-05' }), T)).toBe(false);
  });
});

describe('Sprawy cykliczne, które czekają', () => {
  const wk = entry({ repeat: { freq: 'week', interval: 1, byDay: [3] } }); // czwartki: 3.12, 10.12
  it('„Czeka, aż zrobię”: przechodzi dalej, bez piętrzenia', () => {
    const p = pendingRoutine(wk, T);
    expect(p?.date).toBe('2026-12-03');
    expect(pendingRoutine(withMark(wk, '2026-12-03', 'done'), T)).toBeUndefined();
    const twoMissed = pendingRoutine(wk, '2026-12-12');
    expect(twoMissed?.date).toBe('2026-12-10');
    expect(twoMissed?.since).toBe('2026-12-03');
  });
  it('„Wraca w następnym terminie”: tylko dziś', () => {
    const n = { ...wk, ifMissed: 'next' as const };
    expect(pendingRoutine(n, T)).toBeUndefined();
    expect(pendingRoutine(n, '2026-12-10')?.date).toBe('2026-12-10');
  });
  it('nie czeka z czasów sprzed dodania wpisu', () => {
    expect(pendingRoutine({ ...wk, date: '2026-01-01', createdAt: '2026-12-05T08:00:00.000Z' }, T)).toBeUndefined();
  });
  it('„Odpuszczam ten raz” zamyka odsłonę, następna wraca normalnie', () => {
    const s = withMark(wk, '2026-12-03', 'skip');
    expect(pendingRoutine(s, T)).toBeUndefined();
    expect(pendingRoutine(s, '2026-12-10')?.date).toBe('2026-12-10');
  });
});

describe('„Co z tym?”', () => {
  const state = (tasks: Task[]): AppData => ({ ...emptyData(), tasks });
  it('pyta od 3. dnia przechodzenia i od razu po terminie', () => {
    expect(askTasks(state([task({ plannedFor: '2026-12-06' })]), T)).toHaveLength(0);
    expect(askTasks(state([task({ plannedFor: '2026-12-05' })]), T)[0].reason).toBe('carried');
    expect(askTasks(state([task({ due: '2026-12-07' })]), T)[0].reason).toBe('overdue');
  });
  it('„Nadal aktualne” wycisza na 3 dni; odpuszczone i zrobione nie pytają', () => {
    expect(askTasks(state([task({ plannedFor: '2026-12-01', askedOn: '2026-12-07' })]), T)).toHaveLength(0);
    expect(askTasks(state([task({ plannedFor: '2026-12-01', askedOn: '2026-12-05' })]), T)).toHaveLength(1);
    expect(askTasks(state([task({ due: '2026-12-01', droppedAt: now })]), T)).toHaveLength(0);
    expect(askTasks(state([task({ due: '2026-12-01', status: 'done' })]), T)).toHaveLength(0);
    expect(isOpen(task({ droppedAt: now }))).toBe(false);
  });
});

describe('Szybkie dodawanie', () => {
  it('rozpoznaje daty, godziny, powtarzanie i etykiety', () => {
    const a = parseCalendarQuick('Urodziny Oli 14.03', T);
    expect([a.kind, a.date]).toEqual(['date', '2027-03-14']);
    const b = parseCalendarQuick('Rachunek za prąd 10. co miesiąc', T);
    expect([b.kind, b.repeat?.freq, b.repeat?.monthDay, b.date]).toEqual(['routine', 'month', 10, '2026-12-10']);
    const c = parseCalendarQuick('Szkolenie 18.12 9:00 praca', T);
    expect([c.kind, c.date, c.time, c.label, c.title]).toEqual(['event', '2026-12-18', '09:00', 'work', 'Szkolenie']);
    expect(parseCalendarQuick('Basen w każdy czwartek o 18', T).repeat?.byDay).toEqual([3]);
    expect(parseCalendarQuick('Zadzwonić do mamy jutro', T).date).toBe('2026-12-09');
  });
});

describe('Bezpieczeństwo danych', () => {
  it('wpisy kalendarza synchronizują się jako osobny rodzaj „cal”', () => {
    const s = reducer(emptyData(), { type: 'upsert', entity: 'events', record: entry({ id: 'k1' }) });
    const ch = collectChanges(s, emptySynced(), now).filter((c) => c.kind === 'cal');
    expect(ch).toHaveLength(1);
    expect(splitRemote(ch).events[0].id).toBe('k1');
  });
  it('scalanie ustawień z serwera nie gubi nieznanych pól (np. daty ankiety)', () => {
    const remote = { id: 'settings', updatedAt: '2030-01-01T00:00:00.000Z', deleted: false, data: { modules: { dates: true }, onboardedAt: now, updatedAt: '2030-01-01T00:00:00.000Z' } };
    const out = mergeRemote(emptyData(), [], [], { settings: [remote] } as never);
    expect(out.settings?.onboardedAt).toBe(now);
    expect(out.settings?.modules.dates).toBe(true);
  });
  it('istniejące zadania i ważne daty zostają nietknięte', () => {
    const base = { ...emptyData(), tasks: [task({ id: 'stare' })] };
    const s = reducer(base, { type: 'upsert', entity: 'events', record: entry({ id: 'k1' }) });
    expect(s.tasks).toEqual(base.tasks);
    expect(s.dates).toEqual(base.dates);
  });
});

import { bankFocus } from './reducer';
import { dueNow, remindersFor } from '../lib/reminders';
import { dayItems, blockLength } from './calendar';

describe('Wydarzenia z godzinami i planowanie czasu', () => {
  it('szybkie dodawanie: zakres godzin, wizyty i zadania z godziną', () => {
    const a = parseCalendarQuick('Ortodonta dziś 16-16:45', T);
    expect([a.kind, a.title, a.date, a.time, a.endTime]).toEqual(['event', 'Ortodonta', T, '16:00', '16:45']);
    const b = parseCalendarQuick('Szkolenie od 9 do 10:30 jutro', T);
    expect([b.time, b.endTime, b.date]).toEqual(['09:00', '10:30', '2026-12-09']);
    expect(parseCalendarQuick('Zrobić 2-3 rzeczy', T)).toMatchObject({ kind: 'task', title: 'Zrobić 2-3 rzeczy' });
    expect(parseCalendarQuick('Zadzwonić do mamy jutro o 12', T)).toMatchObject({ kind: 'task', time: '12:00', date: '2026-12-09' });
  });
  it('czas skupienia dolicza się do zadania i do dnia (z limitem po końcu timera)', () => {
    const start = new Date('2026-12-08T10:00:00').getTime();
    const s0: AppData = { ...emptyData(), tasks: [task({ id: 'f' })], timer: { taskId: 'f', minutes: 10, startedAt: new Date(start).toISOString(), endsAt: new Date(start + 10 * 60_000).toISOString() } };
    const s1 = bankFocus(s0, start + 25 * 60_000);
    expect(s1.tasks[0].spentMin).toBe(25);
    expect(s1.days['2026-12-08'].focusMin).toBe(25);
    const s2 = bankFocus(s0, start + 5 * 3600_000); // zapomniany timer: max 10 + 30 min
    expect(s2.tasks[0].spentMin).toBe(40);
  });
  it('przypomnienia: wydarzenie 15 min przed, zadanie o swojej godzinie, raz', () => {
    const s: AppData = {
      ...emptyData(),
      events: [entry({ id: 'o', type: 'event', date: T, time: '16:00', endTime: '16:45', remindMin: 15 })],
      tasks: [task({ id: 'z', plannedFor: T, plannedTime: '12:00' })],
    };
    const list = remindersFor(s, T);
    const at = (h: string) => new Date(`${T}T${h}:00`).getTime();
    expect(dueNow(list, at('15:40'), new Set()).map((r) => r.key)).toEqual([]);
    expect(dueNow(list, at('15:46'), new Set()).map((r) => r.title)).toEqual(['X']);
    expect(dueNow(list, at('12:00'), new Set()).map((r) => r.title)).toEqual(['Zad']);
    const shown = new Set(list.map((r) => r.key));
    expect(dueNow(list, at('15:50'), shown)).toHaveLength(0);
  });
  it('zadanie z godziną to blok na osi dnia o długości szacunku', () => {
    const s: AppData = { ...emptyData(), tasks: [task({ id: 'b', plannedFor: T, plannedTime: '12:00', estimateMin: 45 })] };
    const [i] = dayItems(s, T, T);
    expect([i.time, i.endTime, blockLength(i)]).toEqual(['12:00', '12:45', 45]);
  });
});

describe('szybkie dodawanie na zaznaczony dzień', () => {
  const T = '2026-12-14';
  const SAT = '2026-12-19';
  it('wpis bez daty trafia na zaznaczony dzień', () => {
    expect(parseCalendarQuick('Fryzjer 12:00', T, SAT)).toMatchObject({ kind: 'event', date: SAT, time: '12:00' });
    expect(parseCalendarQuick('Spakować się', T, SAT)).toMatchObject({ kind: 'task', date: SAT });
  });
  it('dziś, jutro i daty w tekście liczą się jak dotąd', () => {
    expect(parseCalendarQuick('Fryzjer jutro 12:00', T, SAT).date).toBe('2026-12-15');
    expect(parseCalendarQuick('Dentysta dziś 9:00', T, SAT).date).toBe(T);
    expect(parseCalendarQuick('Spakować się', T, T).date).toBeUndefined();
  });
});
