import { createContext, useContext, type CSSProperties } from 'react';
import { db, newId, nowIso } from '../../core/db';
import type { Project, ProjectEntry, ProjectSection, ProjectStatus, Task } from '../../core/types';

export const STATUS: Record<ProjectStatus, { label: string; color: string }> = {
  idee: { label: 'Idée', color: '#B89DBB' },
  a_commencer: { label: 'À commencer', color: '#758AD1' },
  en_cours: { label: 'En cours', color: '#D4466A' },
  en_pause: { label: 'En pause', color: '#A3683E' },
  termine: { label: 'Terminé', color: '#707318' },
  archive: { label: 'Archivé', color: '#8A7479' },
  publie: { label: 'Publié', color: '#C0350F' },
};

export const CREATION_STATUSES: ProjectStatus[] = ['idee', 'a_commencer', 'en_cours', 'en_pause', 'termine'];

/** Dégradés proposés pour les couvertures. */
export const GRADIENTS = [
  '#3A345B,#D183A9', '#781727,#E2B3C2', '#C0350F,#F7C767', '#FB8BA3,#FFD4C9', '#044529,#8F0500',
  '#758AD1,#E1FBDA', '#1C1859,#F10393', '#71557A,#F3C8DD', '#A3683E,#45290C', '#707318,#FFB1C2',
];

export function section(name: string): ProjectSection {
  return { id: newId(), name };
}

export function blankProject(partial: Partial<Project> = {}): Project {
  const now = nowIso();
  return {
    id: newId(),
    name: '',
    status: 'en_cours',
    kind: 'creation',
    cover: { kind: 'gradient', value: GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)] },
    goals: [],
    sections: [section('Idées'), section('Notes')],
    fileIds: [],
    progressMode: 'auto',
    lastActivityAt: now,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

/** Note une étape dans l'historique du projet et met à jour sa date de dernière activité. */
export async function logProject(projectId: string, text: string, isStatus = false): Promise<void> {
  const at = nowIso();
  await db.projectLogs.add({ id: newId(), projectId, at, text, isStatus });
  await db.projects.update(projectId, { lastActivityAt: at });
}

export async function saveProject(p: Project, before?: Project): Promise<void> {
  const now = nowIso();
  const next = { ...p, updatedAt: now };
  if (before && before.status !== p.status) {
    if (p.status === 'en_pause') next.pausedAt = now;
    else next.pausedAt = null;
  }
  await db.projects.put(next);
  if (!before) {
    await logProject(p.id, 'Projet créé');
    return;
  }
  if (before.status !== p.status) await logProject(p.id, `Statut : ${STATUS[before.status].label} → ${STATUS[p.status].label}`, true);
  if ((before.nextAction ?? '') !== (p.nextAction ?? '') && p.nextAction) await logProject(p.id, `Prochaine action : ${p.nextAction}`);
  if (before.name !== p.name) await logProject(p.id, `Renommé en « ${p.name} »`);
  for (const g of p.goals) {
    const old = before.goals.find((x) => x.id === g.id);
    if (g.done && !old?.done) await logProject(p.id, `Objectif atteint : ${g.text}`);
    if (!old) await logProject(p.id, `Nouvel objectif : ${g.text}`);
  }
}

export async function saveEntry(e: ProjectEntry, isNew: boolean): Promise<void> {
  await db.projectEntries.put({ ...e, updatedAt: nowIso() });
  await logProject(e.projectId, `${isNew ? 'Fiche ajoutée' : 'Fiche modifiée'} : ${e.title || 'sans titre'}`);
}

/** Progression : tâches (non répétées) + objectifs, ou valeur choisie à la main. */
export function computeProgress(p: Project, tasks: Task[]): number | null {
  if (p.progressMode === 'manuel') return p.progress ?? 0;
  const ts = tasks.filter((t) => t.projectId === p.id && !t.recurrence);
  const total = ts.length + p.goals.length;
  if (!total) return null;
  const done = ts.filter((t) => t.status === 'fait').length + p.goals.filter((g) => g.done).length;
  return Math.round((done / total) * 100);
}

/** Supprime un projet et son contenu. Les tâches sont gardées, simplement détachées. */
export async function deleteProject(p: Project): Promise<void> {
  await db.transaction('rw', [db.projects, db.projectEntries, db.projectLogs, db.sales, db.reviews, db.promos, db.tasks, db.ideas], async () => {
    for (const t of [db.projectEntries, db.projectLogs, db.sales, db.reviews, db.promos]) await t.where('projectId').equals(p.id).delete();
    await db.tasks.where('projectId').equals(p.id).modify({ projectId: null });
    await db.ideas.filter((i) => i.projectId === p.id).modify({ projectId: null });
    await db.projects.where('parentId').equals(p.id).modify({ parentId: null });
    await db.projects.delete(p.id);
  });
}

export function coverStyle(p: Pick<Project, 'cover'>, imageUrl?: string | null): CSSProperties {
  if (p.cover.kind === 'image' && imageUrl) return { backgroundImage: `url(${imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' };
  const [a, b] = (p.cover.kind === 'gradient' ? p.cover.value : GRADIENTS[0]).split(',');
  return { backgroundImage: `linear-gradient(135deg, ${a}, ${b})` };
}

/* Noms des projets, accessibles partout (lignes de tâches, filtres…) */
export interface ProjectLite {
  id: string;
  name: string;
  color: string;
  status: ProjectStatus;
}
export const ProjectsCtx = createContext<ProjectLite[]>([]);
export const useProjectList = () => useContext(ProjectsCtx);

export function projectColor(p: Project): string {
  return p.cover.kind === 'gradient' ? p.cover.value.split(',')[0] : '#B89DBB';
}

export const isActive = (s: ProjectStatus) => s !== 'archive' && s !== 'termine';
