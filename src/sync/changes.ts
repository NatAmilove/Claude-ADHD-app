import type { AppData, DayState, Task } from '../data/types';
import type { RemoteRecord } from '../store/reducer';

// Czyste funkcje synchronizacji: co wysłać na serwer i jak zapamiętać, co już jest zsynchronizowane.

export type Kind = 'task' | 'day';

export interface Change {
  kind: Kind;
  id: string;
  updatedAt: string;
  deleted: boolean;
  data: Task | DayState | null;
}

/** Wersje rekordów (updatedAt), które serwer już zna. */
export interface SyncedMap {
  task: Record<string, string>;
  day: Record<string, string>;
}

export const emptySynced = (): SyncedMap => ({ task: {}, day: {} });

/** Zmiany lokalne, których serwer jeszcze nie ma. */
export function collectChanges(state: AppData, synced: SyncedMap, now = new Date().toISOString()): Change[] {
  const out: Change[] = [];
  const present = new Set<string>();
  for (const t of state.tasks) {
    present.add(t.id);
    if (synced.task[t.id] !== t.updatedAt) {
      out.push({ kind: 'task', id: t.id, updatedAt: t.updatedAt, deleted: false, data: t });
    }
  }
  for (const id of Object.keys(synced.task)) {
    if (!present.has(id)) out.push({ kind: 'task', id, updatedAt: now, deleted: true, data: null });
  }
  for (const [date, day] of Object.entries(state.days)) {
    if (day.updatedAt && synced.day[date] !== day.updatedAt) {
      out.push({ kind: 'day', id: date, updatedAt: day.updatedAt, deleted: false, data: day });
    }
  }
  return out;
}

/** Zapamiętuje rekordy wysłane lub odebrane jako zsynchronizowane. */
export function markSynced(synced: SyncedMap, records: { kind: Kind; id: string; updatedAt: string; deleted: boolean }[]): SyncedMap {
  const next: SyncedMap = { task: { ...synced.task }, day: { ...synced.day } };
  for (const r of records) {
    if (r.deleted) delete next[r.kind][r.id];
    else next[r.kind][r.id] = r.updatedAt;
  }
  return next;
}

export function splitRemote(changes: Change[]): { tasks: RemoteRecord<Task>[]; days: RemoteRecord<DayState>[] } {
  const tasks: RemoteRecord<Task>[] = [];
  const days: RemoteRecord<DayState>[] = [];
  for (const c of changes) {
    const rec = { id: c.id, updatedAt: c.updatedAt, deleted: c.deleted, data: c.data };
    if (c.kind === 'task') tasks.push(rec as RemoteRecord<Task>);
    else if (c.kind === 'day') days.push(rec as RemoteRecord<DayState>);
  }
  return { tasks, days };
}
