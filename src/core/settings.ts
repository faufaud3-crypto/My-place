import { useLiveQuery } from 'dexie-react-hooks';
import { db, getKV, setKV } from './db';

export type ThemeId = 'rose' | 'lilas' | 'creme' | 'sable';
export type ColorMode = 'clair' | 'sombre' | 'auto';

export interface AppSettings {
  theme: ThemeId;
  mode: ColorMode;
}

export const DEFAULT_SETTINGS: AppSettings = { theme: 'rose', mode: 'clair' };

const KEY = 'settings';

export function useSettings(): AppSettings {
  const s = useLiveQuery(() => db.kv.get(KEY), []);
  return { ...DEFAULT_SETTINGS, ...((s?.value as Partial<AppSettings>) ?? {}) };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  const current = await getKV<Partial<AppSettings>>(KEY, {});
  await setKV(KEY, { ...DEFAULT_SETTINGS, ...current, ...patch });
}

/** Infos techniques de l'app (dernière sauvegarde, etc.). */
export const META_LAST_BACKUP = 'meta.lastBackup';
export const META_FIRST_LAUNCH = 'meta.firstLaunch';

/** undefined = chargement en cours ; null = jamais sauvegardé ; sinon date ISO. */
export function useLastBackup(): string | null | undefined {
  const res = useLiveQuery(async () => ({ row: await db.kv.get(META_LAST_BACKUP) }), []);
  if (!res) return undefined;
  return (res.row?.value as string | undefined) ?? null;
}
