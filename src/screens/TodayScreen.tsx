import type { Task } from '../data/types';
import { ENERGIES, LONG_PLAN, MAX_PRIORITIES } from '../data/types';
import { formatDue, formatLongDate } from '../lib/date';
import { href, navigate } from '../lib/router';
import { newId } from '../lib/id';
import { plural } from '../lib/plural';
import { useStore } from '../store/StoreContext';
import {
  extrasFor,
  lastPaused,
  minimumPlan,
  nextStep,
  prioritiesFor,
  suggestedTask,
  upcomingDue,
  carriedTasks,
} from '../store/selectors';
import { Icon } from '../components/Icon';
import { QuickAdd } from '../components/QuickAdd';
import { TaskRow } from '../components/TaskRow';
import { useToast } from '../components/Toast';
import { useSync } from '../sync/SyncContext';
import { moduleOn } from '../data/modules';
import { sortedHabits } from '../store/reducer';
import { HabitTap } from '../components/HabitTap';
import { TadamSection } from '../components/Tadam';
import { CompanionMini } from '../components/CompanionMini';
import { UpcomingDates } from '../components/UpcomingDates';
import { ThoughtsDueCard } from './ThinkScreen';
import { WishesReadyCard } from './WishlistScreen';
import { GratitudeToday } from './GratitudeScreen';

export function TodayScreen({ today }: { today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const day = state.days[today] ?? {};
  const low = !!day.lowEnergy;

  const priorities = prioritiesFor(state, today);
  const extras = extrasFor(state, today);
  const suggested = suggestedTask(state, today);
  const paused = lastPaused(state, today);
  const upcoming = upcomingDue(state, today, low ? 1 : 7);
  const minimum = minimumPlan(state, today);
  const openPlanned = [...priorities, ...extras].filter((t) => t.status !== 'done').length;

  const toggleDone = (t: Task) => {
    if (t.status === 'done') {
      dispatch({ type: 'reopen', id: t.id });
    } else {
      dispatch({ type: 'complete', id: t.id });
      toast({ text: 'Zrobione.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'reopen', id: t.id }) });
    }
  };

  const toInbox = (t: Task) => {
    const { plannedFor, priority } = t;
    dispatch({ type: 'unplan', id: t.id });
    toast({ text: 'Wróciło do Skrzynki.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'update', id: t.id, patch: { plannedFor, priority } }) });
  };

  const quickAdd = (text: string) => {
    // Z ekranu Dzisiaj sprawa trafia do Skrzynki – decyzję, czy to na dziś, podejmujesz jednym kliknięciem.
    const id = newId();
    dispatch({ type: 'add', text, id });
    toast({
      text: 'Zapisane w Skrzynce.',
      actionLabel: 'Na dziś',
      onAction: () => dispatch({ type: 'plan', id, date: today, priority: true }),
    });
  };

  return (
    <main className="screen">
      <header className="screen-head row">
        <div>
          <p className="eyebrow">Dzisiaj</p>
          <h1 className="date">{formatLongDate(today)}</h1>
        </div>
        <div className="row">
          <a className="icon-btn" href={href({ name: 'modules' })} aria-label="Moje moduły" title="Moje moduły">
            <Icon name="grid" />
          </a>
          <SyncButton />
        </div>
      </header>

      <section className="energy" aria-label="Poziom energii">
        <span className="energy-label">Energia dziś:</span>
        <div className="chips" role="radiogroup">
          {ENERGIES.map((e) => (
            <button
              key={e.id}
              role="radio"
              aria-checked={day.energy === e.id}
              className={`chip${day.energy === e.id ? ' selected' : ''}`}
              onClick={() =>
                dispatch({ type: 'setEnergy', date: today, energy: day.energy === e.id ? undefined : e.id })
              }
            >
              {e.label}
            </button>
          ))}
        </div>
      </section>

      {low ? (
        <div className="card soft low-banner">
          <div>
            <strong>Wersja minimum</strong>
            <p>Jedna mała rzecz w zupełności wystarczy. Reszta poczeka.</p>
          </div>
          <button className="btn ghost small" onClick={() => dispatch({ type: 'setLowEnergy', date: today, on: false })}>
            Pełny plan
          </button>
        </div>
      ) : (
        <button
          className={`btn soft block low-btn${day.energy === 'low' ? ' highlight' : ''}`}
          onClick={() => dispatch({ type: 'setLowEnergy', date: today, on: true })}
        >
          <Icon name="moon" size={18} /> Mam dziś mało energii
        </button>
      )}

      <NextStepCard task={low ? minimum[0] : suggested} />

      {paused && !low && (
        <a className="card resume" href={href({ name: 'focus', id: paused.id })}>
          <span className="eyebrow">Wróć do zadania</span>
          <strong>{paused.title}</strong>
          {paused.resumeNote && <span className="muted">{paused.resumeNote}</span>}
          <span className="link-like">
            Kontynuuj <Icon name="arrow" size={16} />
          </span>
        </a>
      )}

      <CarriedNote today={today} />

      {low ? (
        <section className="section">
          <h2>{minimum.length > 1 ? 'Jeśli zechcesz, coś lekkiego' : 'Na dziś wystarczy'}</h2>
          {minimum.length === 0 ? (
            <p className="empty">Nic nie musisz. Jeśli chcesz, wybierz jedną drobną rzecz ze Skrzynki.</p>
          ) : minimum.length === 1 ? (
            <p className="empty">Ten jeden mały krok powyżej w zupełności wystarczy.</p>
          ) : (
            <div className="list">
              {minimum.slice(1).map((t) => (
                <TaskRow key={t.id} task={t} today={today} showNextStep onToggleDone={() => toggleDone(t)} onToInbox={() => toInbox(t)} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="section">
            <div className="section-head">
              <h2>Najważniejsze dziś</h2>
              <span className="muted small">
                {priorities.length}/{MAX_PRIORITIES}
              </span>
            </div>
            {priorities.length === 0 ? (
              <p className="empty">
                Nic jeszcze nie wybrane. Możesz przenieść do trzech spraw ze <a href={href({ name: 'inbox' })}>Skrzynki</a> –
                albo zostawić dzień luźny.
              </p>
            ) : (
              <div className="list">
                {priorities.map((t) => (
                  <TaskRow key={t.id} task={t} today={today} showNextStep onToggleDone={() => toggleDone(t)} onToInbox={() => toInbox(t)} />
                ))}
              </div>
            )}
            {priorities.length > 0 && priorities.length < MAX_PRIORITIES && (
              <a className="link-like add-link" href={href({ name: 'inbox' })}>
                <Icon name="plus" size={16} /> Wybierz ze Skrzynki
              </a>
            )}
          </section>

          {extras.length > 0 && (
            <section className="section">
              <h2>Jeśli starczy sił</h2>
              <div className="list">
                {extras.map((t) => (
                  <TaskRow key={t.id} task={t} today={today} onToggleDone={() => toggleDone(t)} onToInbox={() => toInbox(t)} />
                ))}
              </div>
            </section>
          )}

          {openPlanned > LONG_PLAN && (
            <p className="note">
              Plan na dziś jest dość długi. Może część spraw odłożyć na inny dzień? Trzy rzeczy to już dobry dzień.
            </p>
          )}
        </>
      )}

      <UpcomingDates today={today} />
      <WishesReadyCard today={today} />
      {moduleOn(state, 'think') && <ThoughtsDueCard today={today} />}
      <HabitsToday today={today} />

      <CompanionMini today={today} />

      <TadamSection today={today} />
      <GratitudeToday today={today} />

      {upcoming.length > 0 && (
        <section className="section">
          <h2>{low ? 'Termin dziś lub jutro' : 'Najbliższe terminy'}</h2>
          <ul className="due-list">
            {upcoming.map((t) => (
              <li key={t.id}>
                <a href={href({ name: 'task', id: t.id })}>
                  <span>{t.title}</span>
                  <span className="muted small">{formatDue(t.due!, today)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <h2>Zapisz, żeby nie pamiętać</h2>
        <QuickAdd onAdd={quickAdd} />
      </section>

      <aside className="rest-note">
        <Icon name="leaf" size={18} />
        <p>
          Odpoczynek jest częścią planu, a nie nagrodą. Lista nie musi być pusta, żeby odpocząć.
          {low && ' Dziś szczególnie.'}
        </p>
      </aside>

    </main>
  );
}

function NextStepCard({ task }: { task: Task | undefined }) {
  if (!task) {
    return (
      <section className="card next-step empty-card">
        <span className="eyebrow">Mój następny mały krok</span>
        <p className="muted">Kiedy wybierzesz coś na dziś, tutaj pojawi się jeden mały krok do zrobienia.</p>
      </section>
    );
  }
  const step = nextStep(task);
  return (
    <section className="card next-step">
      <span className="eyebrow">Mój następny mały krok</span>
      <p className="step-text">{step ? step.text : 'Zacznij od 5 minut – bez planu, po prostu spróbuj.'}</p>
      <p className="muted small">
        {task.title}
        {task.estimateMin ? ` · ok. ${task.estimateMin} min` : ''}
      </p>
      {task.resumeNote && <p className="resume-note">Ostatnio: {task.resumeNote}</p>}
      <button className="btn primary block" onClick={() => navigate({ name: 'focus', id: task.id })}>
        <Icon name="play" size={16} /> Zacznij teraz
      </button>
    </section>
  );
}

/** Zadania z poprzednich dni przechodzą na dziś. Jednym ruchem można odesłać je wszystkie do Skrzynki. */
function CarriedNote({ today }: { today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const carried = carriedTasks(state, today);
  if (carried.length === 0) return null;
  const n = carried.length;
  const allToInbox = () => {
    const before = carried.map((t) => ({ id: t.id, plannedFor: t.plannedFor, priority: t.priority }));
    dispatch({ type: 'unplanCarried', today });
    toast({
      text: n === 1 ? 'Wróciło do Skrzynki.' : 'Wszystkie wróciły do Skrzynki.',
      actionLabel: 'Cofnij',
      onAction: () => before.forEach((b) => dispatch({ type: 'update', id: b.id, patch: { plannedFor: b.plannedFor, priority: b.priority } })),
    });
  };
  return (
    <p className="note subtle carried-note">
      {n === 1 ? 'Jedna sprawa przeszła' : `${n} ${plural(n, ['sprawa przeszła', 'sprawy przeszły', 'spraw przeszło'])}`} z poprzednich dni. Jeśli to za dużo na dziś, odeślij {n === 1 ? 'ją' : 'je'} do Skrzynki.{' '}
      <button className="link-like small" onClick={allToInbox}>
        {n === 1 ? 'Do Skrzynki' : 'Wszystkie do Skrzynki'}
      </button>
    </p>
  );
}

/** Nawyki na dziś – tylko gdy moduł jest włączony i jest co pokazać. */
function HabitsToday({ today }: { today: string }) {
  const { state } = useStore();
  if (!moduleOn(state, 'habits')) return null;
  const habits = sortedHabits(state);
  return (
    <section className="section">
      <div className="section-head">
        <h2>Drobne nawyki</h2>
        <a className="link-like small" href={href({ name: 'habits' })}>
          {habits.length === 0 ? 'Dodaj' : 'Wszystkie'}
        </a>
      </div>
      {habits.length === 0 ? (
        <p className="empty">
          Moduł jest włączony. <a href={href({ name: 'habits' })}>Dodaj pierwszy nawyk</a>, np. wodę albo spacer.
        </p>
      ) : (
        <div className="habit-grid">
          {habits.map((h) => (
            <HabitTap key={h.id} habit={h} today={today} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Mała ikona konta. Kropka mówi spokojnie o stanie synchronizacji – bez alarmów. */
function SyncButton() {
  const sync = useSync();
  const label = !sync.available
    ? 'Konto (wersja podglądowa)'
    : sync.loggedIn
      ? `Konto: ${sync.session?.email}`
      : 'Zaloguj się, żeby synchronizować';
  return (
    <a className={`icon-btn sync-btn status-${sync.status}${sync.loggedIn ? ' in' : ''}`} href={href({ name: 'account' })} aria-label={label} title={label}>
      <Icon name="cloud" />
    </a>
  );
}
