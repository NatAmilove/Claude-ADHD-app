import { AutoTextarea } from '../components/AutoTextarea';
import { addMinutes, minutesLabel } from '../store/calendar';
import { useState } from 'react';
import type { Energy, Status, Task } from '../data/types';
import { MAX_PRIORITIES, STATUSES } from '../data/types';
import { AreaPicker } from '../components/AreaPicker';
import { taskAreas } from '../store/areas';
import { isProjectClosed } from '../store/projects';
import { newId } from '../lib/id';
import { addDays, formatDue, formatLongDate, parseDateStr } from '../lib/date';
import { navigate } from '../lib/router';
import { parentOf } from '../lib/structure';
import { BackBar } from '../components/BackBar';
import { useStore } from '../store/StoreContext';
import { isPlannedOn, prioritiesFor, progress } from '../store/selectors';
import { Icon } from '../components/Icon';
import { projectLabel } from '../store/work';
import { useToast } from '../components/Toast';

const ESTIMATES = [5, 15, 30, 60];

const EFFORTS: { id: Energy; label: string }[] = [
  { id: 'low', label: 'Mało' },
  { id: 'mid', label: 'Średnio' },
  { id: 'high', label: 'Dużo' },
];

/** Podpowiedzi pierwszego kroku – pomagają ruszyć, gdy zadanie wydaje się duże. */
const STARTERS = [
  'Przygotować potrzebne rzeczy',
  'Otworzyć plik / miejsce pracy',
  'Zapisać, co dokładnie trzeba zrobić',
  'Zrobić najmniejszą część przez 5 minut',
];

export function TaskScreen({ id, today }: { id: string; today: string }) {
  const { state, dispatch } = useStore();
  const task = state.tasks.find((t) => t.id === id);
  if (!task) {
    return (
      <main className="screen">
        <TopBar />
        <p className="empty">Tej sprawy już nie ma.</p>
      </main>
    );
  }
  return <TaskEditor key={task.id} task={task} today={today} dispatch={dispatch} state={state} />;
}

function TopBar({ children }: { children?: React.ReactNode }) {
  return <BackBar>{children}</BackBar>;
}

type Store = ReturnType<typeof useStore>;

function TaskEditor({ task, today, state, dispatch }: { task: Task; today: string } & Store) {
  const toast = useToast();
  const [title, setTitle] = useState(task.title);
  const [newStep, setNewStep] = useState('');
  const update = (patch: Partial<Task>) => dispatch({ type: 'update', id: task.id, patch });
  const p = progress(task);
  const isNote = task.kind === 'note';
  const projectOptions = (state.projects ?? []).filter((pr) => !isProjectClosed(pr) || pr.id === task.projectId);
  const plannedToday = isPlannedOn(task, today);
  const prioritiesFull = prioritiesFor(state, today).filter((t) => t.id !== task.id).length >= MAX_PRIORITIES;

  const toProject = () => {
    const index = state.tasks.findIndex((t) => t.id === task.id);
    const projectId = newId();
    const snapshot = task;
    dispatch({ type: 'taskToProject', id: task.id, projectId });
    navigate({ name: 'project', id: projectId });
    toast({
      text: snapshot.steps.length ? 'Gotowe. Kroki są teraz etapami projektu.' : 'Gotowe. Dodaj pierwsze etapy.',
      actionLabel: 'Cofnij',
      onAction: () => {
        dispatch({ type: 'undoTaskToProject', task: snapshot, index, projectId });
        navigate({ name: 'task', id: snapshot.id });
      },
    });
  };

  const addStep = (text: string) => {
    if (!text.trim()) return;
    dispatch({ type: 'addStep', id: task.id, text });
  };

  const remove = () => {
    const index = state.tasks.findIndex((t) => t.id === task.id);
    const copy = task;
    const up = parentOf({ name: 'task', id: task.id }, state, today)?.route ?? { name: 'inbox' };
    dispatch({ type: 'delete', id: task.id });
    navigate(up);
    toast({ text: 'Usunięte.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'restore', task: copy, index }) });
  };

  const snooze = (until: string, label: string) => {
    const up = parentOf({ name: 'task', id: task.id }, state, today)?.route ?? { name: 'inbox' };
    dispatch({ type: 'snooze', id: task.id, until });
    navigate(up);
    toast({
      text: `Odłożone na ${label}.`,
      actionLabel: 'Cofnij',
      onAction: () => dispatch({ type: 'update', id: task.id, patch: { snoozedUntil: undefined } }),
    });
  };

  return (
    <main className="screen task-screen">
      <TopBar>
        {!isNote && task.status !== 'done' && (
          <button className="btn primary small" onClick={() => navigate({ name: 'focus', id: task.id })}>
            <Icon name="play" size={14} /> Zacznij teraz
          </button>
        )}
      </TopBar>

      <textarea
        className="title-input"
        value={title}
        rows={1}
        aria-label="Nazwa"
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => {
          const t = title.trim();
          if (t && t !== task.title) update({ title: t });
          else setTitle(task.title);
        }}
      />

      <label className="field">
        <span className="field-label">Treść i notatki</span>
        <AutoTextarea
          className="desc-input boxed content-input"
          placeholder="Np. tekst posta, linki, pomysły, lista rzeczy do sprawdzenia…"
          value={task.description ?? ''}
          rows={6}
          onChange={(e) => update({ description: e.target.value || undefined })}
        />
      </label>

      <AreaPicker value={taskAreas(task)} onChange={(areas) => update({ areas })} />

      {task.resumeNote && (
        <div className="card soft">
          <span className="eyebrow">Na czym stanęło</span>
          <p>{task.resumeNote}</p>
          <button className="link-like small" onClick={() => update({ resumeNote: undefined })}>
            Wyczyść
          </button>
        </div>
      )}

      {!isNote && (
        <section className="section">
          <div className="section-head">
            <h2>Kroki</h2>
            {p.total > 0 && (
              <span className="muted small">
                {p.done}/{p.total}
              </span>
            )}
          </div>

          {task.steps.length === 0 && (
            <p className="hint">Wydaje się duże? Rozbij na małe, konkretne czynności. Pierwszy krok może być naprawdę mały.</p>
          )}

          <ol className="steps">
            {task.steps.map((s, i) => (
              <li key={s.id} className={s.done ? 'done' : ''}>
                <button
                  className={`check${s.done ? ' checked' : ''}`}
                  aria-label={s.done ? `Odznacz krok: ${s.text}` : `Oznacz krok jako zrobiony: ${s.text}`}
                  onClick={() => dispatch({ type: 'toggleStep', id: task.id, stepId: s.id })}
                />
                <textarea
                  value={s.text}
                  rows={1}
                  aria-label={`Krok ${i + 1}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  onChange={(e) =>
                    dispatch({ type: 'editStep', id: task.id, stepId: s.id, text: e.target.value.replace(/\n/g, ' ') })
                  }
                  onBlur={(e) => {
                    if (!e.target.value.trim()) dispatch({ type: 'removeStep', id: task.id, stepId: s.id });
                  }}
                />
                <div className="step-tools">
                  <button
                    className="icon-btn tiny"
                    aria-label="Przesuń wyżej"
                    disabled={i === 0}
                    onClick={() => dispatch({ type: 'moveStep', id: task.id, stepId: s.id, dir: -1 })}
                  >
                    <Icon name="up" size={16} />
                  </button>
                  <button
                    className="icon-btn tiny"
                    aria-label="Przesuń niżej"
                    disabled={i === task.steps.length - 1}
                    onClick={() => dispatch({ type: 'moveStep', id: task.id, stepId: s.id, dir: 1 })}
                  >
                    <Icon name="down" size={16} />
                  </button>
                  <button
                    className="icon-btn tiny"
                    aria-label="Usuń krok"
                    onClick={() => dispatch({ type: 'removeStep', id: task.id, stepId: s.id })}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <form
            className="quick-add small"
            onSubmit={(e) => {
              e.preventDefault();
              addStep(newStep);
              setNewStep('');
            }}
          >
            <input
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              placeholder={task.steps.length ? 'Kolejny krok…' : 'Pierwszy mały krok…'}
              aria-label="Dodaj krok"
              enterKeyHint="enter"
            />
            <button type="submit" className="icon-btn primary" aria-label="Dodaj krok" disabled={!newStep.trim()}>
              <Icon name="plus" />
            </button>
          </form>

          {task.steps.length === 0 && (
            <div className="chips wrap starters">
              {STARTERS.map((s) => (
                <button key={s} className="chip outline" onClick={() => addStep(s)}>
                  + {s}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {!isNote && !task.projectId && task.status !== 'done' && !task.droppedAt && (
        <div className="to-project">
          <button className="link-like small" onClick={toProject}>
            <Icon name="layers" size={14} /> Duża sprawa? Zamień w projekt i podziel na etapy
          </button>
        </div>
      )}

      {!isNote && (
        <section className="section">
          <h2>Kiedy?</h2>
          <div className="chips wrap">
            {plannedToday ? (
              <>
                <button
                  className={`chip${task.priority ? ' selected' : ''}`}
                  disabled={!task.priority && prioritiesFull}
                  onClick={() => dispatch({ type: 'plan', id: task.id, date: today, priority: !task.priority })}
                >
                  {task.priority ? '★ Priorytet dnia' : 'Zrób priorytetem'}
                </button>
                <button className="chip" onClick={() => dispatch({ type: 'unplan', id: task.id })}>
                  <Icon name="inbox" size={14} /> Do Skrzynki
                </button>
              </>
            ) : (
              <>
                <button
                  className="chip"
                  onClick={() => dispatch({ type: 'plan', id: task.id, date: today, priority: true })}
                >
                  <Icon name="pin" size={14} /> {prioritiesFull ? 'Na dziś, jeśli starczy sił' : 'Na dziś'}
                </button>
                {quickDays(today).map((d) => (
                  <button
                    key={d.date}
                    className={`chip${task.plannedFor === d.date ? ' selected' : ''}`}
                    onClick={() => dispatch({ type: 'plan', id: task.id, date: d.date, priority: true })}
                  >
                    {d.label}
                  </button>
                ))}
              </>
            )}
          </div>
          <label className="row gap pick-day">
            <span className="field-label">Inny dzień:</span>
            <input
              type="date"
              className="date-input"
              min={today}
              value={task.plannedFor && task.plannedFor > today ? task.plannedFor : ''}
              onChange={(e) => {
                if (e.target.value && e.target.value >= today) {
                  dispatch({ type: 'plan', id: task.id, date: e.target.value, priority: true });
                }
              }}
            />
          </label>
          {task.plannedFor && (
            <label className="row gap pick-day">
              <span className="field-label">O której? (opcjonalnie)</span>
              <input type="time" className="date-input" value={task.plannedTime ?? ''} onChange={(e) => update({ plannedTime: e.target.value || undefined })} />
              {task.plannedTime && (
                <button className="link-like small" onClick={() => update({ plannedTime: undefined })}>
                  Bez godziny
                </button>
              )}
            </label>
          )}
          {task.plannedFor && task.plannedTime && (
            <p className="hint">
              Czas zarezerwowany: {task.plannedTime}
              {task.estimateMin ? `–${addMinutes(task.plannedTime, task.estimateMin)}` : ''}. Widać go na osi dnia w Kalendarzu, a o tej godzinie przypomnę – z przyciskiem „Zacznij teraz”.
            </p>
          )}
          {plannedToday && !task.priority && prioritiesFull && (
            <p className="hint">Masz już trzy priorytety – i to wystarczy. To zadanie jest w „Jeśli starczy sił”.</p>
          )}
          {task.plannedFor && task.plannedFor > today && (
            <p className="hint">
              Zaplanowane na: <strong>{formatLongDate(task.plannedFor)}</strong>. Tego dnia pojawi się na ekranie
              Dzisiaj.{' '}
              <button className="link-like small" onClick={() => dispatch({ type: 'unplan', id: task.id })}>
                Zdejmij z planu
              </button>
            </p>
          )}
        </section>
      )}

      <details className="section details">
        <summary>
          <h2>Szczegóły</h2>
          <span className="muted small">{detailsSummary(task, today)}</span>
        </summary>
        <div className="details-body">


        {!isNote && (
          <>
            <Field label="Szacowany czas">
              <div className="chips wrap">
                {ESTIMATES.map((m) => (
                  <button
                    key={m}
                    className={`chip${task.estimateMin === m ? ' selected' : ''}`}
                    onClick={() => update({ estimateMin: task.estimateMin === m ? undefined : m })}
                  >
                    {m < 60 ? `${m} min` : '1 godz.'}
                  </button>
                ))}
                <input
                  className="mini-input"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  placeholder="inne"
                  aria-label="Szacowany czas w minutach"
                  value={task.estimateMin && !ESTIMATES.includes(task.estimateMin) ? task.estimateMin : ''}
                  onChange={(e) => update({ estimateMin: Number(e.target.value) > 0 ? Number(e.target.value) : undefined })}
                />
              </div>
            </Field>

            <Field label="Ile zajęło">
              <div className="row gap wrap-row">
                <input
                  className="mini-input"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-label="Ile minut zajęło"
                  value={task.spentMin ?? ''}
                  onChange={(e) => update({ spentMin: Number(e.target.value) > 0 ? Math.round(Number(e.target.value)) : undefined })}
                />
                <span className="small muted">min</span>
                {spentNote(task) && <span className="small">{spentNote(task)}</span>}
              </div>
              <span className="muted small">Liczy się samo w „Zacznij teraz” i przy stoperze. Możesz też wpisać albo poprawić ręcznie.</span>
            </Field>

            {projectOptions.length > 0 && (
              <Field label="Etap projektu">
                <select className="date-input work-select" aria-label="Etap projektu" value={task.projectId ?? ''} onChange={(e) => update({ projectId: e.target.value || undefined })}>
                  <option value="">Samodzielne zadanie</option>
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {projectLabel(p)}
                    </option>
                  ))}
                </select>
                <span className="muted small">
                  Zadanie w projekcie staje się jego etapem. Stoper zapisze czas w tym projekcie.
                  {task.projectId && (
                    <>
                      {' '}
                      <a href={`#/project/${task.projectId}`}>Otwórz projekt</a>
                    </>
                  )}
                </span>
              </Field>
            )}

            <Field label="Termin">
              <div className="row gap">
                <input
                  type="date"
                  className="date-input"
                  value={task.due ?? ''}
                  onChange={(e) => update({ due: e.target.value || undefined })}
                />
                {task.due && (
                  <button className="link-like small" onClick={() => update({ due: undefined })}>
                    Bez terminu
                  </button>
                )}
              </div>
            </Field>

            <Field label="Ile wysiłku">
              <ChipSelect<Energy>
                options={EFFORTS}
                value={task.effort}
                onChange={(effort) => update({ effort })}
              />
            </Field>

            <Field label="Status">
              <ChipSelect<Status>
                options={STATUSES}
                value={task.status}
                allowEmpty={false}
                onChange={(status) => update({ status: status ?? 'todo' })}
              />
            </Field>
          </>
        )}

        <Field label="Rodzaj">
          <div className="chips wrap">
            <button className={`chip${!isNote ? ' selected' : ''}`} onClick={() => update({ kind: 'task' })}>
              Zadanie
            </button>
            <button
              className={`chip${isNote ? ' selected' : ''}`}
              onClick={() => update({ kind: 'note', plannedFor: undefined, priority: undefined })}
            >
              Luźna notatka
            </button>
          </div>
        </Field>
        </div>
      </details>

      <section className="section actions-row">
        {!isNote && !task.droppedAt &&
          (task.status === 'done' ? (
            <button className="btn soft" onClick={() => dispatch({ type: 'reopen', id: task.id })}>
              Przywróć
            </button>
          ) : (
            <button
              className="btn soft"
              onClick={() => {
                dispatch({ type: 'complete', id: task.id });
                toast({ text: 'Zrobione.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'reopen', id: task.id }) });
              }}
            >
              <Icon name="check" size={16} /> Zrobione
            </button>
          ))}
        {task.droppedAt ? (
          <button className="btn soft" onClick={() => dispatch({ type: 'update', id: task.id, patch: { droppedAt: undefined, askedOn: undefined } })}>
            Przywróć (było odpuszczone)
          </button>
        ) : !isNote && task.status !== 'done' && (
          <button
            className="btn ghost"
            onClick={() => {
              dispatch({ type: 'update', id: task.id, patch: { droppedAt: new Date().toISOString() } });
              toast({ text: 'Odpuszczone. To też decyzja.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'update', id: task.id, patch: { droppedAt: undefined } }) });
            }}
          >
            Odpuszczam
          </button>
        )}
        <button className="btn ghost" onClick={() => snooze(addDays(today, 1), 'jutro')}>
          Odłóż na jutro
        </button>
        <button className="btn ghost" onClick={() => snooze(addDays(today, 7), 'tydzień')}>
          Za tydzień
        </button>
        <button className="btn ghost quiet" onClick={remove}>
          <Icon name="trash" size={16} /> Usuń
        </button>
      </section>
    </main>
  );
}

/** Szybkie wybory dni: jutro, a w piątek–niedzielę także najbliższy poniedziałek. */
function quickDays(today: string): { date: string; label: string }[] {
  const out = [{ date: addDays(today, 1), label: 'Jutro' }];
  const dow = parseDateStr(today).getDay(); // 0 = niedziela
  const toMonday = (8 - dow) % 7 || 7;
  if (toMonday > 1 && toMonday <= 3) out.push({ date: addDays(today, toMonday), label: 'W poniedziałek' });
  return out;
}

function detailsSummary(t: Task, today: string): string {
  const bits = [
    t.estimateMin ? `${t.estimateMin} min` : undefined,
    t.due ? formatDue(t.due, today) : undefined,
    STATUSES.find((s) => s.id === t.status)?.label,
  ].filter(Boolean);
  return bits.join(' · ') || 'opcjonalne';
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      {children}
    </div>
  );
}

function ChipSelect<T extends string>({
  options,
  value,
  onChange,
  allowEmpty = true,
}: {
  options: { id: T; label: string }[];
  value: T | undefined;
  onChange: (v: T | undefined) => void;
  allowEmpty?: boolean;
}) {
  return (
    <div className="chips wrap">
      {options.map((o) => (
        <button
          key={o.id}
          className={`chip${value === o.id ? ' selected' : ''}`}
          aria-pressed={value === o.id}
          onClick={() => onChange(value === o.id && allowEmpty ? undefined : o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Spokojne porównanie z planem – bez ocen, tylko informacja na przyszłość. */
function spentNote(t: { spentMin?: number; estimateMin?: number }) {
  if (!t.spentMin) return '';
  const spent = `zajęło ok. ${minutesLabel(t.spentMin)}`;
  return t.estimateMin ? `${spent} (planowane ${minutesLabel(t.estimateMin)})` : spent;
}
