import type { Category } from '../data/types';

const TAGS: Record<string, Category> = {
  dom: 'dom',
  gotowanie: 'gotowanie',
  obiad: 'gotowanie',
  praca: 'praca',
  rodzina: 'rodzina',
  zakupy: 'zakupy',
  kupic: 'zakupy',
  inne: 'inne',
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l');

export interface ParsedQuickAdd {
  title: string;
  category?: Category;
}

/**
 * Szybkie dodawanie: zwykły tekst wystarczy. Opcjonalnie można dopisać #dom, #praca itp.
 * Nieznane hashtagi zostają w tytule.
 */
export function parseQuickAdd(input: string): ParsedQuickAdd {
  let category: Category | undefined;
  const title = input
    .replace(/(^|\s)#([\p{L}]+)/gu, (match, lead: string, tag: string) => {
      const cat = TAGS[normalize(tag)];
      if (cat && !category) {
        category = cat;
        return lead;
      }
      return match;
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { title, category };
}
