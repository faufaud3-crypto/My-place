import { db, ensureDefaults, setKV } from './db';
import { META_LAST_BACKUP } from './settings';

/**
 * Format de sauvegarde : un seul fichier JSON contenant toutes les tables.
 * Les images (Blob) sont converties en texte base64 à l'intérieur du fichier.
 * Toutes les tables de la base sont incluses automatiquement : un nouveau
 * module n'a rien à déclarer pour être sauvegardé.
 */
export const BACKUP_APP = 'my-place';
export const BACKUP_FORMAT = 1;

interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  dbVersion: number;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

type BlobMarker = { __blob: string; type: string };

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function base64ToBlob(b64: string, type: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

async function encode(value: unknown): Promise<unknown> {
  if (value instanceof Blob) {
    return { __blob: await blobToBase64(value), type: value.type } satisfies BlobMarker;
  }
  if (value instanceof Date) return { __date: value.toISOString() };
  if (Array.isArray(value)) return Promise.all(value.map(encode));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await encode(v);
    return out;
  }
  return value;
}

function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.__blob === 'string') return base64ToBlob(o.__blob, String(o.type ?? ''));
    if (typeof o.__date === 'string') return new Date(o.__date);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) out[k] = decode(v);
    return out;
  }
  return value;
}

export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `my-place-sauvegarde-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

/** Prépare le fichier de sauvegarde complet. */
export async function createBackup(): Promise<File> {
  const tables: Record<string, unknown[]> = {};
  await db.transaction('r', db.tables, async () => {
    for (const t of db.tables) tables[t.name] = await t.toArray();
  });
  const encoded: Record<string, unknown[]> = {};
  for (const [name, rows] of Object.entries(tables)) {
    encoded[name] = (await encode(rows)) as unknown[];
  }
  const data: BackupFile = {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    dbVersion: db.verno,
    exportedAt: new Date().toISOString(),
    tables: encoded,
  };
  return new File([JSON.stringify(data)], backupFileName(), { type: 'application/json' });
}

export async function markBackupDone(): Promise<void> {
  await setKV(META_LAST_BACKUP, new Date().toISOString());
}

export interface BackupSummary {
  exportedAt: string;
  counts: Record<string, number>;
  data: BackupFile;
}

/** Lit et vérifie un fichier, sans rien modifier. */
export async function readBackup(file: File): Promise<BackupSummary> {
  let data: BackupFile;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("Ce fichier n'est pas lisible. Choisis un fichier de sauvegarde My Place (.json).");
  }
  if (!data || data.app !== BACKUP_APP || typeof data.tables !== 'object') {
    throw new Error("Ce fichier n'est pas une sauvegarde My Place.");
  }
  if (data.format > BACKUP_FORMAT || data.dbVersion > db.verno) {
    throw new Error(
      "Cette sauvegarde vient d'une version plus récente de l'app. Mets l'app à jour, puis réessaie.",
    );
  }
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(data.tables)) counts[k] = Array.isArray(v) ? v.length : 0;
  return { exportedAt: data.exportedAt, counts, data };
}

/** Remplace toutes les données actuelles par celles de la sauvegarde. */
export async function restoreBackup(summary: BackupSummary): Promise<void> {
  const known = new Set(db.tables.map((t) => t.name));
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
    for (const [name, rows] of Object.entries(summary.data.tables)) {
      if (!known.has(name) || !Array.isArray(rows)) continue;
      await db.table(name).bulkPut(decode(rows) as object[]);
    }
  });
  // La date de la dernière sauvegarde redevient celle du fichier restauré
  // (si le fichier ne la contenait pas déjà).
  const last = await db.kv.get(META_LAST_BACKUP);
  if (!last) await setKV(META_LAST_BACKUP, summary.exportedAt);
  await ensureDefaults();
}
