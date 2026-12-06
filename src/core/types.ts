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

/* ---------------- Maison & Ménage (étape 3) ---------------- */

export interface Room {
  id: string;
  name: string;
  emoji?: string;
  order: number;
}

/** Une personne du foyer (elle n'a pas besoin de l'app). */
export interface Person {
  id: string;
  name: string;
  color: string;
}

/** Responsable d'une tâche : une personne, « ensemble », ou personne en particulier. */
export type Assignee = string | 'ensemble' | null;

export type ChoreFreqKind = 'jour' | 'xsemaine' | 'semaine' | '2semaines' | 'mois' | '3mois' | 'an' | 'besoin' | 'perso';

export interface ChoreFreq {
  kind: ChoreFreqKind;
  /** « plusieurs fois par semaine » : combien de fois. */
  times?: number;
  /** « personnalisée » : tous les N jours / semaines / mois. */
  n?: number;
  unit?: 'jour' | 'semaine' | 'mois';
}

export interface Chore {
  id: string;
  name: string;
  roomId: string | null;
  freq: ChoreFreq;
  estimatedMin: number | null;
  assignee: Assignee;
  /** Dernière réalisation 'yyyy-MM-dd'. */
  lastDone: string | null;
  /** Prochaine échéance (modifiable librement). */
  nextDue: string | null;
  priority: Priority | null;
  subtasks: Subtask[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChoreLog {
  id: string;
  choreId: string;
  /** Nom copié au moment de la réalisation (si la tâche est supprimée ensuite). */
  name: string;
  roomId: string | null;
  date: string;
  by: Assignee;
  minutes: number | null;
}

/** Une tâche placée sur un jour du planning. */
export interface ChoreSlot {
  id: string;
  choreId: string;
  date: string;
  doneAt: string | null;
  /** Entrée d'historique créée en cochant ce créneau. */
  logId?: string | null;
}

export interface HouseProduct {
  id: string;
  name: string;
  category: string;
  /** Niveau restant, en % (100 = plein, 0 = vide). */
  level: number;
  /** En dessous de ce %, le produit est « bientôt vide ». */
  alertAt: number;
  location: string;
  notes?: string;
  /** Anciennes versions (quantité / seuil), converties automatiquement. */
  quantity?: number;
  threshold?: number;
  createdAt: string;
  updatedAt: string;
}

/** Liste de courses (simple pour l'instant, enrichie à l'étape « Repas & Courses »). */
export interface ShoppingItem {
  id: string;
  name: string;
  quantity?: string;
  done: boolean;
  /** D'où vient l'article (ex. « menage » pour un produit ménager). */
  source?: string;
  productId?: string | null;
  createdAt: string;
}

/* ---------------- Budget (étape 4) ---------------- */

export type Currency = 'CHF' | 'EUR';
export type MoneyType = 'depense' | 'revenu' | 'epargne';
/** Dépense commune (foyer) ou personnelle. */
export type Share = 'perso' | 'commun';

export interface BudgetCategory {
  id: string;
  name: string;
  color: string;
  type: MoneyType;
  /** Plafond mensuel facultatif (CHF). */
  limit?: number | null;
  order: number;
}

/** Une dépense, un revenu ou un versement d'épargne ponctuel. */
export interface Transaction {
  id: string;
  type: MoneyType;
  label: string;
  /** Montant dans la devise d'origine. */
  amount: number;
  currency: Currency;
  /** Valeur convertie en CHF (avec le taux réglé au moment de la saisie). */
  chf: number;
  date: string;
  categoryId: string | null;
  nature: 'fixe' | 'variable';
  share: Share;
  specialBudgetId?: string | null;
  note?: string;
  /** Origine (ex. « courses » pour un ticket de caisse). */
  source?: string;
  createdAt: string;
  updatedAt: string;
}

/** Charges fixes, abonnements, revenus et épargne réguliers. */
export interface Recurring {
  id: string;
  kind: 'revenu' | 'fixe' | 'abonnement' | 'epargne';
  label: string;
  amount: number;
  currency: Currency;
  categoryId: string | null;
  /** Jour du mois (1–31). */
  day: number;
  freq: 'mois' | 'trimestre' | 'an';
  /** Mois de référence 'yyyy-MM' (début ; pour trimestre / année : mois de paiement). */
  startMonth: string;
  endMonth?: string | null;
  share: Share;
  active: boolean;
  /** Taux EUR→CHF propre à cette opération (sinon le taux des réglages). */
  rate?: number | null;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/** Budget à part (Noël, vacances, cadeaux…). */
export interface SpecialBudget {
  id: string;
  name: string;
  emoji: string;
  amount: number;
  start?: string | null;
  end?: string | null;
  archived: boolean;
  note?: string;
  createdAt: string;
  updatedAt: string;
}
