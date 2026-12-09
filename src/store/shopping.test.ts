import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import type { AppData, ShopItem } from '../data/types';
import { collectChanges, emptySynced, splitRemote } from '../sync/changes';
import { reducer } from './reducer';
import { ANY, alreadyOn, boughtBefore, effectiveList, inCart, listText, newShop, splitItems, staleHistory, toBuy } from './shopping';

const now = '2026-12-09T10:00:00.000Z';
const item = (p: Partial<ShopItem>): ShopItem => ({ id: 'i', listId: ANY, text: 'mleko', createdAt: now, updatedAt: now, ...p });
const withData = (p: Partial<AppData>): AppData => ({ ...emptyData(), ...p });

describe('Lista zakupów', () => {
  it('dzieli wpis po przecinku, średniku i nowej linii', () => {
    expect(splitItems('mleko, chleb ;jajka\n  masło  extra ,,')).toEqual(['mleko', 'chleb', 'jajka', 'masło extra']);
  });
  it('rozdziela listy sklepów, a produkty usuniętego sklepu trafiają do „Gdziekolwiek”', () => {
    const shop = newShop(emptyData(), 'Biedronka', now);
    const s = withData({ shops: [shop], shopItems: [item({ id: 'a', listId: shop.id }), item({ id: 'b', text: 'chleb' }), item({ id: 'c', listId: 'zniknal', text: 'sól' })] });
    expect(toBuy(s, shop.id).map((i) => i.id)).toEqual(['a']);
    expect(toBuy(s, ANY).map((i) => i.id).sort()).toEqual(['b', 'c']);
    expect(effectiveList(s, s.shopItems![2])).toBe(ANY);
  });
  it('nie dubluje produktu na tej samej liście (bez względu na wielkość liter)', () => {
    const s = withData({ shopItems: [item({ text: 'Mleko' })] });
    expect(alreadyOn(s, ANY, 'mleko ')).toBe(true);
    expect(alreadyOn(s, 'inny', 'mleko')).toBe(false);
  });
  it('koszyk, historia i podpowiedzi „Kupowane wcześniej”', () => {
    const s = withData({
      shopItems: [
        item({ id: 'k', text: 'jajka', done: true, doneAt: now }),
        item({ id: 'h1', text: 'Kawa', done: true, cleared: true, doneAt: '2026-12-01T10:00:00.000Z' }),
        item({ id: 'h2', text: 'kawa', done: true, cleared: true, doneAt: '2026-11-01T10:00:00.000Z' }),
        item({ id: 'h3', text: 'mleko', done: true, cleared: true, doneAt: '2026-11-02T10:00:00.000Z' }),
        item({ id: 'w', text: 'Mleko' }),
      ],
    });
    expect(inCart(s, 'all').map((i) => i.id)).toEqual(['k']);
    expect(toBuy(s, ANY).map((i) => i.id)).toEqual(['w']);
    // „mleko” już czeka na liście, „kawa” tylko raz
    expect(boughtBefore(s, 'all')).toEqual(['Kawa']);
    expect(staleHistory(s).map((i) => i.id)).toEqual(['h2']);
  });
  it('sklepy i produkty synchronizują się jako osobne rodzaje, a reszta danych zostaje nietknięta', () => {
    const base = emptyData();
    let s = reducer(base, { type: 'upsert', entity: 'shops', record: newShop(base, 'Lidl', now) });
    s = reducer(s, { type: 'upsert', entity: 'shopItems', record: item({ id: 'x' }) });
    const ch = collectChanges(s, emptySynced(), now);
    expect(ch.filter((c) => c.kind === 'shop')).toHaveLength(1);
    expect(ch.filter((c) => c.kind === 'sitem')).toHaveLength(1);
    expect(splitRemote(ch).shopItems[0].id).toBe('x');
    expect(s.tasks).toEqual(base.tasks);
  });
});

describe('Szybki eksport listy', () => {
  it('tekst z produktami do kupienia, pogrupowany według sklepów', () => {
    const shop = newShop(emptyData(), 'Lidl', now);
    const s = withData({ shops: [shop], shopItems: [item({ id: 'a', text: 'mleko' }), item({ id: 'b', text: 'chleb', listId: shop.id }), item({ id: 'c', text: 'kupione', done: true })] });
    expect(listText(s, 'all')).toBe('Gdziekolwiek:\n☐ mleko\n\nLidl:\n☐ chleb');
    expect(listText(s, shop.id)).toBe('Lidl:\n☐ chleb');
    expect(listText(withData({}), 'all')).toBe('');
  });
});
