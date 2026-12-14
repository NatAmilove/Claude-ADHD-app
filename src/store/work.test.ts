import { describe, expect, it } from 'vitest';
import type { AppData } from '../data/types';
import { emptyData } from '../data/storage';
import { reducer, type Action } from './reducer';
import { entriesCsv, fmtElapsed, fmtHM, manualEntry, newProject, periodRange, summarize } from './work';
import { parseChangelog, RELEASES } from '../data/changelog';
import { backupToBundle } from './backup';

const run = (actions: Action[], start: AppData = emptyData()) => actions.reduce(reducer, start);
const T0 = new Date('2026-12-10T09:00:00').getTime();
const min = (m: number) => T0 + m * 60_000;

describe('stoper', () => {
  it('liczy w górę i po zatrzymaniu zapisuje wpis oraz czas przy zadaniu', () => {
    let s = run([{ type: 'add', text: 'Post na bloga' }]);
    const id = s.tasks[0].id;
    s = run([{ type: 'startStopwatch', taskId: id, now: T0 }], s);
    expect(s.stopwatch).toMatchObject({ taskId: id, taskTitle: 'Post na bloga' });
    expect(s.tasks[0].status).toBe('doing');
    s = run([{ type: 'stopStopwatch', now: min(25) }], s);
    expect(s.stopwatch).toBeUndefined();
    expect(s.timeEntries).toHaveLength(1);
    expect(s.timeEntries![0]).toMatchObject({ minutes: 25, text: 'Post na bloga', taskId: id });
    expect(s.tasks[0].spentMin).toBe(25);
  });

  it('własny opis bez zadania i bez wpisu poniżej minuty', () => {
    let s = run([{ type: 'startStopwatch', text: ' maile ', now: T0 }]);
    expect(run([{ type: 'stopStopwatch', now: T0 + 20_000 }], s).timeEntries ?? []).toHaveLength(0);
    s = run([{ type: 'stopStopwatch', now: min(10) }], s);
    expect(s.timeEntries![0]).toMatchObject({ text: 'maile', minutes: 10 });
    expect(s.timeEntries![0].taskId).toBeUndefined();
  });

  it('nowy stoper zapisuje poprzedni; odliczanie wyłącza stoper', () => {
    let s = run([
      { type: 'startStopwatch', text: 'A', now: T0 },
      { type: 'startStopwatch', text: 'B', now: min(5) },
    ]);
    expect(s.timeEntries).toHaveLength(1);
    expect(s.stopwatch?.text).toBe('B');
    s = run([{ type: 'add', text: 'Zadanie' }], s);
    s = run([{ type: 'startTimer', taskId: s.tasks[0].id, minutes: 10, now: min(15) }], s);
    expect(s.stopwatch).toBeUndefined();
    expect(s.timeEntries).toHaveLength(2);
  });

  it('przerwa i zrobione przy zadaniu zatrzymują jego stoper; usunięcie zadania zostawia wpis', () => {
    let s = run([{ type: 'add', text: 'Faktura' }]);
    const id = s.tasks[0].id;
    s = run([{ type: 'startStopwatch', taskId: id, now: Date.now() - 12 * 60_000 }, { type: 'delete', id }], s);
    expect(s.stopwatch).toBeUndefined();
    expect(s.timeEntries![0]).toMatchObject({ text: 'Faktura', minutes: 12 });
  });

  it('projekt z zadania przechodzi na wpis', () => {
    const p = newProject('Strona', 'Kwiaciarnia', 100);
    let s = run([{ type: 'upsert', entity: 'projects', record: p }, { type: 'add', text: 'Makieta' }]);
    s = run([{ type: 'update', id: s.tasks[0].id, patch: { projectId: p.id } }], s);
    s = run([{ type: 'startStopwatch', taskId: s.tasks[0].id, now: T0 }, { type: 'stopStopwatch', now: min(30) }], s);
    expect(s.timeEntries![0].projectId).toBe(p.id);
  });
});

describe('moduł Praca', () => {
  it('formatuje czas', () => {
    expect(fmtHM(65)).toBe('1:05');
    expect(fmtElapsed(3_723_000)).toBe('1:02:03');
  });

  it('wpis ręczny – także przez północ', () => {
    expect(manualEntry('2026-12-10', '09:00', '10:30', 'x')!.minutes).toBe(90);
    expect(manualEntry('2026-12-10', '23:30', '00:15', 'x')!.minutes).toBe(45);
    expect(manualEntry('2026-12-10', '09:00', '09:00', 'x')!.minutes).toBe(1440);
  });

  it('okresy zaczynają tydzień w poniedziałek', () => {
    expect(periodRange('week', '2026-12-10')).toEqual(['2026-12-07', '2026-12-13']);
    expect(periodRange('lastWeek', '2026-12-07')).toEqual(['2026-11-30', '2026-12-06']);
    expect(periodRange('month', '2026-12-10')).toEqual(['2026-12-01', '2026-12-31']);
    expect(periodRange('lastMonth', '2026-01-15')).toEqual(['2025-12-01', '2025-12-31']);
  });

  it('podsumowanie: klient → projekt, kwota ze stawki', () => {
    const a = newProject('Strona', 'Róża', 120);
    const b = newProject('Logo', 'Róża');
    const state: AppData = { ...emptyData(), projects: [a, b] };
    const e = [
      manualEntry('2026-12-10', '09:00', '10:30', 'x', a.id)!,
      manualEntry('2026-12-10', '11:00', '11:30', 'y', b.id)!,
      manualEntry('2026-12-10', '12:00', '12:15', 'z')!,
    ];
    const sum = summarize(state, e);
    expect(sum.total).toBe(135);
    expect(sum.amount).toBe(180);
    expect(sum.clients[0]).toMatchObject({ client: 'Róża', minutes: 120, amount: 180 });
    expect(sum.clients[1]).toMatchObject({ client: 'Bez projektu', minutes: 15 });
    const csv = entriesCsv(state, e);
    expect(csv.split('\r\n')[1]).toBe('2026-12-10;09:00;10:30;90;1,5;x;Strona;Róża;120;180');
  });
});

describe('wersja i kopia zapasowa', () => {
  it('czyta dziennik wersji', () => {
    const r = parseChangelog('# X\n\n## 1.2.0 · 1.01.2027\n- jedno\n- drugie\n\n## 1.1.0 · 2.12.2026\n- stare');
    expect(r).toEqual([
      { version: '1.2.0', date: '1.01.2027', items: ['jedno', 'drugie'] },
      { version: '1.1.0', date: '2.12.2026', items: ['stare'] },
    ]);
    expect(RELEASES[0].items.length).toBeGreaterThan(0);
  });

  it('wczytuje kopię z urządzenia bez nadpisywania nowszych wersji', () => {
    const backup = run([{ type: 'add', text: 'Stare' }, { type: 'add', text: 'Tylko w kopii' }]);
    const old = backup.tasks.find((t) => t.title === 'Stare')!;
    const local: AppData = { ...emptyData(), tasks: [{ ...old, title: 'Nowsze', updatedAt: '2999-01-01T00:00:00.000Z' }] };
    const parsed = backupToBundle(JSON.parse(JSON.stringify(backup)))!;
    const merged = reducer(local, { type: 'mergeRemote', ...parsed.bundle });
    expect(merged.tasks.map((t) => t.title).sort()).toEqual(['Nowsze', 'Tylko w kopii']);
  });

  it('wczytuje eksport z serwera i odrzuca obce pliki', () => {
    const t = run([{ type: 'add', text: 'Z serwera' }]).tasks[0];
    const parsed = backupToBundle({ records: [{ kind: 'task', id: t.id, updatedAt: t.updatedAt, deleted: false, data: t }, { kind: 'zle', id: 'x' }] })!;
    expect(parsed.count).toBe(1);
    expect(reducer(emptyData(), { type: 'mergeRemote', ...parsed.bundle }).tasks[0].title).toBe('Z serwera');
    expect(backupToBundle({ foo: 1 })).toBeNull();
  });
});

describe('Co nowego: zmiany w panelu admina', () => {
  it('ukrywa punkty o panelu admina przed zwykłymi kontami', async () => {
    const { releasesFor } = await import('../data/changelog');
    const list = parseChangelog('## 2.0 · x\n- Panel admina: statystyki\n## 1.9 · y\n- Nowa lista\n- Panel admina: tabela\n');
    expect(releasesFor(true, list).map((r) => r.items.length)).toEqual([1, 2]);
    const user = releasesFor(false, list);
    expect(user.map((r) => r.version)).toEqual(['1.9']);
    expect(user[0].items).toEqual(['Nowa lista']);
  });
});
