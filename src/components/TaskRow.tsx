import type { ReactNode } from 'react';
import type { Task } from '../data/types';
import { useStore } from '../store/StoreContext';
import { areaName, taskAreas } from '../store/areas';
import { daysBetween, formatDue, parseDateStr } from '../lib/date';
import { href } from '../lib/router';
import { isCarried, nextStep, progress } from '../store/selectors';
import { Icon } from './Icon';

interface Props {
  task: Task;
  today: string;
  showNextStep?: boolean;
  onToggleDone?: () => void;
  actions?: ReactNode;
  /** Na ekranie Dzisiaj: odesłanie przeniesionego zadania z powrotem do Skrzynki. */
  onToInbox?: () => void;
}

export function TaskRow({ task, today, showNextStep, onToggleDone, actions, onToInbox }: Props) {
  const carried = isCarried(task, today);
  const p = progress(task);
  const step = nextStep(task);
  const done = task.status === 'done';
  const { state } = useStore();
  const project = task.projectId ? state.projects?.find((p) => p.id === task.projectId) : undefined;
  const meta = [
    project ? `etap: ${project.name}` : undefined,
    ...taskAreas(task).map((a) => areaName(state, a)),
    task.kind === 'note' ? 'notatka' : undefined,
    p.total > 0 ? `${p.done}/${p.total} kroków` : undefined,
    task.plannedTime && task.plannedFor && !done ? `o ${task.plannedTime}` : undefined,
    done && task.spentMin ? `zajęło ok. ${task.spentMin} min` : task.estimateMin ? `ok. ${task.estimateMin} min` : undefined,
    carried ? carriedLabel(task.plannedFor!, today) : undefined,
    task.plannedFor && task.plannedFor > today && !done ? `zaplanowane: ${formatDue(task.plannedFor, today)}` : undefined,
    task.due ? (task.due < today ? formatDue(task.due, today) : `termin: ${formatDue(task.due, today)}`) : undefined,
    task.droppedAt ? 'odpuszczone' : undefined,
    task.status === 'waiting' ? 'czeka' : undefined,
  ].filter(Boolean);

  return (
    <div className={`task-row${done ? ' done' : ''}`}>
      {onToggleDone && task.kind === 'task' && (
        <button
          className={`check${done ? ' checked' : ''}`}
          onClick={onToggleDone}
          aria-label={done ? `Przywróć: ${task.title}` : `Oznacz jako zrobione: ${task.title}`}
        />
      )}
      <a className="task-main" href={href({ name: 'task', id: task.id })}>
        <span className="task-title">{task.title}</span>
        {showNextStep && step && !done && <span className="task-step">Następny krok: {step.text}</span>}
        {meta.length > 0 && <span className="task-meta">{meta.join(' · ')}</span>}
      </a>
      {(actions || (carried && onToInbox)) && (
        <div className="task-actions">
          {actions}
          {carried && onToInbox && (
            <button className="icon-btn tiny" aria-label={`Do Skrzynki: ${task.title}`} title="Do Skrzynki" onClick={onToInbox}>
              <Icon name="inbox" size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** „z wczoraj”, „z pon. 30 lis” – spokojna informacja, skąd przyszło zadanie. */
export function carriedLabel(from: string, today: string): string {
  return daysBetween(from, today) === 1
    ? 'z wczoraj'
    : `z ${parseDateStr(from).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' })}`;
}
