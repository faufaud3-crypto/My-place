import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { FolderHeart } from 'lucide-react';
import { db } from '../../core/db';
import type { WidgetDef, WidgetProps } from '../../core/modules';
import { computeProgress } from './logic';
import { ProgressBar } from './ProjectCard';
import { ProjectCover } from './ProjectCover';

function ProjetsWidget({ options }: WidgetProps) {
  const projects = useLiveQuery(
    () => db.projects.filter((p) => p.kind === 'creation' && (p.status === 'en_cours' || (!!options.aCommencer && p.status === 'a_commencer'))).toArray(),
    [options.aCommencer],
  );
  const tasks = useLiveQuery(() => db.tasks.filter((t) => !!t.projectId).toArray(), []) ?? [];
  if (!projects) return null;
  const list = projects.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt)).slice(0, 5);
  return (
    <section className="widget card">
      <div className="widget-head">
        <FolderHeart size={18} />
        <h2>Prochaines étapes de mes projets</h2>
        <Link className="link-btn" to="/projets">
          Tous
        </Link>
      </div>
      {list.length === 0 && <p className="muted small widget-empty">Aucun projet en cours.</p>}
      <div className="list list-flat">
        {list.map((p) => (
          <Link key={p.id} to={`/projets/${p.id}`} className="list-item project-row">
            <ProjectCover project={p} className="cover-dot" />
            <span className="grow">
              <strong>{p.name}</strong>
              <div className="hint">{p.nextAction ? `→ ${p.nextAction}` : 'Prochaine action à définir'}</div>
              <ProgressBar value={computeProgress(p, tasks)} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export const PROJECT_WIDGETS: WidgetDef[] = [
  {
    id: 'projets', title: 'Mes projets', description: 'La prochaine étape de chaque projet en cours.', component: ProjetsWidget, defaultVisible: true,
    options: [{ id: 'aCommencer', label: 'Inclure les projets « à commencer »', default: false }],
  },
];
