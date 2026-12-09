import type { AppData, ShopItem, ShopList } from '../data/types';
import { newId } from '../lib/id';

/** Lista „Gdziekolwiek” – produkty bez konkretnego sklepu. Nie jest rekordem, zawsze istnieje. */
export const ANY = 'any';

export const SHOP_SUGGESTIONS = ['Biedronka', 'Lidl', 'Rossmann', 'Apteka', 'Warzywniak', 'Piekarnia', 'Market budowlany', 'Drogeria'];

export const shops = (state: AppData): ShopList[] =>
  [...(state.shops ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));

export function listName(state: AppData, listId: string): string {
  if (listId === ANY) return 'Gdziekolwiek';
  return (state.shops ?? []).find((s) => s.id === listId)?.name ?? 'Gdziekolwiek';
}

/** Sklep usunięty na innym urządzeniu → jego produkty lądują w „Gdziekolwiek”, nic nie znika. */
export function effectiveList(state: AppData, item: ShopItem): string {
  return item.listId === ANY || (state.shops ?? []).some((s) => s.id === item.listId) ? item.listId : ANY;
}

const visible = (state: AppData) => (state.shopItems ?? []).filter((i) => !i.cleared);

/** Do kupienia na danej liście (kolejność dopisania). */
export const toBuy = (state: AppData, listId: string): ShopItem[] =>
  visible(state)
    .filter((i) => !i.done && effectiveList(state, i) === listId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

/** W koszyku: odhaczone, jeszcze niewyczyszczone. listId 'all' – ze wszystkich list. */
export const inCart = (state: AppData, listId: string | 'all'): ShopItem[] =>
  visible(state)
    .filter((i) => i.done && (listId === 'all' || effectiveList(state, i) === listId))
    .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));

export const toBuyCount = (state: AppData, listId: string) => toBuy(state, listId).length;
export const allToBuyCount = (state: AppData) => visible(state).filter((i) => !i.done).length;

/** „mleko, chleb\njajka” → trzy produkty. */
export const splitItems = (text: string): string[] =>
  text
    .split(/[,;\n]/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map((s) => s.slice(0, 120));

const key = (s: string) => s.toLocaleLowerCase('pl-PL').trim();

/** Czy taki produkt już czeka na tej liście (żeby nie dopisać „mleka” dwa razy). */
export const alreadyOn = (state: AppData, listId: string, text: string) => toBuy(state, listId).some((i) => key(i.text) === key(text));

export function newItem(listId: string, text: string, now = new Date().toISOString()): ShopItem {
  return { id: newId(), listId, text, createdAt: now, updatedAt: now };
}

export function newShop(state: AppData, name: string, now = new Date().toISOString()): ShopList {
  const order = Math.max(0, ...(state.shops ?? []).map((s) => s.order ?? 0)) + 1;
  return { id: newId(), name: name.trim().slice(0, 60), order, createdAt: now, updatedAt: now };
}

/**
 * „Kupowane wcześniej”: wyczyszczone produkty z tej listy (albo ze wszystkich), bez tych, które już czekają.
 * Najświeższe najpierw, bez powtórek.
 */
export function boughtBefore(state: AppData, listId: string | 'all', limit = 12): string[] {
  const waiting = new Set(visible(state).filter((i) => !i.done).map((i) => key(i.text)));
  const seen = new Set<string>();
  const out: string[] = [];
  const past = (state.shopItems ?? [])
    .filter((i) => i.cleared && (listId === 'all' || effectiveList(state, i) === listId))
    .sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt));
  for (const i of past) {
    const k = key(i.text);
    if (seen.has(k) || waiting.has(k)) continue;
    seen.add(k);
    out.push(i.text);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Starsze kopie tego samego produktu z historii (ta sama lista, ten sam tekst) – do usunięcia,
 * żeby historia nie rosła bez końca. Zostaje najświeższa kopia, która zasila „Kupowane wcześniej”.
 */
export function staleHistory(state: AppData): ShopItem[] {
  const newest = new Map<string, ShopItem>();
  const stale: ShopItem[] = [];
  const past = (state.shopItems ?? []).filter((i) => i.cleared).sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt));
  for (const i of past) {
    const k = `${effectiveList(state, i)}|${key(i.text)}`;
    if (newest.has(k)) stale.push(i);
    else newest.set(k, i);
  }
  return stale;
}

/**
 * Lista jako zwykły tekst – do skopiowania albo wysłania w wiadomości.
 * Tylko rzeczy do kupienia; w widoku „Wszystko” pogrupowane według sklepów.
 */
export function listText(state: AppData, view: string | 'all'): string {
  const ids = view === 'all' ? [ANY, ...shops(state).map((s) => s.id)] : [view];
  const blocks = ids
    .map((id) => ({ id, items: toBuy(state, id) }))
    .filter((g) => g.items.length > 0)
    .map((g) => `${listName(state, g.id)}:\n${g.items.map((i) => `☐ ${i.text}`).join('\n')}`);
  return blocks.join('\n\n');
}
