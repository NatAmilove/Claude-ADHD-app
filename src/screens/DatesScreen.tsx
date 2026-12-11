import { useState } from 'react';
import type { DateKind, ImportantDate } from '../data/types';
import { newId } from '../lib/id';
import { useStore } from '../store/StoreContext';
import { DATE_KINDS, daysUntil, isGiftKind, kindInfo, notesLabel, sortedDates, whenLabel, yearsLabel } from '../store/dates';
import { giftIdeasFor } from '../store/collections';
import { parseDateStr } from '../lib/date';
import { Icon } from '../components/Icon';
import { DateCard } from '../components/UpcomingDates';

const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export const dayMonth = (d: ImportantDate) => `${d.day} ${MONTHS[d.month - 1]}`;

/** Ważne daty (urodziny, imieniny, rocznice) – teraz część Kalendarza. */
const WINDOW = 30;

export function ImportantDates({ today }: { today: string }) {
  const { state } = useStore();
  const dates = sortedDates(state, today);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [showAll, setShowAll] = useState(false);
  const soon = dates.filter((d) => daysUntil(d, today) <= Math.min(d.remindDays, WINDOW));
  const rest = dates.filter((d) => !soon.includes(d));
  // Widać to, co w ciągu 30 dni. Resztę roku – po kliknięciu (i zawsze tę, którą ktoś właśnie edytuje).
  const near = rest.filter((d) => daysUntil(d, today) <= WINDOW || d.id === editing);
  const later = rest.filter((d) => !near.includes(d));
  const shown = showAll ? rest : near;

  return (
    <section className="section" id="important-dates">
      <div className="section-head">
        <h2>Ważne daty</h2>
        <span className="muted small">urodziny, imieniny, rocznice</span>
      </div>
      {dates.length === 0 && editing !== 'new' && <p className="empty">Jeszcze nic. Dodaj urodziny bliskich – przypomnę kilka dni wcześniej, z pomysłami na prezent.</p>}

      {soon.length > 0 && (
        <section className="section">
          <h3 className="sub-head">Niedługo</h3>
          {soon.map((d) => (editing === d.id ? <DateForm key={d.id} initial={d} onClose={() => setEditing(null)} /> : <DateCard key={d.id} d={d} today={today} onEdit={() => setEditing(d.id)} />))}
        </section>
      )}

      {rest.length > 0 && (
        <section className="section">
          <h3 className="sub-head">{showAll ? 'W ciągu roku' : 'W ciągu 30 dni'}</h3>
          {shown.length === 0 && <p className="muted small">W najbliższych 30 dniach nic więcej.</p>}
          <div className="list">
            {shown.map((d) =>
              editing === d.id ? (
                <DateForm key={d.id} initial={d} onClose={() => setEditing(null)} />
              ) : (
                <button key={d.id} className="task-row as-button" onClick={() => setEditing(d.id)}>
                  <span className="tadam-mark" aria-hidden="true">
                    {kindInfo(d.kind).emoji}
                  </span>
                  <span className="task-main">
                    <span className="task-title">{d.title}</span>
                    <span className="task-meta">
                      {dayMonth(d)} · {whenLabel(daysUntil(d, today))}
                      {yearsLabel(d, today) ? ` · ${yearsLabel(d, today)}` : ''}
                      {giftIdeasFor(state, d.person).length > 0 || (isGiftKind(d.kind) && d.notes) ? ' · 🎁 są pomysły' : d.notes ? ' · 📝' : ''}
                    </span>
                  </span>
                </button>
              ),
            )}
          </div>
          {later.length > 0 && (
            <button className="link-like small" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Pokaż tylko najbliższe 30 dni' : `Zobacz więcej (${later.length})`}
            </button>
          )}
        </section>
      )}

      {editing === 'new' ? (
        <DateForm onClose={() => setEditing(null)} canCancel={dates.length > 0} />
      ) : (
        <button className="btn ghost" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Dodaj datę
        </button>
      )}
      <p className="note subtle">Przypomnienie pojawi się na ekranie Dzisiaj kilka dni wcześniej – razem z pomysłami na prezent z Kolekcji.</p>
    </section>
  );
}

function DateForm({ initial, onClose, canCancel = true }: { initial?: ImportantDate; onClose: () => void; canCancel?: boolean }) {
  const { dispatch } = useStore();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [person, setPerson] = useState(initial?.person ?? '');
  const [kind, setKind] = useState<DateKind>(initial?.kind ?? 'birthday');
  const [date, setDate] = useState(
    initial ? `${initial.year ?? 2000}-${String(initial.month).padStart(2, '0')}-${String(initial.day).padStart(2, '0')}` : '',
  );
  const [knowYear, setKnowYear] = useState(!!initial?.year);
  const [remind, setRemind] = useState(initial?.remindDays ?? 7);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [confirm, setConfirm] = useState(false);

  const save = () => {
    if (!title.trim() || !date) return;
    const dt = parseDateStr(date);
    const at = new Date().toISOString();
    const rec: ImportantDate = {
      id: initial?.id ?? newId(),
      title: title.trim(),
      person: person.trim() || undefined,
      kind,
      month: dt.getMonth() + 1,
      day: dt.getDate(),
      year: knowYear ? dt.getFullYear() : undefined,
      remindDays: remind,
      notes: notes.trim() || undefined,
      taskYear: initial?.taskYear,
      createdAt: initial?.createdAt ?? at,
      updatedAt: at,
    };
    dispatch({ type: 'upsert', entity: 'dates', record: rec });
    onClose();
  };

  return (
    <form
      className="card soft habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="chips wrap">
        {DATE_KINDS.map((k) => (
          <button type="button" key={k.id} className={`chip${kind === k.id ? ' selected' : ''}`} onClick={() => setKind(k.id)}>
            {k.emoji} {k.label}
          </button>
        ))}
      </div>
      <label className="field">
        <span className="field-label">Czego dotyczy</span>
        <input
          className="text-input"
          value={title}
          onChange={(e) => {
            if (!initial && (!person || person === title)) setPerson(e.target.value);
            setTitle(e.target.value);
          }}
          placeholder={kind === 'anniversary' ? 'np. Rocznica ślubu' : 'np. Ania'}
        />
      </label>
      <label className="field">
        <span className="field-label">Osoba (do pomysłów na prezent)</span>
        <input className="text-input" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="np. Ania" />
      </label>
      <label className="field">
        <span className="field-label">{notesLabel(kind)}</span>
        <textarea
          className="notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={isGiftKind(kind) ? 'np. lubi zielone kubki, marzy o kursie ceramiki' : kind === 'anniversary' ? 'np. ta sama restauracja co rok temu' : 'np. przegląd auta, zabrać dowód rejestracyjny'}
        />
      </label>
      <label className="field">
        <span className="field-label">Data</span>
        <input className="text-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="row gap small">
        <input type="checkbox" checked={knowYear} onChange={(e) => setKnowYear(e.target.checked)} /> Znam rok (pokażę, ile lat kończy lub która to rocznica)
      </label>
      <div className="field">
        <span className="field-label">Przypomnij</span>
        <div className="chips wrap">
          {[1, 3, 7, 14].map((n) => (
            <button type="button" key={n} className={`chip${remind === n ? ' selected' : ''}`} onClick={() => setRemind(n)}>
              {n === 1 ? 'dzień' : n === 7 ? 'tydzień' : n === 14 ? '2 tygodnie' : `${n} dni`} wcześniej
            </button>
          ))}
        </div>
      </div>
      <div className="row gap wrap-row">
        <button className="btn primary small" type="submit" disabled={!title.trim() || !date}>
          {initial ? 'Zapisz' : 'Dodaj'}
        </button>
        {canCancel && (
          <button className="btn ghost small" type="button" onClick={onClose}>
            Anuluj
          </button>
        )}
      </div>
      {initial &&
        (confirm ? (
          <div className="row gap wrap-row">
            <span className="small">Usunąć tę datę?</span>
            <button type="button" className="btn ghost small" onClick={() => setConfirm(false)}>
              Zostaw
            </button>
            <button type="button" className="btn soft small" onClick={() => dispatch({ type: 'remove', entity: 'dates', id: initial.id })}>
              Usuń
            </button>
          </div>
        ) : (
          <button type="button" className="link-like quiet-link small" onClick={() => setConfirm(true)}>
            Usuń datę
          </button>
        ))}
    </form>
  );
}

