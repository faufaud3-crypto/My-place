import Dexie, { type Table } from 'dexie';
import type {
  CalEvent, Category, Chore, ChoreLog, ChoreSlot, HouseProduct, Idea, Project, ProjectEntry, ProjectLog, Promo, Review, Room, Sale,
  ShoppingItem, Task, BudgetCategory, Transaction, Recurring, SpecialBudget, Food, Recipe, PantryItem, Meal, Receipt, TkAccount, TkContent, TkAccountStats,
  SpExercise, SpWorkout, SpProgram, SpSession, AdProcedure, Quote, Objective, Period, CycleDay, Media,
} from './types';

/** Petite table clé → valeur pour les réglages et infos de l'app. */
export interface KV {
  key: string;
  value: unknown;
}

/** Fichiers (images, PDF…) stockés localement. */
export interface StoredFile {
  id: string;
  blob: Blob;
  name?: string;
  type: string;
  createdAt: string;
}

export class MyPlaceDB extends Dexie {
  kv!: Table<KV, string>;
  files!: Table<StoredFile, string>;
  tasks!: Table<Task, string>;
  events!: Table<CalEvent, string>;
  categories!: Table<Category, string>;
  ideas!: Table<Idea, string>;
  projects!: Table<Project, string>;
  projectEntries!: Table<ProjectEntry, string>;
  projectLogs!: Table<ProjectLog, string>;
  sales!: Table<Sale, string>;
  reviews!: Table<Review, string>;
  promos!: Table<Promo, string>;
  rooms!: Table<Room, string>;
  chores!: Table<Chore, string>;
  choreLogs!: Table<ChoreLog, string>;
  choreSlots!: Table<ChoreSlot, string>;
  products!: Table<HouseProduct, string>;
  shopping!: Table<ShoppingItem, string>;
  budgetCategories!: Table<BudgetCategory, string>;
  transactions!: Table<Transaction, string>;
  recurring!: Table<Recurring, string>;
  specialBudgets!: Table<SpecialBudget, string>;
  foods!: Table<Food, string>;
  recipes!: Table<Recipe, string>;
  pantry!: Table<PantryItem, string>;
  meals!: Table<Meal, string>;
  receipts!: Table<Receipt, string>;
  tkAccounts!: Table<TkAccount, string>;
  tkContents!: Table<TkContent, string>;
  tkAccountStats!: Table<TkAccountStats, string>;
  spExercises!: Table<SpExercise, string>;
  spWorkouts!: Table<SpWorkout, string>;
  spPrograms!: Table<SpProgram, string>;
  spSessions!: Table<SpSession, string>;
  adProcedures!: Table<AdProcedure, string>;
  quotes!: Table<Quote, string>;
  goals!: Table<Objective, string>;
  periods!: Table<Period, string>;
  cycleDays!: Table<CycleDay, string>;
  media!: Table<Media, string>;

  constructor() {
    super('my-place');
    // Chaque étape ajoutera une nouvelle version ici (jamais modifier une ancienne).
    this.version(1).stores({
      kv: 'key',
      files: 'id, createdAt',
    });
    // Étape 1 : tâches, rendez-vous, catégories, idées.
    this.version(2).stores({
      tasks: 'id, date, status, categoryId, projectId, focusDate, dueDate, reviewDate, updatedAt',
      events: 'id, date, categoryId',
      categories: 'id, order',
      ideas: 'id, status, createdAt',
    });
    // Étape 2 : projets, fiches, historique, suivi des produits publiés.
    this.version(3).stores({
      projects: 'id, status, kind, parentId, lastActivityAt',
      projectEntries: 'id, projectId, sectionId, updatedAt',
      projectLogs: 'id, projectId, at',
      sales: 'id, projectId, month',
      reviews: 'id, projectId, date',
      promos: 'id, projectId, date',
    });
    // Étape 3 : maison & ménage, produits, liste de courses.
    this.version(4).stores({
      rooms: 'id, order',
      chores: 'id, roomId, nextDue, assignee',
      choreLogs: 'id, choreId, date',
      choreSlots: 'id, choreId, date',
      products: 'id, category',
      shopping: 'id, productId, createdAt',
    });
    // Produits : quantité + seuil remplacés par un niveau en % (plus simple).
    this.version(5)
      .stores({})
      .upgrade((tx) =>
        tx.table('products').toCollection().modify((p: Record<string, unknown>) => {
          if (typeof p.level !== 'number') {
            p.level = Number(p.quantity ?? 1) <= Number(p.threshold ?? 0) ? 25 : 100;
            p.alertAt = 25;
          }
        }),
      );
    // Étape 4 : budget.
    this.version(6).stores({
      budgetCategories: 'id, type, order',
      transactions: 'id, date, type, categoryId, specialBudgetId',
      recurring: 'id, kind',
      specialBudgets: 'id, archived',
    });
    // Étape 6 : repas, recettes, placards, prix et tickets.
    this.version(7).stores({
      foods: 'id, name',
      recipes: 'id, name, favorite, updatedAt',
      pantry: 'id, foodId, place, expires',
      meals: 'id, date, recipeId',
      receipts: 'id, date, store',
      shopping: 'id, productId, foodId, createdAt',
    });
    // Étape 7 : TikTok Nostalgie.
    this.version(8).stores({
      tkAccounts: 'id, order',
      tkContents: 'id, status, date, category, publishedAt',
      tkAccountStats: 'id, accountId, date',
    });
    // Étape 8 : sport.
    this.version(9).stores({
      spExercises: 'id, name, muscle',
      spWorkouts: 'id, name, updatedAt',
      spPrograms: 'id, order',
      spSessions: 'id, date, status, workoutId, programId',
    });
    // Étape 9 : administratif.
    this.version(10).stores({
      adProcedures: 'id, status, deadline, nextActionDate, updatedAt',
    });
    // Étape 10 : citations, objectifs, cycle, films & séries.
    this.version(11).stores({
      quotes: 'id, createdAt',
      goals: 'id, kind, status, deadline',
      periods: 'id, start',
      cycleDays: 'date',
      media: 'id, status, kind, watchedOn, updatedAt',
    });
  }
}

export const db = new MyPlaceDB();

export const nowIso = () => new Date().toISOString();

/** Crée les catégories de départ si aucune n'existe (premier lancement, après effacement ou restauration). */
export async function ensureDefaults(): Promise<void> {
  if ((await db.categories.count()) === 0) {
    await db.categories.bulkAdd([
      { id: newId(), name: 'Perso', color: '#D183A9', order: 0 },
      { id: newId(), name: 'Pro', color: '#5468B8', order: 1 },
      { id: newId(), name: 'Maison', color: '#A3683E', order: 2 },
    ]);
  }
  // Les projets de départ ne sont créés qu'une fois (on peut ensuite les supprimer).
  if (!(await db.kv.get('seed.projects.v1'))) {
    const { seedProjects } = await import('../modules/projets/seed');
    await seedProjects();
    await setKV('seed.projects.v1', true);
  }
  // Produits venant d'une ancienne sauvegarde (quantité / seuil) → niveau en %.
  await db.products
    .filter((p) => typeof p.level !== 'number')
    .modify((p) => {
      p.level = (p.quantity ?? 1) <= (p.threshold ?? 0) ? 25 : 100;
      p.alertAt = 25;
    });
  if ((await db.budgetCategories.count()) === 0) {
    const { seedBudget } = await import('../modules/budget/seed');
    await seedBudget();
  }
  if ((await db.tkAccounts.count()) === 0) {
    await db.tkAccounts.add({ id: newId(), name: 'Mon compte', color: '#F10393', order: 0, createdAt: nowIso() });
  }
  if (!(await db.kv.get('seed.sport.v1'))) {
    const { seedSport } = await import('../modules/sport/seed');
    await seedSport();
    await setKV('seed.sport.v1', true);
  }
  if (!(await db.kv.get('seed.maison.v1'))) {
    const { seedMaison } = await import('../modules/maison/seed');
    await seedMaison();
    await setKV('seed.maison.v1', true);
  }
}

export function newId(): string {
  return crypto.randomUUID();
}

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value });
}

// Accès pour les tests automatiques en développement uniquement.
if (import.meta.env.DEV) (window as unknown as { __db: MyPlaceDB }).__db = db;
