import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, nowIso } from '../../core/db';
import { today } from '../../core/dates';
import { deleteFilesIfUnused } from '../../core/files';
import { normalize } from '../../core/modules';
import type { Media, MediaKind, MediaStatus } from '../../core/types';

export const MEDIA_STATUS: Record<MediaStatus, { label: string; emoji: string }> = {
  a_voir: { label: 'À voir', emoji: '🍿' },
  en_cours: { label: 'En cours', emoji: '▶️' },
  vu: { label: 'Vu', emoji: '✅' },
};
export const STATUS_ORDER: MediaStatus[] = ['a_voir', 'en_cours', 'vu'];
export const KIND_LABEL: Record<MediaKind, string> = { film: 'Film', serie: 'Série' };
export const GENRES = ['Comédie', 'Drame', 'Romance', 'Thriller', 'Policier', 'Horreur', 'Science-fiction', 'Fantastique', 'Animation', 'Aventure', 'Action', 'Documentaire', 'Historique', 'Musical', 'Famille', 'Téléréalité'];

export const useMedia = () => useLiveQuery(() => db.media.orderBy('updatedAt').reverse().toArray(), []);

export function blankMedia(p: Partial<Media> = {}): Media {
  return { id: newId(), kind: 'film', title: '', status: 'a_voir', genres: [], createdAt: nowIso(), updatedAt: nowIso(), ...p };
}

/** Enregistre ; date de visionnage remplie automatiquement quand ça passe à « vu ». */
export async function saveMedia(m: Media, before?: Media): Promise<void> {
  const next: Media = { ...m, title: m.title.trim(), review: m.review?.trim() || undefined, platform: m.platform?.trim() || undefined, updatedAt: nowIso() };
  if (next.status === 'vu' && !next.watchedOn) next.watchedOn = today();
  if (next.kind === 'serie' && next.status === 'en_cours') {
    next.season = next.season || 1;
    next.episode = next.episode || 1;
  }
  await db.media.put(next);
  if (before?.posterId && before.posterId !== next.posterId) await deleteFilesIfUnused([before.posterId]);
}

/** Supprime et renvoie de quoi annuler ; l’affiche est effacée un peu plus tard si on n’annule pas. */
export async function deleteMedia(m: Media): Promise<() => Promise<void>> {
  await db.media.delete(m.id);
  if (m.posterId) {
    const id = m.posterId;
    setTimeout(() => void deleteFilesIfUnused([id]), 7000);
  }
  return async () => void (await db.media.put(m));
}

export async function nextEpisode(m: Media): Promise<void> {
  await db.media.update(m.id, { episode: (m.episode || 0) + 1, season: m.season || 1, status: 'en_cours', updatedAt: nowIso() });
}

export const progressLabel = (m: Media) =>
  m.kind === 'serie' && (m.season || m.episode) ? `S${m.season || 1} · É${m.episode || 1}` : '';

export const stars = (n?: number | null) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');

export function matchesMedia(m: Media, q: string): boolean {
  return normalize([m.title, m.review, m.platform, ...m.genres].filter(Boolean).join(' ')).includes(q);
}

export interface MediaStats {
  year: string;
  films: number;
  series: number;
  avgRating: number | null;
  genres: [string, number][];
  perMonth: number[];
}

export function mediaStats(list: Media[], year = today().slice(0, 4)): MediaStats {
  const seen = list.filter((m) => m.status === 'vu' && m.watchedOn?.startsWith(year));
  const rated = seen.filter((m) => m.rating);
  const g = new Map<string, number>();
  for (const m of seen) for (const x of m.genres) g.set(x, (g.get(x) ?? 0) + 1);
  const perMonth = Array.from({ length: 12 }, () => 0);
  for (const m of seen) perMonth[Number(m.watchedOn!.slice(5, 7)) - 1]++;
  return {
    year,
    films: seen.filter((m) => m.kind === 'film').length,
    series: seen.filter((m) => m.kind === 'serie').length,
    avgRating: rated.length ? Math.round((rated.reduce((s, m) => s + (m.rating ?? 0), 0) / rated.length) * 10) / 10 : null,
    genres: [...g.entries()].sort((a, b) => b[1] - a[1]),
    perMonth,
  };
}
