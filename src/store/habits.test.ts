import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import { moduleOn } from '../data/modules';
import { collectChanges, emptySynced, markSynced, normalizeSynced, splitRemote } from '../sync/changes';
import { mergeRemote, reducer, sortedHabits, type Action } from './reducer';
import { countOn, doneOn, goalLabel, weekStart, weekSummary } from './habits';
import type { AppData } from '../data/types';

const run = (actions: Action[], s: AppData = emptyData()) => actions.reduce(reducer, s);

describe('moduły', () => {
  it('włącza i wyłącza moduł, ze znacznikiem czasu do synchronizacji', () => {
    const s = run([{ type: 'setModule', id: 'habits', on: true }]);
    expect(moduleOn(s, 'habits')).toBe(true);
    expect(moduleOn(s, 'numbers')).toBe(false);
    expect(s.settings?.updatedAt).toBeTruthy();
    expect(moduleOn(run([{ type: 'setModule', id: 'habits', on: false }], s), 'habits')).toBe(false);
  });
});

describe('nawyki', () => {
  const base = run([
    { type: 'addHabit', id: 'woda', name: 'Woda', goal: { times: 3, per: 'day' } },
    { type: 'addHabit', id: 'spacer', name: 'Spacer', goal: { times: 2, per: 'week' } },
  ]);

  it('odhacza jednym dotknięciem i cofa, nie schodzi poniżej zera', () => {
    let s = run([{ type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: 1 }], base);
    expect(countOn(s, 'woda', '2026-12-07')).toBe(1);
    s = run(
      [
        { type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: -1 },
        { type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: -1 },
      ],
      s,
    );
    expect(countOn(s, 'woda', '2026-12-07')).toBe(0);
  });

  it('cel dzienny jest spełniony po wymaganej liczbie razy', () => {
    const woda = base.habits!.find((h) => h.id === 'woda')!;
    const tap = { type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: 1 } as const;
    expect(doneOn(run([tap, tap], base), woda, '2026-12-07')).toBe(false);
    expect(doneOn(run([tap, tap, tap], base), woda, '2026-12-07')).toBe(true);
  });

  it('cel tygodniowy liczy cały tydzień od poniedziałku i nie zależy od serii', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // niedziela → poniedziałek tego tygodnia
    expect(weekStart('2026-12-07')).toBe('2026-12-07');
    const s = run(
      [
        { type: 'logHabit', habitId: 'spacer', date: '2026-12-07', delta: 1 },
        { type: 'logHabit', habitId: 'spacer', date: '2026-12-11', delta: 1 },
        { type: 'logHabit', habitId: 'spacer', date: '2026-12-14', delta: 1 }, // już kolejny tydzień
      ],
      base,
    );
    const spacer = s.habits!.find((h) => h.id === 'spacer')!;
    expect(weekSummary(s, spacer, '2026-12-12')).toEqual({ value: 2, target: 2, met: true });
    expect(weekSummary(s, spacer, '2026-12-14')).toEqual({ value: 1, target: 2, met: false });
  });

  it('opisuje cel po polsku', () => {
    expect(goalLabel({ times: 1, per: 'day' })).toBe('codziennie');
    expect(goalLabel({ times: 3, per: 'week' })).toBe('3 razy w tygodniu');
    expect(goalLabel({ times: 5, per: 'day' })).toBe('5 razy dziennie');
  });

  it('pilnuje rozsądnych celów i kolejności', () => {
    const s = run([{ type: 'addHabit', id: 'x', name: 'X', goal: { times: 30, per: 'week' } }], base);
    expect(s.habits!.find((h) => h.id === 'x')!.goal).toEqual({ times: 7, per: 'week' });
    const moved = run([{ type: 'moveHabit', id: 'spacer', dir: -1 }], base);
    expect(sortedHabits(moved).map((h) => h.id)).toEqual(['spacer', 'woda']);
  });

  it('usunięcie nawyku usuwa też jego historię', () => {
    const s = run(
      [
        { type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: 1 },
        { type: 'logHabit', habitId: 'spacer', date: '2026-12-07', delta: 1 },
        { type: 'deleteHabit', id: 'woda' },
      ],
      base,
    );
    expect(s.habits!.map((h) => h.id)).toEqual(['spacer']);
    expect(Object.keys(s.habitLogs!)).toEqual(['spacer_2026-12-07']);
  });
});

describe('synchronizacja modułów i nawyków', () => {
  it('wysyła ustawienia, nawyki i wpisy; usunięcie nawyku daje usunięcia na serwerze', () => {
    let s = run([
      { type: 'setModule', id: 'habits', on: true },
      { type: 'addHabit', id: 'woda', name: 'Woda', goal: { times: 1, per: 'day' } },
      { type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: 1 },
    ]);
    const ch = collectChanges(s, emptySynced());
    expect(ch.map((c) => `${c.kind}:${c.id}`).sort()).toEqual(['habit:woda', 'hlog:woda_2026-12-07', 'settings:main']);
    const synced = markSynced(emptySynced(), ch);
    expect(collectChanges(s, synced)).toEqual([]);

    s = run([{ type: 'deleteHabit', id: 'woda' }], s);
    expect(collectChanges(s, synced, 'NOW').map((c) => `${c.kind}:${c.id}:${c.deleted}`).sort()).toEqual([
      'habit:woda:true',
      'hlog:woda_2026-12-07:true',
    ]);
  });

  it('sesja ze starszej wersji (bez nowych rodzajów) działa dalej', () => {
    const old = { task: { a: 't' }, day: {} } as never;
    expect(normalizeSynced(old).habit).toEqual({});
    expect(markSynced(old, [{ kind: 'habit', id: 'h', updatedAt: 't', deleted: false }]).habit).toEqual({ h: 't' });
    expect(markSynced(old, [{ kind: 'nieznany', id: 'h', updatedAt: 't', deleted: false }]).task).toEqual({ a: 't' });
  });

  it('łączy nawyki i ustawienia z innego urządzenia; nowsza zmiana wygrywa', () => {
    const local = run([{ type: 'logHabit', habitId: 'woda', date: '2026-12-07', delta: 1 }]);
    const remote = splitRemote([
      { kind: 'habit', id: 'woda', updatedAt: '2026-12-07T08:00:00.000Z', deleted: false, data: { id: 'woda', name: 'Woda', goal: { times: 2, per: 'day' }, order: 1, createdAt: 'x', updatedAt: 'x' } },
      { kind: 'hlog', id: 'woda_2026-12-07', updatedAt: '2000-01-01T00:00:00.000Z', deleted: false, data: { habitId: 'woda', date: '2026-12-07', count: 5, updatedAt: 'x' } },
      // PHP zapisuje pusty obiekt jako [] – nie może to zepsuć ustawień
      { kind: 'settings', id: 'main', updatedAt: '2026-12-07T08:00:00.000Z', deleted: false, data: { modules: [] as never } },
    ]);
    const s = mergeRemote(local, remote.tasks, remote.days, remote);
    expect(s.habits!.map((h) => h.name)).toEqual(['Woda']);
    expect(countOn(s, 'woda', '2026-12-07')).toBe(1); // lokalny wpis jest nowszy
    expect(s.settings).toEqual({ modules: {}, updatedAt: '2026-12-07T08:00:00.000Z' });
  });
});

import { goalLabel as gl, unitCount as uc } from './habits';
describe('jednostki nawyków', () => {
  it('odmienia gotowe jednostki i zostawia własne słowo', () => {
    expect(gl({ times: 6, per: 'day' }, 'glass')).toBe('6 szklanek dziennie');
    expect(gl({ times: 2, per: 'day' }, 'glass')).toBe('2 szklanki dziennie');
    expect(uc('glass', 3, 6)).toBe('3 z 6 szklanek');
    expect(uc('glass', 1, 1)).toBe('1 szklanka');
    expect(uc('kubki', 2, 4)).toBe('2 z 4 kubki');
  });
});
