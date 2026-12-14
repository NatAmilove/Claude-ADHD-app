import { describe, expect, it } from 'vitest';
import type { AppData, Task } from '../data/types';
import { emptyData } from '../data/storage';
import { moduleOn } from '../data/modules';
import { reducer, type Action } from './reducer';
import { inboxItems } from './selectors';
import { allAreas, taskAreas } from './areas';
import { closedProjects, nextStage, openProjects, projectProgress, projectStages } from './projects';
import { movedNoticeLines } from '../components/MovedNotice';

const TODAY = '2026-12-11';
const run = (actions: Action[], start: AppData = emptyData()) => actions.reduce(reducer, start);
const all = { query: '', category: 'all' as const };
const legacy = (over: Partial<Task>): Task => ({ id: 'x', title: 'X', kind: 'task', steps: [], status: 'todo', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...over });

describe('obszary życia zamiast kategorii', () => {
  it('stare kategorie dają obszar bez przepisywania danych', () => {
    expect(taskAreas(legacy({ category: 'gotowanie' }))).toEqual(['dom']);
    expect(taskAreas(legacy({ category: 'praca' }))).toEqual(['praca']);
    expect(taskAreas(legacy({ category: 'inne' }))).toEqual([]);
    // Jawny wybór obszarów wygrywa z dawną kategorią.
    expect(taskAreas(legacy({ category: 'dom', areas: ['praca', 'rodzina'] }))).toEqual(['praca', 'rodzina']);
  });

  it('„Zakupy” pojawia się jako obszar tylko, gdy były używane', () => {
    expect(allAreas(emptyData()).some((a) => a.id === 'zakupy')).toBe(false);
    const s = { ...emptyData(), tasks: [legacy({ category: 'zakupy' })] };
    expect(allAreas(s).some((a) => a.id === 'zakupy')).toBe(true);
  });

  it('własny obszar: dodawanie i rozpoznawanie hashtagiem', () => {
    const s = run([
      { type: 'addArea', id: 'a1', name: 'Ogród' },
      { type: 'add', text: 'Podlać #ogrod #dom', id: 't' },
    ]);
    expect(allAreas(s).map((a) => a.name)).toContain('Ogród');
    expect(s.tasks[0]).toMatchObject({ title: 'Podlać', areas: ['a1', 'dom'] });
  });

  it('filtr obszaru w Skrzynce obejmuje stare kategorie i kilka obszarów', () => {
    const s = { ...emptyData(), tasks: [legacy({ id: 'a', category: 'gotowanie' }), legacy({ id: 'b', areas: ['praca', 'dom'] }), legacy({ id: 'c', areas: ['praca'] })] };
    expect(inboxItems(s, TODAY, { query: '', category: 'a:dom' }).map((t) => t.id).sort()).toEqual(['a', 'b']);
  });

  it('dawne moduły list są zawsze dostępne', () => {
    expect(moduleOn(emptyData(), 'shopping')).toBe(true);
    expect(moduleOn(emptyData(), 'collections')).toBe(true);
    expect(moduleOn(emptyData(), 'wishlist')).toBe(true);
  });
});

describe('projekty – zjedz słonia po kawałku', () => {
  const base = () =>
    run([
      { type: 'add', text: 'Remont łazienki #dom', id: 't' },
      { type: 'addStep', id: 't', text: 'Zmierzyć' },
      { type: 'addStep', id: 't', text: 'Kupić płytki' },
      { type: 'update', id: 't', patch: { description: 'Do świąt', due: '2027-01-10' } },
    ]);

  it('zamiana w projekt: kroki stają się etapami, nic nie ginie', () => {
    let s = base();
    s = reducer(s, { type: 'toggleStep', id: 't', stepId: s.tasks[0].steps[0].id });
    s = reducer(s, { type: 'taskToProject', id: 't', projectId: 'p' });
    expect(s.projects).toHaveLength(1);
    expect(s.projects![0]).toMatchObject({ id: 'p', name: 'Remont łazienki', description: 'Do świąt', due: '2027-01-10', areas: ['dom'] });
    expect(s.tasks.find((t) => t.id === 't')).toBeUndefined();
    expect(projectStages(s, 'p').map((t) => [t.title, t.status])).toEqual([
      ['Zmierzyć', 'done'],
      ['Kupić płytki', 'todo'],
    ]);
    expect(projectProgress(s, 'p')).toEqual({ done: 1, total: 2 });
    expect(nextStage(s, 'p')?.title).toBe('Kupić płytki');
    // Etapy nie zaśmiecają listy w Skrzynce – są w projekcie.
    expect(inboxItems(s, TODAY, all)).toHaveLength(0);
    expect(openProjects(s, 'dom')).toHaveLength(1);
    expect(openProjects(s, 'praca')).toHaveLength(0);
  });

  it('cofnięcie zamiany przywraca zadanie z krokami', () => {
    const before = base();
    let s = reducer(before, { type: 'taskToProject', id: 't', projectId: 'p' });
    s = reducer(s, { type: 'undoTaskToProject', task: before.tasks[0], index: 0, projectId: 'p' });
    expect(s.projects).toHaveLength(0);
    expect(s.tasks).toHaveLength(1);
    expect(s.tasks[0]).toMatchObject({ id: 't', title: 'Remont łazienki' });
    expect(s.tasks[0].steps).toHaveLength(2);
  });

  it('usunięcie projektu zostawia etapy jako zwykłe zadania, a cofnięcie wszystko odtwarza', () => {
    let s = reducer(base(), { type: 'taskToProject', id: 't', projectId: 'p' });
    const project = s.projects![0];
    const stageIds = projectStages(s, 'p').map((t) => t.id);
    s = reducer(s, { type: 'deleteProject', id: 'p' });
    expect(s.projects).toHaveLength(0);
    expect(inboxItems(s, TODAY, all)).toHaveLength(2);
    s = reducer(s, { type: 'restoreProject', project, stageIds });
    expect(projectStages(s, 'p')).toHaveLength(2);
    expect(inboxItems(s, TODAY, all)).toHaveLength(0);
  });

  it('zakończony projekt trafia do zakończonych', () => {
    let s = reducer(base(), { type: 'taskToProject', id: 't', projectId: 'p' });
    s = reducer(s, { type: 'upsert', entity: 'projects', record: { ...s.projects![0], doneAt: '2026-12-11T10:00:00Z' } });
    expect(openProjects(s)).toHaveLength(0);
    expect(closedProjects(s)).toHaveLength(1);
  });

  it('notatki nie zamieniają się w projekt', () => {
    let s = run([{ type: 'add', text: 'Pomysł', id: 'n' }, { type: 'update', id: 'n', patch: { kind: 'note' } }]);
    s = reducer(s, { type: 'taskToProject', id: 'n', projectId: 'p' });
    expect(s.projects ?? []).toHaveLength(0);
    expect(s.tasks).toHaveLength(1);
  });
});

describe('informacja o przeniesieniu', () => {
  it('mówi o Moich listach zawsze, o reszcie tylko gdy dotyczy', () => {
    expect(movedNoticeLines(emptyData()).join(' ')).toContain('Moje listy');
    expect(movedNoticeLines(emptyData()).join(' ')).not.toContain('Czas pracy');
    const s = { ...emptyData(), tasks: [legacy({ category: 'gotowanie' })], timeEntries: [{ id: 'e', start: '2026-12-01T10:00:00Z', end: '2026-12-01T11:00:00Z', minutes: 60, text: 'x', createdAt: '', updatedAt: '' }] } as AppData;
    const text = movedNoticeLines(s).join(' ');
    expect(text).toContain('Czas pracy');
    expect(text).toContain('obszary życia');
  });
});

describe('zwykłe listy z odhaczaniem', () => {
  it('listy z „Nowa lista” 0.3.1 są zwykłe, kolekcje z półkami nie', async () => {
    const { isSimple, toggleChecked, isChecked, newCollection } = await import('./collections');
    const s = emptyData();
    const old = { ...newCollection(s, 'custom', 'Do spakowania'), emoji: '📝' };
    expect(isSimple(old)).toBe(true);
    expect(isSimple(newCollection(s, 'custom', 'Filmy'))).toBe(false);
    expect(isSimple(newCollection(s, 'books'))).toBe(false);
    expect(isSimple({ ...old, simple: false })).toBe(false);
    const item = { id: 'i', collectionId: old.id, title: 'Szczoteczka', shelf: 0, createdAt: '', updatedAt: '' };
    const on = toggleChecked(old, item);
    expect(isChecked(old, on)).toBe(true);
    expect(on.doneAt).toBeUndefined();
    expect(isChecked(old, toggleChecked(old, on))).toBe(false);
  });
});
