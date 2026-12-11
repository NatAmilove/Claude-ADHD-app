import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './quickAdd';
import { plural } from './plural';

describe('parseQuickAdd', () => {
  it('zostawia zwykły tekst bez zmian', () => {
    expect(parseQuickAdd('Odpisać Kasi')).toEqual({ title: 'Odpisać Kasi', areas: [] });
  });
  it('wyciąga znane hashtagi jako obszary, niezależnie od wielkości liter i polskich znaków', () => {
    expect(parseQuickAdd('#Praca wysłać fakturę')).toEqual({ title: 'wysłać fakturę', areas: ['praca'] });
    expect(parseQuickAdd('jajka #kupić')).toEqual({ title: 'jajka', areas: ['zakupy'] });
    expect(parseQuickAdd('obiad #gotowanie #rodzina')).toEqual({ title: 'obiad', areas: ['dom', 'rodzina'] });
  });
  it('nieznane hashtagi zostają w tytule', () => {
    expect(parseQuickAdd('post #instagram')).toEqual({ title: 'post #instagram', areas: [] });
  });
  it('własny resolver rozpoznaje własne obszary', () => {
    const r = (t: string) => (t.toLowerCase() === 'ogród' ? 'a-ogrod' : undefined);
    expect(parseQuickAdd('podlać #Ogród #dom', r)).toEqual({ title: 'podlać #dom', areas: ['a-ogrod'] });
  });
});

describe('plural', () => {
  it('odmienia po polsku', () => {
    const f: [string, string, string] = ['sprawa', 'sprawy', 'spraw'];
    expect([1, 2, 4, 5, 12, 22, 25].map((n) => plural(n, f))).toEqual([
      'sprawa', 'sprawy', 'sprawy', 'spraw', 'spraw', 'sprawy', 'spraw',
    ]);
  });
});
