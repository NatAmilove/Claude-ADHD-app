import type { AppData, Category, Task } from '../data/types';

// Obszary życia: Dom, Praca, Rodzina… Jedna sprawa może mieć kilka obszarów.
// Zastępują dawne kategorie. Starych danych nie przepisujemy – obszar liczymy z kategorii przy wyświetlaniu.

export interface Area {
  id: string;
  name: string;
}

export const DEFAULT_AREAS: Area[] = [
  { id: 'dom', name: 'Dom' },
  { id: 'praca', name: 'Praca' },
  { id: 'rodzina', name: 'Rodzina' },
  { id: 'zdrowie', name: 'Zdrowie' },
  { id: 'finanse', name: 'Finanse' },
  { id: 'ja', name: 'Ja' },
];

/** Dawna kategoria → obszar. Gotowanie trafia do Domu, „Inne” zostaje bez obszaru. */
const FROM_CATEGORY: Record<Category, string | undefined> = {
  dom: 'dom',
  gotowanie: 'dom',
  praca: 'praca',
  rodzina: 'rodzina',
  zakupy: 'zakupy',
  inne: undefined,
};
const ZAKUPY: Area = { id: 'zakupy', name: 'Zakupy' };

export function taskAreas(t: Pick<Task, 'areas' | 'category'>): string[] {
  if (t.areas) return t.areas;
  const a = t.category ? FROM_CATEGORY[t.category] : undefined;
  return a ? [a] : [];
}

/** Wszystkie obszary: wbudowane, własne i „Zakupy”, jeśli któraś sprawa miała taką kategorię. */
export function allAreas(state: AppData): Area[] {
  const own = state.settings?.areas ?? [];
  const list = [...DEFAULT_AREAS, ...own.filter((a) => !DEFAULT_AREAS.some((d) => d.id === a.id))];
  const used = new Set([...state.tasks.flatMap((t) => taskAreas(t)), ...(state.projects ?? []).flatMap((p) => p.areas ?? [])]);
  if (used.has('zakupy') && !list.some((a) => a.id === 'zakupy')) list.push(ZAKUPY);
  return list;
}

export const areaName = (state: AppData, id: string) => allAreas(state).find((a) => a.id === id)?.name ?? id;

export const normalizeTag = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .trim();

/** Hashtag z szybkiego dodawania → id obszaru (po nazwie albo dawnym słowie, np. #gotowanie → Dom). */
export function areaResolver(state: AppData): (tag: string) => string | undefined {
  const byName = new Map(allAreas(state).map((a) => [normalizeTag(a.name), a.id] as const));
  const legacy: Record<string, string> = { gotowanie: 'dom', obiad: 'dom', zakupy: 'zakupy', kupic: 'zakupy' };
  return (tag) => byName.get(normalizeTag(tag)) ?? legacy[normalizeTag(tag)];
}

/** Nowy własny obszar – id z nazwy, unikalne. */
export function newAreaId(state: AppData, name: string): string {
  const base = normalizeTag(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'obszar';
  const taken = new Set(allAreas(state).map((a) => a.id));
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  return id;
}
