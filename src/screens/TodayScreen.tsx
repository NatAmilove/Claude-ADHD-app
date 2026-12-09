import { useState } from 'react';
import { TodayAgenda } from '../components/TodayAgenda';
import { ThemeToggle } from '../components/ThemeToggle';
import type { AppData, Task } from '../data/types';
import { LONG_PLAN, MAX_PRIORITIES } from '../data/types';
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
  isOpen,
} from '../store/selectors';
import { Icon } from '../components/Icon';
import { QuickAdd } from '../components/QuickAdd';
import { TaskRow } from '../components/TaskRow';
import { useToast } from '../components/Toast';
import { useSync } from '../sync/SyncContext';
import { moduleOn } from '../data/modules';
import { sortedHabits } from '../store/reducer';
import { HabitTap } from '../components/HabitTap';
import { TadamAdd, TadamList, tadamCount } from '../components/Tadam';
import { PetArt } from '../components/Pet';
import { petMood } from '../store/pet';
import { GratitudeInput } from './GratitudeScreen';
import { useMedia, DESKTOP } from '../lib/useMedia';
import { doneOn } from '../store/habits';
import { daysUntil, kindInfo, upcomingDates, whenLabel } from '../store/dates';
import { readyWishes } from '../store/wishes';
import { openThoughts } from '../store/thoughts';
import { shortDate, upcomingEvents } from '../store/calendar';
import { AskWidget, RoutinesToday } from '../components/AskCard';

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
  const openPlanned = [...priorities, ...extras].filter(isOpen).length;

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

  const desk = useMedia(DESKTOP);
  const horizon = horizonItems(state, today, upcoming);
  const numbers = moduleOn(state, 'numbers');
  const habitsOn = moduleOn(state, 'habits');
  const habits = habitsOn ? sortedHabits(state) : [];
  const habitsDone = habits.filter((h) => doneOn(state, h, today)).length;
  const prioDone = priorities.filter((t) => t.status === 'done').length;
  const tadamN = tadamCount(state, today);

  const lowBtn = !low && (
    <button
      className="btn soft small low-btn"
      onClick={() => dispatch({ type: 'setLowEnergy', date: today, on: true })}
      aria-label="Mam dziś mało energii"
      title="Mam dziś mało energii"
    >
      <Icon name="battery" size={16} /> <span className="low-text">Mało energii</span>
    </button>
  );

  const prioritiesWidget = low ? (
    <section className="widget">
      <div className="widget-head">
        <h2>{minimum.length > 1 ? 'Jeśli zechcesz, coś lekkiego' : 'Na dziś wystarczy'}</h2>
      </div>
      {minimum.length === 0 ? (
        <p className="empty">Nic nie musisz. Jeśli chcesz, wybierz jedną drobną rzecz ze Skrzynki.</p>
      ) : minimum.length === 1 ? (
        <p className="empty">Ten jeden mały krok powyżej w zupełności wystarczy.</p>
      ) : (
        <div className="list compact">
          {minimum.slice(1).map((t) => (
            <TaskRow key={t.id} task={t} today={today} showNextStep onToggleDone={() => toggleDone(t)} onToInbox={() => toInbox(t)} />
          ))}
        </div>
      )}
    </section>
  ) : (
    <section className="widget">
      <div className="widget-head">
        <h2>
          Najważniejsze dziś{' '}
          <span className="muted small">
            · {priorities.length}/{MAX_PRIORITIES}
          </span>
        </h2>
        <a className="link-like small" href={href({ name: 'inbox' })}>
          Skrzynka
        </a>
      </div>
      {priorities.length === 0 ? (
        <p className="empty">
          Nic jeszcze nie wybrane. Możesz przenieść do trzech spraw ze <a href={href({ name: 'inbox' })}>Skrzynki</a> – albo zostawić dzień luźny.
        </p>
      ) : (
        <div className="list compact">
          {priorities.map((t) => (
            <TaskRow key={t.id} task={t} today={today} showNextStep onToggleDone={() => toggleDone(t)} onToInbox={() => toInbox(t)} />
          ))}
        </div>
      )}
      {priorities.length > 0 && priorities.length < MAX_PRIORITIES && (
        <a className="link-like add-link small" href={href({ name: 'inbox' })}>
          <Icon name="plus" size={16} /> Wybierz ze Skrzynki
        </a>
      )}
      <CarriedNote today={today} />
      {extras.length > 0 && (
        <details className="fold" key={`x${desk}`} open={desk}>
          <summary>
            <span>Jeśli starczy sił</span>
            <span className="muted small">{extras.length} ›</span>
          </summary>
          <div className="list compact">
            {extras.map((t) => (
              <TaskRow key={t.id} task={t} today={today} onToggleDone={() => toggleDone(t)} onToInbox={() => toInbox(t)} />
            ))}
          </div>
        </details>
      )}
      {openPlanned > LONG_PLAN && <p className="note">Plan na dziś jest dość długi. Może część spraw odłożyć na inny dzień? Trzy rzeczy to już dobry dzień.</p>}
    </section>
  );

  return (
    <main className="screen dash">
      <header className="dash-top">
        <div className="dash-title">
          <p className="eyebrow">Dzisiaj</p>
          <h1 className="date">{formatLongDate(today)}</h1>
        </div>
        <div className="dash-tools">
          {lowBtn}
          {desk && (
            <div className="dash-add">
              <QuickAdd onAdd={quickAdd} placeholder="Zapisz, żeby nie pamiętać…" />
            </div>
          )}
        </div>
        <div className="row dash-icons">
          <a className="icon-btn" href={href({ name: 'modules' })} aria-label="Moje moduły" title="Moje moduły">
            <Icon name="grid" />
          </a>
          <ThemeToggle />
          <SyncButton />
        </div>
      </header>

      <AuthPrompt />

      {!desk && <QuickAdd onAdd={quickAdd} placeholder="Zapisz, żeby nie pamiętać…" />}

      {low && (
        <div className="card soft low-banner">
          <div>
            <strong>Wersja minimum</strong>
            <p>Jedna mała rzecz w zupełności wystarczy. Reszta poczeka.</p>
          </div>
          <button className="btn ghost small" onClick={() => dispatch({ type: 'setLowEnergy', date: today, on: false })}>
            Pełny plan
          </button>
        </div>
      )}

      <section className="stat-tiles" aria-label="Dzień w skrócie">
        <a className="stat-tile" href="#dash-priorities">
          <span className="stat-label">Najważniejsze</span>
          {priorities.length === 0 ? (
            <span className="stat-word">dzień luźny</span>
          ) : numbers ? (
            <span className="stat-num">
              {prioDone} <small>z {priorities.length}</small>
            </span>
          ) : (
            <Dots done={prioDone} total={priorities.length} />
          )}
        </a>
        <a className="stat-tile" href={href({ name: 'tadam' })}>
          <span className="stat-label">Ta-dam dziś</span>
          {tadamN === 0 ? (
            <span className="stat-word">jeszcze nic – i to OK</span>
          ) : (
            <span className="stat-num">
              {tadamN} <small>{plural(tadamN, ['rzecz', 'rzeczy', 'rzeczy'])}</small>
            </span>
          )}
        </a>
        {habitsOn && (
          <a className="stat-tile" href={href({ name: 'habits' })}>
            <span className="stat-label">Nawyki</span>
            {habits.length === 0 ? (
              <span className="stat-word">dodaj pierwszy</span>
            ) : numbers ? (
              <span className="stat-num">
                {habitsDone} <small>z {habits.length}</small>
              </span>
            ) : (
              <Dots done={habitsDone} total={habits.length} />
            )}
          </a>
        )}
        <a className="stat-tile" href="#dash-horizon">
          <span className="stat-label">Na horyzoncie</span>
          {horizon.length === 0 ? (
            <span className="stat-word">spokojnie</span>
          ) : (
            <span className="stat-num">
              {horizon.length} <small>{plural(horizon.length, ['sprawa', 'sprawy', 'spraw'])}</small>
            </span>
          )}
        </a>
      </section>

      <div className="dash-grid">
        <div className="dash-main">
          <div className="o1">
            <NextStepCard task={low ? minimum[0] : suggested} />
          </div>
          {paused && !low && (
            <a className="card resume o1" href={href({ name: 'focus', id: paused.id })}>
              <span className="eyebrow">Wróć do zadania</span>
              <strong>{paused.title}</strong>
              {paused.resumeNote && <span className="muted">{paused.resumeNote}</span>}
              <span className="link-like">
                Kontynuuj <Icon name="arrow" size={16} />
              </span>
            </a>
          )}
          <div className="o1">
            <TodayAgenda today={today} />
          </div>
          <div className="o1">
            <AskWidget today={today} />
          </div>
          <div className="o2" id="dash-priorities">
            {prioritiesWidget}
          </div>
          <div className="o2">
            <RoutinesToday today={today} />
          </div>
          <div className="dash-pair">
            <div className="o4" id="dash-horizon">
              <Horizon items={horizon} />
            </div>
            {moduleOn(state, 'gratitude') && (
              <div className="o6">
                <details className="widget fold" key={`g${desk}`} open={desk}>
                  <summary>
                    <h2>Wdzięczność</h2>
                    <span className="muted small">›</span>
                  </summary>
                  <GratitudeInput today={today} compact />
                  <a className="link-like small" href={href({ name: 'gratitude' })}>
                    Wcześniejsze
                  </a>
                </details>
              </div>
            )}
          </div>
        </div>
        <div className="dash-side">
          {habitsOn && (
            <div className="o3">
              <HabitsToday today={today} />
            </div>
          )}
          <div className="o5">
            <TadamWidget today={today} />
          </div>
          <aside className="rest-note o7">
            <Icon name="leaf" size={18} />
            <p>
              Odpoczynek jest częścią planu, a nie nagrodą. Lista nie musi być pusta, żeby odpocząć.
              {low && ' Dziś szczególnie.'}
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

/** Kropki zamiast liczb – dla osób, które wolą nie widzieć wyników w cyfrach. */
function Dots({ done, total }: { done: number; total: number }) {
  return (
    <span className="dots stat-dots" aria-label={`${done} z ${total}`}>
      {Array.from({ length: Math.min(total, 10) }, (_, i) => (
        <i key={i} className={i < done ? 'on' : ''} />
      ))}
    </span>
  );
}

interface HorizonItem {
  key: string;
  icon: string;
  title: string;
  when: string;
  href: string;
}

/** Wszystko, co się zbliża, w jednym miejscu: daty, terminy, decyzje zakupowe, myśli do powrotu. */
function horizonItems(state: AppData, today: string, due: Task[]): HorizonItem[] {
  const out: HorizonItem[] = [];
  if (moduleOn(state, 'dates'))
    for (const d of upcomingDates(state, today))
      out.push({ key: `d${d.id}`, icon: kindInfo(d.kind).emoji, title: d.title, when: whenLabel(daysUntil(d, today)), href: href({ name: 'dates' }) });
  for (const { date, entry } of upcomingEvents(state, today, 7))
    out.push({ key: `e${entry.id}${date}`, icon: '🗓️', title: entry.title, when: date === today ? (entry.time ? `dziś ${entry.time}` : 'dziś') : `${shortDate(date)}${entry.time ? ` ${entry.time}` : ''}`, href: href({ name: 'dates' }) });
  for (const t of due) out.push({ key: `t${t.id}`, icon: '📌', title: t.title, when: formatDue(t.due!, today), href: href({ name: 'task', id: t.id }) });
  if (moduleOn(state, 'wishlist'))
    for (const w of readyWishes(state, today)) out.push({ key: `w${w.id}`, icon: '🛍️', title: w.title, when: 'czas na decyzję', href: href({ name: 'wishlist' }) });
  if (moduleOn(state, 'think'))
    for (const t of openThoughts(state).filter((x) => x.revisitOn && x.revisitOn <= today))
      out.push({ key: `h${t.id}`, icon: '💭', title: t.title, when: 'wraca dziś', href: href({ name: 'thought', id: t.id }) });
  return out;
}

function Horizon({ items }: { items: HorizonItem[] }) {
  return (
    <section className="widget">
      <div className="widget-head">
        <h2>Na horyzoncie</h2>
      </div>
      {items.length === 0 ? (
        <p className="empty">Nic się nie zbliża. Spokojnie.</p>
      ) : (
        <ul className="horizon-list">
          {items.map((i) => (
            <li key={i.key}>
              <a href={i.href}>
                <span aria-hidden="true">{i.icon}</span>
                <span className="grow">{i.title}</span>
                <span className="muted small">{i.when}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TadamWidget({ today }: { today: string }) {
  const { state } = useStore();
  const any = tadamCount(state, today) > 0;
  const pet = moduleOn(state, 'companion') && state.pet;
  const mood = pet ? petMood(state, today) : null;
  return (
    <section className="widget tadam">
      <div className="widget-head">
        <h2>Ta-dam! Dziś zrobione</h2>
        <a className="link-like small" href={href({ name: 'tadam' })}>
          Więcej
        </a>
      </div>
      {pet && mood && (
        <a className="tadam-pet" href={href({ name: 'companion' })}>
          <PetArt pet={pet} happy={mood.happy} size={56} />
          <span className="small">{mood.text}</span>
        </a>
      )}
      {!pet && moduleOn(state, 'companion') && (
        <a className="link-like small" href={href({ name: 'companion' })}>
          Wybierz swojego towarzysza →
        </a>
      )}
      {any ? <TadamList date={today} limit={5} /> : <p className="empty">Tu zbierają się rzeczy zrobione dziś. Wszystko się liczy – także te małe i odpoczynek.</p>}
      <TadamAdd />
    </section>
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
    <section className="widget">
      <div className="widget-head">
        <h2>Nawyki</h2>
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
const PROMPT_KEY = 'spokojny-dzien:auth-later';

/** Bez konta: od razu widać, jak się zalogować albo założyć konto. „Nie teraz” chowa to na 14 dni. */
function AuthPrompt() {
  const sync = useSync();
  const [later, setLater] = useState(() => (localStorage.getItem(PROMPT_KEY) ?? '') > new Date().toISOString());
  if (!sync.available || sync.loggedIn || later) return null;
  return (
    <section className="card auth-prompt" aria-labelledby="auth-prompt-h">
      <div>
        <h2 id="auth-prompt-h">Zaloguj się albo załóż konto</h2>
        <p className="small muted">Twoje sprawy będą bezpieczne i te same na telefonie i komputerze. Bez konta wszystko zostaje tylko na tym urządzeniu.</p>
      </div>
      <div className="row gap wrap">
        <a className="btn primary small" href={href({ name: 'account', mode: 'login' })}>
          Zaloguj się
        </a>
        <a className="btn ghost small" href={href({ name: 'account', mode: 'register' })}>
          Załóż konto
        </a>
        <button
          className="btn quiet small"
          onClick={() => {
            localStorage.setItem(PROMPT_KEY, new Date(Date.now() + 14 * 86_400_000).toISOString());
            setLater(true);
          }}
        >
          Nie teraz
        </button>
      </div>
    </section>
  );
}

function SyncButton() {
  const sync = useSync();
  const label = !sync.available
    ? 'Konto (wersja podglądowa)'
    : sync.loggedIn
      ? `Mój panel – konto: ${sync.session?.email}`
      : 'Mój panel – zaloguj się lub załóż konto';
  return (
    <a className={`icon-btn sync-btn status-${sync.status}${sync.loggedIn ? ' in' : ''}`} href={href({ name: 'account' })} aria-label={label} title={label}>
      <Icon name="user" />
    </a>
  );
}
