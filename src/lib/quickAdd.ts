import { normalizeTag } from '../store/areas';

export interface ParsedQuickAdd {
  title: string;
  /** Obszary rozpoznane z hashtagów (#dom, #praca…). */
  areas: string[];
}

/** Domyślne rozpoznawanie, gdy nie znamy własnych obszarów użytkownika. */
const DEFAULT_TAGS: Record<string, string> = {
  dom: 'dom',
  gotowanie: 'dom',
  obiad: 'dom',
  praca: 'praca',
  rodzina: 'rodzina',
  zdrowie: 'zdrowie',
  finanse: 'finanse',
  ja: 'ja',
  zakupy: 'zakupy',
  kupic: 'zakupy',
};

/**
 * Szybkie dodawanie: zwykły tekst wystarczy. Opcjonalnie można dopisać #dom, #praca itp. (także kilka).
 * Nieznane hashtagi zostają w tytule.
 */
export function parseQuickAdd(input: string, resolve: (tag: string) => string | undefined = (t) => DEFAULT_TAGS[normalizeTag(t)]): ParsedQuickAdd {
  const areas: string[] = [];
  const title = input
    .replace(/(^|\s)#([\p{L}\p{N}-]+)/gu, (match, lead: string, tag: string) => {
      const a = resolve(tag);
      if (a) {
        if (!areas.includes(a)) areas.push(a);
        return lead;
      }
      return match;
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { title, areas };
}
