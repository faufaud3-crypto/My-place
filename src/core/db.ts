import Dexie, { type Table } from 'dexie';
import type { CalEvent, Category, Idea, Task } from './types';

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
