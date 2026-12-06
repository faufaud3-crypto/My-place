import Dexie, { type Table } from 'dexie';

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

  constructor() {
    super('my-place');
    // Chaque étape ajoutera une nouvelle version ici (jamais modifier une ancienne).
    this.version(1).stores({
      kv: 'key',
      files: 'id, createdAt',
    });
  }
}

export const db = new MyPlaceDB();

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
