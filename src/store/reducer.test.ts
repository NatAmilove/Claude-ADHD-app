import { describe, expect, it } from 'vitest';
import type { AppData } from '../data/types';
import { emptyData } from '../data/storage';
import { reducer, type Action } from './reducer';
import { carriedTasks, extrasFor, inboxItems, minimumPlan, nextStep, prioritiesFor, scheduledItems, suggestedTask, upcomingDue } from './selectors';

const TODAY = '2026-12-05';
const run = (actions: Action[], start: AppData = emptyData()) => actions.reduce(reducer, start);
const byTitle = (s: AppData, title: string) => s.tasks.find((t) => t.title === title)!;
const all = { query: '', category: 'all' as const };

describe('dodawanie', () => {
  it('zapisuje sprawę bez kategorii i terminu – trafia do Skrzynki', () => {
    const s = run([{ type: 'add', text: '  Zadzwonić do mamy ' }]);
    expect(s.tasks).toHaveLength(1);
    expect(s.tasks[0]).toMatchObject({ title: 'Zadzwonić do mamy', status: 'todo', steps: [] });
    expect(inboxItems(s, TODAY, all)).toHaveLength(1);
  });

  it('ignoruje puste wpisy', () => {
    expect(run([{ type: 'add', text: '   ' }]).tasks).toHaveLength(0);
  });

  it('rozpoznaje #obszar', () => {
    const s = run([{ type: 'add', text: 'Kupić mleko #zakupy' }]);
    expect(s.tasks[0]).toMatchObject({ title: 'Kupić mleko', areas: ['zakupy'] });
    expect(s.tasks[0].category).toBeUndefined();
  });
});

describe('plan dnia', () => {
  it('pozwala na maksymalnie 3 priorytety, kolejne idą do „jeśli starczy sił”', () => {
    let s = run(['a', 'b', 'c', 'd'].map((t) => ({ type: 'add', text: t }) as Action));
    for (const t of ['a', 'b', 'c', 'd']) s = reducer(s, { type: 'plan', id: byTitle(s, t).id, date: TODAY, priority: true });
    expect(prioritiesFor(s, TODAY)).toHaveLength(3);
    expect(prioritiesFor(s, TODAY).map((t) => t.title)).toEqual(['a', 'b', 'c']);
    expect(extrasFor(s, TODAY).map((t) => t.title)).toEqual(['d']);
    // Zaplanowane na dziś nie wiszą w Skrzynce.
    expect(inboxItems(s, TODAY, all)).toHaveLength(0);
  });

  it('niezrobione zadania z poprzednich dni przechodzą na dziś i nie wiszą w Skrzynce', () => {
    let s = run([{ type: 'add', text: 'wczorajsze', id: 'a' }, { type: 'add', text: 'zrobione', id: 'b' }]);
    s = run([
      { type: 'plan', id: 'a', date: '2026-12-04', priority: true },
      { type: 'plan', id: 'b', date: '2026-12-04', priority: true },
      { type: 'complete', id: 'b' },
    ], s);
    expect(prioritiesFor(s, TODAY).map((t) => t.title)).toEqual(['wczorajsze']);
    expect(inboxItems(s, TODAY, all)).toHaveLength(0);
    expect(carriedTasks(s, TODAY).map((t) => t.id)).toEqual(['a']);
    // przechodzi dalej, dopóki nie zostanie zrobione
    expect(prioritiesFor(s, '2026-12-07').map((t) => t.id)).toEqual(['a']);
  });

  it('nadal najwyżej 3 priorytety: dzisiejsze mają pierwszeństwo, nadmiar przeniesionych idzie do „jeśli starczy sił”', () => {
    let s = run(['d1', 'd2', 'c1', 'c2'].map((id) => ({ type: 'add', text: id, id }) as Action));
    s = run([
      { type: 'plan', id: 'd1', date: TODAY, priority: true },
      { type: 'plan', id: 'd2', date: TODAY, priority: true },
      { type: 'plan', id: 'c1', date: '2026-12-03', priority: true },
      { type: 'plan', id: 'c2', date: '2026-12-04', priority: true },
    ], s);
    expect(prioritiesFor(s, TODAY).map((t) => t.id)).toEqual(['d1', 'd2', 'c1']);
    expect(extrasFor(s, TODAY).map((t) => t.id)).toEqual(['c2']);
  });

  it('przeniesione zadanie można odesłać do Skrzynki – pojedynczo lub wszystkie naraz', () => {
    let s = run(['a', 'b', 'c'].map((id) => ({ type: 'add', text: id, id }) as Action));
    s = run([
      { type: 'plan', id: 'a', date: '2026-12-04', priority: true },
      { type: 'plan', id: 'b', date: '2026-12-04', priority: false },
      { type: 'plan', id: 'c', date: TODAY, priority: false },
    ], s);
    s = reducer(s, { type: 'unplan', id: 'a' });
    expect(inboxItems(s, TODAY, all).map((t) => t.id)).toEqual(['a']);
    s = reducer(s, { type: 'unplanCarried', today: TODAY });
    expect(inboxItems(s, TODAY, all).map((t) => t.id).sort()).toEqual(['a', 'b']);
    expect(extrasFor(s, TODAY).map((t) => t.id)).toEqual(['c']);
  });

  it('zadanie zaplanowane na konkretny dzień w przyszłości nie wisi w Skrzynce i pojawia się tego dnia w planie', () => {
    let s = run([{ type: 'add', text: 'wtorek' }]);
    s = reducer(s, { type: 'plan', id: s.tasks[0].id, date: '2026-12-08', priority: true });
    expect(inboxItems(s, TODAY, all)).toHaveLength(0);
    expect(scheduledItems(s, TODAY).map((t) => t.title)).toEqual(['wtorek']);
    expect(prioritiesFor(s, '2026-12-08').map((t) => t.title)).toEqual(['wtorek']);
    expect(scheduledItems(s, '2026-12-08')).toHaveLength(0);
  });

  it('odłożone sprawy znikają ze Skrzynki do wskazanej daty', () => {
    let s = run([{ type: 'add', text: 'x' }]);
    s = reducer(s, { type: 'snooze', id: s.tasks[0].id, until: '2026-12-06' });
    expect(inboxItems(s, TODAY, all)).toHaveLength(0);
    expect(inboxItems(s, '2026-12-06', all)).toHaveLength(1);
  });
});

describe('kroki i postęp', () => {
  it('następny krok to pierwszy niezrobiony; zaznaczenie kroku zmienia status na „w trakcie”', () => {
    let s = run([{ type: 'add', text: 'Kuchnia' }]);
    const id = s.tasks[0].id;
    s = run(
      [
        { type: 'addStep', id, text: 'Naczynia' },
        { type: 'addStep', id, text: 'Śmieci' },
      ],
      s,
    );
    const first = s.tasks[0].steps[0];
    s = reducer(s, { type: 'toggleStep', id, stepId: first.id });
    expect(nextStep(s.tasks[0])?.text).toBe('Śmieci');
    expect(s.tasks[0].status).toBe('doing');
  });

  it('zatrzymanie zapisuje notatkę i czas, a zadanie staje się sugerowanym krokiem', () => {
    let s = run([{ type: 'add', text: 'A' }, { type: 'add', text: 'B' }]);
    const a = byTitle(s, 'A');
    const b = byTitle(s, 'B');
    s = run(
      [
        { type: 'plan', id: b.id, date: TODAY, priority: true },
        { type: 'plan', id: a.id, date: TODAY, priority: true },
        { type: 'startTimer', taskId: a.id, minutes: 5 },
        { type: 'pause', id: a.id, note: 'brakuje danych' },
      ],
      s,
    );
    expect(byTitle(s, 'A')).toMatchObject({ resumeNote: 'brakuje danych', status: 'doing' });
    expect(byTitle(s, 'A').pausedAt).toBeTruthy();
    expect(s.timer).toBeUndefined();
    expect(suggestedTask(s, TODAY)?.title).toBe('A');
  });

  it('kolejność kroków można zmieniać', () => {
    let s = run([{ type: 'add', text: 'T' }]);
    const id = s.tasks[0].id;
    s = run([{ type: 'addStep', id, text: '1' }, { type: 'addStep', id, text: '2' }], s);
    s = reducer(s, { type: 'moveStep', id, stepId: s.tasks[0].steps[1].id, dir: -1 });
    expect(s.tasks[0].steps.map((x) => x.text)).toEqual(['2', '1']);
  });
});

describe('usuwanie i przywracanie', () => {
  it('przywraca usuniętą sprawę na to samo miejsce', () => {
    let s = run([{ type: 'add', text: 'c' }, { type: 'add', text: 'b' }, { type: 'add', text: 'a' }]);
    const b = byTitle(s, 'b');
    s = reducer(s, { type: 'delete', id: b.id });
    expect(s.tasks).toHaveLength(2);
    s = reducer(s, { type: 'restore', task: b, index: 1 });
    expect(s.tasks.map((t) => t.title)).toEqual(['a', 'b', 'c']);
  });
});

describe('energia i terminy', () => {
  it('wersja minimum to tylko lekkie sprawy, a bez nich – jedno sugerowane zadanie', () => {
    let s = run([{ type: 'add', text: 'ciężkie' }, { type: 'add', text: 'lekkie' }, { type: 'add', text: 'średnie' }]);
    s = run(
      [
        { type: 'plan', id: byTitle(s, 'ciężkie').id, date: TODAY, priority: true },
        { type: 'plan', id: byTitle(s, 'średnie').id, date: TODAY, priority: true },
        { type: 'plan', id: byTitle(s, 'lekkie').id, date: TODAY, priority: false },
        { type: 'update', id: byTitle(s, 'lekkie').id, patch: { effort: 'low' } },
      ],
      s,
    );
    expect(minimumPlan(s, TODAY).map((t) => t.title)).toEqual(['lekkie']);
    s = reducer(s, { type: 'update', id: byTitle(s, 'lekkie').id, patch: { effort: 'high' } });
    expect(minimumPlan(s, TODAY).map((t) => t.title)).toEqual(['ciężkie']);
  });

  it('najbliższe terminy: tylko otwarte, w ciągu 7 dni, posortowane', () => {
    let s = run([{ type: 'add', text: 'za 3' }, { type: 'add', text: 'jutro' }, { type: 'add', text: 'za 30' }]);
    s = run(
      [
        { type: 'update', id: byTitle(s, 'za 3').id, patch: { due: '2026-12-08' } },
        { type: 'update', id: byTitle(s, 'jutro').id, patch: { due: '2026-12-06' } },
        { type: 'update', id: byTitle(s, 'za 30').id, patch: { due: '2027-01-04' } },
      ],
      s,
    );
    expect(upcomingDue(s, TODAY).map((t) => t.title)).toEqual(['jutro', 'za 3']);
  });
});
