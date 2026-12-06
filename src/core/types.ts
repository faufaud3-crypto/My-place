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

/** Un article de la liste de courses. */
export interface ShoppingItem {
  id: string;
  name: string;
  /** Ancienne quantité en texte libre (avant l'étape 6). */
  quantity?: string;
  /** Quantité et unité (ex. 2 pièces, 500 g, 1.5 kg). */
  qty?: number | null;
  unit?: string;
  done: boolean;
  /** D'où vient l'article : « menage », « repas », « claude »… */
  source?: string;
  productId?: string | null;
  /** Aliment du catalogue (pour retrouver ses prix). */
  foodId?: string | null;
  /** Rayon (pour trier la liste). */
  rayon?: string;
  note?: string;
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

/* ---------------- Repas & Courses (étape 6) ---------------- */

export type StoreId = 'lidl' | 'leclerc';

/** Un prix mémorisé dans un magasin. */
export interface PriceInfo {
  amount: number;
  /** Prix à la pièce / au paquet (« unite »), au kilo ou au litre. */
  per: 'unite' | 'kg' | 'l';
  date: string;
  receiptId?: string | null;
}

/** Un aliment ou un article du catalogue : il garde ses prix par magasin. */
export interface Food {
  id: string;
  name: string;
  /** Autres noms (ex. le nom abrégé du ticket). */
  aliases: string[];
  rayon: string;
  /** Contenu d'un paquet (ex. 500 g), pour estimer le coût d'une recette. */
  packQty?: number | null;
  packUnit?: string;
  /** Dernier prix habituel (hors promo) par magasin. */
  prices: Partial<Record<StoreId, PriceInfo>>;
  /** Dernier prix en promo par magasin (ne fausse pas le prix habituel). */
  promos?: Partial<Record<StoreId, PriceInfo>>;
  createdAt: string;
  updatedAt: string;
}

export interface RecipeIngredient {
  id: string;
  name: string;
  qty: number | null;
  unit: string;
  foodId?: string | null;
  optional?: boolean;
}

export interface Recipe {
  id: string;
  name: string;
  emoji: string;
  photoId?: string | null;
  /** Nombre de portions de la recette d'origine. */
  servings: number;
  prepMin: number | null;
  cookMin: number | null;
  tags: string[];
  favorite: boolean;
  ingredients: RecipeIngredient[];
  /** Une étape par ligne. */
  steps: string;
  notes?: string;
  /** Se congèle bien (batch cooking). */
  freezes?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PantryPlace = 'placard' | 'frigo' | 'congelateur';

/** Ce qu'il y a dans les placards, le frigo et le congélateur. */
export interface PantryItem {
  id: string;
  name: string;
  foodId?: string | null;
  qty: number | null;
  unit: string;
  place: PantryPlace;
  /** Date de péremption (facultative). */
  expires?: string | null;
  /** Plat maison (batch cooking) venant d'une recette. */
  recipeId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MealSlot = 'matin' | 'midi' | 'soir';

/** Un repas prévu dans le planning. */
export interface Meal {
  id: string;
  date: string;
  slot: MealSlot;
  recipeId?: string | null;
  /** Texte libre quand il n'y a pas de recette (« Restes », « Resto »…). */
  title: string;
  servings: number;
  /** Portions en plus à mettre au congélateur (batch cooking). */
  extra?: number;
  /** Plat pris dans les placards / le congélateur. */
  pantryId?: string | null;
  done: boolean;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptLine {
  name: string;
  foodId?: string | null;
  qty: number | null;
  unit?: string;
  /** Montant payé pour la ligne. */
  price: number | null;
  /** Prix à la pièce ou au kilo. */
  unitPrice?: number | null;
  per?: PriceInfo['per'];
  promo?: boolean;
}

/** Un ticket de caisse. */
export interface Receipt {
  id: string;
  store: StoreId;
  date: string;
  /** Total réel (après les bons de réduction). */
  total: number;
  currency: Currency;
  /** Total estimé avant les courses (pour l'écart). */
  estimated?: number | null;
  lines: ReceiptLine[];
  /** Dépense créée dans le budget (catégorie Courses). */
  transactionId?: string | null;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- TikTok Nostalgie (étape 7) ---------------- */

export type TkStatus = 'idee' | 'a_preparer' | 'a_monter' | 'pret' | 'publie';

export interface TkAccount {
  id: string;
  name: string;
  color: string;
  order: number;
  createdAt: string;
}

/** Statistiques d'une vidéo à une date (tous les champs sont facultatifs). */
export interface TkVideoStats {
  id: string;
  date: string;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
  /** Temps de visionnage moyen, en secondes. */
  avgWatch?: number | null;
  /** Taux de visionnage complet, en %. */
  completion?: number | null;
}

/** Une idée ou un contenu du calendrier éditorial. */
export interface TkContent {
  id: string;
  title: string;
  category: string;
  /** Le sujet (ex. « Totally Spies »). */
  subject?: string;
  /** Année de diffusion en France (obligatoire pour un dessin animé ou une série). */
  yearFr?: number | null;
  accountIds: string[];
  concept?: string;
  format?: string;
  script?: string;
  /** Description à publier, avec ses hashtags. */
  description?: string;
  /** Date prévue. */
  date?: string | null;
  status: TkStatus;
  publishedAt?: string | null;
  stats: TkVideoStats[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** Suivi du compte à une date. */
export interface TkAccountStats {
  id: string;
  accountId: string;
  date: string;
  followers?: number | null;
  profileViews?: number | null;
  createdAt: string;
}

/* ---------------- Sport (étape 8) ---------------- */

/** Répétitions (ex. 12 squats) ou durée (ex. 30 s de gainage). */
export type SpMode = 'reps' | 'time';

export interface SpExercise {
  id: string;
  name: string;
  /** Zone travaillée principale (jambes, dos, abdos…). */
  muscle: string;
  /** Matériel nécessaire (vide = poids du corps). */
  equipment: string[];
  mode: SpMode;
  /** Consignes, points d'attention. */
  tips?: string;
  /** Photos que j'ajoute (fiche illustrée). */
  fileIds: string[];
  favorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Un exercice dans une séance modèle. */
export interface SpWorkoutItem {
  id: string;
  exerciseId: string;
  sets: number;
  reps?: number | null;
  /** Durée d'une série, en secondes. */
  duration?: number | null;
  /** Charge en kg. */
  weight?: number | null;
  /** Repos entre les séries, en secondes. */
  rest: number;
  note?: string;
}

/** Une séance modèle (ex. « Full body maison »). */
export interface SpWorkout {
  id: string;
  name: string;
  emoji?: string;
  items: SpWorkoutItem[];
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/** Un programme : des séances qui tournent sur des jours de la semaine. */
export interface SpProgram {
  id: string;
  name: string;
  color: string;
  workoutIds: string[];
  /** Jours prévus (1 = lundi … 7 = dimanche). */
  days: number[];
  active: boolean;
  note?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface SpSet {
  reps?: number | null;
  duration?: number | null;
  weight?: number | null;
  done: boolean;
}

export interface SpSessionItem {
  id: string;
  exerciseId: string;
  /** Nom au moment de la séance (si l'exercice est supprimé plus tard). */
  name: string;
  mode: SpMode;
  rest: number;
  sets: SpSet[];
  note?: string;
}

/** Une séance faite (ou en cours). */
export interface SpSession {
  id: string;
  date: string;
  status: 'en_cours' | 'faite';
  name: string;
  workoutId?: string | null;
  programId?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  /** Durée réelle en minutes. */
  durationMin?: number | null;
  items: SpSessionItem[];
  /** Ressenti de 1 à 5 (facultatif). */
  feeling?: number | null;
  /** Résumé de l'adaptation (matériel / temps). */
  adapted?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- Administratif (étape 9) ---------------- */

export type AdStatus = 'a_faire' | 'en_cours' | 'en_attente' | 'termine';
export type AdDocState = 'manquant' | 'pret' | 'envoye';

/** Un document nécessaire pour une démarche. */
export interface AdDoc {
  id: string;
  name: string;
  state: AdDocState;
  sentOn?: string | null;
  /** Le fichier correspondant (scan, photo, PDF), facultatif. */
  fileId?: string | null;
}

/** Une ligne du journal (appel, courrier, réponse…). */
export interface AdLog {
  id: string;
  date: string;
  text: string;
}

export interface AdProcedure {
  id: string;
  name: string;
  organisme?: string;
  category: string;
  /** Date de création de la démarche. */
  createdOn: string;
  status: AdStatus;
  deadline?: string | null;
  nextAction?: string;
  nextActionDate?: string | null;
  /** N° de dossier, de client, référence. */
  reference?: string;
  /** Téléphone, e-mail, site, adresse. */
  contact?: string;
  docs: AdDoc[];
  notes?: string;
  fileIds: string[];
  log: AdLog[];
  closedOn?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- Ajouts personnels (étape 10) ---------------- */

/** Une citation ajoutée par moi (les citations intégrées sont dans le code). */
export interface Quote {
  id: string;
  text: string;
  film: string;
  year?: number | null;
  who?: string;
  createdAt: string;
}

export type GoalKind = 'projet' | 'habitude';
export type GoalStatus = 'en_cours' | 'atteint' | 'abandonne' | 'en_pause';

export interface GoalStep {
  id: string;
  text: string;
  done: boolean;
  doneOn?: string | null;
}

export interface Objective {
  id: string;
  kind: GoalKind;
  title: string;
  area: 'perso' | 'pro';
  emoji: string;
  status: GoalStatus;
  /** Projet à terminer. */
  deadline?: string | null;
  steps: GoalStep[];
  /** Habitude : nombre de fois par semaine (7 = tous les jours). */
  perWeek?: number;
  /** Habitude : jours cochés (AAAA-MM-JJ). */
  days: string[];
  /** Liens vers un projet et des tâches. */
  projectId?: string | null;
  taskIds: string[];
  note?: string;
  history: { date: string; text: string }[];
  createdAt: string;
  updatedAt: string;
}

/** Des règles : début et fin. */
export interface Period {
  id: string;
  start: string;
  end?: string | null;
  createdAt: string;
}

/** Suivi d'un jour du cycle. */
export interface CycleDay {
  date: string;
  /** 0 aucun, 1 léger, 2 moyen, 3 abondant. */
  flow?: number | null;
  /** 0 aucune, 1 légère, 2 moyenne, 3 forte. */
  pain?: number | null;
  mood?: string | null;
  symptoms: string[];
  note?: string;
}

export type MediaKind = 'film' | 'serie';
export type MediaStatus = 'a_voir' | 'en_cours' | 'vu';

export interface Media {
  id: string;
  kind: MediaKind;
  title: string;
  status: MediaStatus;
  year?: number | null;
  genres: string[];
  season?: number | null;
  episode?: number | null;
  /** Note de 1 à 5. */
  rating?: number | null;
  review?: string;
  watchedOn?: string | null;
  favorite?: boolean;
  posterId?: string | null;
  platform?: string;
  createdAt: string;
  updatedAt: string;
}
