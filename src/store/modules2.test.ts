import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/storage';
import { todayStr } from '../lib/date';
import type { AppData, ImportantDate } from '../data/types';
import { reducer, type Action } from './reducer';
import { giftIdeasFor, newCollection, newItem, onShelf } from './collections';
import { daysUntil, nextOccurrence, upcomingDates, whenLabel, yearsLabel } from './dates';
import { closedThoughts, newThought, openThoughts, thoughtsDue } from './thoughts';
import { tadamExtras } from './selectors';
import { earnedSparks } from './pet';
import { collectChanges, emptySynced, splitRemote } from '../sync/changes';

const run = (actions: Action[], s: AppData = emptyData()) => actions.reduce(reducer, s);
const today = todayStr();

describe('Kolekcje', () => {
  it('ostatnia półka = skończone: ta-dam i iskierka; cofnięcie zdejmuje', () => {
    let s = emptyData();
    const c = newCollection(s, 'books');
    const it = newItem(c.id, 'Wiedźmin');
    s = run([
      { type: 'upsert', entity: 'collections', record: c },
      { type: 'upsert', entity: 'items', record: onShelf(c, it, 2) },
    ], s);
    expect(s.items![0].doneAt).toBeTruthy();
    expect(tadamExtras(s, today).map((x) => x.title)).toEqual(['Wiedźmin']);
    expect(earnedSparks(s)).toBe(1);
    s = run([{ type: 'upsert', entity: 'items', record: onShelf(c, s.items![0], 1) }], s);
    expect(s.items![0].doneAt).toBeUndefined();
    expect(tadamExtras(s, today)).toEqual([]);
  });

  it('usunięcie kolekcji usuwa jej pozycje', () => {
    const c = newCollection(emptyData(), 'custom');
    const s = run([
      { type: 'upsert', entity: 'collections', record: c },
      { type: 'upsert', entity: 'items', record: newItem(c.id, 'A') },
      { type: 'remove', entity: 'collections', id: c.id },
    ]);
    expect(s.collections).toEqual([]);
    expect(s.items).toEqual([]);
  });

  it('pomysły na prezent dla osoby (bez wręczonych, bez względu na wielkość liter)', () => {
    const c = newCollection(emptyData(), 'gifts');
    const s = run([
      { type: 'upsert', entity: 'collections', record: c },
      { type: 'upsert', entity: 'items', record: newItem(c.id, 'Szalik', 0, 'Ania') },
      { type: 'upsert', entity: 'items', record: onShelf(c, newItem(c.id, 'Kubek', 0, 'ania'), 2) },
      { type: 'upsert', entity: 'items', record: newItem(c.id, 'Książka', 0, 'Ola') },
    ]);
    expect(giftIdeasFor(s, ' ANIA ').map((i) => i.title)).toEqual(['Szalik']);
  });
});

const date = (p: Partial<ImportantDate>): ImportantDate => ({
  id: 'd', title: 'Ania', kind: 'birthday', month: 1, day: 1, remindDays: 7, createdAt: 't', updatedAt: 't', ...p,
});

describe('Ważne daty', () => {
  it('najbliższe wystąpienie: dziś, później w roku, w przyszłym roku', () => {
    expect(nextOccurrence(date({ month: 3, day: 10 }), '2026-03-10')).toBe('2026-03-10');
    expect(nextOccurrence(date({ month: 3, day: 10 }), '2026-03-11')).toBe('2027-03-10');
    expect(daysUntil(date({ month: 12, day: 24 }), '2026-12-06')).toBe(18);
  });

  it('29 lutego w zwykłym roku wypada 28 lutego', () => {
    expect(nextOccurrence(date({ month: 2, day: 29 }), '2026-01-01')).toBe('2026-02-28');
    expect(nextOccurrence(date({ month: 2, day: 29 }), '2027-03-01')).toBe('2028-02-29');
  });

  it('wiek i numer rocznicy tylko przy znanym roku', () => {
    expect(yearsLabel(date({ month: 5, day: 1, year: 1990 }), '2026-04-01')).toBe('kończy 36 lat');
    expect(yearsLabel(date({ kind: 'anniversary', month: 5, day: 1, year: 2016 }), '2026-04-01')).toBe('10. rocznica');
    expect(yearsLabel(date({ month: 5, day: 1 }), '2026-04-01')).toBeUndefined();
    expect(whenLabel(0)).toBe('dziś');
    expect(whenLabel(2)).toBe('za 2 dni');
  });

  it('przypomina tylko w okresie przypomnienia', () => {
    const s = { ...emptyData(), dates: [date({ id: 'a', month: 12, day: 10, remindDays: 7 }), date({ id: 'b', month: 12, day: 30, remindDays: 7 })] };
    expect(upcomingDates(s, '2026-12-06').map((d) => d.id)).toEqual(['a']);
  });
});

describe('Do przemyślenia', () => {
  it('wraca w umówionym dniu; zamknięte trafia na ta-dam', () => {
    const t = { ...newThought('Zmienić księgową?'), revisitOn: '2026-12-06' };
    let s = run([{ type: 'upsert', entity: 'thoughts', record: t }]);
    expect(thoughtsDue(s, '2026-12-05')).toEqual([]);
    expect(thoughtsDue(s, '2026-12-06').map((x) => x.id)).toEqual([t.id]);
    s = run([{ type: 'upsert', entity: 'thoughts', record: { ...t, status: 'decided', closedAt: new Date().toISOString() } }], s);
    expect(openThoughts(s)).toEqual([]);
    expect(closedThoughts(s)).toHaveLength(1);
    expect(tadamExtras(s, today)[0].title).toBe('Decyzja: Zmienić księgową?');
  });
});

describe('synchronizacja nowych modułów', () => {
  it('wysyła i rozdziela kolekcje, pozycje, daty i przemyślenia', () => {
    const c = newCollection(emptyData(), 'books');
    const s = run([
      { type: 'upsert', entity: 'collections', record: c },
      { type: 'upsert', entity: 'items', record: newItem(c.id, 'A') },
      { type: 'upsert', entity: 'dates', record: date({}) },
      { type: 'upsert', entity: 'thoughts', record: newThought('X') },
    ]);
    const ch = collectChanges(s, emptySynced());
    expect(ch.map((x) => x.kind).sort()).toEqual(['citem', 'coll', 'idate', 'thought']);
    const r = splitRemote(ch);
    expect([r.collections.length, r.items.length, r.dates.length, r.thoughts.length]).toEqual([1, 1, 1, 1]);
  });
});

import { newWish, isReady, promoBeforeDecision, skippedTotal, promoLabel } from './wishes';
import { gratitudeOn, newGratitude, gratitudeMemory } from './gratitude';
import { newPrayer, openPrayers, answeredPrayers } from './prayers';

describe('Chcę kupić', () => {
  it('czas do namysłu, promocja przed decyzją, odpuszczone na ta-dam i iskierka', () => {
    const w = newWish({ title: 'Słuchawki', need: false, price: 299.99, promoUntil: '2026-12-09', waitDays: 7 }, '2026-12-07');
    expect(w.waitUntil).toBe('2026-12-14');
    expect(isReady(w, '2026-12-13')).toBe(false);
    expect(isReady(w, '2026-12-14')).toBe(true);
    expect(promoBeforeDecision(w, '2026-12-07')).toBe(true);
    expect(promoLabel(w, '2026-12-10')).toBe('promocja się skończyła');
    let s = run([{ type: 'upsert', entity: 'wishes', record: w }]);
    const before = earnedSparks(s);
    s = run([{ type: 'upsert', entity: 'wishes', record: { ...w, status: 'skipped', closedAt: new Date().toISOString() } }], s);
    expect(skippedTotal(s)).toBeCloseTo(299.99);
    expect(earnedSparks(s)).toBe(before + 1);
    expect(tadamExtras(s, today).map((x) => x.title)).toContain('Odpuszczony zakup: Słuchawki');
  });
});

describe('Wdzięczność i modlitwa', () => {
  it('wpisy dnia, jedna iskierka za dzień, wspomnienie z przeszłości', () => {
    const s = run([
      { type: 'upsert', entity: 'gratitude', record: newGratitude(today, 'kawa') },
      { type: 'upsert', entity: 'gratitude', record: newGratitude(today, 'spacer') },
      { type: 'upsert', entity: 'gratitude', record: newGratitude('2020-01-01', 'mama') },
    ]);
    expect(gratitudeOn(s, today).map((g) => g.text)).toEqual(['kawa', 'spacer']);
    expect(earnedSparks(s)).toBe(2);
    expect(gratitudeMemory(s, today)?.text).toBe('mama');
    expect(tadamExtras(s, today).some((x) => x.title === 'Wdzięczność: kawa, spacer')).toBe(true);
  });

  it('intencje: otwarte i wysłuchane; synchronizacja nowych rodzajów', () => {
    const p = newPrayer('Zdrowie taty', 'tata');
    let s = run([{ type: 'upsert', entity: 'prayers', record: p }]);
    expect(openPrayers(s)).toHaveLength(1);
    s = run([{ type: 'upsert', entity: 'prayers', record: { ...p, status: 'answered', answeredAt: 'x' } }], s);
    expect(answeredPrayers(s)).toHaveLength(1);
    s = run([{ type: 'upsert', entity: 'wishes', record: newWish({ title: 'A', need: true, waitDays: 1 }, today) }, { type: 'upsert', entity: 'gratitude', record: newGratitude(today, 'x') }], s);
    const ch = collectChanges(s, emptySynced());
    expect(ch.map((c) => c.kind).sort()).toEqual(['grat', 'prayer', 'wish']);
    const r = splitRemote(ch);
    expect([r.wishes.length, r.prayers.length, r.gratitude.length]).toEqual([1, 1, 1]);
  });
});

import { addedOn, answeredOn } from './prayers';
describe('daty intencji', () => {
  it('data dodania i odpowiedzi – z pól albo z czasu utworzenia', () => {
    const p = newPrayer('X');
    expect(addedOn(p)).toBe(today);
    expect(addedOn({ ...p, addedOn: '2026-11-01' })).toBe('2026-11-01');
    expect(answeredOn({ ...p, answeredOn: '2026-12-01' })).toBe('2026-12-01');
    expect(answeredOn(p)).toBeUndefined();
  });
});

import { historyPrayers, prayerUpdates, withUpdate } from './prayers';
describe('Modlitwa: historia i aktualizacje', () => {
  it('wysłuchane i zamknięte trafiają do historii, nie znikają', () => {
    const a = { ...newPrayer('Zdrowie mamy', 'mama', '2026-11-01'), id: 'a', status: 'answered' as const, answeredOn: '2026-12-01' };
    const c = { ...newPrayer('Nowa praca'), id: 'c', status: 'closed' as const, answeredOn: '2026-12-05' };
    const o = { ...newPrayer('Spokój w domu'), id: 'o' };
    const s = { ...emptyData(), prayers: [a, c, o] };
    expect(openPrayers(s).map((p) => p.id)).toEqual(['o']);
    expect(historyPrayers(s).map((p) => p.id)).toEqual(['c', 'a']);
    expect(historyPrayers(s, 'closed').map((p) => p.id)).toEqual(['c']);
    expect(a.addedOn).toBe('2026-11-01');
  });
  it('aktualizacje z datą, najnowsze na górze', () => {
    let p = newPrayer('Egzamin Oli');
    p = withUpdate(p, 'zdała pierwszą część', '2026-12-02');
    p = withUpdate(p, 'uczy się dalej', '2026-11-20');
    expect(prayerUpdates(p).map((u) => u.date)).toEqual(['2026-12-02', '2026-11-20']);
  });
});
