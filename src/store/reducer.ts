import type { AppData, Category, DateStr, DayState, Energy, Step, Task } from '../data/types';
import { MAX_PRIORITIES } from '../data/types';
import { newId } from '../lib/id';
import { parseQuickAdd } from '../lib/quickAdd';
import { prioritiesFor } from './selectors';

export type Action =
  | { type: 'add'; text: string; category?: Category; planFor?: DateStr; id?: string }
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
  | { type: 'snooze'; id: string; until: DateStr }
  | { type: 'pause'; id: string; note?: string }
  | { type: 'complete'; id: string }
  | { type: 'reopen'; id: string }
  | { type: 'setEnergy'; date: DateStr; energy: Energy | undefined }
  | { type: 'setLowEnergy'; date: DateStr; on: boolean }
  | { type: 'startTimer'; taskId: string; minutes: number; now?: number }
  | { type: 'clearTimer' }
  | { type: 'clearDemo' }
  | { type: 'replaceAll'; data: AppData }
  | { type: 'mergeRemote'; tasks: RemoteRecord<Task>[]; days: RemoteRecord<DayState>[] };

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

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'add': {
      const parsed = parseQuickAdd(action.text);
      if (!parsed.title) return state;
      const at = nowIso();
      let priority = false;
      if (action.planFor) {
        priority = prioritiesFor(state, action.planFor).length < MAX_PRIORITIES;
      }
      const task: Task = {
        id: action.id ?? newId(),
        title: parsed.title,
        kind: 'task',
        category: action.category ?? parsed.category,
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
      return patchTask(state, action.id, (t) => ({ ...t, ...action.patch }));

    case 'delete':
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.id),
        timer: state.timer?.taskId === action.id ? undefined : state.timer,
      };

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
      return patchTask(state, action.id, (t) => ({ ...t, plannedFor: undefined, priority: undefined }));

    case 'snooze':
      return patchTask(state, action.id, (t) => ({
        ...t,
        snoozedUntil: action.until,
        plannedFor: undefined,
        priority: undefined,
      }));

    case 'pause': {
      const s = patchTask(state, action.id, (t) => ({
        ...t,
        status: t.status === 'todo' ? 'doing' : t.status,
        resumeNote: action.note?.trim() || t.resumeNote,
        pausedAt: nowIso(),
      }));
      return s.timer?.taskId === action.id ? { ...s, timer: undefined } : s;
    }

    case 'complete': {
      const s = patchTask(state, action.id, (t) => ({
        ...t,
        status: 'done',
        pausedAt: undefined,
        resumeNote: undefined,
      }));
      return s.timer?.taskId === action.id ? { ...s, timer: undefined } : s;
    }

    case 'reopen':
      return patchTask(state, action.id, (t) => ({
        ...t,
        status: t.steps.some((st) => st.done) ? 'doing' : 'todo',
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
      return {
        ...state,
        timer: {
          taskId: action.taskId,
          minutes: action.minutes,
          endsAt: new Date(now + action.minutes * 60_000).toISOString(),
        },
      };
    }

    case 'clearTimer':
      return state.timer ? { ...state, timer: undefined } : state;

    case 'clearDemo': {
      const tasks = state.tasks.filter((t) => !t.demo);
      const timerOk = state.timer && tasks.some((t) => t.id === state.timer!.taskId);
      return { ...state, tasks, timer: timerOk ? state.timer : undefined };
    }

    case 'replaceAll':
      return action.data;

    case 'mergeRemote':
      return mergeRemote(state, action.tasks, action.days);
  }
}

/** Łączy zmiany z serwera z danymi lokalnymi. Wygrywa nowsza zmiana (porównanie `updatedAt`). */
export function mergeRemote(state: AppData, tasks: RemoteRecord<Task>[], days: RemoteRecord<DayState>[]): AppData {
  if (tasks.length === 0 && days.length === 0) return state;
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
  return { ...state, tasks: nextTasks, days: nextDays, timer: timerOk ? state.timer : undefined };
}
