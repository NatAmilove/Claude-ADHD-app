import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { PrayerIntention } from '../data/types';
import { formatLongDate, toDateStr } from '../lib/date';
import { useStore } from '../store/StoreContext';
import { answeredPrayers, newPrayer, openPrayers } from '../store/prayers';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';
import { useToast } from '../components/Toast';

/** Intencje modlitewne: otwarte i wysłuchane. */
export function PrayerScreen() {
  const { state, dispatch } = useStore();
  const [text, setText] = useState('');
  const [person, setPerson] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = openPrayers(state);
  const answered = answeredPrayers(state);

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Modlitwa</p>
        <h1>Moje intencje</h1>
      </header>
      <ModuleOff id="prayer" name="Modlitwa" />

      <form
        className="section"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          dispatch({ type: 'upsert', entity: 'prayers', record: newPrayer(text, person) });
          setText('');
          setPerson('');
        }}
      >
        <div className="quick-add">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="O co chcesz się modlić?" aria-label="Nowa intencja" maxLength={300} />
          <button className="icon-btn primary" type="submit" aria-label="Dodaj intencję" disabled={!text.trim()}>
            <Icon name="plus" size={18} />
          </button>
        </div>
        <input className="text-input" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Za kogo? (opcjonalnie)" aria-label="Za kogo" maxLength={60} />
      </form>

      {list.length === 0 ? (
        <p className="empty">Na razie nic tu nie ma. Zapisz intencję, żeby o niej nie zapomnieć.</p>
      ) : (
        <div className="list">
          {list.map((p) => (open === p.id ? <PrayerCard key={p.id} p={p} onClose={() => setOpen(null)} /> : <PrayerRow key={p.id} p={p} onOpen={() => setOpen(p.id)} />))}
        </div>
      )}

      {answered.length > 0 && (
        <section className="section">
          <h2>Wysłuchane</h2>
          <p className="muted small">Warto tu zajrzeć, kiedy trudno zobaczyć, że coś się zmienia.</p>
          <div className="list">
            {answered.map((p) => (open === p.id ? <PrayerCard key={p.id} p={p} onClose={() => setOpen(null)} /> : <PrayerRow key={p.id} p={p} onOpen={() => setOpen(p.id)} />))}
          </div>
        </section>
      )}
    </main>
  );
}

function PrayerRow({ p, onOpen }: { p: PrayerIntention; onOpen: () => void }) {
  const meta = [p.person && `za: ${p.person}`, p.status === 'answered' ? (p.answerNote ? p.answerNote : p.answeredAt ? `wysłuchane ${formatLongDate(toDateStr(new Date(p.answeredAt)))}` : 'wysłuchane') : `dodana ${new Date(p.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}`].filter(Boolean);
  return (
    <button className="task-row as-button" onClick={onOpen}>
      <span className="tadam-mark" aria-hidden="true">
        {p.status === 'answered' ? '✨' : '🕯️'}
      </span>
      <span className="task-main">
        <span className="task-title">{p.text}</span>
        <span className="task-meta">{meta.join(' · ')}</span>
      </span>
    </button>
  );
}

function PrayerCard({ p, onClose }: { p: PrayerIntention; onClose: () => void }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [text, setText] = useState(p.text);
  const [person, setPerson] = useState(p.person ?? '');
  const [note, setNote] = useState(p.answerNote ?? '');
  const [answering, setAnswering] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const save = (patch: Partial<PrayerIntention>) => dispatch({ type: 'upsert', entity: 'prayers', record: { ...p, ...patch, updatedAt: new Date().toISOString() } });

  return (
    <div className="card soft habit-form">
      <label className="field">
        <span className="field-label">Intencja</span>
        <textarea className="notes" rows={2} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() && text !== p.text && save({ text: text.trim() })} />
      </label>
      <label className="field">
        <span className="field-label">Za kogo</span>
        <input className="text-input" value={person} onChange={(e) => setPerson(e.target.value)} onBlur={() => person !== (p.person ?? '') && save({ person: person.trim() || undefined })} />
      </label>

      {p.status === 'open' ? (
        answering ? (
          <>
            <label className="field">
              <span className="field-label">Jak zostało wysłuchane? (opcjonalnie)</span>
              <input className="text-input" value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
            </label>
            <div className="row gap wrap-row">
              <button
                className="btn primary small"
                onClick={() => {
                  save({ status: 'answered', answeredAt: new Date().toISOString(), answerNote: note.trim() || undefined });
                  toast({ text: 'Przeniesione do wysłuchanych. 🙏' });
                  onClose();
                }}
              >
                Zapisz
              </button>
              <button className="btn ghost small" onClick={() => setAnswering(false)}>
                Anuluj
              </button>
            </div>
          </>
        ) : (
          <div className="row gap wrap-row">
            <button className="btn soft small" onClick={() => setAnswering(true)}>
              ✨ Wysłuchane
            </button>
            <button className="btn ghost small" onClick={onClose}>
              Gotowe
            </button>
          </div>
        )
      ) : (
        <div className="row gap wrap-row">
          <button className="btn ghost small" onClick={() => save({ status: 'open', answeredAt: undefined })}>
            Wróć do intencji
          </button>
          <button className="btn ghost small" onClick={onClose}>
            Gotowe
          </button>
        </div>
      )}

      {confirm ? (
        <div className="row gap wrap-row">
          <span className="small">Usunąć intencję?</span>
          <button className="btn ghost small" onClick={() => setConfirm(false)}>
            Zostaw
          </button>
          <button className="btn soft small" onClick={() => dispatch({ type: 'remove', entity: 'prayers', id: p.id })}>
            Usuń
          </button>
        </div>
      ) : (
        <button className="link-like quiet-link small" onClick={() => setConfirm(true)}>
          Usuń
        </button>
      )}
    </div>
  );
}
