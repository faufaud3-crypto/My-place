import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, BadgeCheck, Clapperboard, Check, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { dateHeure } from '../../core/format';
import type { Project, ProjectEntry, ProjectStatus } from '../../core/types';
import { BackLink } from '../../components/BackLink';
import { Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { Attachments } from '../../components/Attachments';
import { useToast } from '../../components/Toast';
import { deleteFilesIfUnused, useFileUrl } from '../../core/files';
import { categoryMap, isOpen, sortTasks, useCategories } from '../taches/logic';
import { TaskItem } from '../taches/TaskItem';
import { QuickAdd } from '../taches/QuickAdd';
import { useSheets } from '../taches/useSheets';
import { CREATION_STATUSES, STATUS, blankProject, computeProgress, deleteProject, logProject, saveProject } from './logic';
import { ProjectCover } from './ProjectCover';
import { ProgressBar, ProjectCard, StatusPill } from './ProjectCard';
import { ProjectSheet } from './ProjectSheet';
import { EntrySheet } from './EntrySheet';
import { SectionsSheet } from './SectionsSheet';
import { ResumeCard } from './ResumeCard';
import { SuiviPanel } from './SuiviPanel';

type Tab = 'apercu' | 'taches' | 'fiches' | 'suivi' | 'historique';

export default function ProjectDetail() {
  const { id } = useParams();
  const project = useLiveQuery(() => db.projects.get(id ?? ''), [id]);
  const tasks = useLiveQuery(() => db.tasks.where('projectId').equals(id ?? '').toArray(), [id]) ?? [];
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('projet.tab.' + id) as Tab) || 'apercu');
  const [edit, setEdit] = useState(false);
  const [statusSheet, setStatusSheet] = useState(false);
  const [welcome, setWelcome] = useState(false);
  if (project === undefined) return null;
  if (project === null || !project)
    return (
      <>
        <BackLink to="/projets" label="Projets" />
        <p className="empty">Ce projet n’existe plus.</p>
      </>
    );
  const p = project;
  const progress = computeProgress(p, tasks);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'apercu', label: 'Aperçu' },
    { id: 'taches', label: 'Tâches' },
    { id: 'fiches', label: 'Fiches' },
    ...(p.kind === 'publie' ? [{ id: 'suivi' as Tab, label: 'Suivi' }] : []),
    { id: 'historique', label: 'Historique' },
  ];
  const changeTab = (t: Tab) => {
    sessionStorage.setItem('projet.tab.' + p.id, t);
    setTab(t);
  };

  async function setStatus(s: ProjectStatus) {
    const wasPaused = p.status === 'en_pause';
    await saveProject({ ...p, status: s }, p);
    setStatusSheet(false);
    if (wasPaused && s !== 'en_pause') setWelcome(true);
  }

  return (
    <>
      <BackLink to={p.parentId ? `/projets/${p.parentId}` : '/projets'} label={p.parentId ? 'Projet parent' : 'Projets'} />
      <ProjectCover project={p} className="cover-hero">
        <button className="status-btn" onClick={() => setStatusSheet(true)} aria-label="Changer le statut">
          <StatusPill status={p.status} />
        </button>
        <button className="cover-edit-btn" onClick={() => setEdit(true)} aria-label="Modifier le projet">
          <Pencil size={18} />
        </button>
      </ProjectCover>
      <h1 className="page-title project-title">{p.name}</h1>
      <ProgressBar value={progress} />
      {progress !== null && <p className="hint small" style={{ margin: '4px 2px 0' }}>{progress} % accompli</p>}

      <div className="tabs-scroll">
        <Segmented label="Onglets" value={tab} options={tabs} onChange={changeTab} />
      </div>

      {tab === 'apercu' && <Apercu p={p} />}
      {tab === 'taches' && <TasksTab p={p} />}
      {tab === 'fiches' && <FichesTab p={p} />}
      {tab === 'suivi' && <SuiviPanel project={p} />}
      {tab === 'historique' && <HistoryTab p={p} />}

      {edit && <ProjectSheet project={p} onClose={() => setEdit(false)} />}
      {statusSheet && (
        <Sheet title="Statut du projet" onClose={() => setStatusSheet(false)}>
          <div className="list">
            {(p.kind === 'publie' ? (['publie', 'archive'] as ProjectStatus[]) : [...CREATION_STATUSES, 'archive' as ProjectStatus]).map((s) => (
              <button key={s} className="list-item" onClick={() => setStatus(s)}>
                <span className="dot" style={{ background: STATUS[s].color, width: 12, height: 12 }} />
                <span className="grow">{STATUS[s].label}</span>
                {p.status === s && <Check size={18} color="var(--primary)" />}
              </button>
            ))}
          </div>
          <p className="muted small">Un projet en pause garde tout son contenu.</p>
        </Sheet>
      )}
      {welcome && (
        <Sheet title={`Bon retour sur ce projet 🌷`} onClose={() => setWelcome(false)}>
          <ResumeCard project={p} title="Voici où tu en étais" />
          <button className="btn btn-block" onClick={() => setWelcome(false)}>
            C’est reparti
          </button>
        </Sheet>
      )}
    </>
  );
}

function Apercu({ p }: { p: Project }) {
  const navigate = useNavigate();
  const toast = useToast();
  const cats = categoryMap(useCategories());
  const subs = useLiveQuery(() => db.projects.where('parentId').equals(p.id).toArray(), [p.id]) ?? [];
  const allTasks = useLiveQuery(() => db.tasks.toArray(), []) ?? [];
  const [newGoal, setNewGoal] = useState('');
  const [subSheet, setSubSheet] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const save = (patch: Partial<Project>) => saveProject({ ...p, ...patch }, p);
  const cat = p.categoryId ? cats.get(p.categoryId) : undefined;

  return (
    <>
      {p.status === 'en_pause' && <ResumeCard project={p} title="Ce projet est en pause" />}
      {p.name.toLowerCase().includes('tiktok') && (
        <Link to="/tiktok" className="card card-soft cook-card" style={{ textDecoration: 'none' }}>
          <Clapperboard size={22} />
          <div className="grow">
            <strong>Ouvrir le module TikTok</strong>
            <div className="hint small">Banque d’idées, calendrier éditorial, scripts, hashtags et statistiques.</div>
          </div>
        </Link>
      )}
      <section className="card">
        {cat && (
          <div className="task-meta" style={{ marginBottom: 6 }}>
            <span className="meta-cat">
              <span className="dot" style={{ background: cat.color }} />
              {cat.name}
            </span>
            <span>Dernière activité : {dateHeure(new Date(p.lastActivityAt))}</span>
          </div>
        )}
        {p.description ? <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{p.description}</p> : <p className="muted small" style={{ margin: 0 }}>Pas encore de description.</p>}
      </section>

      {p.kind === 'creation' && (
        <section className="card">
          <h3 className="mini-title">Prochaine action</h3>
          <input
            key={p.id + (p.nextAction ?? '')}
            className="input"
            placeholder="La toute prochaine petite étape"
            defaultValue={p.nextAction ?? ''}
            onBlur={(e) => e.target.value !== (p.nextAction ?? '') && save({ nextAction: e.target.value.trim() })}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </section>
      )}

      <section className="card">
        <h3 className="mini-title">Objectifs</h3>
        {p.goals.map((g) => (
          <div key={g.id} className="row-inline goal">
            <button className={`check ${g.done ? 'done' : ''}`} onClick={() => save({ goals: p.goals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)) })} aria-label="Atteint">
              {g.done && <Check size={16} strokeWidth={3} />}
            </button>
            <span className={`grow ${g.done ? 'striked' : ''}`}>{g.text}</span>
            <button className="icon-btn" aria-label="Retirer" onClick={() => save({ goals: p.goals.filter((x) => x.id !== g.id) })}>
              <X size={16} />
            </button>
          </div>
        ))}
        <form
          className="row-inline goal"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newGoal.trim()) return;
            save({ goals: [...p.goals, { id: newId(), text: newGoal.trim(), done: false }] });
            setNewGoal('');
          }}
        >
          <span className="check ghost">
            <Plus size={14} />
          </span>
          <input className="input input-plain" placeholder="Ajouter un objectif" value={newGoal} onChange={(e) => setNewGoal(e.target.value)} />
        </form>
        <label className="widget-opt">
          <input
            type="checkbox"
            checked={p.progressMode === 'manuel'}
            onChange={(e) => save({ progressMode: e.target.checked ? 'manuel' : 'auto', progress: p.progress ?? computeProgress(p, allTasks) ?? 0 })}
          />
          Régler la progression à la main
        </label>
        {p.progressMode === 'manuel' && (
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            className="range"
            defaultValue={p.progress ?? 0}
            onPointerUp={(e) => save({ progress: Number((e.target as HTMLInputElement).value) })}
            onKeyUp={(e) => save({ progress: Number((e.target as HTMLInputElement).value) })}
          />
        )}
        {p.progressMode === 'auto' && <p className="hint small">Calculée avec les tâches et les objectifs du projet.</p>}
      </section>

      {!p.parentId && (
        <section>
          <div className="widget-head section-head">
            <h2>Sous-projets</h2>
            <button className="link-btn" onClick={() => setSubSheet(true)}>
              <Plus size={15} /> Ajouter
            </button>
          </div>
          {subs.length === 0 ? (
            <p className="muted small widget-empty">Aucun sous-projet.</p>
          ) : (
            <div className="project-grid">
              {subs.map((s) => (
                <ProjectCard key={s.id} project={s} progress={computeProgress(s, allTasks)} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="card">
        <h3 className="mini-title">Notes</h3>
        <textarea
          key={p.id}
          className="input input-long"
          rows={5}
          placeholder="Tout ce que tu veux garder ici…"
          defaultValue={p.notes ?? ''}
          onBlur={(e) => e.target.value !== (p.notes ?? '') && save({ notes: e.target.value })}
        />
        <h3 className="mini-title" style={{ marginTop: 14 }}>Fichiers</h3>
        <Attachments
          ids={p.fileIds}
          onChange={async (ids) => {
            const removed = p.fileIds.filter((f) => !ids.includes(f));
            await save({ fileIds: ids });
            if (ids.length > p.fileIds.length) await logProject(p.id, 'Fichier ajouté');
            await deleteFilesIfUnused(removed);
          }}
        />
      </section>

      <div className="btn-row">
        {p.status !== 'archive' ? (
          <button
            className="btn btn-soft"
            onClick={async () => {
              await save({ status: 'archive' });
              toast('Projet archivé. Tu le retrouves dans « Archivés ».');
            }}
          >
            <Archive size={16} /> Archiver
          </button>
        ) : (
          <button className="btn btn-soft" onClick={() => save({ status: p.kind === 'publie' ? 'publie' : 'en_cours' })}>
            Sortir des archives
          </button>
        )}
        <button className="btn btn-ghost danger-text" onClick={() => setConfirmDel(true)}>
          <Trash2 size={16} /> Supprimer
        </button>
      </div>

      {subSheet && (
        <ProjectSheet
          isNew
          project={blankProject({ parentId: p.id, categoryId: p.categoryId, sections: [] })}
          onClose={() => setSubSheet(false)}
          onSaved={async (s) => {
            await logProject(p.id, `Sous-projet ajouté : ${s.name}`);
            if (!s.sections.length) await db.projects.update(s.id, { sections: [{ id: newId(), name: 'Notes' }] });
          }}
        />
      )}
      {confirmDel && (
        <Sheet title={`Supprimer « ${p.name} » ?`} onClose={() => setConfirmDel(false)}>
          <p className="muted" style={{ marginTop: 0 }}>
            Les fiches, l’historique et le suivi de ce projet seront supprimés. Les tâches sont gardées, simplement sans projet. Tu peux aussi
            l’archiver pour tout conserver.
          </p>
          <button
            className="btn btn-danger btn-block"
            onClick={async () => {
              await deleteProject(p);
              toast('Projet supprimé');
              navigate('/projets', { replace: true });
            }}
          >
            Supprimer définitivement
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setConfirmDel(false)}>
            Annuler
          </button>
        </Sheet>
      )}
    </>
  );
}

function TasksTab({ p }: { p: Project }) {
  const tasks = useLiveQuery(() => db.tasks.where('projectId').equals(p.id).toArray(), [p.id]) ?? [];
  const cats = categoryMap(useCategories());
  const sheets = useSheets();
  const [showDone, setShowDone] = useState(false);
  const open = tasks.filter(isOpen).sort(sortTasks);
  const done = tasks.filter((t) => !isOpen(t));
  return (
    <>
      <QuickAdd date={null} projectId={p.id} categoryId={p.categoryId} placeholder="Ajouter une tâche au projet…" />
      {open.length === 0 ? (
        <p className="empty small">Aucune tâche en cours pour ce projet.</p>
      ) : (
        <div className="list">
          {open.map((t) => (
            <TaskItem key={t.id} task={t} cats={cats} onOpen={sheets.openTask} onPostpone={sheets.postpone} showDate />
          ))}
        </div>
      )}
      <button className="link-btn" onClick={() => sheets.newTask({ projectId: p.id, categoryId: p.categoryId, date: null })}>
        <Plus size={15} /> Tâche détaillée
      </button>
      {done.length > 0 && (
        <>
          <button className="link-btn" onClick={() => setShowDone(!showDone)} style={{ display: 'block' }}>
            {showDone ? 'Masquer' : 'Voir'} les tâches terminées ({done.length})
          </button>
          {showDone && (
            <div className="list">
              {done.map((t) => (
                <TaskItem key={t.id} task={t} cats={cats} onOpen={sheets.openTask} />
              ))}
            </div>
          )}
        </>
      )}
      {sheets.node}
    </>
  );
}

function EntryThumb({ id }: { id: string }) {
  const { url, type } = useFileUrl(id);
  if (!url || !type.startsWith('image/')) return null;
  return <img className="entry-img" src={url} alt="" />;
}

function FichesTab({ p }: { p: Project }) {
  const entries = useLiveQuery(() => db.projectEntries.where('projectId').equals(p.id).reverse().sortBy('updatedAt'), [p.id]) ?? [];
  const [sec, setSec] = useState<string | 'all' | 'valides'>('all');
  const [open, setOpen] = useState<{ e: ProjectEntry; isNew?: boolean } | null>(null);
  const [manage, setManage] = useState(false);
  const shown = entries.filter((e) => (sec === 'all' ? true : sec === 'valides' ? e.validated : e.sectionId === sec));
  const secName = (id: string) => p.sections.find((s) => s.id === id)?.name ?? '';
  const newEntry = () => {
    const now = nowIso();
    setOpen({
      isNew: true,
      e: {
        id: newId(),
        projectId: p.id,
        sectionId: sec !== 'all' && sec !== 'valides' ? sec : p.sections[0]?.id ?? '',
        title: '',
        content: '',
        fileIds: [],
        validated: sec === 'valides',
        createdAt: now,
        updatedAt: now,
      },
    });
  };
  return (
    <>
      <div className="chips chips-scroll" style={{ marginBottom: 12 }}>
        <button className={`chip ${sec === 'all' ? 'on' : ''}`} onClick={() => setSec('all')}>
          Toutes ({entries.length})
        </button>
        {p.sections.map((s) => (
          <button key={s.id} className={`chip ${sec === s.id ? 'on' : ''}`} onClick={() => setSec(s.id)}>
            {s.name} ({entries.filter((e) => e.sectionId === s.id).length})
          </button>
        ))}
        <button className={`chip ${sec === 'valides' ? 'on' : ''}`} onClick={() => setSec('valides')}>
          <BadgeCheck size={14} /> Validés
        </button>
        <button className="chip chip-link" onClick={() => setManage(true)}>
          <Settings2 size={14} /> Sections
        </button>
      </div>
      <button className="slot" onClick={newEntry} disabled={!p.sections.length}>
        <Plus size={18} /> Nouvelle fiche{sec !== 'all' && sec !== 'valides' ? ` dans « ${secName(sec)} »` : ''}
      </button>
      {shown.length === 0 && <p className="empty small">Aucune fiche ici pour l’instant.</p>}
      <div className="entries">
        {shown.map((e) => (
          <button key={e.id} className="entry card" onClick={() => setOpen({ e })}>
            {e.fileIds[0] && <EntryThumb id={e.fileIds[0]} />}
            <div className="grow">
              <div className="task-title">
                {e.validated && <BadgeCheck size={15} color="var(--primary)" style={{ verticalAlign: '-2px', marginRight: 4 }} />}
                {e.title || 'Sans titre'}
              </div>
              {e.content && <p className="entry-text">{e.content}</p>}
              <div className="hint small">{secName(e.sectionId)}</div>
            </div>
          </button>
        ))}
      </div>
      {open && <EntrySheet entry={open.e} isNew={open.isNew} project={p} onClose={() => setOpen(null)} />}
      {manage && <SectionsSheet project={p} onClose={() => setManage(false)} />}
    </>
  );
}

function HistoryTab({ p }: { p: Project }) {
  const logs = useLiveQuery(() => db.projectLogs.where('projectId').equals(p.id).reverse().sortBy('at'), [p.id]) ?? [];
  return (
    <div className="list">
      {logs.map((l) => (
        <div key={l.id} className="list-item log">
          <span className="grow">
            {l.text}
            <div className="hint">{dateHeure(new Date(l.at))}</div>
          </span>
        </div>
      ))}
    </div>
  );
}
