import { useLiveQuery } from 'dexie-react-hooks';
import { History } from 'lucide-react';
import { db } from '../../core/db';
import { dateCourte } from '../../core/format';
import type { Project } from '../../core/types';

/** Rappel de la dernière étape d'un projet (en pause ou à la reprise). Affichage seulement. */
export function ResumeCard({ project, title }: { project: Project; title: string }) {
  const last = useLiveQuery(
    async () =>
      (await db.projectLogs.where('projectId').equals(project.id).reverse().sortBy('at')).find((l) => !l.isStatus && l.text !== 'Projet créé'),
    [project.id],
  );
  const openTasks = useLiveQuery(() => db.tasks.where('projectId').equals(project.id).filter((t) => t.status !== 'fait').count(), [project.id]);
  return (
    <div className="banner resume">
      <History size={22} color="var(--primary)" />
      <div className="grow">
        <strong>{title}</strong>
        {project.pausedAt && project.status === 'en_pause' && <p>En pause depuis le {dateCourte(new Date(project.pausedAt))}. Tout est gardé.</p>}
        <p>
          Dernière étape : {last ? `${last.text} (${dateCourte(new Date(last.at))})` : 'pas encore notée'}
        </p>
        {project.nextAction && <p>Prochaine action : {project.nextAction}</p>}
        {openTasks ? <p>{openTasks} tâche{openTasks > 1 ? 's' : ''} en cours dans ce projet.</p> : null}
      </div>
    </div>
  );
}
