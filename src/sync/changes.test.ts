import { describe, expect, it } from 'vitest';
import type { AppData, Task } from '../data/types';
import { emptyData } from '../data/storage';
import { mergeRemote, reducer } from '../store/reducer';
import { collectChanges, emptySynced, markSynced, splitRemote } from './changes';

const task = (id: string, updatedAt: string, title = id): Task => ({
  id, title, kind: 'task', steps: [], status: 'todo', createdAt: updatedAt, updatedAt,
});
const withTasks = (...tasks: Task[]): AppData => ({ ...emptyData(), tasks });

describe('collectChanges', () => {
  it('wysyła nowe i zmienione, pomija zsynchronizowane, zgłasza usunięte', () => {
    const state = withTasks(task('a', 't1'), task('b', 't2'));
    let synced = markSynced(emptySynced(), [
      { kind: 'task', id: 'a', updatedAt: 't1', deleted: false },
      { kind: 'task', id: 'gone', updatedAt: 't0', deleted: false },
    ]);
    const ch = collectChanges(state, synced, 'NOW');
    expect(ch.map((c) => [c.id, c.deleted])).toEqual([['b', false], ['gone', true]]);
    synced = markSynced(synced, ch);
    expect(collectChanges(state, synced)).toEqual([]);
  });

  it('wysyła dni z ustawioną energią', () => {
    const s = reducer(emptyData(), { type: 'setEnergy', date: '2026-12-05', energy: 'low' });
    const ch = collectChanges(s, emptySynced());
    expect(ch).toHaveLength(1);
    expect(ch[0]).toMatchObject({ kind: 'day', id: '2026-12-05', data: { energy: 'low' } });
  });
});

describe('mergeRemote', () => {
  it('dodaje nowe, nadpisuje starsze, nie rusza nowszych lokalnych', () => {
    const state = withTasks(task('a', '2026-12-05T10:00:00.000Z', 'lokalne-nowsze'), task('b', '2026-12-05T08:00:00.000Z', 'lokalne-starsze'));
    const { tasks } = splitRemote([
      { kind: 'task', id: 'a', updatedAt: '2026-12-05T09:00:00.000Z', deleted: false, data: task('a', 'x', 'zdalne') },
      { kind: 'task', id: 'b', updatedAt: '2026-12-05T09:00:00.000Z', deleted: false, data: task('b', 'x', 'zdalne-b') },
      { kind: 'task', id: 'c', updatedAt: '2026-12-05T09:00:00.000Z', deleted: false, data: task('c', '2026-12-05T09:00:00.000Z', 'nowe') },
    ]);
    const s = mergeRemote(state, tasks, []);
    expect(s.tasks.map((t) => t.title)).toEqual(['nowe', 'lokalne-nowsze', 'zdalne-b']);
    expect(s.tasks.find((t) => t.id === 'b')!.updatedAt).toBe('2026-12-05T09:00:00.000Z');
  });

  it('usuwa rekordy usunięte na innym urządzeniu (chyba że lokalnie zmienione później)', () => {
    const state = withTasks(task('a', '2026-12-05T08:00:00.000Z'), task('b', '2026-12-05T12:00:00.000Z'));
    const s = mergeRemote(
      state,
      [
        { id: 'a', updatedAt: '2026-12-05T09:00:00.000Z', deleted: true, data: null },
        { id: 'b', updatedAt: '2026-12-05T09:00:00.000Z', deleted: true, data: null },
      ],
      [],
    );
    expect(s.tasks.map((t) => t.id)).toEqual(['b']);
  });

  it('dzień z serwera zapisany jako [] (pusty obiekt w PHP) nie psuje danych', () => {
    const s = mergeRemote(emptyData(), [], [{ id: '2026-12-05', updatedAt: 't', deleted: false, data: [] as never }]);
    expect(s.days['2026-12-05']).toEqual({ updatedAt: 't' });
  });

  it('przywrócenie usuniętego zadania dostaje nowy czas zmiany', () => {
    const t = task('a', '2026-01-01T00:00:00.000Z');
    const s = reducer(emptyData(), { type: 'restore', task: t, index: 0 });
    expect(s.tasks[0].updatedAt > t.updatedAt).toBe(true);
  });
});
