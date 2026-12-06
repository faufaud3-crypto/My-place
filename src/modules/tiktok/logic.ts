import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, nowIso } from '../../core/db';
import { shift, today } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { TkAccount, TkContent, TkStatus, TkVideoStats } from '../../core/types';

/* ---------------- Catégories, formats, statuts ---------------- */

export const TK_CATEGORIES: { id: string; label: string; emoji: string; needsYear?: boolean }[] = [
  { id: 'dessins_animes', label: 'Dessins animés', emoji: '📺', needsYear: true },
  { id: 'films', label: 'Films', emoji: '🎬' },
  { id: 'series', label: 'Séries', emoji: '📼', needsYear: true },
  { id: 'jouets', label: 'Jouets', emoji: '🧸' },
  { id: 'jeux_video', label: 'Jeux vidéo', emoji: '🎮' },
  { id: 'souvenirs', label: 'Souvenirs d’enfance', emoji: '🍭' },
  { id: 'quiz', label: 'Quiz', emoji: '❓' },
  { id: 'concepts', label: 'Concepts récurrents', emoji: '🔁' },
];

export const catInfo = (id: string) => TK_CATEGORIES.find((c) => c.id === id) ?? { id, label: id || 'Sans catégorie', emoji: '✨' };
export const needsYear = (c: Pick<TkContent, 'category'>) => !!catInfo(c.category).needsYear;
export const yearMissing = (c: Pick<TkContent, 'category' | 'yearFr'>) => needsYear(c) && !c.yearFr;

export const TK_FORMATS = ['Face cam', 'Voix off', 'Montage d’extraits', 'Diaporama', 'Quiz / devinette', 'Tendance son', 'Top / classement', 'Avant / après', 'Storytime'];

export const TK_STATUS: Record<TkStatus, { label: string; color: string; next?: TkStatus }> = {
  idee: { label: 'Idée', color: '#B9A7D6', next: 'a_preparer' },
  a_preparer: { label: 'À préparer', color: '#E8A3C4', next: 'a_monter' },
  a_monter: { label: 'À monter', color: '#E39B3B', next: 'pret' },
  pret: { label: 'Prêt à publier', color: '#3E9C7A', next: 'publie' },
  publie: { label: 'Publié', color: '#5468B8' },
};
export const STATUS_ORDER: TkStatus[] = ['idee', 'a_preparer', 'a_monter', 'pret', 'publie'];

export const ACCOUNT_COLORS = ['#F10393', '#1C1859', '#3E9C7A', '#E39B3B', '#5468B8', '#8A5BB8'];

/* ---------------- Hashtags ---------------- */

/** Les hashtags d'un texte (« #annees2000 », « #DessinsAnimés »). */
export function hashtags(text?: string): string[] {
  return (text ?? '').match(/#[\p{L}\p{N}_]+/gu) ?? [];
}

export const HASHTAG_TARGET = 5;

/** Message doux sur le nombre de hashtags. */
export function hashtagHint(text?: string): { ok: boolean; label: string } {
  const n = hashtags(text).length;
  if (n === HASHTAG_TARGET) return { ok: true, label: '5 hashtags ✓' };
  if (n < HASHTAG_TARGET) return { ok: false, label: `${n} hashtag${n > 1 ? 's' : ''} sur 5 · encore ${HASHTAG_TARGET - n} à ajouter` };
  return { ok: false, label: `${n} hashtags · il en faut 5 exactement, retires-en ${n - HASHTAG_TARGET}` };
}

export const BASE_HASHTAGS = ['#nostalgie', '#annees2000', '#2000s', '#enfance', '#souvenirs', '#dessinsanimes', '#generation2000', '#throwback'];

/** Hashtags déjà utilisés, les plus fréquents d'abord. */
export function usedHashtags(contents: TkContent[]): string[] {
  const count = new Map<string, number>();
  for (const c of contents) for (const h of hashtags(c.description)) count.set(h.toLowerCase(), (count.get(h.toLowerCase()) ?? 0) + 1);
  const used = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  return [...new Set([...used, ...BASE_HASHTAGS])];
}

/* ---------------- Données ---------------- */

export function useAccounts(): TkAccount[] {
  return useLiveQuery(() => db.tkAccounts.orderBy('order').toArray(), []) ?? [];
}

export function useContents(): TkContent[] | undefined {
  return useLiveQuery(() => db.tkContents.toArray(), []);
}

export function blankContent(partial: Partial<TkContent> = {}): TkContent {
  const now = nowIso();
  return { id: newId(), title: '', category: 'dessins_animes', accountIds: [], status: 'idee', stats: [], date: null, createdAt: now, updatedAt: now, ...partial };
}

export function blankStats(partial: Partial<TkVideoStats> = {}): TkVideoStats {
  return { id: newId(), date: today(), ...partial };
}

export async function saveContent(c: TkContent): Promise<void> {
  const next = { ...c, title: c.title.trim(), updatedAt: nowIso() };
  if (next.status === 'publie' && !next.publishedAt) next.publishedAt = next.date ?? today();
  await db.tkContents.put(next);
}

/** Passe au statut suivant. Renvoie une annulation. */
export async function advance(c: TkContent): Promise<() => Promise<void>> {
  const next = TK_STATUS[c.status].next;
  if (!next) return async () => {};
  const patch: Partial<TkContent> = { status: next, updatedAt: nowIso() };
  if (next === 'publie' && !c.publishedAt) patch.publishedAt = today();
  await db.tkContents.update(c.id, patch);
  return async () => void (await db.tkContents.put(c));
}

/** Dernières statistiques connues d'une vidéo. */
export function latest(c: TkContent): TkVideoStats | undefined {
  return [...c.stats].sort((a, b) => b.date.localeCompare(a.date))[0];
}

const dec = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
export const fmtNum = (n?: number | null) =>
  n == null ? '—' : n >= 1_000_000 ? `${dec(n / 1_000_000)} M` : n >= 100_000 ? `${Math.round(n / 1000)} k` : n >= 1000 ? `${dec(n / 1000)} k` : String(Math.round(n * 10) / 10).replace('.', ',');
/** « 12,3 % » */
export const fmtPct = (n?: number | null) => (n == null ? '—' : `${dec(n)} %`);

/** Taux d'engagement = (likes + commentaires + partages + enregistrements) / vues. */
export function engagement(s?: TkVideoStats): number | null {
  if (!s?.views) return null;
  const e = (s.likes ?? 0) + (s.comments ?? 0) + (s.shares ?? 0) + (s.saves ?? 0);
  return Math.round((e / s.views) * 1000) / 10;
}

/** Lit « 12k », « 1,2 M », « 3 400 », « 45 % », « 0:12 ». */
export function parseNum(v: string): number | null {
  const t = v.trim().toLowerCase().replace(/\s|’|'/g, '').replace(',', '.').replace('%', '');
  if (!t) return null;
  const mmss = t.match(/^(\d+):(\d{1,2})$/);
  if (mmss) return +mmss[1] * 60 + +mmss[2];
  const m = t.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!m) return null;
  return Math.round(parseFloat(m[1]) * (m[2] === 'k' ? 1000 : m[2] === 'm' ? 1_000_000 : 1) * 10) / 10;
}

export const fmtWatch = (s?: number | null) => (s == null ? '—' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}`);

/* ---------------- Statistiques ---------------- */

export type Period = '30j' | '3m' | 'an' | 'tout';
export const PERIODS: { id: Period; label: string }[] = [
  { id: '30j', label: '30 jours' },
  { id: '3m', label: '3 mois' },
  { id: 'an', label: '12 mois' },
  { id: 'tout', label: 'Tout' },
];
export const periodStart = (p: Period, t0 = today()) => (p === '30j' ? shift(t0, -30) : p === '3m' ? shift(t0, -91) : p === 'an' ? shift(t0, -365) : '0000-00-00');

export function published(contents: TkContent[], p: Period, accountId: string | null): TkContent[] {
  const from = periodStart(p);
  return contents.filter((c) => c.status === 'publie' && (c.publishedAt ?? '') >= from && (!accountId || c.accountIds.includes(accountId)));
}

export function summarize(list: TkContent[]) {
  const s = list.map(latest);
  const sum = (k: keyof TkVideoStats) => s.reduce((n, x) => n + (Number(x?.[k]) || 0), 0);
  const withCompletion = s.filter((x) => x?.completion != null);
  const withWatch = s.filter((x) => x?.avgWatch != null);
  return {
    videos: list.length,
    views: sum('views'),
    likes: sum('likes'),
    comments: sum('comments'),
    shares: sum('shares'),
    saves: sum('saves'),
    completion: withCompletion.length ? Math.round(withCompletion.reduce((n, x) => n + x!.completion!, 0) / withCompletion.length) : null,
    avgWatch: withWatch.length ? Math.round(withWatch.reduce((n, x) => n + x!.avgWatch!, 0) / withWatch.length) : null,
  };
}

export function search(contents: TkContent[], q: string): TkContent[] {
  const n = normalize(q);
  return contents.filter((c) => normalize([c.title, c.subject ?? '', c.concept ?? '', c.description ?? '', c.script ?? '', catInfo(c.category).label].join(' ')).includes(n));
}
