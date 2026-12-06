import { ensureDefaults, getKV, setKV } from './db';
import { META_FIRST_LAUNCH } from './settings';

/**
 * Demande à iOS de ne pas effacer les données de l'app (stockage « persistant »).
 * Appelé à chaque lancement : sans effet si c'est déjà accordé.
 */
export async function initStorage(): Promise<void> {
  const first = await getKV<string | null>(META_FIRST_LAUNCH, null);
  if (!first) await setKV(META_FIRST_LAUNCH, new Date().toISOString());
  await ensureDefaults();
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist?.();
    }
  } catch {
    /* navigateur sans support : rien à faire */
  }
}

export async function storageStatus(): Promise<{ persisted: boolean | null; usageMB: number | null }> {
  let persisted: boolean | null = null;
  let usageMB: number | null = null;
  try {
    if (navigator.storage?.persisted) persisted = await navigator.storage.persisted();
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      if (e.usage != null) usageMB = Math.round((e.usage / 1024 / 1024) * 10) / 10;
    }
  } catch {
    /* ignore */
  }
  return { persisted, usageMB };
}
