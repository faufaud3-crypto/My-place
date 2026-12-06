import { useLiveQuery } from 'dexie-react-hooks';
import { db, getKV, newId, nowIso, setKV } from '../../core/db';
import { daysBetween, jourCourt, shift, today } from '../../core/dates';
import type { CycleDay, Period } from '../../core/types';

/* Prévisions = estimations à partir de la moyenne des derniers cycles.
 * Ce n'est ni un outil médical, ni un moyen de contraception. */

export const DISCLAIMER = 'Ce sont des estimations, basées sur la moyenne de tes derniers cycles : ce n’est ni un outil médical, ni un moyen de contraception.';

export const FLOW = ['Aucun', 'Léger', 'Moyen', 'Abondant'];
export const PAIN = ['Aucune', 'Légère', 'Moyenne', 'Forte'];
export const MOODS = ['😊', '🥰', '😌', '😐', '😴', '😢', '😠', '😰'];
export const SYMPTOMS = ['Crampes', 'Maux de tête', 'Ballonnements', 'Fatigue', 'Seins sensibles', 'Mal de dos', 'Acné', 'Envies sucrées', 'Nausées', 'Insomnie', 'Pertes', 'Irritabilité'];

export interface CyclePrefs {
  defaultCycle: number;
  defaultPeriod: number;
  /** Afficher les règles et prévisions dans le calendrier des tâches. */
  showInCalendar: boolean;
  customSymptoms: string[];
}
const KEY = 'cycle.prefs';
export const DEFAULT_PREFS: CyclePrefs = { defaultCycle: 28, defaultPeriod: 5, showInCalendar: false, customSymptoms: [] };
export const getCyclePrefs = async () => ({ ...DEFAULT_PREFS, ...(await getKV<Partial<CyclePrefs>>(KEY, {})) });
export const setCyclePrefs = (p: CyclePrefs) => setKV(KEY, p);

export interface CycleData {
  periods: Period[];
  days: CycleDay[];
  prefs: CyclePrefs;
}
export function useCycle(): CycleData | undefined {
  return useLiveQuery(async () => ({
    periods: await db.periods.orderBy('start').toArray(),
    days: await db.cycleDays.toArray(),
    prefs: await getCyclePrefs(),
  }), []);
}

/** Dernier jour des règles (si pas encore finies : aujourd'hui, au plus 10 jours). */
export function periodEnd(p: Period, ref = today()): string {
  if (p.end) return p.end;
  const max = shift(p.start, 9);
  return ref < p.start ? p.start : ref > max ? max : ref;
}
export const isOngoing = (p: Period | undefined, ref = today()) => !!p && !p.end && p.start <= ref && daysBetween(p.start, ref) <= 9;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export interface CycleStats {
  lengths: number[];
  avgCycle: number | null;
  avgPeriod: number | null;
  /** Écart-type des durées de cycle. */
  spread: number | null;
  regularity: string | null;
}

export function cycleStats(periods: Period[]): CycleStats {
  const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start));
  const lengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const l = daysBetween(sorted[i - 1].start, sorted[i].start);
    if (l >= 15 && l <= 60) lengths.push(l);
  }
  const recent = lengths.slice(-6);
  const durations = sorted.filter((p) => p.end).map((p) => daysBetween(p.start, p.end!) + 1).filter((d) => d >= 1 && d <= 10).slice(-6);
  const avgCycle = recent.length ? Math.round(mean(recent)) : null;
  const avgPeriod = durations.length ? Math.round(mean(durations)) : null;
  let spread: number | null = null;
  let regularity: string | null = null;
  if (recent.length >= 3) {
    const m = mean(recent);
    spread = Math.round(Math.sqrt(mean(recent.map((x) => (x - m) ** 2))) * 10) / 10;
    regularity = spread <= 2 ? 'Très régulier' : spread <= 4 ? 'Régulier' : 'Variable';
  }
  return { lengths, avgCycle, avgPeriod, spread, regularity };
}

export interface Prediction {
  lastStart: string;
  cycleLen: number;
  periodLen: number;
  /** Jour du cycle aujourd'hui (1 = premier jour des règles). */
  dayOfCycle: number;
  nextStart: string;
  /** Jours avant les prochaines règles (négatif = en retard sur l'estimation). */
  inDays: number;
  ovulation: string;
  fertileFrom: string;
  fertileTo: string;
  estimatedFromDefault: boolean;
}

export function predict(data: CycleData, ref = today()): Prediction | null {
  const sorted = [...data.periods].sort((a, b) => a.start.localeCompare(b.start)).filter((p) => p.start <= ref);
  const last = sorted[sorted.length - 1];
  if (!last) return null;
  const st = cycleStats(data.periods);
  const cycleLen = st.avgCycle ?? data.prefs.defaultCycle;
  const periodLen = st.avgPeriod ?? data.prefs.defaultPeriod;
  let nextStart = shift(last.start, cycleLen);
  // Si les règles n'ont pas été notées depuis longtemps, on avance d'un cycle.
  while (daysBetween(nextStart, ref) > 7) nextStart = shift(nextStart, cycleLen);
  const ovulation = shift(nextStart, -14);
  const curOvu = shift(last.start, cycleLen - 14);
  const useCur = ref <= shift(curOvu, 1);
  const o = useCur ? curOvu : ovulation;
  return {
    lastStart: last.start,
    cycleLen,
    periodLen,
    dayOfCycle: daysBetween(last.start, ref) + 1,
    nextStart,
    inDays: daysBetween(ref, nextStart),
    ovulation: o,
    fertileFrom: shift(o, -5),
    fertileTo: shift(o, 1),
    estimatedFromDefault: st.avgCycle == null,
  };
}

export type DayMark = 'regles' | 'prevu' | 'fertile' | 'ovulation' | null;

/** Ce qu'on affiche sur un jour du calendrier. */
export function markOf(day: string, data: CycleData, ref = today()): DayMark {
  for (const p of data.periods) if (day >= p.start && day <= periodEnd(p, ref)) return 'regles';
  const pr = predict(data, ref);
  if (!pr) return null;
  // Prévisions : du dernier cycle jusqu'à 3 cycles plus loin.
  const starts = [pr.lastStart];
  for (let s = pr.nextStart, i = 0; i < 4; i++, s = shift(s, pr.cycleLen)) starts.push(s);
  for (const s of starts.slice(1)) if (day >= s && day <= shift(s, pr.periodLen - 1) && day >= ref) return 'prevu';
  for (let i = 0; i < starts.length; i++) {
    const next = starts[i + 1] ?? shift(starts[i], pr.cycleLen);
    const ovu = shift(next, -14);
    if (day === ovu) return 'ovulation';
    if (day >= shift(ovu, -5) && day <= shift(ovu, 1)) return 'fertile';
  }
  return null;
}

/* ---------------- Modifications ---------------- */

/** Marque ou retire un jour de règles en gardant des périodes cohérentes. */
export async function setPeriodDay(date: string, on: boolean, ref = today()): Promise<void> {
  const periods = await db.periods.orderBy('start').toArray();
  const inside = periods.find((p) => date >= p.start && date <= periodEnd(p, ref));
  if (on) {
    if (inside) return;
    const before = periods.find((p) => periodEnd(p, ref) === shift(date, -1) || (!p.end && p.start < date && daysBetween(p.start, date) <= 9));
    if (before) {
      await db.periods.update(before.id, { end: date });
      return;
    }
    const after = periods.find((p) => p.start === shift(date, 1));
    if (after) {
      await db.periods.update(after.id, { start: date });
      return;
    }
    await db.periods.add({ id: newId(), start: date, end: date < ref ? date : null, createdAt: nowIso() });
    return;
  }
  if (!inside) return;
  const end = periodEnd(inside, ref);
  if (inside.start === date && end === date) await db.periods.delete(inside.id);
  else if (inside.start === date) await db.periods.update(inside.id, { start: shift(date, 1) });
  else await db.periods.update(inside.id, { end: shift(date, -1) });
}

export async function startPeriod(date = today()): Promise<void> {
  await setPeriodDay(date, true);
}

export async function endPeriod(date = today()): Promise<void> {
  const periods = await db.periods.orderBy('start').toArray();
  const p = [...periods].reverse().find((x) => x.start <= date && !x.end);
  if (p) await db.periods.update(p.id, { end: date });
}

export function blankDay(date: string): CycleDay {
  return { date, symptoms: [] };
}

/** « Règles prévues dans 5 jours » — doux, sans alarme. */
export function nextLabel(pr: Prediction, ongoing: boolean): string {
  if (ongoing) return `Règles en cours · jour ${pr.dayOfCycle}`;
  if (pr.inDays > 1) return `Règles prévues dans ${pr.inDays} jours`;
  if (pr.inDays === 1) return 'Règles prévues demain';
  if (pr.inDays === 0) return 'Règles prévues aujourd’hui';
  return `Règles prévues vers le ${jourCourt(pr.nextStart)}`;
}
