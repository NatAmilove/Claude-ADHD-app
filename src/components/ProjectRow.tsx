import type { Project } from '../data/types';
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { areaName } from '../store/areas';
import { formatDue } from '../lib/date';
import { nextStage, projectProgress } from '../store/projects';
import { Icon } from './Icon';

/** Projekt na liście: nazwa, postęp etapów i następny etap. */
export function ProjectRow({ project, today }: { project: Project; today: string }) {
  const { state } = useStore();
  const p = projectProgress(state, project.id);
  const next = nextStage(state, project.id);
  const meta = [
    'projekt',
    p.total > 0 ? `${p.done} z ${p.total} ${p.total === 1 ? 'etapu' : 'etapów'}` : 'bez etapów',
    ...(project.areas ?? []).map((a) => areaName(state, a)),
    project.due ? `termin: ${formatDue(project.due, today)}` : undefined,
    project.doneAt ? 'zakończony' : project.archived ? 'w archiwum' : undefined,
  ].filter(Boolean);
  return (
    <a className="task-row project-row" href={href({ name: 'project', id: project.id })}>
      <span className="project-icon" aria-hidden="true">
        <Icon name="layers" size={18} />
      </span>
      <span className="task-main">
        <span className="task-title">{project.name}</span>
        {next && !project.doneAt && <span className="task-step">Następny etap: {next.title}</span>}
        <span className="task-meta">{meta.join(' · ')}</span>
        {p.total > 0 && (
          <span className="project-bar" aria-hidden="true">
            <span style={{ width: `${Math.round((p.done / p.total) * 100)}%` }} />
          </span>
        )}
      </span>
    </a>
  );
}
