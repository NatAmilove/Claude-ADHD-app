import { useState } from 'react';
import type { Step, Thought } from '../data/types';
import { addDays, formatLongDate } from '../lib/date';
import { goBack, href, navigate } from '../lib/router';
import { newId } from '../lib/id';
import { useStore } from '../store/StoreContext';
import { closedThoughts, newThought, openThoughts } from '../store/thoughts';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';
import { useToast } from '../components/Toast';

const revisitLabel = (t: Thought, today: string) =>
  !t.revisitOn ? '' : t.revisitOn <= today ? 'wraca dziś' : `wraca: ${formatLongDate(t.revisitOn)}`;

/** Lista spraw do przemyślenia: decyzje i pomysły, które nie są jeszcze zadaniami. */
export function ThinkScreen({ today }: { today: string }) {
  const { state, dispatch } = useStore();
  const [text, setText] = useState('');
  const open = openThoughts(state);
  const closed = closedThoughts(state);

  const add = () => {
    if (!text.trim()) return;
    const t = newThought(text);
    dispatch({ type: 'upsert', entity: 'thoughts', record: t });
    setText('');
    navigate({ name: 'thought', id: t.id });
  };

  return (
    <main className="screen">
      <header className="screen-head">
        <p className="eyebrow">Do przemyślenia</p>
        <h1>Nie musisz decydować od razu</h1>
      </header>
      <ModuleOff id="think" name="Do przemyślenia" />
      <p className="muted">Miejsce na sprawy, które kręcą się w głowie: decyzje, pomysły, „może kiedyś”. Zapisz i umów się z nimi na później.</p>
      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Np. Czy zmienić księgową?" aria-label="Nowa sprawa do przemyślenia" />
        <button className="icon-btn primary" type="submit" aria-label="Dodaj" disabled={!text.trim()}>
          <Icon name="plus" />
        </button>
      </form>

      {open.length === 0 ? (
        <p className="empty">Głowa na razie wolna. Gdy coś zacznie krążyć, zapisz to tutaj.</p>
      ) : (
        <div className="list">
          {open.map((t) => (
            <a key={t.id} className={`task-row${t.revisitOn && t.revisitOn <= today ? ' highlight' : ''}`} href={href({ name: 'thought', id: t.id })}>
              <span className="tadam-mark" aria-hidden="true">
                💭
              </span>
              <span className="task-main">
                <span className="task-title">{t.title}</span>
                <span className="task-meta">
                  {[revisitLabel(t, today), t.options.length ? `opcje: ${t.options.length}` : '', t.toCheck.length ? `do sprawdzenia: ${t.toCheck.filter((s) => !s.done).length}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </a>
          ))}
        </div>
      )}

      {closed.length > 0 && (
        <details className="section details">
          <summary>
            <h2>Zamknięte ({closed.length})</h2>
          </summary>
          <div className="list">
            {closed.map((t) => (
              <a key={t.id} className="task-row" href={href({ name: 'thought', id: t.id })}>
                <span className="tadam-mark" aria-hidden="true">
                  {t.status === 'decided' ? '✓' : '🍃'}
                </span>
                <span className="task-main">
                  <span className="task-title">{t.title}</span>
                  <span className="task-meta">{t.status === 'decided' ? t.decision || 'Zdecydowane' : 'Odpuszczone'}</span>
                </span>
              </a>
            ))}
          </div>
        </details>
      )}
    </main>
  );
}

function StepList({ label, placeholder, steps, onChange, checkable }: { label: string; placeholder: string; steps: Step[]; onChange: (s: Step[]) => void; checkable: boolean }) {
  const [text, setText] = useState('');
  return (
    <section className="section">
      <h2>{label}</h2>
      <ul className="steps">
        {steps.map((s) => (
          <li key={s.id} className={s.done ? 'done' : ''}>
            {checkable ? (
              <button
                className={`check${s.done ? ' checked' : ''}`}
                aria-label={s.done ? `Odznacz: ${s.text}` : `Sprawdzone: ${s.text}`}
                onClick={() => onChange(steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
              />
            ) : (
              <span className="bullet" aria-hidden="true">
                •
              </span>
            )}
            <textarea
              value={s.text}
              rows={1}
              aria-label={label}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onChange={(e) => onChange(steps.map((x) => (x.id === s.id ? { ...x, text: e.target.value.replace(/\n/g, ' ') } : x)))}
              onBlur={(e) => {
                if (!e.target.value.trim()) onChange(steps.filter((x) => x.id !== s.id));
              }}
            />
            <div className="step-tools">
              <button className="icon-btn tiny" aria-label="Usuń" onClick={() => onChange(steps.filter((x) => x.id !== s.id))}>
                <Icon name="close" size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="quick-add small"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onChange([...steps, { id: newId(), text: text.trim(), done: false }]);
          setText('');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        <button type="submit" className="icon-btn primary" aria-label={placeholder} disabled={!text.trim()}>
          <Icon name="plus" />
        </button>
      </form>
    </section>
  );
}

export function ThoughtScreen({ id, today }: { id: string; today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const t = (state.thoughts ?? []).find((x) => x.id === id);
  const [closing, setClosing] = useState<'decided' | null>(null);
  const [decision, setDecision] = useState('');
  const [pickDate, setPickDate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!t)
    return (
      <main className="screen">
        <p className="empty">Tej sprawy już tu nie ma.</p>
        <a className="btn ghost" href={href({ name: 'think' })}>
          Do przemyślenia
        </a>
      </main>
    );

  const save = (patch: Partial<Thought>) =>
    dispatch({ type: 'upsert', entity: 'thoughts', record: { ...t, ...patch, updatedAt: new Date().toISOString() } });
  const close = (status: 'decided' | 'dropped') => {
    save({ status, decision: status === 'decided' ? decision.trim() || undefined : undefined, closedAt: new Date().toISOString(), revisitOn: undefined });
    setClosing(null);
    toast({ text: status === 'decided' ? 'Ta-dam! Decyzja podjęta.' : 'Odpuszczenie to też decyzja.' });
  };
  const revisit = (date: string) => {
    save({ revisitOn: date });
    setPickDate(false);
    toast({ text: `Wróci: ${formatLongDate(date)}. Do tego czasu możesz o tym nie myśleć.` });
  };

  return (
    <main className="screen">
      <div className="top-bar">
        <button className="icon-btn" aria-label="Wróć" onClick={() => goBack()}>
          <Icon name="back" />
        </button>
      </div>
      <header className="screen-head">
        <p className="eyebrow">Do przemyślenia{t.status !== 'open' && (t.status === 'decided' ? ' · zdecydowane' : ' · odpuszczone')}</p>
        <textarea className="title-input" value={t.title} rows={1} aria-label="Tytuł" onChange={(e) => save({ title: e.target.value.replace(/\n/g, ' ') })} />
      </header>

      {t.status !== 'open' ? (
        <div className="card soft">
          <p>{t.status === 'decided' ? (t.decision ? `Decyzja: ${t.decision}` : 'Decyzja podjęta.') : 'Odpuszczone. To też decyzja.'}</p>
          <button className="btn ghost small" onClick={() => save({ status: 'open', closedAt: undefined })}>
            Otwórz ponownie
          </button>
        </div>
      ) : (
        <div className="card soft">
          <p className="small">{t.revisitOn ? t.revisitOn <= today ? 'Wraca dziś.' : `Wraca: ${formatLongDate(t.revisitOn)}.` : 'Kiedy do tego wrócić?'}</p>
          <div className="chips wrap">
            <button className="chip" onClick={() => revisit(addDays(today, 7))}>
              Za tydzień
            </button>
            <button className="chip" onClick={() => revisit(addDays(today, 30))}>
              Za miesiąc
            </button>
            <button className="chip" onClick={() => setPickDate((v) => !v)}>
              Inny dzień
            </button>
            {t.revisitOn && (
              <button className="chip" onClick={() => save({ revisitOn: undefined })}>
                Bez daty
              </button>
            )}
          </div>
          {pickDate && <input className="text-input" type="date" min={addDays(today, 1)} onChange={(e) => e.target.value && revisit(e.target.value)} aria-label="Dzień powrotu" />}
        </div>
      )}

      <section className="section">
        <h2>Myśli</h2>
        <textarea
          className="notes"
          rows={4}
          value={t.notes ?? ''}
          placeholder="Co o tym myślisz? Co Cię niepokoi, na czym Ci zależy? Bez porządku, jak leci."
          onChange={(e) => save({ notes: e.target.value })}
        />
      </section>

      <StepList label="Opcje" placeholder="Dodaj opcję" steps={t.options} onChange={(options) => save({ options })} checkable={false} />
      <StepList label="Do sprawdzenia" placeholder="Co trzeba sprawdzić?" steps={t.toCheck} onChange={(toCheck) => save({ toCheck })} checkable />

      {t.status === 'open' &&
        (closing ? (
          <form
            className="card soft habit-form"
            onSubmit={(e) => {
              e.preventDefault();
              close('decided');
            }}
          >
            <label className="field">
              <span className="field-label">Co postanowiłaś? (nie musisz pisać)</span>
              <input className="text-input" value={decision} onChange={(e) => setDecision(e.target.value)} autoFocus />
            </label>
            <div className="row gap wrap-row">
              <button className="btn primary small" type="submit">
                Zapisz decyzję
              </button>
              <button className="btn ghost small" type="button" onClick={() => setClosing(null)}>
                Jeszcze nie
              </button>
            </div>
          </form>
        ) : (
          <div className="row gap wrap-row">
            <button className="btn primary" onClick={() => setClosing('decided')}>
              Zdecydowałam
            </button>
            <button className="btn ghost" onClick={() => close('dropped')}>
              Już nieważne
            </button>
          </div>
        ))}

      <div className="section">
        {confirmDelete ? (
          <div className="row gap wrap-row">
            <span className="small">Usunąć na dobre?</span>
            <button className="btn ghost small" onClick={() => setConfirmDelete(false)}>
              Zostaw
            </button>
            <button
              className="btn soft small"
              onClick={() => {
                dispatch({ type: 'remove', entity: 'thoughts', id: t.id });
                navigate({ name: 'think' });
              }}
            >
              Usuń
            </button>
          </div>
        ) : (
          <button className="link-like quiet-link small" onClick={() => setConfirmDelete(true)}>
            Usuń
          </button>
        )}
      </div>
    </main>
  );
}

/** Karta na ekranie Dzisiaj, gdy jakaś sprawa „wraca dziś”. */
export function ThoughtsDueCard({ today }: { today: string }) {
  const { state } = useStore();
  const due = openThoughts(state).filter((t) => t.revisitOn && t.revisitOn <= today);
  if (due.length === 0) return null;
  return (
    <section className="section">
      <h2>Do przemyślenia – wraca dziś</h2>
      <div className="list">
        {due.map((t) => (
          <a key={t.id} className="task-row" href={href({ name: 'thought', id: t.id })}>
            <span className="tadam-mark" aria-hidden="true">
              💭
            </span>
            <span className="task-main">
              <span className="task-title">{t.title}</span>
              <span className="task-meta">Możesz zdecydować, odłożyć znowu albo odpuścić.</span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
