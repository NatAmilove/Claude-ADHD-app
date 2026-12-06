import type { ImportantDate } from '../data/types';
import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { newId } from '../lib/id';
import { parseDateStr } from '../lib/date';
import { useStore } from '../store/StoreContext';
import { daysUntil, isGiftKind, kindInfo, nextOccurrence, upcomingDates, whenLabel, yearsLabel } from '../store/dates';
import { giftIdeasFor } from '../store/collections';
import { useToast } from './Toast';

/** Karta zbliżającej się daty: kiedy, pomysły na prezent i propozycja zadania (nic nie dodaje się samo). */
export function DateCard({ d, today, onEdit }: { d: ImportantDate; today: string; onEdit?: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const days = daysUntil(d, today);
  const when = nextOccurrence(d, today);
  const year = parseDateStr(when).getFullYear();
  const ideas = giftIdeasFor(state, d.person).map((i) => i.title);
  const gifts = isGiftKind(d.kind);
  const allIdeas = gifts && d.notes ? [d.notes, ...ideas] : ideas;
  const info = kindInfo(d.kind);
  const giftable = d.kind !== 'other';
  const who = d.person ?? d.title;

  const addTask = () => {
    const id = newId();
    dispatch({ type: 'add', text: `Prezent: ${who}`, id });
    dispatch({ type: 'update', id, patch: { due: when, description: [allIdeas.length ? `Pomysły: ${allIdeas.join('; ')}` : '', !gifts && d.notes ? d.notes : ''].filter(Boolean).join('\n') || undefined } });
    dispatch({ type: 'upsert', entity: 'dates', record: { ...d, taskYear: year } });
    toast({ text: 'Zadanie jest w Skrzynce, z terminem.' });
  };

  return (
    <div className={`card date-card${days === 0 ? ' today' : ''}`}>
      <div className="row between">
        <div>
          <strong>
            {info.emoji} {d.title}
          </strong>
          <p className="muted small">
            {info.label} {whenLabel(days)}
            {yearsLabel(d, today) ? ` · ${yearsLabel(d, today)}` : ''}
          </p>
        </div>
        {onEdit && (
          <button className="icon-btn tiny" aria-label={`Edytuj: ${d.title}`} onClick={onEdit}>
            ✎
          </button>
        )}
      </div>
      {giftable && allIdeas.length > 0 && <p className="small pre-line">🎁 Pomysły: {allIdeas.join('; ')}</p>}
      {!gifts && d.notes && <p className="small pre-line">📝 {d.notes}</p>}
      {giftable && d.taskYear !== year && (
        <button className="btn soft small" onClick={addTask}>
          Dodaj zadanie „Prezent: {who}”
        </button>
      )}
    </div>
  );
}

/** Sekcja na ekranie Dzisiaj – tylko gdy jest o czym przypomnieć. */
export function UpcomingDates({ today }: { today: string }) {
  const { state } = useStore();
  if (!moduleOn(state, 'dates')) return null;
  const list = upcomingDates(state, today);
  if (list.length === 0) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Ważne daty</h2>
        <a className="link-like small" href={href({ name: 'dates' })}>
          Wszystkie
        </a>
      </div>
      {list.map((d) => (
        <DateCard key={d.id} d={d} today={today} />
      ))}
    </section>
  );
}
