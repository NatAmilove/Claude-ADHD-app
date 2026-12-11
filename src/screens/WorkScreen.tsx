import { useState } from 'react';
import { BackBar } from '../components/BackBar';
import { WorkNow } from '../components/WorkNow';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { useStore } from '../store/StoreContext';
import { useToday } from '../lib/useToday';
import { addDays, formatLongDate } from '../lib/date';
import { suggestedTask } from '../store/selectors';
import {
  PERIODS,
  activeProjects,
  clientNames,
  entriesCsv,
  entryDay,
  fmtHM,
  fmtMoney,
  hhmm,
  inRange,
  manualEntry,
  newProject,
  periodRange,
  projectLabel,
  summarize,
  summaryText,
  type Period,
} from '../store/work';
import type { DateStr, Project, TimeEntry } from '../data/types';

type Tab = 'entries' | 'summary' | 'projects';

/** Czas pracy (w „Więcej”): stoper, wpisy czasu, klienci i stawki projektów, podsumowania do rozliczeń. */
export function WorkScreen() {
  const { state } = useStore();
  const today = useToday();
  const [tab, setTab] = useState<Tab>('entries');
  return (
    <main className="screen wide">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Czas pracy</p>
        <h1>Ile czasu na co</h1>
      </header>
      <p className="muted small">Stoper, wpisy i podsumowania. Same projekty z etapami są w Skrzynce, w filtrze Projekty.</p>
      <WorkNow today={today} suggestedId={suggestedTask(state, today)?.id} />
      <div className="chips wrap" role="tablist" aria-label="Widok">
        {(
          [
            ['entries', 'Wpisy'],
            ['summary', 'Podsumowanie'],
            ['projects', 'Klienci i stawki'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`chip${tab === id ? ' selected' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'entries' && <EntriesTab today={today} />}
      {tab === 'summary' && <SummaryTab today={today} />}
      {tab === 'projects' && <ProjectsTab />}
    </main>
  );
}

function EntriesTab({ today }: { today: DateStr }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [days, setDays] = useState(14);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const from = addDays(today, -(days - 1));
  const entries = (state.timeEntries ?? []).filter((e) => entryDay(e) >= from).sort((a, b) => b.start.localeCompare(a.start));
  const older = (state.timeEntries ?? []).some((e) => entryDay(e) < from);
  const groups = new Map<DateStr, TimeEntry[]>();
  for (const e of entries) groups.set(entryDay(e), [...(groups.get(entryDay(e)) ?? []), e]);
  const projects = new Map((state.projects ?? []).map((p) => [p.id, p] as const));

  const remove = (e: TimeEntry) => {
    dispatch({ type: 'remove', entity: 'timeEntries', id: e.id });
    setEditing(null);
    toast({ text: 'Wpis usunięty.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'upsert', entity: 'timeEntries', record: e }) });
  };

  return (
    <section className="section">
      {adding ? (
        <EntryForm today={today} onDone={() => setAdding(false)} />
      ) : (
        <button className="btn ghost" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Dodaj czas ręcznie
        </button>
      )}
      {entries.length === 0 && !adding && <p className="empty">Tu pojawią się wpisy ze stopera i dodane ręcznie.</p>}
      {[...groups].map(([day, list]) => (
        <div key={day} className="work-day">
          <div className="work-day-head">
            <h2>{day === today ? 'Dzisiaj' : formatLongDate(day)}</h2>
            <span className="muted small">{fmtHM(list.reduce((n, e) => n + e.minutes, 0))} h</span>
          </div>
          <ul className="work-entries">
            {list.map((e) =>
              editing === e.id ? (
                <li key={e.id}>
                  <EntryForm today={today} entry={e} onDone={() => setEditing(null)} onDelete={() => remove(e)} />
                </li>
              ) : (
                <li key={e.id}>
                  <button className="as-button work-entry" onClick={() => setEditing(e.id)} aria-label={`Edytuj wpis: ${e.text}`}>
                    <span className="work-entry-main">
                      <strong>{e.text}</strong>
                      <span className="muted small">{projectLabel(e.projectId ? projects.get(e.projectId) : undefined)}</span>
                    </span>
                    <span className="work-entry-time">
                      <strong>{fmtHM(e.minutes)}</strong>
                      <span className="muted small">
                        {hhmm(e.start)}–{hhmm(e.end)}
                      </span>
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
      {older && (
        <button className="link-like small" onClick={() => setDays((d) => d + 30)}>
          Pokaż starsze wpisy
        </button>
      )}
    </section>
  );
}

/** Dodawanie i poprawianie wpisu: opis, projekt, dzień, godziny od–do. */
function EntryForm({ today, entry, onDone, onDelete }: { today: DateStr; entry?: TimeEntry; onDone: () => void; onDelete?: () => void }) {
  const { state, dispatch } = useStore();
  const [text, setText] = useState(entry?.text ?? '');
  const [projectId, setProjectId] = useState(entry?.projectId ?? '');
  const [day, setDay] = useState<DateStr>(entry ? entryDay(entry) : today);
  const [from, setFrom] = useState(entry ? hhmm(entry.start) : '09:00');
  const [to, setTo] = useState(entry ? hhmm(entry.end) : '10:00');
  const [err, setErr] = useState<string>();
  const projects = activeProjects(state);
  const current = entry?.projectId ? state.projects?.find((p) => p.id === entry.projectId) : undefined;
  if (current?.archived) projects.push(current);

  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = manualEntry(day, from, to, text, projectId || undefined, entry?.id);
    if (!e) {
      setErr('Sprawdź godziny – wpis musi trwać co najmniej minutę.');
      return;
    }
    dispatch({ type: 'upsert', entity: 'timeEntries', record: entry ? { ...e, taskId: entry.taskId, createdAt: entry.createdAt } : e });
    onDone();
  };

  return (
    <form className="card soft work-form" onSubmit={save}>
      <label className="field">
        <span className="field-label">Opis</span>
        <input className="text-input" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="np. projekt graficzny" autoFocus={!entry} />
      </label>
      <label className="field">
        <span className="field-label">Projekt</span>
        <select className="date-input work-select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">Bez projektu</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {projectLabel(p)}
            </option>
          ))}
        </select>
      </label>
      <div className="work-form-times">
        <label className="field">
          <span className="field-label">Dzień</span>
          <input className="date-input" type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
        </label>
        <label className="field">
          <span className="field-label">Od</span>
          <input className="date-input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} required />
        </label>
        <label className="field">
          <span className="field-label">Do</span>
          <input className="date-input" type="time" value={to} onChange={(e) => setTo(e.target.value)} required />
        </label>
      </div>
      {err && <p className="note">{err}</p>}
      <div className="row gap wrap">
        <button type="submit" className="btn primary small">
          Zapisz
        </button>
        <button type="button" className="btn ghost small" onClick={onDone}>
          Anuluj
        </button>
        {onDelete && (
          <button type="button" className="btn ghost quiet small" onClick={onDelete}>
            <Icon name="trash" size={14} /> Usuń wpis
          </button>
        )}
      </div>
    </form>
  );
}

function SummaryTab({ today }: { today: DateStr }) {
  const { state } = useStore();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>('week');
  const range = periodRange(period, today);
  const entries = (state.timeEntries ?? []).filter((e) => inRange(e, range));
  const sum = summarize(state, entries);
  const label = `${PERIODS.find((p) => p.id === period)!.label.toLowerCase()} (${range[0]} – ${range[1]})`;

  const download = () => {
    const blob = new Blob([entriesCsv(state, entries)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `czas-pracy-${range[0]}-${range[1]}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(sum, label));
      toast({ text: 'Podsumowanie skopiowane.' });
    } catch {
      toast({ text: 'Nie udało się skopiować.' });
    }
  };

  return (
    <section className="section">
      <div className="chips scroll" role="radiogroup" aria-label="Okres">
        {PERIODS.map((p) => (
          <button key={p.id} role="radio" aria-checked={period === p.id} className={`chip${period === p.id ? ' selected' : ''}`} onClick={() => setPeriod(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="muted small">
        {range[0]} – {range[1]}
      </p>
      <div className="stat-tiles">
        <div className="stat-tile">
          <span className="stat-num">{fmtHM(sum.total)}</span>
          <span className="stat-label">godzin</span>
        </div>
        {sum.amount !== undefined && (
          <div className="stat-tile">
            <span className="stat-num">{fmtMoney(sum.amount)}</span>
            <span className="stat-label">do rozliczenia</span>
          </div>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="empty">W tym okresie nie ma wpisów.</p>
      ) : (
        <>
          <div className="work-summary">
            {sum.clients.map((c) => (
              <div key={c.client} className="card">
                <div className="row between">
                  <h3>{c.client}</h3>
                  <span>
                    <strong>{fmtHM(c.minutes)} h</strong>
                    {c.amount !== undefined && <span className="muted small"> · {fmtMoney(c.amount)}</span>}
                  </span>
                </div>
                <ul className="work-summary-list">
                  {c.projects.map((p) => (
                    <li key={p.project?.id ?? 'none'} className="row between">
                      <span>{p.project?.name ?? 'Bez projektu'}</span>
                      <span className="muted small">
                        {fmtHM(p.minutes)} h{p.amount !== undefined ? ` · ${fmtMoney(p.amount)}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="row gap wrap">
            <button className="btn soft" onClick={download}>
              <Icon name="download" size={16} /> Pobierz CSV (Excel)
            </button>
            <button className="btn ghost" onClick={() => void copy()}>
              <Icon name="copy" size={16} /> Kopiuj podsumowanie
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function ProjectsTab() {
  const { state } = useStore();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const all = [...(state.projects ?? [])].sort((a, b) => (a.client ?? '').localeCompare(b.client ?? '', 'pl') || a.name.localeCompare(b.name, 'pl'));
  const list = all.filter((p) => showArchived || !p.archived);
  const minutes = (id: string) => (state.timeEntries ?? []).filter((e) => e.projectId === id).reduce((n, e) => n + e.minutes, 0);

  return (
    <section className="section">
      <p className="muted small">Projekt może mieć klienta i stawkę godzinową – wtedy podsumowanie policzy kwotę do rozliczenia. Etapy projektu dodasz na jego ekranie w Skrzynce.</p>
      {editing === 'new' ? (
        <ProjectForm onDone={() => setEditing(null)} />
      ) : (
        <button className="btn ghost" onClick={() => setEditing('new')}>
          <Icon name="plus" size={16} /> Nowy projekt
        </button>
      )}
      {list.length === 0 && editing !== 'new' && <p className="empty">Nie ma jeszcze projektów.</p>}
      <ul className="work-entries">
        {list.map((p) =>
          editing === p.id ? (
            <li key={p.id}>
              <ProjectForm project={p} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={p.id}>
              <button className="as-button work-entry" onClick={() => setEditing(p.id)} aria-label={`Edytuj projekt ${p.name}`}>
                <span className="work-entry-main">
                  <strong>
                    {p.name}
                    {p.archived && <span className="pill">w archiwum</span>}
                  </strong>
                  <span className="muted small">
                    {p.client ?? 'Bez klienta'}
                    {p.rate ? ` · ${fmtMoney(p.rate)}/h` : ''}
                  </span>
                </span>
                <span className="work-entry-time">
                  <strong>{fmtHM(minutes(p.id))} h</strong>
                  <span className="muted small">łącznie</span>
                </span>
              </button>
            </li>
          ),
        )}
      </ul>
      {all.some((p) => p.archived) && (
        <button className="link-like small" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Ukryj archiwum' : 'Pokaż projekty w archiwum'}
        </button>
      )}
    </section>
  );
}

function ProjectForm({ project, onDone }: { project?: Project; onDone: () => void }) {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(project?.name ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [rate, setRate] = useState(project?.rate ? String(project.rate).replace('.', ',') : '');
  const clients = clientNames(state);

  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.trim()) return;
    const r = parseFloat(rate.replace(',', '.'));
    const base = newProject(name, client, isNaN(r) ? undefined : r);
    dispatch({ type: 'upsert', entity: 'projects', record: project ? { ...project, name: base.name, client: base.client, rate: base.rate } : base });
    onDone();
  };
  const archive = (archived: boolean) => {
    if (project) dispatch({ type: 'upsert', entity: 'projects', record: { ...project, archived: archived || undefined } });
    onDone();
  };

  return (
    <form className="card soft work-form" onSubmit={save}>
      <label className="field">
        <span className="field-label">Nazwa projektu</span>
        <input className="text-input" value={name} maxLength={120} required onChange={(e) => setName(e.target.value)} placeholder="np. Strona www" autoFocus={!project} />
      </label>
      <label className="field">
        <span className="field-label">Klient (opcjonalnie)</span>
        <input className="text-input" value={client} maxLength={120} list="work-clients" onChange={(e) => setClient(e.target.value)} placeholder="np. Kwiaciarnia Róża" />
        <datalist id="work-clients">
          {clients.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="field">
        <span className="field-label">Stawka za godzinę w zł (opcjonalnie)</span>
        <input className="text-input" value={rate} inputMode="decimal" onChange={(e) => setRate(e.target.value)} placeholder="np. 120" />
      </label>
      <div className="row gap wrap">
        <button type="submit" className="btn primary small">
          Zapisz
        </button>
        <button type="button" className="btn ghost small" onClick={onDone}>
          Anuluj
        </button>
        {project && (
          <button type="button" className="btn ghost quiet small" onClick={() => archive(!project.archived)}>
            {project.archived ? 'Przywróć z archiwum' : 'Przenieś do archiwum'}
          </button>
        )}
      </div>
    </form>
  );
}
