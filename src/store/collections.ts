import type { AppData, Collection, CollectionItem, CollectionTemplate } from '../data/types';
import { newId } from '../lib/id';

export const TEMPLATES: { id: CollectionTemplate; name: string; emoji: string; shelves: string[]; hint: string }[] = [
  { id: 'books', name: 'Książki', emoji: '📚', shelves: ['Chcę przeczytać', 'Czytam', 'Przeczytane'], hint: 'Półki i notatka, na czym stanęło' },
  { id: 'courses', name: 'Kursy', emoji: '🎓', shelves: ['Chcę zrobić', 'W trakcie', 'Ukończone'], hint: 'Link i następna lekcja' },
  { id: 'gifts', name: 'Pomysły na prezenty', emoji: '🎁', shelves: ['Pomysły', 'Kupione', 'Wręczone'], hint: 'Pomysł przypisany do osoby' },
  { id: 'custom', name: 'Własna kolekcja', emoji: '✨', shelves: ['Na liście', 'W trakcie', 'Zrobione'], hint: 'Filmy, przepisy, miejsca – co chcesz' },
];

export function newCollection(state: AppData, template: CollectionTemplate, name?: string): Collection {
  const t = TEMPLATES.find((x) => x.id === template)!;
  const at = new Date().toISOString();
  return {
    id: newId(),
    name: name?.trim() || t.name,
    emoji: t.emoji,
    template,
    shelves: [...t.shelves],
    order: Math.max(0, ...(state.collections ?? []).map((c) => c.order)) + 1,
    createdAt: at,
    updatedAt: at,
  };
}

export const sortedCollections = (state: AppData) =>
  [...(state.collections ?? [])].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));

export const itemsOf = (state: AppData, collectionId: string) =>
  (state.items ?? []).filter((i) => i.collectionId === collectionId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

export const doneShelf = (c: Collection) => c.shelves.length - 1;

/** Zwykła lista z odhaczaniem. Listy z „Nowa lista” w wersji 0.3.1 (własne, z ikonką 📝) też takie są. */
export const isSimple = (c: Collection) => c.simple ?? (c.template === 'custom' && c.emoji === '📝');

/** Odhaczenie na zwykłej liście: bez daty zrobienia, więc nie zasypuje listy ta-dam ani iskierek. */
export function toggleChecked(c: Collection, item: CollectionItem): CollectionItem {
  const checked = item.shelf === doneShelf(c);
  return { ...item, shelf: checked ? 0 : doneShelf(c), doneAt: undefined, updatedAt: new Date().toISOString() };
}

export const isChecked = (c: Collection, item: CollectionItem) => item.shelf === doneShelf(c);

/** Przeniesienie na półkę. Ostatnia półka = skończone: pozycja trafia na listę ta-dam. */
export function onShelf(c: Collection, item: CollectionItem, shelf: number): CollectionItem {
  const s = Math.max(0, Math.min(doneShelf(c), shelf));
  const done = s === doneShelf(c);
  return { ...item, shelf: s, doneAt: done ? (item.doneAt ?? new Date().toISOString()) : undefined };
}

export function newItem(collectionId: string, title: string, shelf = 0, person?: string): CollectionItem {
  const at = new Date().toISOString();
  return { id: newId(), collectionId, title: title.trim(), shelf, person: person?.trim() || undefined, createdAt: at, updatedAt: at };
}

/** Pomysły na prezent dla danej osoby (z kolekcji typu „prezenty”, jeszcze nie wręczone). */
export function giftIdeasFor(state: AppData, person: string | undefined): CollectionItem[] {
  if (!person) return [];
  const key = person.trim().toLowerCase();
  const gifts = new Map((state.collections ?? []).filter((c) => c.template === 'gifts').map((c) => [c.id, c] as const));
  return (state.items ?? []).filter((i) => {
    const c = gifts.get(i.collectionId);
    return c && i.person?.trim().toLowerCase() === key && i.shelf < doneShelf(c);
  });
}
