import type {
  WishItem,
  PrayerIntention,
  GratitudeEntry,
  AppData,
  DateStr,
  DayState,
  Energy,
  GadgetSlot,
  Habit,
  HabitGoal,
  HabitLog,
  ModuleId,
  Pet,
  PetSpecies,
  Settings,
  Step,
  Task,
  Collection,
  CollectionItem,
  ImportantDate,
  Thought,
  CalEntry,
  ShopList,
  ShopItem,
  Project,
  TimeEntry,
} from '../data/types';
import { gadget, sparkBalance } from './pet';
import { MAX_PRIORITIES } from '../data/types';
import { newId } from '../lib/id';
import { toDateStr } from '../lib/date';
import { parseQuickAdd } from '../lib/quickAdd';
import { areaResolver, taskAreas } from './areas';
import { isCarried, prioritiesFor } from './selectors';

export type Action =
  | { type: 'add'; text: string; areas?: string[]; projectId?: string; planFor?: DateStr; id?: string }
  | { type: 'update'; id: string; patch: Partial<Omit<Task, 'id' | 'createdAt'>> }
  | { type: 'delete'; id: string }
  | { type: 'restore'; task: Task; index: number }
  | { type: 'addStep'; id: string; text: string }
  | { type: 'editStep'; id: string; stepId: string; text: string }
  | { type: 'removeStep'; id: string; stepId: string }
  | { type: 'moveStep'; id: string; stepId: string; dir: -1 | 1 }
  | { type: 'toggleStep'; id: string; stepId: string }
  | { type: 'plan'; id: string; date: DateStr; priority: boolean }
  | { type: 'unplan'; id: string }
  | { type: 'unplanCarried'; today: DateStr }
  | { type: 'snooze'; id: string; until: DateStr }
  | { type: 'pause'; id: string; note?: string }
  | { type: 'complete'; id: string }
  | { type: 'addDone'; text: string; rest?: boolean; id?: string }
  | { type: 'reopen'; id: string }
  | { type: 'setEnergy'; date: DateStr; energy: Energy | undefined }
  | { type: 'setLowEnergy'; date: DateStr; on: boolean }
  | { type: 'startTimer'; taskId: string; minutes: number; now?: number }
  | { type: 'clearTimer' }
  | { type: 'startStopwatch'; taskId?: string; text?: string; projectId?: string; now?: number }
  | { type: 'stopStopwatch'; now?: number }
  /** Zadanie staje się projektem: jego kroki – etapami (zwykłymi zadaniami). */
  | { type: 'taskToProject'; id: string; projectId: string }
  /** Cofnięcie zamiany w projekt: wraca zadanie, znika projekt i jego etapy. */
  | { type: 'undoTaskToProject'; task: Task; index: number; projectId: string }
  /** Usuwa projekt; jego etapy zostają jako zwykłe zadania. Wpisy czasu zostają. */
  | { type: 'deleteProject'; id: string }
  | { type: 'restoreProject'; project: Project; stageIds: string[] }
  | { type: 'addArea'; id: string; name: string }
  | { type: 'clearDemo' }
  | { type: 'replaceAll'; data: AppData }
  | { type: 'setModule'; id: ModuleId; on: boolean }
  | { type: 'setOnboarded' }
  | { type: 'addHabit'; name: string; goal: HabitGoal; emoji?: string; unit?: string; id?: string }
  | { type: 'updateHabit'; id: string; patch: Partial<Pick<Habit, 'name' | 'goal' | 'emoji' | 'unit'>> }
  | { type: 'moveHabit'; id: string; dir: -1 | 1 }
  | { type: 'deleteHabit'; id: string }
  | { type: 'logHabit'; habitId: string; date: DateStr; delta: 1 | -1 }
  | { type: 'markOpened'; date: DateStr }
  | { type: 'adoptPet'; species: PetSpecies; name: string }
  | { type: 'renamePet'; name: string }
  | { type: 'buyGadget'; id: string }
  | { type: 'wearGadget'; slot: GadgetSlot; id: string | undefined }
  | { type: 'upsert'; entity: ListEntity; record: ListRecord }
  | { type: 'remove'; entity: ListEntity; id: string }
  /** Lista przestała być wspólna dla tej osoby (usunięta, wypisana) – znika z urządzenia, bez usuwania na serwerze. */
  | { type: 'purgeLists'; ids: string[] }
  | ({ type: 'mergeRemote' } & RemoteBundle);

/** Listy rekordów modułów Kolekcje, Ważne daty i Do przemyślenia – obsługiwane wspólnie. */
export type ListEntity = 'collections' | 'items' | 'dates' | 'thoughts' | 'wishes' | 'prayers' | 'gratitude' | 'events' | 'shops' | 'shopItems' | 'projects' | 'timeEntries';
export type ListRecord = Collection | CollectionItem | ImportantDate | Thought | WishItem | PrayerIntention | GratitudeEntry | CalEntry | ShopList | ShopItem | Project | TimeEntry;
export const LIST_ENTITIES: ListEntity[] = ['collections', 'items', 'dates', 'thoughts', 'wishes', 'prayers', 'gratitude', 'events', 'shops', 'shopItems', 'projects', 'timeEntries'];

/** Wszystko, co przyszło z serwera w jednej odpowiedzi. */
export interface RemoteBundle {
  tasks: RemoteRecord<Task>[];
  days: RemoteRecord<DayState>[];
  habits?: RemoteRecord<Habit>[];
  logs?: RemoteRecord<HabitLog>[];
  settings?: RemoteRecord<Settings>[];
  pet?: RemoteRecord<Pet>[];
  collections?: RemoteRecord<Collection>[];
  items?: RemoteRecord<CollectionItem>[];
  dates?: RemoteRecord<ImportantDate>[];
  thoughts?: RemoteRecord<Thought>[];
  wishes?: RemoteRecord<WishItem>[];
  prayers?: RemoteRecord<PrayerIntention>[];
  gratitude?: RemoteRecord<GratitudeEntry>[];
  events?: RemoteRecord<CalEntry>[];
  shops?: RemoteRecord<ShopList>[];
  shopItems?: RemoteRecord<ShopItem>[];
  projects?: RemoteRecord<Project>[];
  timeEntries?: RemoteRecord<TimeEntry>[];
}

export const logKey = (habitId: string, date: DateStr) => `${habitId}_${date}`;

/** Rekord przysłany z serwera. `data` jest puste, gdy rekord usunięto. */
export interface RemoteRecord<T> {
  id: string;
  updatedAt: string;
  deleted: boolean;
  data: T | null;
}

const nowIso = () => new Date().toISOString();

const nextPlanOrder = (state: AppData) => Math.max(0, ...state.tasks.map((t) => t.planOrder ?? 0)) + 1;

function patchTask(state: AppData, id: string, fn: (t: Task) => Task): AppData {
  let changed = false;
  const tasks = state.tasks.map((t) => {
    if (t.id !== id) return t;
    changed = true;
    return { ...fn(t), updatedAt: nowIso() };
  });
  return changed ? { ...state, tasks } : state;
}

function patchSteps(state: AppData, id: string, fn: (steps: Step[]) => Step[]): AppData {
  return patchTask(state, id, (t) => {
    const steps = fn(t.steps);
    // Gdy jakiś krok jest zrobiony, a zadanie jeszcze „do zrobienia” – jest w trakcie.
    const started = steps.some((s) => s.done);
    const status = t.status === 'todo' && started ? 'doing' : t.status;
    return { ...t, steps, status };
  });
}


/** Doliczenie czasu skupienia: od startu timera do teraz, najwyżej 30 min po jego końcu (gdy ktoś zapomni zamknąć). */
export function bankFocus(state: AppData, nowMs = Date.now()): AppData {
  const tm = state.timer;
  if (!tm?.startedAt) return state;
  const start = new Date(tm.startedAt).getTime();
  const cap = new Date(tm.endsAt).getTime() + 30 * 60_000;
  const min = Math.round((Math.min(nowMs, cap) - start) / 60_000);
  if (!(min >= 1)) return state;
  const day = toDateStr(new Date(nowMs));
  const at = new Date(nowMs).toISOString();
  const tasks = state.tasks.map((t) => (t.id === tm.taskId ? { ...t, spentMin: (t.spentMin ?? 0) + min, updatedAt: at } : t));
  const d = state.days[day] ?? {};
  return { ...state, tasks, days: { ...state.days, [day]: { ...d, focusMin: (d.focusMin ?? 0) + min, updatedAt: at } } };
}

/** Zatrzymanie stopera: powstaje wpis czasu (od 1 minuty), a przy zadaniu – doliczony czas pracy. */
export function stopWatch(state: AppData, nowMs = Date.now()): AppData {
  const sw = state.stopwatch;
  if (!sw) return state;
  const base: AppData = { ...state, stopwatch: undefined };
  const min = Math.round((nowMs - new Date(sw.startedAt).getTime()) / 60_000);
  if (!(min >= 1)) return base;
  const at = new Date(nowMs).toISOString();
  const task = sw.taskId ? state.tasks.find((t) => t.id === sw.taskId) : undefined;
  const entry: TimeEntry = {
    id: newId(),
    start: sw.startedAt,
    end: at,
    minutes: min,
    text: sw.text?.trim() || task?.title || sw.taskTitle || 'Praca',
    taskId: sw.taskId,
    projectId: sw.projectId ?? task?.projectId,
    createdAt: at,
    updatedAt: at,
  };
  const next: AppData = { ...base, timeEntries: [...(state.timeEntries ?? []), entry] };
  if (!task) return next;
  next.tasks = state.tasks.map((t) => (t.id === task.id ? { ...t, spentMin: (t.spentMin ?? 0) + min, updatedAt: at } : t));
  const day = toDateStr(new Date(nowMs));
  const d = state.days[day] ?? {};
  next.days = { ...state.days, [day]: { ...d, focusMin: (d.focusMin ?? 0) + min, updatedAt: at } };
  return next;
}

/** Stoper przy tym zadaniu – zatrzymaj i zapisz. */
const stopFor = (state: AppData, taskId: string) => (state.stopwatch?.taskId === taskId ? stopWatch(state) : state);

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'add': {
      const parsed = parseQuickAdd(action.text, areaResolver(state));
      if (!parsed.title) return state;
      const at = nowIso();
      const areas = [...new Set([...(action.areas ?? []), ...parsed.areas])];
      let priority = false;
      if (action.planFor) {
        priority = prioritiesFor(state, action.planFor).length < MAX_PRIORITIES;
      }
      const task: Task = {
        id: action.id ?? newId(),
        title: parsed.title,
        kind: 'task',
        areas: areas.length ? areas : undefined,
        projectId: action.projectId,
        steps: [],
        status: 'todo',
        plannedFor: action.planFor,
        priority: action.planFor ? priority : undefined,
        planOrder: action.planFor ? nextPlanOrder(state) : undefined,
        createdAt: at,
        updatedAt: at,
      };
      return { ...state, tasks: [task, ...state.tasks] };
    }

    case 'update':
      return patchTask(state, action.id, (t) => {
        const next = { ...t, ...action.patch };
        if (action.patch.status === 'done' && t.status !== 'done') next.doneAt = nowIso();
        if (action.patch.status && action.patch.status !== 'done') next.doneAt = undefined;
        return next;
      });

    case 'addDone': {
      // Coś, co już się udało, choć nie było w planie – od razu na liście ta-dam.
      const parsed = parseQuickAdd(action.text, areaResolver(state));
      if (!parsed.title) return state;
      const at = nowIso();
      const task: Task = {
        id: action.id ?? newId(),
        title: parsed.title,
        kind: 'task',
        areas: parsed.areas.length ? parsed.areas : undefined,
        steps: [],
        status: 'done',
        doneAt: at,
        rest: action.rest || undefined,
        createdAt: at,
        updatedAt: at,
      };
      return { ...state, tasks: [task, ...state.tasks] };
    }

    case 'delete': {
      const s = stopFor(state, action.id);
      return {
        ...s,
        tasks: s.tasks.filter((t) => t.id !== action.id),
        timer: s.timer?.taskId === action.id ? undefined : s.timer,
      };
    }

    case 'restore': {
      if (state.tasks.some((t) => t.id === action.task.id)) return state;
      const tasks = [...state.tasks];
      // Nowy czas zmiany: przywrócenie ma „wygrać” z usunięciem także na innych urządzeniach.
      tasks.splice(Math.min(action.index, tasks.length), 0, { ...action.task, updatedAt: nowIso() });
      return { ...state, tasks };
    }

    case 'addStep': {
      const text = action.text.trim();
      if (!text) return state;
      return patchSteps(state, action.id, (steps) => [...steps, { id: newId(), text, done: false }]);
    }

    case 'editStep':
      return patchSteps(state, action.id, (steps) =>
        steps.map((s) => (s.id === action.stepId ? { ...s, text: action.text } : s)),
      );

    case 'removeStep':
      return patchSteps(state, action.id, (steps) => steps.filter((s) => s.id !== action.stepId));

    case 'moveStep':
      return patchSteps(state, action.id, (steps) => {
        const i = steps.findIndex((s) => s.id === action.stepId);
        const j = i + action.dir;
        if (i < 0 || j < 0 || j >= steps.length) return steps;
        const next = [...steps];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      });

    case 'toggleStep':
      return patchSteps(state, action.id, (steps) =>
        steps.map((s) => (s.id === action.stepId ? { ...s, done: !s.done } : s)),
      );

    case 'plan': {
      // Maksymalnie 3 priorytety – nadmiarowe zadanie trafia do „jeśli starczy sił”.
      const others = prioritiesFor(state, action.date).filter((t) => t.id !== action.id);
      const priority = action.priority && others.length < MAX_PRIORITIES;
      const order = nextPlanOrder(state);
      return patchTask(state, action.id, (t) => ({
        ...t,
        // Zmiana priorytetu w obrębie tego samego dnia nie przestawia kolejności.
        planOrder: t.plannedFor === action.date && t.planOrder ? t.planOrder : order,
        plannedFor: action.date,
        priority,
        snoozedUntil: undefined,
        kind: 'task',
      }));
    }

    case 'unplan':
      return patchTask(state, action.id, (t) => ({ ...t, plannedFor: undefined, priority: undefined, plannedTime: undefined }));

    case 'unplanCarried': {
      // Wszystkie sprawy przeniesione z poprzednich dni wracają do Skrzynki.
      const at = nowIso();
      let changed = false;
      const tasks = state.tasks.map((t) => {
        if (!isCarried(t, action.today)) return t;
        changed = true;
        return { ...t, plannedFor: undefined, priority: undefined, updatedAt: at };
      });
      return changed ? { ...state, tasks } : state;
    }

    case 'snooze':
      return patchTask(state, action.id, (t) => ({
        ...t,
        snoozedUntil: action.until,
        plannedFor: undefined,
        priority: undefined,
      }));

    case 'pause': {
      const s0 = stopFor(state, action.id);
      const s = patchTask(s0.timer?.taskId === action.id ? bankFocus(s0) : s0, action.id, (t) => ({
        ...t,
        status: t.status === 'todo' ? 'doing' : t.status,
        resumeNote: action.note?.trim() || t.resumeNote,
        pausedAt: nowIso(),
      }));
      return s.timer?.taskId === action.id ? { ...s, timer: undefined } : s;
    }

    case 'complete': {
      const s0 = stopFor(state, action.id);
      const s = patchTask(s0.timer?.taskId === action.id ? bankFocus(s0) : s0, action.id, (t) => ({
        ...t,
        status: 'done',
        doneAt: nowIso(),
        pausedAt: undefined,
        resumeNote: undefined,
      }));
      return s.timer?.taskId === action.id ? { ...s, timer: undefined } : s;
    }

    case 'reopen':
      return patchTask(state, action.id, (t) => ({
        ...t,
        status: t.steps.some((st) => st.done) ? 'doing' : 'todo',
        doneAt: undefined,
      }));

    case 'setEnergy': {
      const day = { ...state.days[action.date], energy: action.energy, updatedAt: nowIso() };
      return { ...state, days: { ...state.days, [action.date]: day } };
    }

    case 'setLowEnergy': {
      const day = { ...state.days[action.date], lowEnergy: action.on, updatedAt: nowIso() };
      return { ...state, days: { ...state.days, [action.date]: day } };
    }

    case 'startTimer': {
      const now = action.now ?? Date.now();
      // „Jeszcze 5 minut”: najpierw doliczamy to, co już było.
      const base = stopWatch(state.timer ? bankFocus(state, now) : state, now);
      return {
        ...base,
        timer: {
          taskId: action.taskId,
          minutes: action.minutes,
          endsAt: new Date(now + action.minutes * 60_000).toISOString(),
          startedAt: new Date(now).toISOString(),
        },
      };
    }

    case 'clearTimer':
      return state.timer ? { ...bankFocus(state), timer: undefined } : state;

    case 'startStopwatch': {
      const now = action.now ?? Date.now();
      // Naraz działa jedno mierzenie czasu: odliczanie i poprzedni stoper zapisują się i kończą.
      let base = state.timer ? { ...bankFocus(state, now), timer: undefined } : state;
      base = stopWatch(base, now);
      const task = action.taskId ? base.tasks.find((t) => t.id === action.taskId) : undefined;
      if (task && task.status === 'todo') base = patchTask(base, task.id, (t) => ({ ...t, status: 'doing' }));
      return {
        ...base,
        stopwatch: {
          startedAt: new Date(now).toISOString(),
          taskId: task?.id,
          taskTitle: task?.title,
          text: action.text?.trim() || undefined,
          projectId: action.projectId ?? task?.projectId,
        },
      };
    }

    case 'stopStopwatch':
      return stopWatch(state, action.now);

    case 'addArea': {
      const name = action.name.trim();
      if (!name) return state;
      const own = state.settings?.areas ?? [];
      if (own.some((a) => a.id === action.id)) return state;
      const settings: Settings = { modules: {}, ...state.settings, areas: [...own, { id: action.id, name }], updatedAt: nowIso() };
      return { ...state, settings };
    }

    case 'taskToProject': {
      const base = stopFor(state, action.id);
      const t = base.tasks.find((x) => x.id === action.id);
      if (!t || t.kind !== 'task') return state;
      const at = nowIso();
      const areas = taskAreas(t);
      const project: Project = {
        id: action.projectId,
        name: t.title,
        description: t.description,
        areas: areas.length ? areas : undefined,
        due: t.due,
        createdAt: at,
        updatedAt: at,
      };
      // Każdy krok to etap. Kolejność zachowana dzięki rosnącym datom utworzenia.
      const t0 = Date.now();
      const stages: Task[] = t.steps.map((st, i) => {
        const c = new Date(t0 + i).toISOString();
        return {
          id: newId(),
          title: st.text,
          kind: 'task',
          projectId: project.id,
          areas: project.areas,
          steps: [],
          status: st.done ? 'done' : 'todo',
          doneAt: st.done ? at : undefined,
          createdAt: c,
          updatedAt: at,
        };
      });
      return {
        ...base,
        tasks: [...stages, ...base.tasks.filter((x) => x.id !== t.id)],
        projects: [...(base.projects ?? []), project],
        timer: base.timer?.taskId === t.id ? undefined : base.timer,
      };
    }

    case 'undoTaskToProject': {
      const tasks = state.tasks.filter((x) => x.projectId !== action.projectId && x.id !== action.task.id);
      const i = Math.max(0, Math.min(action.index, tasks.length));
      tasks.splice(i, 0, { ...action.task, updatedAt: nowIso() });
      return { ...state, tasks, projects: (state.projects ?? []).filter((p) => p.id !== action.projectId) };
    }

    case 'deleteProject': {
      const at = nowIso();
      return {
        ...state,
        tasks: state.tasks.map((x) => (x.projectId === action.id ? { ...x, projectId: undefined, updatedAt: at } : x)),
        projects: (state.projects ?? []).filter((p) => p.id !== action.id),
        stopwatch: state.stopwatch?.projectId === action.id ? { ...state.stopwatch, projectId: undefined } : state.stopwatch,
      };
    }

    case 'restoreProject': {
      const at = nowIso();
      const ids = new Set(action.stageIds);
      return {
        ...state,
        tasks: state.tasks.map((x) => (ids.has(x.id) ? { ...x, projectId: action.project.id, updatedAt: at } : x)),
        projects: [...(state.projects ?? []).filter((p) => p.id !== action.project.id), { ...action.project, updatedAt: at }],
      };
    }

    case 'clearDemo': {
      const tasks = state.tasks.filter((t) => !t.demo);
      const timerOk = state.timer && tasks.some((t) => t.id === state.timer!.taskId);
      return { ...state, tasks, timer: timerOk ? state.timer : undefined };
    }

    case 'replaceAll':
      return action.data;

    case 'setModule': {
      const settings: Settings = {
        ...state.settings,
        modules: { ...state.settings?.modules, [action.id]: action.on },
        updatedAt: nowIso(),
      };
      return { ...state, settings };
    }

    case 'setOnboarded': {
      const now = nowIso();
      return { ...state, settings: { modules: {}, ...state.settings, onboardedAt: now, updatedAt: now } };
    }

    case 'addHabit': {
      const name = action.name.trim();
      if (!name) return state;
      const habits = state.habits ?? [];
      const at = nowIso();
      const habit: Habit = {
        id: action.id ?? newId(),
        name,
        emoji: action.emoji,
        unit: action.unit?.trim() || undefined,
        goal: cleanGoal(action.goal),
        order: Math.max(0, ...habits.map((h) => h.order)) + 1,
        createdAt: at,
        updatedAt: at,
      };
      return { ...state, habits: [...habits, habit] };
    }

    case 'updateHabit': {
      const habits = (state.habits ?? []).map((h) => {
        if (h.id !== action.id) return h;
        const next = { ...h, ...action.patch, updatedAt: nowIso() };
        if (action.patch.goal) next.goal = cleanGoal(action.patch.goal);
        if (!next.name.trim()) next.name = h.name;
        return next;
      });
      return { ...state, habits };
    }

    case 'moveHabit': {
      const list = sortedHabits(state);
      const i = list.findIndex((h) => h.id === action.id);
      const j = i + action.dir;
      if (i < 0 || j < 0 || j >= list.length) return state;
      const a = list[i];
      const b = list[j];
      const at = nowIso();
      const habits = (state.habits ?? []).map((h) =>
        h.id === a.id ? { ...h, order: b.order, updatedAt: at } : h.id === b.id ? { ...h, order: a.order, updatedAt: at } : h,
      );
      return { ...state, habits };
    }

    case 'deleteHabit': {
      const habits = (state.habits ?? []).filter((h) => h.id !== action.id);
      const habitLogs = Object.fromEntries(
        Object.entries(state.habitLogs ?? {}).filter(([, l]) => l.habitId !== action.id),
      );
      return { ...state, habits, habitLogs };
    }

    case 'logHabit': {
      const key = logKey(action.habitId, action.date);
      const prev = state.habitLogs?.[key]?.count ?? 0;
      const count = Math.max(0, Math.min(99, prev + action.delta));
      if (count === prev) return state;
      const log: HabitLog = { habitId: action.habitId, date: action.date, count, updatedAt: nowIso() };
      return { ...state, habitLogs: { ...state.habitLogs, [key]: log } };
    }

    case 'markOpened': {
      if (state.days[action.date]?.opened) return state;
      const day = { ...state.days[action.date], opened: true, updatedAt: nowIso() };
      return { ...state, days: { ...state.days, [action.date]: day } };
    }

    case 'adoptPet': {
      const at = nowIso();
      const name = action.name.trim().slice(0, 30) || 'Towarzysz';
      const pet: Pet = state.pet
        ? { ...state.pet, species: action.species, name, updatedAt: at }
        : { species: action.species, name, owned: [], wearing: {}, createdAt: at, updatedAt: at };
      return { ...state, pet };
    }

    case 'renamePet': {
      const name = action.name.trim().slice(0, 30);
      if (!state.pet || !name) return state;
      return { ...state, pet: { ...state.pet, name, updatedAt: nowIso() } };
    }

    case 'buyGadget': {
      const g = gadget(action.id);
      if (!state.pet || !g || state.pet.owned.includes(g.id) || sparkBalance(state) < g.price) return state;
      const pet: Pet = {
        ...state.pet,
        owned: [...state.pet.owned, g.id],
        wearing: { ...state.pet.wearing, [g.slot]: g.id },
        updatedAt: nowIso(),
      };
      return { ...state, pet };
    }

    case 'wearGadget': {
      if (!state.pet) return state;
      if (action.id && (!state.pet.owned.includes(action.id) || gadget(action.id)?.slot !== action.slot)) return state;
      const wearing = { ...state.pet.wearing, [action.slot]: action.id };
      if (!action.id) delete wearing[action.slot];
      return { ...state, pet: { ...state.pet, wearing, updatedAt: nowIso() } };
    }

    case 'upsert': {
      const list = (state[action.entity] ?? []) as ListRecord[];
      const record = { ...action.record, updatedAt: nowIso() };
      const exists = list.some((r) => r.id === record.id);
      const next = exists ? list.map((r) => (r.id === record.id ? record : r)) : [...list, record];
      return { ...state, [action.entity]: next };
    }

    case 'purgeLists': {
      const gone = new Set(action.ids);
      return {
        ...state,
        shops: (state.shops ?? []).filter((s) => !gone.has(s.id)),
        shopItems: (state.shopItems ?? []).filter((i) => !gone.has(i.listId)),
      };
    }
    case 'remove': {
      const next: AppData = { ...state, [action.entity]: ((state[action.entity] ?? []) as ListRecord[]).filter((r) => r.id !== action.id) };
      // Usunięcie kolekcji usuwa też jej pozycje.
      if (action.entity === 'collections') next.items = (state.items ?? []).filter((i) => i.collectionId !== action.id);
      return next;
    }

    case 'mergeRemote':
      return mergeRemote(state, action.tasks, action.days, action);
  }
}

function cleanGoal(g: HabitGoal): HabitGoal {
  const max = g.per === 'day' ? 30 : 7;
  return { per: g.per === 'week' ? 'week' : 'day', times: Math.max(1, Math.min(max, Math.round(g.times) || 1)) };
}

export function sortedHabits(state: AppData): Habit[] {
  return [...(state.habits ?? [])].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

/** Łączy zmiany z serwera z danymi lokalnymi. Wygrywa nowsza zmiana (porównanie `updatedAt`). */
export function mergeRemote(
  state: AppData,
  tasks: RemoteRecord<Task>[],
  days: RemoteRecord<DayState>[],
  extra: Partial<RemoteBundle> = {},
): AppData {
  const habitsIn = extra.habits ?? [];
  const logsIn = extra.logs ?? [];
  const settingsIn = extra.settings ?? [];
  const petIn = extra.pet ?? [];
  const listsIn = LIST_ENTITIES.some((e) => (extra[e] ?? []).length > 0);
  if (tasks.length === 0 && days.length === 0 && habitsIn.length === 0 && logsIn.length === 0 && settingsIn.length === 0 && petIn.length === 0 && !listsIn) {
    return state;
  }
  const byId = new Map(state.tasks.map((t) => [t.id, t] as const));
  const fresh: Task[] = [];
  for (const r of tasks) {
    const local = byId.get(r.id);
    if (local && local.updatedAt > r.updatedAt) continue; // lokalna zmiana jest nowsza – zostaje
    if (r.deleted || !r.data) {
      byId.delete(r.id);
    } else if (local) {
      byId.set(r.id, { ...r.data, id: r.id, updatedAt: r.updatedAt });
    } else {
      byId.delete(r.id);
      fresh.push({ ...r.data, id: r.id, updatedAt: r.updatedAt });
    }
  }
  // Zachowujemy lokalną kolejność; nowe sprawy z innych urządzeń trafiają na górę.
  const kept = state.tasks.filter((t) => byId.has(t.id)).map((t) => byId.get(t.id)!);
  const nextTasks = [...fresh.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), ...kept];

  const nextDays = { ...state.days };
  for (const r of days) {
    const local = nextDays[r.id];
    if (local?.updatedAt && local.updatedAt > r.updatedAt) continue;
    if (r.deleted || !r.data) delete nextDays[r.id];
    else nextDays[r.id] = { ...(Array.isArray(r.data) ? {} : r.data), updatedAt: r.updatedAt };
  }

  const timerOk = !state.timer || nextTasks.some((t) => t.id === state.timer!.taskId);
  const next: AppData = { ...state, tasks: nextTasks, days: nextDays, timer: timerOk ? state.timer : undefined };

  if (habitsIn.length > 0) {
    const map = new Map((state.habits ?? []).map((h) => [h.id, h] as const));
    for (const r of habitsIn) {
      const local = map.get(r.id);
      if (local && local.updatedAt > r.updatedAt) continue;
      if (r.deleted || !r.data) map.delete(r.id);
      else map.set(r.id, { ...r.data, id: r.id, updatedAt: r.updatedAt });
    }
    next.habits = [...map.values()];
  }
  if (logsIn.length > 0) {
    const logs = { ...state.habitLogs };
    for (const r of logsIn) {
      const local = logs[r.id];
      if (local && local.updatedAt > r.updatedAt) continue;
      if (r.deleted || !r.data) delete logs[r.id];
      else logs[r.id] = { ...r.data, updatedAt: r.updatedAt };
    }
    next.habitLogs = logs;
  }
  for (const r of settingsIn) {
    const local = next.settings;
    if (local?.updatedAt && local.updatedAt > r.updatedAt) continue;
    if (r.deleted || !r.data) next.settings = undefined;
    else next.settings = { ...r.data, modules: { ...(Array.isArray(r.data.modules) ? {} : r.data.modules) }, updatedAt: r.updatedAt };
  }
  for (const r of petIn) {
    if (next.pet && next.pet.updatedAt > r.updatedAt) continue;
    if (r.deleted || !r.data) next.pet = undefined;
    else {
      const d = r.data;
      // Kupione gadżety nigdy nie znikają: przy konflikcie łączymy obie listy.
      const owned = [...new Set([...(next.pet?.owned ?? []), ...(d.owned ?? [])])];
      next.pet = { ...d, owned, wearing: Array.isArray(d.wearing) ? {} : { ...d.wearing }, updatedAt: r.updatedAt };
    }
  }
  for (const e of LIST_ENTITIES) {
    const incoming = (extra[e] ?? []) as RemoteRecord<ListRecord>[];
    if (incoming.length === 0) continue;
    const map = new Map(((state[e] ?? []) as ListRecord[]).map((r) => [r.id, r] as const));
    for (const r of incoming) {
      const local = map.get(r.id);
      if (local && local.updatedAt > r.updatedAt) continue;
      if (r.deleted || !r.data) map.delete(r.id);
      else map.set(r.id, { ...r.data, id: r.id, updatedAt: r.updatedAt });
    }
    (next as unknown as Record<ListEntity, ListRecord[]>)[e] = [...map.values()];
  }
  return next;
}
