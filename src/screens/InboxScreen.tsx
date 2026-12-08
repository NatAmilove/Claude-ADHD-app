import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { Task } from '../data/types';
import { CATEGORIES, MAX_PRIORITIES } from '../data/types';
import { plural } from '../lib/plural';
import { useStore } from '../store/StoreContext';
import { inboxItems, prioritiesFor, scheduledItems, snoozedCount, type InboxFilter } from '../store/selectors';
import { Icon } from '../components/Icon';
import { QuickAdd } from '../components/QuickAdd';
import { TaskRow } from '../components/TaskRow';
import { useToast } from '../components/Toast';

const FILTERS: { id: InboxFilter['category']; label: string }[] = [
  { id: 'all', label: 'Wszystko' },
  ...CATEGORIES,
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

  const items = inboxItems(state, today, filter);
  const snoozed = snoozedCount(state, today);
  const q = filter.query.trim().toLowerCase();
  const scheduled =
    filter.category === 'done' || filter.category === 'notes' || filter.category === 'dropped' || filter.dated === 'undated'
      ? []
      : scheduledItems(state, today).filter(
          (t) =>
            (filter.category === 'all' || t.category === filter.category) &&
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
    const category = CATEGORIES.some((c) => c.id === filter.category)
      ? (filter.category as Task['category'])
      : undefined;
    dispatch({ type: 'add', text, category });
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
      <p className="hint">Porządkowanie później – albo wcale. Możesz dopisać #dom, #praca, #zakupy…</p>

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

      {items.length === 0 ? (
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
