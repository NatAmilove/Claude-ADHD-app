import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import { todayStr } from '../lib/date';
import { reducer, type Action } from './reducer';
import { doneDate, tadamFor } from './selectors';
import type { AppData } from '../data/types';

const run = (actions: Action[], s: AppData = emptyData()) => actions.reduce(reducer, s);
const today = todayStr();

describe('lista ta-dam', () => {
  it('zrobione zadanie trafia na dzisiejszą listę, a przywrócone z niej znika', () => {
    let s = run([
      { type: 'add', text: 'Zadzwonić do banku', id: 'a' },
      { type: 'complete', id: 'a' },
    ]);
    expect(tadamFor(s, today).map((t) => t.id)).toEqual(['a']);
    expect(s.tasks[0].doneAt).toBeTruthy();
    s = run([{ type: 'reopen', id: 'a' }], s);
    expect(tadamFor(s, today)).toEqual([]);
    expect(s.tasks[0].doneAt).toBeUndefined();
  });

  it('można dopisać coś spoza planu i odpoczynek', () => {
    const s = run([
      { type: 'addDone', text: 'Pranie #dom', id: 'p' },
      { type: 'addDone', text: 'Odpoczynek', rest: true, id: 'r' },
    ]);
    const list = tadamFor(s, today);
    expect(list.map((t) => t.id).sort()).toEqual(['p', 'r']);
    expect(s.tasks.find((t) => t.id === 'p')).toMatchObject({ status: 'done', category: 'dom', title: 'Pranie' });
    expect(s.tasks.find((t) => t.id === 'r')!.rest).toBe(true);
  });

  it('zmiana statusu w szczegółach też ustawia datę zrobienia', () => {
    const s = run([
      { type: 'add', text: 'X', id: 'x' },
      { type: 'update', id: 'x', patch: { status: 'done' } },
    ]);
    expect(doneDate(s.tasks[0])).toBe(today);
  });

  it('starsze zadania bez doneAt liczą się według ostatniej zmiany', () => {
    const s: AppData = {
      ...emptyData(),
      tasks: [{ id: 'o', title: 'Stare', kind: 'task', steps: [], status: 'done', createdAt: 'x', updatedAt: '2026-01-10T12:00:00.000Z' }],
    };
    expect(tadamFor(s, '2026-01-10').map((t) => t.id)).toEqual(['o']);
  });
});
