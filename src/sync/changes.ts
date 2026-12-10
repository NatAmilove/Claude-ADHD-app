import type { AppData, DayState, Habit, HabitLog, Pet, Settings, Task } from '../data/types';
import type { ListRecord, RemoteBundle, RemoteRecord } from '../store/reducer';

// Czyste funkcje synchronizacji: co wysłać na serwer i jak zapamiętać, co już jest zsynchronizowane.

export const KINDS = ['task', 'day', 'habit', 'hlog', 'settings', 'pet', 'coll', 'citem', 'idate', 'thought', 'wish', 'prayer', 'grat', 'cal', 'shop', 'sitem', 'proj', 'time'] as const;
export type Kind = (typeof KINDS)[number];

export interface Change {
  kind: Kind;
  id: string;
  updatedAt: string;
  deleted: boolean;
  data: Task | DayState | Habit | HabitLog | Settings | Pet | ListRecord | null;
}

/** Wersje rekordów (updatedAt), które serwer już zna. */
export type SyncedMap = Record<Kind, Record<string, string>>;

export const emptySynced = (): SyncedMap => ({
  task: {},
  day: {},
  habit: {},
  hlog: {},
  settings: {},
  pet: {},
  coll: {},
  citem: {},
  idate: {},
  thought: {},
  wish: {},
  prayer: {},
  grat: {},
  cal: {},
  shop: {},
  sitem: {},
  proj: {},
  time: {},
});

/** Uzupełnia mapę zapisaną przez starszą wersję aplikacji (bez nowych rodzajów rekordów). */
export const normalizeSynced = (s: Partial<SyncedMap> | undefined): SyncedMap => ({ ...emptySynced(), ...s });

type LocalMap = Map<string, { updatedAt?: string; data: Change['data'] }>;

function toMap(entries: [string, { updatedAt?: string }][]): LocalMap {
  return new Map(entries.map(([id, data]) => [id, { updatedAt: data.updatedAt, data: data as Change['data'] }]));
}

/** Rekordy lokalne według rodzaju. Rekord bez updatedAt nie jest synchronizowany. */
function localRecords(state: AppData): Record<Kind, LocalMap> {
  return {
    task: toMap(state.tasks.map((t) => [t.id, t])),
    day: toMap(Object.entries(state.days)),
    habit: toMap((state.habits ?? []).map((h) => [h.id, h])),
    hlog: toMap(Object.entries(state.habitLogs ?? {})),
    settings: toMap(state.settings ? [['main', state.settings]] : []),
    pet: toMap(state.pet ? [['main', state.pet]] : []),
    coll: toMap((state.collections ?? []).map((r) => [r.id, r])),
    citem: toMap((state.items ?? []).map((r) => [r.id, r])),
    idate: toMap((state.dates ?? []).map((r) => [r.id, r])),
    thought: toMap((state.thoughts ?? []).map((r) => [r.id, r])),
    wish: toMap((state.wishes ?? []).map((r) => [r.id, r])),
    prayer: toMap((state.prayers ?? []).map((r) => [r.id, r])),
    grat: toMap((state.gratitude ?? []).map((r) => [r.id, r])),
    cal: toMap((state.events ?? []).map((r) => [r.id, r])),
    shop: toMap((state.shops ?? []).map((r) => [r.id, r])),
    sitem: toMap((state.shopItems ?? []).map((r) => [r.id, r])),
    proj: toMap((state.projects ?? []).map((r) => [r.id, r])),
    time: toMap((state.timeEntries ?? []).map((r) => [r.id, r])),
  };
}

/** Te rodzaje usuwamy na serwerze, gdy znikną lokalnie. Dni i ustawienia tylko nadpisujemy. */
const TOMBSTONED: Kind[] = ['task', 'habit', 'hlog', 'coll', 'citem', 'idate', 'thought', 'wish', 'prayer', 'grat', 'cal', 'shop', 'sitem', 'proj', 'time'];

/** Zmiany lokalne, których serwer jeszcze nie ma. */
export function collectChanges(state: AppData, syncedIn: SyncedMap, now = new Date().toISOString()): Change[] {
  const synced = normalizeSynced(syncedIn);
  const local = localRecords(state);
  const out: Change[] = [];
  for (const kind of KINDS) {
    for (const [id, r] of local[kind]) {
      if (r.updatedAt && synced[kind][id] !== r.updatedAt) {
        out.push({ kind, id, updatedAt: r.updatedAt, deleted: false, data: r.data });
      }
    }
    if (TOMBSTONED.includes(kind)) {
      for (const id of Object.keys(synced[kind])) {
        if (!local[kind].has(id)) out.push({ kind, id, updatedAt: now, deleted: true, data: null });
      }
    }
  }
  return out;
}

/** Zapamiętuje rekordy wysłane lub odebrane jako zsynchronizowane. */
export function markSynced(
  syncedIn: SyncedMap,
  records: { kind: string; id: string; updatedAt: string; deleted: boolean }[],
): SyncedMap {
  const synced = normalizeSynced(syncedIn);
  const next = Object.fromEntries(KINDS.map((k) => [k, { ...synced[k] }])) as SyncedMap;
  for (const r of records) {
    const bucket = next[r.kind as Kind];
    if (!bucket) continue; // rodzaj nieznany tej wersji aplikacji
    if (r.deleted) delete bucket[r.id];
    else bucket[r.id] = r.updatedAt;
  }
  return next;
}

export function splitRemote(changes: Change[]): Required<RemoteBundle> {
  const out: Required<RemoteBundle> = {
    tasks: [],
    days: [],
    habits: [],
    logs: [],
    settings: [],
    pet: [],
    collections: [],
    items: [],
    dates: [],
    thoughts: [],
    wishes: [],
    prayers: [],
    gratitude: [],
    events: [],
    shops: [],
    shopItems: [],
    projects: [],
    timeEntries: [],
  };
  const target = {
    task: out.tasks,
    day: out.days,
    habit: out.habits,
    hlog: out.logs,
    settings: out.settings,
    pet: out.pet,
    coll: out.collections,
    citem: out.items,
    idate: out.dates,
    thought: out.thoughts,
    wish: out.wishes,
    prayer: out.prayers,
    grat: out.gratitude,
    cal: out.events,
    shop: out.shops,
    sitem: out.shopItems,
    proj: out.projects,
    time: out.timeEntries,
  } as Record<Kind, RemoteRecord<unknown>[]>;
  for (const c of changes) {
    target[c.kind]?.push({ id: c.id, updatedAt: c.updatedAt, deleted: c.deleted, data: c.data });
  }
  return out;
}
