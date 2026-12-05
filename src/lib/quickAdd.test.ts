import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './quickAdd';
import { plural } from './plural';

describe('parseQuickAdd', () => {
  it('zostawia zwykły tekst bez zmian', () => {
    expect(parseQuickAdd('Odpisać Kasi')).toEqual({ title: 'Odpisać Kasi', category: undefined });
  });
  it('wyciąga pierwszy znany hashtag, niezależnie od wielkości liter i polskich znaków', () => {
    expect(parseQuickAdd('#Praca wysłać fakturę')).toEqual({ title: 'wysłać fakturę', category: 'praca' });
    expect(parseQuickAdd('jajka #kupić')).toEqual({ title: 'jajka', category: 'zakupy' });
  });
  it('nieznane hashtagi zostają w tytule', () => {
    expect(parseQuickAdd('post #instagram')).toEqual({ title: 'post #instagram', category: undefined });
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
