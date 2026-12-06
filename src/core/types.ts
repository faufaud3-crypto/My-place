/** Types des données partagées entre modules. Dates au format 'yyyy-MM-dd'. */

export type Priority = 'basse' | 'normale' | 'haute';
export type TaskStatus = 'a_faire' | 'en_cours' | 'en_attente' | 'fait';

export interface Recurrence {
  freq: 'jour' | 'semaine' | 'mois' | 'an';
  /** Tous les N jours / semaines / mois / ans. */
  interval: number;
  /** Pour « semaine » : jours ISO (1 = lundi … 7 = dimanche). */
  weekdays?: number[];
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  /** Jour prévu (null = sans date). */
  date: string | null;
  dueDate?: string | null;
  estimatedMin?: number | null;
  priority: Priority;
  categoryId?: string | null;
  projectId?: string | null;
  status: TaskStatus;
  subtasks: Subtask[];
  reviewDate?: string | null;
  recurrence?: Recurrence | null;
  /** Jour où la tâche fait partie des 3 priorités. */
  focusDate?: string | null;
  focusOrder?: number;
  fileIds?: string[];
  ideaId?: string | null;
  doneAt?: string | null;
  /** Historique des réalisations (tâches récurrentes). */
  completions?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CalEvent {
  id: string;
  title: string;
  date: string;
  allDay: boolean;
  start?: string;
  end?: string;
  location?: string;
  notes?: string;
  categoryId?: string | null;
  recurrence?: Recurrence | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  order: number;
}

export interface Idea {
  id: string;
  text: string;
  fileIds: string[];
  status: 'inbox' | 'classee';
  taskId?: string | null;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- Projets (étape 2) ---------------- */

export type ProjectStatus = 'idee' | 'a_commencer' | 'en_cours' | 'en_pause' | 'termine' | 'archive' | 'publie';

export interface ProjectSection {
  id: string;
  name: string;
}

/** Couverture : un dégradé ('#c1,#c2') ou une image (identifiant de fichier). */
export interface Cover {
  kind: 'gradient' | 'image';
  value: string;
}

export interface Goal {
  id: string;
  text: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  status: ProjectStatus;
  /** « creation » = projet en cours de création ; « publie » = produit publié. */
  kind: 'creation' | 'publie';
  parentId?: string | null;
  cover: Cover;
  nextAction?: string;
  goals: Goal[];
  /** Sections libres pour ranger les fiches (personnages, lieux…). */
  sections: ProjectSection[];
  notes?: string;
  fileIds: string[];
  progressMode: 'auto' | 'manuel';
  progress?: number;
  pausedAt?: string | null;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
}

/** Une fiche libre dans une section d'un projet. */
export interface ProjectEntry {
  id: string;
  projectId: string;
  sectionId: string;
  title: string;
  content: string;
  fileIds: string[];
  /** « Élément validé à conserver ». */
  validated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectLog {
  id: string;
  projectId: string;
  at: string;
  text: string;
  /** Changement de statut (ignoré pour « dernière étape »). */
  isStatus?: boolean;
}

export interface Sale {
  id: string;
  projectId: string;
  /** Mois 'yyyy-MM'. */
  month: string;
  units: number;
  royalties: number;
  currency: string;
  marketplace?: string;
  notes?: string;
}

export interface Review {
  id: string;
  projectId: string;
  date: string;
  rating: number | null;
  source?: string;
  text?: string;
}

export interface Promo {
  id: string;
  projectId: string;
  date: string;
  action: string;
  channel?: string;
  cost?: number | null;
  currency?: string;
  result?: string;
}
