import { useLiveQuery } from 'dexie-react-hooks';
import { db, getKV, setKV } from '../../core/db';
import { daysBetween, today } from '../../core/dates';
import type { Quote } from '../../core/types';
import { BUILTIN_QUOTES } from './data';

export interface AnyQuote {
  id: string;
  text: string;
  film: string;
  year?: number | null;
  who?: string;
  custom: boolean;
}

export interface QuotePrefs {
  favs: string[];
  hidden: string[];
  /** Citation tirée au hasard pour un jour donné. */
  pick: { date: string; id: string } | null;
}
const KEY = 'citations.prefs';
const EMPTY: QuotePrefs = { favs: [], hidden: [], pick: null };

export const getQuotePrefs = async (): Promise<QuotePrefs> => ({ ...EMPTY, ...(await getKV<Partial<QuotePrefs>>(KEY, {})) });
export async function updateQuotePrefs(fn: (p: QuotePrefs) => Partial<QuotePrefs>) {
  const p = await getQuotePrefs();
  await setKV(KEY, { ...p, ...fn(p) });
}

export function mergeQuotes(custom: Quote[], prefs: QuotePrefs): AnyQuote[] {
  return [
    ...BUILTIN_QUOTES.filter((q) => !prefs.hidden.includes(q.id)).map((q) => ({ ...q, custom: false })),
    ...custom.map((q) => ({ id: q.id, text: q.text, film: q.film, year: q.year, who: q.who, custom: true })),
  ];
}

/** Petit générateur pseudo-aléatoire stable (même ordre à chaque ouverture). */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Une citation différente chaque jour : on parcourt la liste dans un ordre mélangé, sans répétition. */
export function quoteOfDay(list: AnyQuote[], prefs: QuotePrefs, date = today()): AnyQuote | null {
  if (!list.length) return null;
  if (prefs.pick?.date === date) {
    const q = list.find((x) => x.id === prefs.pick!.id);
    if (q) return q;
  }
  const ids = list.map((q) => q.id).sort();
  const rnd = seeded(20261206);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const n = daysBetween('2026-01-01', date);
  const id = ids[((n % ids.length) + ids.length) % ids.length];
  return list.find((q) => q.id === id) ?? list[0];
}

/** Tire une autre citation pour aujourd'hui. */
export async function drawAnother(list: AnyQuote[], current: AnyQuote | null) {
  const pool = list.filter((q) => q.id !== current?.id);
  if (!pool.length) return;
  const q = pool[Math.floor(Math.random() * pool.length)];
  await updateQuotePrefs(() => ({ pick: { date: today(), id: q.id } }));
}

export function useQuotes() {
  return useLiveQuery(async () => {
    const [custom, prefs] = await Promise.all([db.quotes.orderBy('createdAt').toArray(), getQuotePrefs()]);
    return { custom, prefs, list: mergeQuotes(custom, prefs) };
  }, []);
}

export const quoteSource = (q: Pick<AnyQuote, 'film' | 'year' | 'who'>) => [q.who, q.film + (q.year ? ` (${q.year})` : '')].filter(Boolean).join(' · ');
