import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import { collectChanges, emptySynced, splitRemote } from '../sync/changes';
import { mergeRemote, reducer, type Action } from './reducer';
import { earnedSparks, petMood, sparkBalance } from './pet';
import type { AppData } from '../data/types';
import { todayStr } from '../lib/date';

const run = (actions: Action[], s: AppData = emptyData()) => actions.reduce(reducer, s);
const today = todayStr();

describe('iskierki', () => {
  it('za dzień w aplikacji i za każdy wpis ta-dam (także odpoczynek i nawyki)', () => {
    const s = run([
      { type: 'markOpened', date: '2026-12-01' },
      { type: 'markOpened', date: '2026-12-01' }, // ten sam dzień liczy się raz
      { type: 'markOpened', date: '2026-12-02' },
      { type: 'addDone', text: 'Pranie' },
      { type: 'addDone', text: 'Odpoczynek', rest: true },
      { type: 'addHabit', id: 'w', name: 'Woda', goal: { times: 2, per: 'day' } },
      { type: 'logHabit', habitId: 'w', date: '2026-12-01', delta: 1 },
      { type: 'logHabit', habitId: 'w', date: '2026-12-01', delta: 1 },
      { type: 'logHabit', habitId: 'w', date: '2026-12-02', delta: 1 }, // cel niespełniony
    ]);
    expect(earnedSparks(s)).toBe(2 + 2 + 1);
  });

  it('zakup zmniejsza saldo, bez iskierek zakup się nie udaje, gadżet zostaje na zawsze', () => {
    let s = run([
      { type: 'adoptPet', species: 'fox', name: 'Rudzia' },
      { type: 'addDone', text: 'a' },
      { type: 'addDone', text: 'b' },
      { type: 'addDone', text: 'c' },
    ]);
    expect(sparkBalance(s)).toBe(3);
    s = run([{ type: 'buyGadget', id: 'scarf' }], s); // 5 – za mało
    expect(s.pet!.owned).toEqual([]);
    s = run([{ type: 'buyGadget', id: 'bow' }], s); // 3
    expect(s.pet!.owned).toEqual(['bow']);
    expect(s.pet!.wearing.hat).toBe('bow');
    expect(sparkBalance(s)).toBe(0);
    s = run([{ type: 'wearGadget', slot: 'hat', id: undefined }], s);
    expect(s.pet!.wearing.hat).toBeUndefined();
    expect(s.pet!.owned).toEqual(['bow']);
  });

  it('zmiana zwierzaka zachowuje gadżety', () => {
    let s = run([{ type: 'adoptPet', species: 'cat', name: 'Mruczek' }]);
    s = { ...s, pet: { ...s.pet!, owned: ['crown'] } };
    s = run([{ type: 'adoptPet', species: 'owl', name: 'Huhu' }], s);
    expect(s.pet).toMatchObject({ species: 'owl', name: 'Huhu', owned: ['crown'] });
  });

  it('towarzysz nigdy nie jest smutny i reaguje na ta-dam', () => {
    let s = run([{ type: 'adoptPet', species: 'frog', name: 'Kumka' }]);
    expect(petMood(s, today).text).not.toMatch(/smut|tęskni|zawiod/);
    s = run([{ type: 'addDone', text: 'Odpoczynek', rest: true }], s);
    expect(petMood(s, today)).toMatchObject({ happy: true });
    expect(petMood(s, today).text).toContain('odpoczywa');
  });

  it('synchronizuje się i przy konflikcie nie gubi kupionych gadżetów', () => {
    const s = run([{ type: 'adoptPet', species: 'cat', name: 'M' }]);
    expect(collectChanges(s, emptySynced()).map((c) => c.kind)).toContain('pet');
    const local = { ...s, pet: { ...s.pet!, owned: ['bow'], updatedAt: '2026-12-06T08:00:00.000Z' } };
    const remote = splitRemote([
      { kind: 'pet', id: 'main', updatedAt: '2026-12-06T09:00:00.000Z', deleted: false, data: { ...s.pet!, owned: ['lamp'], wearing: [] as never } },
    ]);
    const m = mergeRemote(local, [], [], remote);
    expect(m.pet!.owned.sort()).toEqual(['bow', 'lamp']);
    expect(m.pet!.wearing).toEqual({});
  });
});
