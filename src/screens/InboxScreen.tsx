import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { Task } from '../data/types';
import { MAX_PRIORITIES } from '../data/types';
import { plural } from '../lib/plural';
import { useStore } from '../store/StoreContext';
import { areaOfView, inboxItems, prioritiesFor, scheduledItems, snoozedCount, type InboxFilter, type InboxView } from '../store/selectors';
import { allAreas, newAreaId, taskAreas } from '../store/areas';
import { closedProjects, openProjects } from '../store/projects';
import { newProject } from '../store/work';
import { ProjectRow } from '../components/ProjectRow';
import { navigate } from '../lib/router';
import { Icon } from '../components/Icon';
import { QuickAdd } from '../components/QuickAdd';
import { TaskRow } from '../components/TaskRow';
import { useToast } from '../components/Toast';

const TAIL: { id: InboxView; label: string }[] = [
  { id: 'notes', label: 'Notatki' },
  { id: 'done', label: 'Zrobione' },
  { id: 'dropped', label: 'Odpuszczone' },
];

export function InboxScreen({ today }: { today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [filter, setFilter] = useState<InboxFilter>({ query: '', category: 'all' });
  const [searchOpen, setSearchOpen] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [newProj, setNewProj] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [newArea, setNewArea] = useState<string | null>(null);
  const addArea = () => {
    const n = (newArea ?? '').trim();
    if (!n) return;
    const existing = allAreas(state).find((a) => a.name.toLowerCase() === n.toLowerCase());
    const id = existing?.id ?? newAreaId(state, n);
    if (!existing) dispatch({ type: 'addArea', id, name: n.slice(0, 40) });
    setFilter((f) => ({ ...f, category: `a:${id}` }));
    setNewArea(null);
  };
  const area = areaOfView(filter.category);
  const FILTERS: { id: InboxView; label: string }[] = [
    { id: 'all', label: 'Wszystko' },
    { id: 'projects', label: 'Projekty' },
    ...allAreas(state).map((a) => ({ id: `a:${a.id}` as InboxView, label: a.name })),
    ...TAIL,
  ];
  const showProjects = filter.category === 'all' || filter.category === 'projects' || !!area;
  const q0 = filter.query.trim().toLowerCase();
  const projects = showProjects ? openProjects(state, area).filter((p) => !q0 || p.name.toLowerCase().includes(q0)) : [];
  const createProject = () => {
    const name = (newProj ?? '').trim();
    if (!name) return;
    const p = { ...newProject(name), areas: area ? [area] : undefined };
    dispatch({ type: 'upsert', entity: 'projects', record: p });
    setNewProj(null);
    navigate({ name: 'project', id: p.id });
  };

  const items = inboxItems(state, today, filter);
  const snoozed = snoozedCount(state, today);
  const q = filter.query.trim().toLowerCase();
  const scheduled =
    filter.category === 'done' || filter.category === 'notes' || filter.category === 'dropped' || filter.category === 'projects' || filter.dated === 'undated'
      ? []
      : scheduledItems(state, today).filter(
          (t) =>
            (filter.category === 'all' || (!!area && taskAreas(t).includes(area))) &&
            (!q || t.title.toLowerCase().includes(q)),
        );
  const hasDemo = state.tasks.some((t) => t.demo);

  const planToday = (t: Task) => {
    const full = prioritiesFor(state, today).length >= MAX_PRIORITIES;
    dispatch({ type: 'plan', id: t.id, date: today, priority: true });
    toast({
      text: full ? 'Masz już 3 priorytety – dodane do „Jeśli starczy sił”.' : 'Dodane do planu na dziś.',
      actionLabel: 'Cofnij',
      onAction: () => dispatch({ type: 'unplan', id: t.id }),
    });
  };

  const add = (text: string) => {
    dispatch({ type: 'add', text, areas: area ? [area] : undefined });
  };

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head row">
        <div>
          <p className="eyebrow">Skrzynka spraw</p>
          <h1>Zdejmij to z głowy</h1>
        </div>
        <button
          className="icon-btn"
          aria-label={searchOpen ? 'Zamknij wyszukiwanie' : 'Szukaj'}
          onClick={() => {
            setSearchOpen((o) => !o);
            setFilter((f) => ({ ...f, query: '' }));
          }}
        >
          <Icon name={searchOpen ? 'close' : 'search'} />
        </button>
      </header>

      <QuickAdd onAdd={add} placeholder="Zapisz sprawę lub myśl…" />
      <p className="hint">Porządkowanie później – albo wcale. Możesz dopisać obszar: #dom, #praca, #zdrowie…</p>
      {showProjects && projects.length === 0 && filter.category !== 'projects' && newProj === null && (
        <button className="link-like small new-project-link" onClick={() => setNewProj('')}>
          <Icon name="layers" size={14} /> Duża sprawa? Utwórz projekt i podziel ją na etapy
        </button>
      )}

      {searchOpen && (
        <input
          className="search"
          type="search"
          autoFocus
          placeholder="Szukaj w sprawach…"
          value={filter.query}
          onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
        />
      )}

      <div className="chips scroll" role="tablist" aria-label="Filtr">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter.category === f.id}
            className={`chip${filter.category === f.id ? ' selected' : ''}`}
            onClick={() => setFilter((cur) => ({ ...cur, category: f.id }))}
          >
            {f.label}
          </button>
        ))}
      </div>
      {newArea === null ? (
        <button className="link-like small area-new" onClick={() => setNewArea('')}>
          <Icon name="plus" size={14} /> Własny obszar
        </button>
      ) : (
        <form
          className="row gap area-add"
          onSubmit={(e) => {
            e.preventDefault();
            addArea();
          }}
        >
          <input className="mini-input" autoFocus value={newArea} maxLength={40} placeholder="np. Ogród, Studia" aria-label="Nazwa nowego obszaru" onChange={(e) => setNewArea(e.target.value)} />
          <button type="submit" className="btn soft small" disabled={!newArea.trim()}>
            Dodaj obszar
          </button>
          <button type="button" className="btn ghost small" onClick={() => setNewArea(null)}>
            Anuluj
          </button>
        </form>
      )}

      {filter.category !== 'done' && filter.category !== 'dropped' && (
        <div className="segmented" role="radiogroup" aria-label="Daty">
          {(
            [
              ['all', 'Wszystkie'],
              ['dated', 'Z terminem'],
              ['undated', 'Bez terminu'],
            ] as const
          ).map(([id, l]) => (
            <button key={id} role="radio" aria-checked={(filter.dated ?? 'all') === id} className={(filter.dated ?? 'all') === id ? 'on' : ''} onClick={() => setFilter((f) => ({ ...f, dated: id }))}>
              {l}
            </button>
          ))}
        </div>
      )}
      {filter.category === 'dropped' && <p className="muted small">Świadomie odpuszczone sprawy. Możesz każdą przywrócić – wróci do Skrzynki.</p>}

      {showProjects && (projects.length > 0 || filter.category === 'projects' || newProj !== null) && (
        <section className="section project-section" aria-labelledby="proj-head">
          <div className="row between">
            <h2 id="proj-head">Projekty</h2>
            {newProj === null && (
              <button className="link-like small" onClick={() => setNewProj('')}>
                <Icon name="plus" size={14} /> Nowy projekt
              </button>
            )}
          </div>
          {newProj !== null && (
            <form
              className="row gap new-project"
              onSubmit={(e) => {
                e.preventDefault();
                createProject();
              }}
            >
              <input className="text-input" autoFocus value={newProj} maxLength={120} placeholder="np. Remont łazienki" aria-label="Nazwa projektu" onChange={(e) => setNewProj(e.target.value)} />
              <button type="submit" className="btn primary small" disabled={!newProj.trim()}>
                Utwórz
              </button>
              <button type="button" className="btn ghost small" onClick={() => setNewProj(null)}>
                Anuluj
              </button>
            </form>
          )}
          {filter.category === 'projects' && projects.length === 0 && newProj === null && (
            <p className="empty">Projekt to duża sprawa podzielona na etapy – „zjedz słonia po kawałku”. Utwórz nowy albo zamień zadanie w projekt na jego ekranie.</p>
          )}
          <div className="list">
            {projects.map((p) => (
              <ProjectRow key={p.id} project={p} today={today} />
            ))}
          </div>
          {filter.category === 'projects' && closedProjects(state).length > 0 && (
            <>
              <button className="link-like small" aria-expanded={showClosed} onClick={() => setShowClosed((v) => !v)}>
                {showClosed ? 'Ukryj zakończone' : `Zakończone projekty (${closedProjects(state).length})`}
              </button>
              {showClosed && (
                <div className="list">
                  {closedProjects(state).map((p) => (
                    <ProjectRow key={p.id} project={p} today={today} />
                  ))}
                </div>
              )}
            </>
          )}
          {projects.length > 0 && filter.category !== 'projects' && <h2 className="tasks-head">Sprawy</h2>}
        </section>
      )}

      {filter.category === 'projects' ? null : items.length === 0 ? (
        <p className="empty">
          {filter.query || filter.category !== 'all' ? 'Nic tu nie pasuje.' : 'Pusto. Głowa może odpocząć.'}
        </p>
      ) : (
        <div className="list">
          {items.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              today={today}
              onToggleDone={
                filter.category === 'done' ? () => dispatch({ type: 'reopen', id: t.id }) : undefined
              }
              actions={
                filter.category === 'dropped' ? (
                  <button className="btn ghost small" onClick={() => dispatch({ type: 'update', id: t.id, patch: { droppedAt: undefined, plannedFor: undefined, priority: undefined, askedOn: undefined } })}>
                    Przywróć
                  </button>
                ) : t.status !== 'done' && t.kind === 'task' ? (
                  <button className="icon-btn soft" aria-label={`Na dziś: ${t.title}`} onClick={() => planToday(t)}>
                    <Icon name="pin" size={18} />
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>
      )}

      {scheduled.length > 0 && (
        <section className="section">
          <h2>Zaplanowane na kolejne dni</h2>
          <div className="list">
            {scheduled.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </div>
        </section>
      )}

      {snoozed > 0 && filter.category !== 'done' && (
        <p className="note subtle">
          {snoozed} {plural(snoozed, ['sprawa odłożona', 'sprawy odłożone', 'spraw odłożonych'])} – wrócą tu w swoim
          czasie.
        </p>
      )}

      {hasDemo && (
        <div className="demo-box">
          <p className="muted small">
            {confirmDemo ? 'Usunąć przykłady? Twoje własne sprawy zostaną.' : 'Widzisz przykładowe sprawy, żeby łatwiej było zacząć.'}
          </p>
          {confirmDemo ? (
            <div className="row gap">
              <button className="btn ghost small" onClick={() => setConfirmDemo(false)}>
                Zostaw
              </button>
              <button
                className="btn soft small"
                onClick={() => {
                  dispatch({ type: 'clearDemo' });
                  setConfirmDemo(false);
                }}
              >
                Usuń
              </button>
            </div>
          ) : (
            <button className="btn ghost small" onClick={() => setConfirmDemo(true)}>
              Usuń przykłady
            </button>
          )}
        </div>
      )}
    </main>
  );
}
