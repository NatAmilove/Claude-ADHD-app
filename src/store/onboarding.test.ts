import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import { demoData } from '../data/demo';
import type { AppData } from '../data/types';
import { reducer, type Action } from './reducer';
import { habitsFrom, modulesFrom, needsOnboarding, type Answers } from './onboarding';

const run = (actions: Action[], s: AppData = emptyData()) => actions.reduce(reducer, s);
const base: Answers = { remember: [], habits: [], motivation: [], space: [], demo: 'keep' };

describe('Ankieta startowa', () => {
  it('pokazuje się tylko komuś nowemu (same przykłady, bez modułów)', () => {
    expect(needsOnboarding(demoData())).toBe(true);
    expect(needsOnboarding(run([{ type: 'setOnboarded' }], demoData()))).toBe(false);
    expect(needsOnboarding(run([{ type: 'setModule', id: 'habits', on: true }], demoData()))).toBe(false);
    expect(needsOnboarding(run([{ type: 'add', text: 'Moje', id: 'x' }], demoData()))).toBe(false);
  });

  it('setModule nie gubi daty ankiety', () => {
    const s = run([{ type: 'setOnboarded' }, { type: 'setModule', id: 'dates', on: true }]);
    expect(s.settings?.onboardedAt).toBeTruthy();
    expect(s.settings?.modules.dates).toBe(true);
  });

  it('odpowiedzi włączają moduły; „spokój” i „nie, dziękuję” nic nie dokładają', () => {
    expect(modulesFrom({ ...base, remember: ['dates'], motivation: ['companion'], space: ['gratitude'] }).sort()).toEqual(['companion', 'dates', 'gratitude']);
    expect(modulesFrom({ ...base, motivation: ['calm'], space: ['none'] })).toEqual([]);
    expect(modulesFrom({ ...base, habits: ['Woda'] })).toEqual(['habits']);
  });

  it('nie dodaje nawyku, który już jest', () => {
    const s = run([{ type: 'addHabit', name: 'woda', goal: { times: 6, per: 'day' } }]);
    expect(habitsFrom(s, { ...base, habits: ['Woda', 'Spacer'] }).map((h) => h.name)).toEqual(['Spacer']);
  });
});
