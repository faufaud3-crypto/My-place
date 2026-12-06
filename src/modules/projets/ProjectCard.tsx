import { Link } from 'react-router-dom';
import { relatif } from '../../core/dates';
import type { Project } from '../../core/types';
import { ProjectCover } from './ProjectCover';
import { STATUS } from './logic';

export function StatusPill({ status }: { status: Project['status'] }) {
  return (
    <span className="status-pill" style={{ ['--c' as string]: STATUS[status].color }}>
      {STATUS[status].label}
    </span>
  );
}

export function ProgressBar({ value }: { value: number | null }) {
  if (value === null) return null;
  return (
    <div className="progress" aria-label={`Progression ${value} %`}>
      <span style={{ width: `${value}%` }} />
    </div>
  );
}

export function ProjectCard({ project, progress, subCount }: { project: Project; progress: number | null; subCount?: number }) {
  return (
    <Link to={`/projets/${project.id}`} className="project-card card">
      <ProjectCover project={project} className="cover-sm">
        <StatusPill status={project.status} />
      </ProjectCover>
      <div className="project-card-body">
        <strong className="project-name">{project.name}</strong>
        <ProgressBar value={progress} />
        <div className="project-next">
          {project.kind === 'publie' ? 'Produit publié' : project.nextAction ? `→ ${project.nextAction}` : 'Prochaine action à définir'}
        </div>
        <div className="hint small">
          Activité : {relatif(project.lastActivityAt.slice(0, 10)).toLowerCase()}
          {subCount ? ` · ${subCount} sous-projet${subCount > 1 ? 's' : ''}` : ''}
        </div>
      </div>
    </Link>
  );
}
