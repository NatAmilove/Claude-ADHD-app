import { useEffect, useState } from 'react';
import { useStore } from '../store/StoreContext';
import { inboxItems, plannedFor } from '../store/selectors';
import { activeProjects, fmtElapsed, projectLabel } from '../store/work';
import { moduleOn } from '../data/modules';
import { navigate } from '../lib/router';
import { useToast } from './Toast';
import { Icon } from './Icon';
import type { DateStr } from '../data/types';

/** Odświeża „teraz” co sekundę, gdy coś mierzy czas. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/** Trwający stoper: opis, licznik w górę i „Zatrzymaj”. */
export function StopwatchRunning({ compact = false }: { compact?: boolean }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const sw = state.stopwatch;
  const now = useNow(!!sw);
  if (!sw) return null;
  const task = sw.taskId ? state.tasks.find((t) => t.id === sw.taskId) : undefined;
  const project = sw.projectId ? state.projects?.find((p) => p.id === sw.projectId) : undefined;
  const label = sw.text || task?.title || sw.taskTitle || 'Praca';
  const elapsed = fmtElapsed(now - new Date(sw.startedAt).getTime());
  const stop = () => {
    const short = now - new Date(sw.startedAt).getTime() < 30_000;
    dispatch({ type: 'stopStopwatch' });
    toast({ text: short ? 'Stoper zatrzymany. Poniżej minuty – bez wpisu.' : 'Czas zapisany.' });
  };
  return (
    <div className={`stopwatch-run${compact ? ' compact' : ''}`}>
      <p className="stopwatch-what">
        <strong>{label}</strong>
        {project && <span className="muted small"> · {projectLabel(project)}</span>}
      </p>
      <p className="stopwatch-time" role="timer" aria-label={`Mija ${elapsed}`}>
        {elapsed}
      </p>
      <div className="row gap wrap">
        <button className="btn primary" onClick={stop}>
          <Icon name="pause" size={16} /> Zatrzymaj stoper
        </button>
        {task && !compact && (
          <button className="btn ghost" onClick={() => navigate({ name: 'focus', id: task.id })}>
            Otwórz zadanie
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * „Nad czym teraz pracuję”: wybór zadania z planu lub Skrzynki albo własny opis,
 * a potem „Zacznij teraz” (dla zadania) lub stoper liczący w górę.
 */
export function WorkNow({ today, suggestedId, heading = true }: { today: DateStr; suggestedId?: string; heading?: boolean }) {
  const { state, dispatch } = useStore();
  const [mode, setMode] = useState<'list' | 'text'>('list');
  const [pick, setPick] = useState<string>('');
  const [text, setText] = useState('');
  const [projectId, setProjectId] = useState('');
  const work = moduleOn(state, 'work');

  const plan = plannedFor(state, today).filter((t) => t.status !== 'done');
  const inbox = inboxItems(state, today, { query: '', category: 'all' }).filter((t) => t.kind === 'task');
  const chosenId = pick || (suggestedId && plan.some((t) => t.id === suggestedId) ? suggestedId : plan[0]?.id ?? '');
  const task = state.tasks.find((t) => t.id === chosenId);
  const projects = work ? activeProjects(state) : [];

  if (state.stopwatch) {
    return (
      <section className="card work-now">
        {heading && <span className="eyebrow">Nad czym teraz pracuję</span>}
        <StopwatchRunning />
      </section>
    );
  }

  const canStart = mode === 'list' ? !!task : text.trim().length > 0;
  const startWatch = () => {
    if (!canStart) return;
    dispatch({
      type: 'startStopwatch',
      taskId: mode === 'list' ? task?.id : undefined,
      text: mode === 'text' ? text : undefined,
      projectId: projectId || undefined,
    });
    setText('');
  };

  return (
    <section className="card work-now">
      {heading && <span className="eyebrow">Nad czym teraz pracuję</span>}
      <div className="chips" role="radiogroup" aria-label="Skąd wziąć zadanie">
        <button role="radio" aria-checked={mode === 'list'} className={`chip${mode === 'list' ? ' selected' : ''}`} onClick={() => setMode('list')}>
          Wybierz z listy / Skrzynki
        </button>
        <button role="radio" aria-checked={mode === 'text'} className={`chip${mode === 'text' ? ' selected' : ''}`} onClick={() => setMode('text')}>
          Wpisz własny opis
        </button>
      </div>
      {mode === 'list' ? (
        plan.length + inbox.length === 0 ? (
          <p className="muted small">Na liście nic jeszcze nie ma. Dopisz coś do Skrzynki albo wpisz własny opis.</p>
        ) : (
          <label className="field">
            <span className="sr-only">Zadanie</span>
            <select className="date-input work-select" value={chosenId} onChange={(e) => setPick(e.target.value)}>
              {plan.length > 0 && (
                <optgroup label="Na dziś">
                  {plan.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {inbox.length > 0 && (
                <optgroup label="Skrzynka">
                  {inbox.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        )
      ) : (
        <input
          className="text-input"
          value={text}
          maxLength={200}
          placeholder="np. odpisuję na maile, porządkuję zdjęcia"
          aria-label="Nad czym pracujesz"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && startWatch()}
        />
      )}
      {projects.length > 0 && (
        <label className="field">
          <span className="field-label">Projekt (opcjonalnie)</span>
          <select className="date-input work-select" value={projectId || (mode === 'list' ? task?.projectId ?? '' : '')} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Bez projektu</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {projectLabel(p)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="work-now-actions">
        {mode === 'list' && task && (
          <button className="btn primary" onClick={() => navigate({ name: 'focus', id: task.id })}>
            <Icon name="play" size={16} /> Zacznij teraz
          </button>
        )}
        <button className={`btn ${mode === 'text' ? 'primary' : 'soft'}`} disabled={!canStart} onClick={startWatch}>
          <Icon name="clock" size={16} /> Włącz stoper
        </button>
      </div>
      <p className="hint">Stoper liczy w górę, aż go zatrzymasz. Czas zapisze się przy zadaniu{work ? ' i w module Praca' : ''}.</p>
    </section>
  );
}
