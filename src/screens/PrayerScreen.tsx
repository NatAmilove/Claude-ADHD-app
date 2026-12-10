import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { PrayerIntention } from '../data/types';
import { daysBetween, parseDateStr, toDateStr } from '../lib/date';
import { plural } from '../lib/plural';
import { useStore } from '../store/StoreContext';
import { addedOn, answeredOn, historyPrayers, newPrayer, openPrayers, prayerUpdates, withUpdate } from '../store/prayers';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';
import { useToast } from '../components/Toast';
import { AutoTextarea } from '../components/AutoTextarea';

/** „7 grudnia”, a z innego roku „7 grudnia 2025”. */
const dayMonth = (d: string) =>
  parseDateStr(d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', ...(d.slice(0, 4) !== String(new Date().getFullYear()) ? { year: 'numeric' } : {}) });

/** „po 12 dniach” – ile czasu minęło od dodania do odpowiedzi. */
function waited(from: string, to: string): string {
  const n = daysBetween(from, to);
  if (n <= 0) return 'tego samego dnia';
  return `po ${n} ${plural(n, ['dniu', 'dniach', 'dniach'])}`;
}

type Closing = 'answered' | 'closed';
const CLOSE_LABEL: Record<Closing, { mark: string; name: string; date: string; note: string; toast: string }> = {
  answered: { mark: '✨', name: 'wysłuchana', date: 'Data odpowiedzi', note: 'Jak zostało wysłuchane?', toast: 'Wysłuchana – zapisana w historii modlitw. 🙏' },
  closed: { mark: '🍃', name: 'temat zamknięty', date: 'Data zamknięcia', note: 'Dlaczego temat zamknięty?', toast: 'Temat zamknięty – zapisany w historii modlitw.' },
};

/** Intencje modlitewne: aktualne i historia modlitw (wysłuchane oraz zamknięte tematy). */
export function PrayerScreen() {
  const { state, dispatch } = useStore();
  const today = toDateStr(new Date());
  const [text, setText] = useState('');
  const [person, setPerson] = useState('');
  const [added, setAdded] = useState(today);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | Closing>('all');
  const list = openPrayers(state);
  const history = historyPrayers(state, filter);
  const historyAll = historyPrayers(state);

  const card = (p: PrayerIntention) => (open === p.id ? <PrayerCard key={p.id} p={p} onClose={() => setOpen(null)} /> : <PrayerRow key={p.id} p={p} onOpen={() => setOpen(p.id)} />);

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
          dispatch({ type: 'upsert', entity: 'prayers', record: newPrayer(text, person, added || today) });
          setText('');
          setPerson('');
          setAdded(today);
        }}
      >
        <div className="quick-add">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="O co chcesz się modlić?" aria-label="Nowa intencja" maxLength={300} />
          <button className="icon-btn primary" type="submit" aria-label="Dodaj intencję" disabled={!text.trim()}>
            <Icon name="plus" size={18} />
          </button>
        </div>
        <div className="row gap prayer-add-extra">
          <label className="field grow">
            <span className="field-label">Za kogo (opcjonalnie)</span>
            <input className="text-input" value={person} onChange={(e) => setPerson(e.target.value)} maxLength={60} />
          </label>
          <label className="field prayer-date">
            <span className="field-label">Data dodania</span>
            <input className="text-input" type="date" max={today} value={added} onChange={(e) => setAdded(e.target.value)} />
          </label>
        </div>
      </form>

      <section className="section">
        <h2>Aktualne intencje{list.length > 0 ? ` (${list.length})` : ''}</h2>
        {list.length === 0 ? <p className="empty">Na razie nic tu nie ma. Zapisz intencję, żeby o niej nie zapomnieć.</p> : <div className="list">{list.map(card)}</div>}
      </section>

      {historyAll.length > 0 && (
        <section className="section">
          <h2>Historia modlitw ({historyAll.length})</h2>
          <p className="muted small">Wysłuchane intencje i zamknięte tematy. Warto tu zajrzeć, kiedy trudno zobaczyć, że coś się zmienia.</p>
          <div className="chips wrap" role="group" aria-label="Pokaż w historii">
            {(
              [
                ['all', 'Wszystkie'],
                ['answered', '✨ Wysłuchane'],
                ['closed', '🍃 Zamknięte'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} className={`chip${filter === id ? ' selected' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
          {history.length === 0 ? <p className="empty">Nic w tej części historii.</p> : <div className="list">{history.map(card)}</div>}
        </section>
      )}
    </main>
  );
}

function PrayerRow({ p, onOpen }: { p: PrayerIntention; onOpen: () => void }) {
  const a = answeredOn(p);
  const done = p.status !== 'open' ? CLOSE_LABEL[p.status] : undefined;
  const last = prayerUpdates(p)[0];
  const meta = [
    p.person && `za: ${p.person}`,
    `dodana ${dayMonth(addedOn(p))}`,
    done && a && `${done.name} ${dayMonth(a)} (${waited(addedOn(p), a)})`,
    done && p.answerNote,
    last && `aktualizacja ${dayMonth(last.date)}: ${last.text.length > 60 ? `${last.text.slice(0, 60)}…` : last.text}`,
  ].filter(Boolean);
  return (
    <button className="task-row as-button" onClick={onOpen}>
      <span className="tadam-mark" aria-hidden="true">
        {done ? done.mark : '🕯️'}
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
  const today = toDateStr(new Date());
  const [text, setText] = useState(p.text);
  const [person, setPerson] = useState(p.person ?? '');
  const [note, setNote] = useState(p.answerNote ?? '');
  const [answerDate, setAnswerDate] = useState(answeredOn(p) ?? today);
  const [closing, setClosing] = useState<Closing | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [upd, setUpd] = useState('');
  const [updDate, setUpdDate] = useState(today);
  const save = (patch: Partial<PrayerIntention>) => dispatch({ type: 'upsert', entity: 'prayers', record: { ...p, ...patch, updatedAt: new Date().toISOString() } });
  const done = p.status !== 'open' ? CLOSE_LABEL[p.status] : undefined;
  const updates = prayerUpdates(p);

  return (
    <div className="card soft habit-form prayer-card">
      <label className="field">
        <span className="field-label">Intencja</span>
        <AutoTextarea className="notes" rows={2} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() && text !== p.text && save({ text: text.trim() })} />
      </label>
      <label className="field">
        <span className="field-label">Za kogo</span>
        <input className="text-input" value={person} onChange={(e) => setPerson(e.target.value)} onBlur={() => person !== (p.person ?? '') && save({ person: person.trim() || undefined })} />
      </label>
      <div className="row gap wrap-row">
        <label className="field grow">
          <span className="field-label">Data dodania</span>
          <input className="text-input" type="date" max={today} value={addedOn(p)} onChange={(e) => e.target.value && save({ addedOn: e.target.value })} />
        </label>
        {done && (
          <label className="field grow">
            <span className="field-label">{done.date}</span>
            <input className="text-input" type="date" min={addedOn(p)} max={today} value={answeredOn(p) ?? ''} onChange={(e) => e.target.value && save({ answeredOn: e.target.value })} />
          </label>
        )}
      </div>
      {done && answeredOn(p) && (
        <p className="small muted">
          {done.mark} {done.name.charAt(0).toUpperCase() + done.name.slice(1)} {waited(addedOn(p), answeredOn(p)!)} od dodania.
        </p>
      )}
      {done && (
        <label className="field">
          <span className="field-label">{done.note}</span>
          <AutoTextarea className="notes" rows={2} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (p.answerNote ?? '') && save({ answerNote: note.trim() || undefined })} />
        </label>
      )}

      <section className="prayer-updates" aria-label="Aktualizacje">
        <span className="field-label">Aktualizacje</span>
        {updates.length > 0 && (
          <ul className="prayer-update-list">
            {updates.map((u) => (
              <li key={u.id}>
                <span className="small muted">{dayMonth(u.date)}</span>
                <span className="pre-line">{u.text}</span>
                <button className="icon-btn tiny" aria-label={`Usuń aktualizację z ${dayMonth(u.date)}`} onClick={() => save({ updates: (p.updates ?? []).filter((x) => x.id !== u.id) })}>
                  <Icon name="close" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="prayer-update-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!upd.trim()) return;
            dispatch({ type: 'upsert', entity: 'prayers', record: { ...withUpdate(p, upd, updDate || today), updatedAt: new Date().toISOString() } });
            setUpd('');
            setUpdDate(today);
          }}
        >
          <AutoTextarea className="notes" rows={2} value={upd} onChange={(e) => setUpd(e.target.value)} placeholder="Co się zmieniło? Np. „po badaniach – wyniki lepsze”" aria-label="Nowa aktualizacja" maxLength={1000} />
          <div className="row gap wrap-row prayer-update-row">
            <label className="field prayer-date">
              <span className="field-label">Data aktualizacji</span>
              <input className="text-input" type="date" min={addedOn(p)} max={today} value={updDate} onChange={(e) => setUpdDate(e.target.value)} />
            </label>
            <button className="btn soft small" type="submit" disabled={!upd.trim()}>
              Dodaj aktualizację
            </button>
          </div>
        </form>
      </section>

      {p.status === 'open' ? (
        closing ? (
          <div className="card prayer-closing">
            <strong>
              {CLOSE_LABEL[closing].mark} {closing === 'answered' ? 'Wysłuchana' : 'Temat zamknięty'}
            </strong>
            <label className="field">
              <span className="field-label">{CLOSE_LABEL[closing].note} (opcjonalnie)</span>
              <AutoTextarea className="notes" rows={2} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
            </label>
            <label className="field">
              <span className="field-label">{CLOSE_LABEL[closing].date}</span>
              <input className="text-input" type="date" min={addedOn(p)} max={today} value={answerDate} onChange={(e) => setAnswerDate(e.target.value)} />
            </label>
            <div className="row gap wrap-row">
              <button
                className="btn primary small"
                onClick={() => {
                  save({ status: closing, answeredAt: new Date().toISOString(), answeredOn: answerDate || today, answerNote: note.trim() || undefined });
                  toast({ text: CLOSE_LABEL[closing].toast, actionLabel: 'Cofnij', onAction: () => save({ status: 'open', answeredAt: undefined, answeredOn: undefined }) });
                  onClose();
                }}
              >
                Zapisz w historii
              </button>
              <button className="btn ghost small" onClick={() => setClosing(null)}>
                Anuluj
              </button>
            </div>
          </div>
        ) : (
          <div className="row gap wrap-row">
            <button className="btn soft small" onClick={() => setClosing('answered')}>
              ✨ Wysłuchana
            </button>
            <button className="btn soft small" onClick={() => setClosing('closed')}>
              🍃 Temat zamknięty
            </button>
            <button className="btn ghost small" onClick={onClose}>
              Gotowe
            </button>
          </div>
        )
      ) : (
        <div className="row gap wrap-row">
          <button className="btn ghost small" onClick={() => save({ status: 'open', answeredAt: undefined, answeredOn: undefined })}>
            Wróć do aktualnych
          </button>
          <button className="btn ghost small" onClick={onClose}>
            Gotowe
          </button>
        </div>
      )}

      {confirm ? (
        <div className="row gap wrap-row">
          <span className="small">Usunąć intencję razem z aktualizacjami?</span>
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
