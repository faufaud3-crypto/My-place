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
