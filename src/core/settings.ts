import { useLiveQuery } from 'dexie-react-hooks';
import { db, getKV, setKV } from './db';

export type ThemeId = string;
export type ColorMode = 'clair' | 'sombre' | 'auto';
export type UiStyle = 'decoratif' | 'minimaliste';

export interface Wallpaper {
  kind: 'aucun' | 'degrade' | 'motif' | 'photo';
  /** Identifiant du dégradé / motif, ou du fichier photo. */
  value: string;
  /** Intensité de 0.15 à 1. */
  intensity: number;
}

/** Un sticker posé sur l'accueil (position en % de la largeur et en px depuis le haut). */
export interface Sticker {
  id: string;
  kind: 'emoji' | 'image';
  /** L'emoji, ou l'identifiant du fichier image. */
  value: string;
  x: number;
  y: number;
  size: number;
  rotate: number;
}

export interface AppSettings {
  theme: ThemeId;
  mode: ColorMode;
  style: UiStyle;
  /** Couleurs personnelles (null = celles du thème). */
  primary: string | null;
  accent: string | null;
  fontTitle: string;
  fontBody: string;
  wallpaper: Wallpaper;
  stickers: Sticker[];
  /** Emoji choisi pour un module (sinon son icône d'origine). */
  icons: Record<string, string>;
  /** Modules affichés dans la barre du bas (entre « Aujourd'hui » et « Menu »). */
  nav: string[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'jacarta',
  mode: 'clair',
  style: 'decoratif',
  primary: null,
  accent: null,
  fontTitle: 'systeme',
  fontBody: 'systeme',
  wallpaper: { kind: 'aucun', value: '', intensity: 0.6 },
  stickers: [],
  icons: {},
  nav: ['calendrier', 'projets'],
};

const KEY = 'settings';

export function useSettings(): AppSettings {
  const s = useLiveQuery(() => db.kv.get(KEY), []);
  return { ...DEFAULT_SETTINGS, ...((s?.value as Partial<AppSettings>) ?? {}) };
}

/** undefined tant que les réglages ne sont pas chargés. */
export function useSettingsLoaded(): AppSettings | undefined {
  const s = useLiveQuery(async () => ({ row: await db.kv.get(KEY) }), []);
  if (!s) return undefined;
  return { ...DEFAULT_SETTINGS, ...((s.row?.value as Partial<AppSettings>) ?? {}) };
}

export async function getSettings(): Promise<AppSettings> {
  return { ...DEFAULT_SETTINGS, ...(await getKV<Partial<AppSettings>>(KEY, {})) };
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
