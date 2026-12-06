import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { FolderHeart, Plus, Search } from 'lucide-react';
import { db } from '../../core/db';
import type { Project, ProjectStatus } from '../../core/types';
import { Segmented } from '../../components/Form';
import { CREATION_STATUSES, STATUS, blankProject, computeProgress } from './logic';
import { ProjectCard } from './ProjectCard';
import { ProjectSheet } from './ProjectSheet';
import ProjectDetail from './ProjectDetail';

export default function ProjetsPage() {
  return (
    <Routes>
      <Route index element={<ProjectList />} />
      <Route path=":id" element={<ProjectDetail />} />
    </Routes>
  );
}

type Tab = 'creation' | 'publie' | 'archive';

function ProjectList() {
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('projets.tab') as Tab) || 'creation');
  const [status, setStatus] = useState<ProjectStatus | null>(null);
  const [creating, setCreating] = useState(false);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const tasks = useLiveQuery(() => db.tasks.filter((t) => !!t.projectId).toArray(), []) ?? [];
  if (!projects) return null;

  const top = projects.filter((p) => !p.parentId);
  const subCount = (id: string) => projects.filter((p) => p.parentId === id).length;
  const inTab = (p: Project) =>
    tab === 'archive' ? p.status === 'archive' : p.status !== 'archive' && (tab === 'publie' ? p.kind === 'publie' : p.kind === 'creation');
  const list = top
    .filter(inTab)
    .filter((p) => !status || p.status === status)
    .sort((a, b) => {
      const rank = (s: ProjectStatus) => ['en_cours', 'a_commencer', 'idee', 'en_pause', 'publie', 'termine', 'archive'].indexOf(s);
      return rank(a.status) - rank(b.status) || b.lastActivityAt.localeCompare(a.lastActivityAt);
    });
  const count = (t: Tab) => top.filter((p) => (t === 'archive' ? p.status === 'archive' : p.status !== 'archive' && p.kind === t)).length;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Projets</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={21} />
          </Link>
          <button className="icon-btn icon-btn-primary" aria-label="Nouveau projet" onClick={() => setCreating(true)}>
            <Plus size={22} />
          </button>
        </div>
      </div>
      <Segmented
        label="Catégorie de projets"
        value={tab}
        onChange={(t) => {
          sessionStorage.setItem('projets.tab', t);
          setTab(t);
          setStatus(null);
        }}
        options={[
          { id: 'creation', label: `En création (${count('creation')})` },
          { id: 'publie', label: `Publiés (${count('publie')})` },
          { id: 'archive', label: 'Archivés' },
        ]}
      />
      {tab === 'creation' && (
        <div className="chips chips-scroll" style={{ margin: '12px 0' }}>
          <button className={`chip ${!status ? 'on' : ''}`} onClick={() => setStatus(null)}>
            Tous
          </button>
          {CREATION_STATUSES.map((s) => (
            <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(status === s ? null : s)}>
              <span className="dot" style={{ background: STATUS[s].color }} />
              {STATUS[s].label}
            </button>
          ))}
        </div>
      )}
      {tab === 'publie' && <p className="page-subtitle" style={{ margin: '12px 2px' }}>Tes créations terminées et en vente.</p>}
      {list.length === 0 ? (
        <div className="empty card" style={{ marginTop: 12 }}>
          <div className="big">
            <FolderHeart size={34} color="var(--accent)" />
          </div>
          <p>{tab === 'archive' ? 'Aucun projet archivé.' : 'Aucun projet ici pour l’instant.'}</p>
          {tab !== 'archive' && (
            <button className="btn btn-soft" onClick={() => setCreating(true)}>
              Créer un projet
            </button>
          )}
        </div>
      ) : (
        <div className="project-grid" style={{ marginTop: tab === 'archive' ? 12 : 0 }}>
          {list.map((p) => (
            <ProjectCard key={p.id} project={p} progress={computeProgress(p, tasks)} subCount={subCount(p.id)} />
          ))}
        </div>
      )}
      {creating && (
        <ProjectSheet
          isNew
          project={blankProject(tab === 'publie' ? { kind: 'publie', status: 'publie', sections: [] } : {})}
          onClose={() => setCreating(false)}
          onSaved={async (p) => {
            if (!p.sections.length) await db.projects.update(p.id, { sections: [{ id: crypto.randomUUID(), name: 'Notes' }] });
          }}
        />
      )}
    </>
  );
}
