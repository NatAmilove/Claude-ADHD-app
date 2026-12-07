import type { AppData, DateStr, GadgetSlot, PetSpecies } from '../data/types';
import { dayTarget } from './habits';
import { tadamFor } from './selectors';

// Iskierki: za każdy wpis na liście ta-dam (zrobione sprawy, odpoczynek, nawyki z osiągniętym celem)
// i za każdy dzień, w którym aplikacja była otwarta. Liczone z danych, więc nie wygasają i działają na wszystkich urządzeniach.

export const SPECIES: { id: PetSpecies; label: string; defaultName: string }[] = [
  { id: 'cat', label: 'Kotek', defaultName: 'Mruczek' },
  { id: 'fox', label: 'Lisek', defaultName: 'Rudzia' },
  { id: 'frog', label: 'Żabka', defaultName: 'Kumka' },
  { id: 'owl', label: 'Sówka', defaultName: 'Huhu' },
];

export interface Gadget {
  id: string;
  slot: GadgetSlot;
  name: string;
  price: number;
}

export const GADGETS: Gadget[] = [
  { id: 'bow', slot: 'hat', name: 'Kokardka', price: 3 },
  { id: 'wreath', slot: 'hat', name: 'Wianek', price: 6 },
  { id: 'beanie', slot: 'hat', name: 'Czapka z pomponem', price: 8 },
  { id: 'crown', slot: 'hat', name: 'Korona', price: 15 },
  { id: 'scarf', slot: 'neck', name: 'Szalik', price: 5 },
  { id: 'bowtie', slot: 'neck', name: 'Muszka', price: 6 },
  { id: 'pillow', slot: 'place', name: 'Poduszka', price: 5 },
  { id: 'plant', slot: 'place', name: 'Roślinka w doniczce', price: 8 },
  { id: 'lamp', slot: 'place', name: 'Lampka', price: 10 },
  { id: 'books', slot: 'place', name: 'Stosik książek', price: 12 },
];

export const SLOT_LABEL: Record<GadgetSlot, string> = { hat: 'Na głowę', neck: 'Na szyję', place: 'Kącik' };

export const gadget = (id: string) => GADGETS.find((g) => g.id === id);

export function earnedSparks(state: AppData): number {
  const doneTasks = state.tasks.filter((t) => t.kind === 'task' && t.status === 'done').length;
  const habits = new Map((state.habits ?? []).map((h) => [h.id, h] as const));
  const habitDays = Object.values(state.habitLogs ?? {}).filter((l) => {
    const h = habits.get(l.habitId);
    return h && l.count >= dayTarget(h);
  }).length;
  const openedDays = Object.values(state.days).filter((d) => d.opened).length;
  const doneItems = (state.items ?? []).filter((i) => i.doneAt).length;
  const closedThoughts = (state.thoughts ?? []).filter((t) => t.status !== 'open').length;
  const skippedWishes = (state.wishes ?? []).filter((w) => w.status === 'skipped').length;
  const gratitudeDays = new Set((state.gratitude ?? []).map((g) => g.date)).size;
  return doneTasks + habitDays + openedDays + doneItems + closedThoughts + skippedWishes + gratitudeDays;
}

export function spentSparks(state: AppData): number {
  return (state.pet?.owned ?? []).reduce((sum, id) => sum + (gadget(id)?.price ?? 0), 0);
}

/** Saldo nigdy nie spada poniżej zera (np. gdy ktoś cofnie zrobione zadanie po zakupie). */
export const sparkBalance = (state: AppData) => Math.max(0, earnedSparks(state) - spentSparks(state));

/** Co towarzysz „mówi” dziś. Zawsze życzliwie – nigdy nie jest smutny ani nie wypomina. */
export function petMood(state: AppData, today: DateStr): { happy: boolean; text: string } {
  const name = state.pet?.name ?? '';
  const done = tadamFor(state, today);
  const rested = done.some((t) => t.rest);
  const day = state.days[today];
  if (rested) return { happy: true, text: `${name} odpoczywa razem z Tobą. Dobrze, że o siebie dbasz.` };
  if (done.length >= 3) return { happy: true, text: `${name} robi małe salto. Sporo dziś za Tobą!` };
  if (done.length > 0) return { happy: true, text: `${name} cieszy się z każdej zrobionej rzeczy.` };
  if (day?.lowEnergy || day?.energy === 'low') return { happy: false, text: `${name} siedzi obok i nigdzie się nie spieszy.` };
  const hello = [
    `${name} jest obok. Jedna mała rzecz wystarczy.`,
    `${name} ziewa i macha na powitanie.`,
    `${name} ma dziś spokojny dzień. Ty też możesz.`,
  ];
  return { happy: false, text: hello[Number(today.slice(-2)) % hello.length] };
}
