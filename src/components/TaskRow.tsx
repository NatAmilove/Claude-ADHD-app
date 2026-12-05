import type { ReactNode } from 'react';
import type { Task } from '../data/types';
import { CATEGORIES } from '../data/types';
import { formatDue } from '../lib/date';
import { href } from '../lib/router';
import { nextStep, progress } from '../store/selectors';

interface Props {
  task: Task;
  today: string;
  showNextStep?: boolean;
  onToggleDone?: () => void;
  actions?: ReactNode;
}

export function TaskRow({ task, today, showNextStep, onToggleDone, actions }: Props) {
  const p = progress(task);
  const step = nextStep(task);
  const done = task.status === 'done';
  const cat = CATEGORIES.find((c) => c.id === task.category)?.label;
  const meta = [
    cat,
    task.kind === 'note' ? 'notatka' : undefined,
    p.total > 0 ? `${p.done}/${p.total} kroków` : undefined,
    task.estimateMin ? `ok. ${task.estimateMin} min` : undefined,
    task.plannedFor && task.plannedFor > today && !done ? `zaplanowane: ${formatDue(task.plannedFor, today)}` : undefined,
    task.due ? `termin: ${formatDue(task.due, today)}` : undefined,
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
      {actions && <div className="task-actions">{actions}</div>}
    </div>
  );
}
