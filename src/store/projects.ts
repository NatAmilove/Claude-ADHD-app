import type { AppData, Project, Task } from '../data/types';

// Projekty („Zjedz słonia po kawałku”): etapy to zwykłe zadania z projectId.

export const isProjectClosed = (p: Project) => !!p.doneAt || !!p.archived;

const byName = (a: Project, b: Project) => a.name.localeCompare(b.name, 'pl');

export const openProjects = (state: AppData, area?: string): Project[] =>
  (state.projects ?? []).filter((p) => !isProjectClosed(p) && (!area || (p.areas ?? []).includes(area))).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || byName(a, b));

export const closedProjects = (state: AppData): Project[] =>
  (state.projects ?? []).filter(isProjectClosed).sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt));

/** Etapy w kolejności dodania. Odpuszczone pomijamy. */
export const projectStages = (state: AppData, id: string): Task[] =>
  state.tasks.filter((t) => t.projectId === id && !t.droppedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export function projectProgress(state: AppData, id: string): { done: number; total: number } {
  const st = projectStages(state, id);
  return { done: st.filter((t) => t.status === 'done').length, total: st.length };
}

export const nextStage = (state: AppData, id: string): Task | undefined => projectStages(state, id).find((t) => t.status !== 'done');

export const projectMinutes = (state: AppData, id: string): number =>
  (state.timeEntries ?? []).filter((e) => e.projectId === id).reduce((n, e) => n + e.minutes, 0);
