import type { AppData, ModuleId } from '../data/types';
import { HABIT_SUGGESTIONS } from './habits';

/** Ankieta startowa pokazuje się tylko komuś zupełnie nowemu: bez modułów, bez własnych zadań, bez wcześniejszej ankiety. */
export function needsOnboarding(state: AppData): boolean {
  if (state.settings?.onboardedAt) return false;
  if (Object.keys(state.settings?.modules ?? {}).length > 0) return false;
  return state.tasks.every((t) => t.demo);
}

export interface Answers {
  remember: ModuleId[];
  habits: string[];
  motivation: ('companion' | 'numbers' | 'calm')[];
  space: ('gratitude' | 'prayer' | 'none')[];
  demo: 'keep' | 'clear';
}

/** Co włączyć na podstawie odpowiedzi. Niczego nie wyłączamy – ankieta tylko dokłada. */
export function modulesFrom(a: Answers): ModuleId[] {
  const out = new Set<ModuleId>(a.remember);
  if (a.habits.length > 0) out.add('habits');
  for (const m of a.motivation) if (m !== 'calm') out.add(m);
  for (const m of a.space) if (m !== 'none') out.add(m);
  return [...out];
}

/** Nawyki z podpowiedzi, których jeszcze nie ma (po nazwie). */
export function habitsFrom(state: AppData, a: Answers) {
  const have = new Set((state.habits ?? []).map((h) => h.name.toLowerCase()));
  return HABIT_SUGGESTIONS.filter((h) => a.habits.includes(h.name) && !have.has(h.name.toLowerCase()));
}
