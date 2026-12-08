import { useState } from 'react';
import type { DateStr, Task } from '../data/types';
import { addDays } from '../lib/date';
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { askTasks, routinesToday, shortDate, sinceLabel, withMark, type AskTask, type Pending } from '../store/calendar';
import { plural } from '../lib/plural';
import { useToast } from './Toast';

/** „Co z tym?” – spokojne pytanie przy sprawach, które przechodzą od kilku dni albo minął ich termin. */
export function AskWidget({ today }: { today: DateStr }) {
  const { state } = useStore();
  const list = askTasks(state, today);
  if (list.length === 0) return null;
  return (
    <section className="widget ask-widget" aria-label="Co z tym?">
      <div className="widget-head">
        <h2>Co z tym?</h2>
        <span className="muted small">bez pośpiechu</span>
      </div>
      {list.slice(0, 3).map((a) => (
        <AskItem key={a.task.id} a={a} today={today} />
      ))}
      {list.length > 3 && <p className="muted small">I jeszcze {list.length - 3} – pokażą się, gdy odpowiesz na te.</p>}
    </section>
  );
}

function AskItem({ a, today }: { a: AskTask; today: DateStr }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [later, setLater] = useState(false);
  const [newDue, setNewDue] = useState(false);
  const t = a.task;
  const undo = (before: Partial<Task>) => () => dispatch({ type: 'update', id: t.id, patch: before });
  const snapshot: Partial<Task> = { plannedFor: t.plannedFor, priority: t.priority, due: t.due, askedOn: t.askedOn, droppedAt: undefined };

  const done = () => {
    dispatch({ type: 'complete', id: t.id });
    toast({ text: 'Zrobione. Ta-dam!', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'reopen', id: t.id }) });
  };
  const stillValid = () => dispatch({ type: 'update', id: t.id, patch: { askedOn: today } });
  const backLater = (date: DateStr) => {
    dispatch({ type: 'update', id: t.id, patch: { plannedFor: date, askedOn: undefined } });
    toast({ text: `Wróci ${shortDate(date)}.`, actionLabel: 'Cofnij', onAction: undo(snapshot) });
  };
  const toInbox = () => {
    dispatch({ type: 'update', id: t.id, patch: { plannedFor: undefined, priority: undefined, due: a.reason === 'overdue' ? undefined : t.due, askedOn: undefined } });
    toast({ text: 'Wróciło do Skrzynki.', actionLabel: 'Cofnij', onAction: undo(snapshot) });
  };
  const drop = () => {
    dispatch({ type: 'update', id: t.id, patch: { droppedAt: new Date().toISOString() } });
    toast({ text: 'Odpuszczone. To też decyzja.', actionLabel: 'Cofnij', onAction: undo(snapshot) });
  };

  const q =
    a.reason === 'overdue'
      ? `Termin minął ${a.days === 1 ? 'wczoraj' : shortDate(t.due!)}. Czy to nadal aktualne?`
      : `To przechodzi od ${a.days} ${plural(a.days, ['dnia', 'dni', 'dni'])}. Co z tym?`;

  return (
    <div className="ask-item">
      <a className="task-title" href={href({ name: 'task', id: t.id })}>
        {t.title}
      </a>
      <p className="ask-q">{q}</p>
      <div className="chips wrap">
        <button className="btn primary small" onClick={done}>
          Zrobione
        </button>
        {a.reason === 'carried' ? (
          <>
            <button className="chip" onClick={stillValid}>
              Nadal aktualne
            </button>
            <button className={`chip${later ? ' selected' : ''}`} onClick={() => setLater((l) => !l)} aria-expanded={later}>
              Wrócę do tego później
            </button>
            <button className="chip" onClick={toInbox}>
              Do Skrzynki
            </button>
          </>
        ) : (
          <>
            <button className={`chip${newDue ? ' selected' : ''}`} onClick={() => setNewDue((v) => !v)} aria-expanded={newDue}>
              Nowy termin
            </button>
            <button className="chip" onClick={toInbox}>
              Bez terminu
            </button>
          </>
        )}
        <button className="chip" onClick={drop}>
          Odpuszczam
        </button>
      </div>
      {later && (
        <div className="chips wrap ask-sub">
          {[
            ['jutro', 1],
            ['za 3 dni', 3],
            ['za tydzień', 7],
          ].map(([l, n]) => (
            <button key={l} className="chip" onClick={() => backLater(addDays(today, n as number))}>
              {l}
            </button>
          ))}
          <label className="row gap small">
            albo: <input className="date-input" type="date" min={addDays(today, 1)} onChange={(e) => e.target.value && backLater(e.target.value)} />
          </label>
        </div>
      )}
      {newDue && (
        <label className="row gap small ask-sub">
          Nowy termin:{' '}
          <input
            className="date-input"
            type="date"
            min={today}
            onChange={(e) => {
              if (!e.target.value) return;
              dispatch({ type: 'update', id: t.id, patch: { due: e.target.value, askedOn: undefined } });
              toast({ text: `Nowy termin: ${shortDate(e.target.value)}.`, actionLabel: 'Cofnij', onAction: undo(snapshot) });
            }}
          />
        </label>
      )}
    </div>
  );
}

/** Sprawy cykliczne na dziś: odhaczasz jednym dotknięciem. Te, które czekają z wcześniej, mają spokojne opcje. */
export function RoutinesToday({ today }: { today: DateStr }) {
  const { state } = useStore();
  const list = routinesToday(state, today);
  if (list.length === 0) return null;
  return (
    <section className="widget" aria-label="Sprawy cykliczne na dziś">
      <div className="widget-head">
        <h2>Stałe sprawy na dziś</h2>
        <a className="link-like small" href={href({ name: 'dates' })}>
          Kalendarz
        </a>
      </div>
      <ul className="day-items">
        {list.map((p) => (
          <RoutineRow key={p.entry.id} p={p} today={today} />
        ))}
      </ul>
    </section>
  );
}

function RoutineRow({ p, today }: { p: Pending; today: DateStr }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const e = p.entry;
  const since = sinceLabel(p.since, today);
  const set = (s: 'done' | 'skip') => {
    dispatch({ type: 'upsert', entity: 'events', record: withMark(e, p.date, s) });
    toast({
      text: s === 'done' ? 'Zrobione. Ta-dam!' : 'Odpuszczone ten raz. Wróci w następnym terminie.',
      actionLabel: 'Cofnij',
      onAction: () => dispatch({ type: 'upsert', entity: 'events', record: e }),
    });
  };
  return (
    <li className="day-item">
      <button className="check" aria-label={`Zrobione: ${e.title}`} onClick={() => set('done')} />
      <div className="day-item-main">
        <span className="task-title">{e.title}</span>
        <span className="task-meta">{[e.time, since].filter(Boolean).join(' · ') || 'na dziś'}</span>
        {since && !open && (
          <button className="link-like small" onClick={() => setOpen(true)}>
            Co z tym?
          </button>
        )}
        {open && (
          <div className="chips wrap ask-sub">
            <button className="chip" onClick={() => setOpen(false)}>
              Nadal aktualne
            </button>
            <button className="chip" onClick={() => set('skip')}>
              Odpuszczam ten raz
            </button>
            <button
              className="chip"
              onClick={() => {
                dispatch({ type: 'upsert', entity: 'events', record: { ...e, endedOn: today } });
                toast({ text: 'Powtarzanie zakończone. Historia zostaje.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'upsert', entity: 'events', record: e }) });
              }}
            >
              Już nieaktualne
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
