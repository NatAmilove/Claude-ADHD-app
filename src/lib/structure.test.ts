import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import type { AppData, ModuleId } from '../data/types';
import { reducer } from '../store/reducer';
import { parentOf } from './structure';

const T = '2026-12-06';
const withModules = (ids: ModuleId[]): AppData => ids.reduce((s, id) => reducer(s, { type: 'setModule', id, on: true }), emptyData());
const up = (s: AppData, r: Parameters<typeof parentOf>[0]) => parentOf(r, s, T)?.route.name ?? null;

describe('powrót według struktury aplikacji', () => {
  it('Dzisiaj jest korzeniem, szczegóły wracają do swojej listy', () => {
    const s = emptyData();
    expect(up(s, { name: 'today' })).toBeNull();
    expect(up(s, { name: 'inbox' })).toBe('today');
    expect(up(s, { name: 'collection', id: 'x' })).toBe('collections');
    expect(up(s, { name: 'thought', id: 'x' })).toBe('think');
    expect(parentOf({ name: 'focus', id: 'a' }, s, T)?.route).toEqual({ name: 'task', id: 'a' });
  });

  it('zadanie wraca do Dzisiaj, gdy jest zaplanowane na dziś, w innym razie do Skrzynki', () => {
    let s = reducer(emptyData(), { type: 'add', text: 'A', id: 'a' });
    expect(up(s, { name: 'task', id: 'a' })).toBe('inbox');
    s = reducer(s, { type: 'update', id: 'a', patch: { plannedFor: T } });
    expect(up(s, { name: 'task', id: 'a' })).toBe('today');
  });

  it('Kalendarz ma zakładkę, inne moduły i ustawienia wracają do „Więcej”', () => {
    const many = withModules(['habits', 'dates', 'think']);
    expect(up(many, { name: 'dates' })).toBe('today');
    expect(up(many, { name: 'habits' })).toBe('more');
    expect(up(many, { name: 'modules' })).toBe('more');
    expect(up(many, { name: 'account' })).toBe('more');
    expect(up(many, { name: 'more' })).toBe('today');
  });

  it('Moje listy i Czas pracy: listy w „Moich listach”, projekt w Skrzynce, etap w projekcie', () => {
    let s = emptyData();
    expect(up(s, { name: 'lists' })).toBe('today');
    expect(up(s, { name: 'shopping' })).toBe('lists');
    expect(up(s, { name: 'wishlist' })).toBe('lists');
    expect(up(s, { name: 'collections' })).toBe('lists');
    expect(up(s, { name: 'work' })).toBe('more');
    expect(up(s, { name: 'project', id: 'p' })).toBe('inbox');
    s = reducer(s, { type: 'add', text: 'A', id: 'a' });
    s = reducer(s, { type: 'taskToProject', id: 'a', projectId: 'p' });
    s = reducer(s, { type: 'add', text: 'Etap', projectId: 'p', id: 'e' });
    expect(parentOf({ name: 'task', id: 'e' }, s, T)?.route).toEqual({ name: 'project', id: 'p' });
  });
});
