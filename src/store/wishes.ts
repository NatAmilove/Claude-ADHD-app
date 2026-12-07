import type { AppData, DateStr, WishItem } from '../data/types';
import { addDays, daysBetween, parseDateStr } from '../lib/date';
import { newId } from '../lib/id';
import { plural } from '../lib/plural';

/** Ile dać sobie czasu przed decyzją. */
export const WAIT_OPTIONS: { days: number; label: string }[] = [
  { days: 1, label: 'do jutra' },
  { days: 3, label: '3 dni' },
  { days: 7, label: 'tydzień' },
  { days: 30, label: 'miesiąc' },
];

export const defaultWait = (need: boolean) => (need ? 1 : 7);

export function newWish(p: { title: string; need: boolean; link?: string; price?: number; promoUntil?: DateStr; why?: string; waitDays: number }, today: DateStr): WishItem {
  const at = new Date().toISOString();
  return {
    id: newId(),
    title: p.title.trim(),
    need: p.need,
    link: p.link?.trim() || undefined,
    price: p.price && p.price > 0 ? p.price : undefined,
    promoUntil: p.promoUntil || undefined,
    why: p.why?.trim() || undefined,
    waitUntil: addDays(today, p.waitDays),
    status: 'waiting',
    createdAt: at,
    updatedAt: at,
  };
}

export const isReady = (w: WishItem, today: DateStr) => w.status === 'waiting' && (!w.waitUntil || w.waitUntil <= today);

/** Na liście: najpierw te, na które minął czas do namysłu, potem według daty. */
export const waitingWishes = (state: AppData, today: DateStr) =>
  (state.wishes ?? [])
    .filter((w) => w.status === 'waiting')
    .sort((a, b) => Number(isReady(b, today)) - Number(isReady(a, today)) || (a.waitUntil ?? '').localeCompare(b.waitUntil ?? ''));

export const readyWishes = (state: AppData, today: DateStr) => waitingWishes(state, today).filter((w) => isReady(w, today));

export const decidedWishes = (state: AppData) =>
  (state.wishes ?? []).filter((w) => w.status !== 'waiting').sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));

/** Suma cen rzeczy, z których świadomie zrezygnowałaś. */
export const skippedTotal = (state: AppData) =>
  (state.wishes ?? []).filter((w) => w.status === 'skipped' && w.price).reduce((s, w) => s + (w.price ?? 0), 0);

export const formatPrice = (n: number) => `${n.toLocaleString('pl-PL', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} zł`;

const shortDate = (d: DateStr) => parseDateStr(d).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });

export function promoLabel(w: WishItem, today: DateStr): string | undefined {
  if (!w.promoUntil) return undefined;
  const n = daysBetween(today, w.promoUntil);
  if (n < 0) return 'promocja się skończyła';
  if (n === 0) return 'promocja do dziś';
  return `promocja do ${shortDate(w.promoUntil)}`;
}

export function waitLabel(w: WishItem, today: DateStr): string | undefined {
  if (w.status !== 'waiting' || !w.waitUntil) return undefined;
  const n = daysBetween(today, w.waitUntil);
  if (n <= 0) return 'czas na decyzję';
  return `decyzja za ${n} ${plural(n, ['dzień', 'dni', 'dni'])}`;
}

/** Promocja kończy się, zanim minie czas do namysłu. */
export const promoBeforeDecision = (w: WishItem, today: DateStr) =>
  w.status === 'waiting' && !!w.promoUntil && !!w.waitUntil && w.promoUntil >= today && w.promoUntil < w.waitUntil;
