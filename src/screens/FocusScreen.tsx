import { useEffect, useRef, useState } from 'react';
import { navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { nextStep, progress } from '../store/selectors';
import { Icon } from '../components/Icon';
import { useNow } from '../components/WorkNow';
import { fmtElapsed } from '../store/work';

const TIMER_OPTIONS = [5, 10, 15];

type Phase = 'focus' | 'stopping' | 'finished' | 'completed';

/** Wyjście tam, skąd się przyszło (Dzisiaj, Skrzynka, zadanie). */
const leave = () => (window.history.length > 1 ? window.history.back() : navigate({ name: 'today' }));

/**
 * „Zacznij teraz”: tylko nazwa, jeden krok, czas i trzy przyciski.
 * Celem jest rozpoczęcie, nie ukończenie całego zadania.
 */
export function FocusScreen({ id }: { id: string }) {
  const { state, dispatch } = useStore();
  const task = state.tasks.find((t) => t.id === id);
  const timer = state.timer?.taskId === id ? state.timer : undefined;
  const sw = state.stopwatch?.taskId === id ? state.stopwatch : undefined;
  const [minutes, setMinutes] = useState(timer?.minutes ?? 10);
  const [mode, setMode] = useState<'down' | 'up'>(sw ? 'up' : 'down');
  const [phase, setPhase] = useState<Phase>('focus');
  const [note, setNote] = useState('');
  const now = useNow(!!timer || !!sw);
  const buzzed = useRef(false);

  const remainingMs = timer ? Math.max(0, new Date(timer.endsAt).getTime() - now) : 0;
  const timeUp = !!timer && remainingMs === 0;

  useEffect(() => {
    if (timeUp && !buzzed.current) {
      buzzed.current = true;
      // Delikatny sygnał, bez alarmu.
      navigator.vibrate?.(150);
    }
    if (!timeUp) buzzed.current = false;
  }, [timeUp]);

  if (!task) {
    return (
      <main className="screen focus">
        <p className="empty">Tej sprawy już nie ma.</p>
        <button className="btn soft" onClick={() => navigate({ name: 'today' })}>
          Wróć do Dzisiaj
        </button>
      </main>
    );
  }

  const step = nextStep(task);
  const p = progress(task);
  const allStepsDone = p.total > 0 && p.done === p.total;

  const start = (m = minutes) => {
    setMinutes(m);
    dispatch({ type: 'startTimer', taskId: task.id, minutes: m });
    if (task.status === 'todo') dispatch({ type: 'update', id: task.id, patch: { status: 'doing' } });
  };

  const startWatch = () => dispatch({ type: 'startStopwatch', taskId: task.id });

  const doneForToday = () => {
    dispatch({ type: 'pause', id: task.id });
    setPhase('finished');
  };

  /** X: wychodzi od razu. Działający czas zatrzymuje się i zapisuje przy zadaniu. */
  const close = () => {
    if (timer || sw) dispatch({ type: 'pause', id: task.id });
    leave();
  };

  const completeTask = () => {
    dispatch({ type: 'complete', id: task.id });
    setPhase('completed');
  };

  const saveAndLeave = () => {
    dispatch({ type: 'pause', id: task.id, note });
    navigate({ name: 'task', id: task.id });
  };

  if (phase === 'completed') {
    return (
      <main className="screen focus centered">
        <Icon name="check" size={32} className="accent" />
        <h1>Zrobione</h1>
        <p className="muted">„{task.title}” jest w Ta-dam. Dobra robota.</p>
        <button className="btn primary block" onClick={() => navigate({ name: 'today' })}>
          Wróć do Dzisiaj
        </button>
        <button
          className="btn ghost block"
          onClick={() => {
            dispatch({ type: 'reopen', id: task.id });
            setPhase('focus');
          }}
        >
          Cofnij – jeszcze nie skończone
        </button>
      </main>
    );
  }

  if (phase === 'finished') {
    return (
      <main className="screen focus centered">
        <Icon name="leaf" size={32} className="accent" />
        <h1>{allStepsDone ? 'Wszystkie kroki zrobione' : 'Na dziś wystarczy'}</h1>
        <p className="muted">
          {allStepsDone
            ? 'Możesz oznaczyć całe zadanie jako zrobione – albo zostawić je otwarte.'
            : 'Postęp jest zapisany. Następnym razem zaczniesz dokładnie od tego miejsca.'}
        </p>
        {allStepsDone && (
          <button
            className="btn primary block"
            onClick={() => {
              dispatch({ type: 'complete', id: task.id });
              navigate({ name: 'today' });
            }}
          >
            <Icon name="check" size={16} /> Oznacz zadanie jako zrobione
          </button>
        )}
        <button className="btn soft block" onClick={() => navigate({ name: 'today' })}>
          Wróć do Dzisiaj
        </button>
      </main>
    );
  }

  if (phase === 'stopping') {
    return (
      <main className="screen focus">
        <h1 className="focus-title">Zatrzymaj i wróć później</h1>
        <p className="muted">Krok, na którym jesteś, zostanie zapamiętany.</p>
        <label className="field">
          <span className="field-label">Na czym stanęło? (opcjonalnie)</span>
          <textarea
            className="desc-input boxed"
            rows={3}
            autoFocus
            value={note}
            placeholder="np. brakuje mi jeszcze danych od klienta"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button className="btn primary block" onClick={saveAndLeave}>
          Zapisz i wróć
        </button>
        <button className="btn ghost block" onClick={() => setPhase('focus')}>
          Jednak działam dalej
        </button>
      </main>
    );
  }

  return (
    <main className="screen focus">
      <div className="top-bar">
        <button className="icon-btn" aria-label="Zamknij" onClick={close}>
          <Icon name="close" />
        </button>
        {p.total > 0 && (
          <span className="muted small">
            krok {Math.min(p.done + 1, p.total)} z {p.total}
          </span>
        )}
      </div>

      <p className="eyebrow">{task.title}</p>
      <h1 className="focus-step">
        {step ? step.text : allStepsDone ? 'Wszystkie kroki zrobione.' : 'Popracuj nad tym przez chwilę. Tylko tyle.'}
      </h1>
      {task.estimateMin && <p className="muted">Całe zadanie: ok. {task.estimateMin} min</p>}
      {task.resumeNote && !timer && <p className="resume-note">Ostatnio: {task.resumeNote}</p>}

      <div className="timer-box">
        {timer ? (
          <>
            <TimerRing remainingMs={remainingMs} totalMs={timer.minutes * 60_000} />
            {timeUp ? (
              <div className="time-up">
                <p>Czas minął. Możesz tu skończyć albo pobyć jeszcze chwilę.</p>
                <button className="btn soft small" onClick={() => start(5)}>
                  Jeszcze 5 minut
                </button>
              </div>
            ) : (
              <button className="link-like small" onClick={() => dispatch({ type: 'clearTimer' })}>
                Wyłącz timer
              </button>
            )}
          </>
        ) : sw ? (
          <>
            <p className="stopwatch-time big" role="timer" aria-label={`Mija ${fmtElapsed(now - new Date(sw.startedAt).getTime())}`}>
              {fmtElapsed(now - new Date(sw.startedAt).getTime())}
            </p>
            <p className="muted small">Stoper liczy w górę. Czas zapisze się przy zadaniu.</p>
            <button className="btn soft" onClick={() => dispatch({ type: 'stopStopwatch' })}>
              <Icon name="pause" size={16} /> Zatrzymaj stoper
            </button>
          </>
        ) : (
          <>
            <div className="chips center" role="radiogroup" aria-label="Sposób mierzenia czasu">
              <button role="radio" aria-checked={mode === 'down'} className={`chip${mode === 'down' ? ' selected' : ''}`} onClick={() => setMode('down')}>
                Odliczanie
              </button>
              <button role="radio" aria-checked={mode === 'up'} className={`chip${mode === 'up' ? ' selected' : ''}`} onClick={() => setMode('up')}>
                Stoper (w górę)
              </button>
            </div>
            {mode === 'down' ? (
            <div className="chips center" role="radiogroup" aria-label="Długość timera">
              {TIMER_OPTIONS.map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={minutes === m}
                  className={`chip${minutes === m ? ' selected' : ''}`}
                  onClick={() => setMinutes(m)}
                >
                  {m} min
                </button>
              ))}
            </div>
            ) : (
              <p className="muted small center">Liczy od zera, aż zatrzymasz. Dobre do mierzenia czasu pracy.</p>
            )}
            <button className="btn primary big block" onClick={() => (mode === 'down' ? start() : startWatch())}>
              <Icon name="play" size={18} /> Zaczynam
            </button>
          </>
        )}
      </div>

      <div className="focus-actions">
        {step && (
          <button
            className="btn soft block"
            onClick={() => dispatch({ type: 'toggleStep', id: task.id, stepId: step.id })}
          >
            <Icon name="check" size={16} /> Krok zrobiony
          </button>
        )}
        <button className={`btn ${timer || sw ? 'primary' : 'soft'} block`} onClick={completeTask}>
          <Icon name="check" size={16} /> Zadanie skończone
        </button>
        <button className="btn soft block" onClick={doneForToday}>
          Zrobione na dziś
        </button>
        <button className="btn ghost block" onClick={() => setPhase('stopping')}>
          <Icon name="pause" size={16} /> Zatrzymaj i wróć później
        </button>
      </div>
    </main>
  );
}

function TimerRing({ remainingMs, totalMs }: { remainingMs: number; totalMs: number }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const frac = totalMs > 0 ? remainingMs / totalMs : 0;
  const secs = Math.ceil(remainingMs / 1000);
  const label = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <div className="timer-ring" role="timer" aria-label={`Pozostało ${label}`}>
      <svg viewBox="0 0 120 120" width="180" height="180">
        <circle cx="60" cy="60" r={r} className="ring-bg" />
        <circle
          cx="60"
          cy="60"
          r={r}
          className="ring-fg"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <span className="timer-label">{label}</span>
    </div>
  );
}
