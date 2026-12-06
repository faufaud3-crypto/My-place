import { useLiveQuery } from 'dexie-react-hooks';
import { getISODay } from 'date-fns';
import { db, getKV, newId, nowIso, setKV } from '../../core/db';
import { daysBetween, parse, shift, today, weekStart } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { SpExercise, SpMode, SpProgram, SpSession, SpSessionItem, SpSet, SpWorkout, SpWorkoutItem } from '../../core/types';

/* ---------------- Zones, matériel ---------------- */

export const MUSCLES: { id: string; label: string; emoji: string }[] = [
  { id: 'jambes', label: 'Jambes', emoji: '🦵' },
  { id: 'fessiers', label: 'Fessiers', emoji: '🍑' },
  { id: 'dos', label: 'Dos', emoji: '🌿' },
  { id: 'pectoraux', label: 'Pectoraux', emoji: '💗' },
  { id: 'epaules', label: 'Épaules', emoji: '🌸' },
  { id: 'bras', label: 'Bras', emoji: '💪' },
  { id: 'abdos', label: 'Abdos & gainage', emoji: '🔥' },
  { id: 'cardio', label: 'Cardio', emoji: '🏃‍♀️' },
  { id: 'corps_entier', label: 'Corps entier', emoji: '⭐' },
  { id: 'mobilite', label: 'Mobilité & étirements', emoji: '🧘‍♀️' },
];
export const muscleInfo = (id: string) => MUSCLES.find((m) => m.id === id) ?? { id, label: id || 'Autre', emoji: '✨' };

/** Zones proches, pour trouver un exercice de remplacement. */
const RELATED: Record<string, string[]> = {
  jambes: ['fessiers'], fessiers: ['jambes'], pectoraux: ['bras', 'epaules'], epaules: ['pectoraux', 'bras'], bras: ['pectoraux', 'epaules'],
  dos: ['bras'], abdos: ['corps_entier'], cardio: ['corps_entier'], corps_entier: ['cardio'], mobilite: [],
};

export const EQUIPMENT: { id: string; label: string }[] = [
  { id: 'tapis', label: 'Tapis' },
  { id: 'halteres', label: 'Haltères' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'elastique', label: 'Élastique' },
  { id: 'chaise', label: 'Chaise / marche' },
  { id: 'banc', label: 'Banc' },
  { id: 'barre', label: 'Barre' },
  { id: 'barre_traction', label: 'Barre de traction' },
  { id: 'corde', label: 'Corde à sauter' },
  { id: 'swissball', label: 'Swiss ball' },
  { id: 'machines', label: 'Machines (salle)' },
];
export const equipLabel = (id: string) => EQUIPMENT.find((e) => e.id === id)?.label ?? id;
export const equipText = (ids: string[]) => (ids.length ? ids.map(equipLabel).join(', ') : 'Poids du corps');

export interface SportPrefs {
  /** Le matériel que j'ai sous la main d'habitude. */
  equipment: string[];
  restDefault: number;
  /** Petit son à la fin du minuteur de repos. */
  sound: boolean;
}
const PREFS_KEY = 'sport.prefs';
export const DEFAULT_PREFS: SportPrefs = { equipment: ['tapis'], restDefault: 60, sound: true };
export const getSportPrefs = async () => ({ ...DEFAULT_PREFS, ...(await getKV<Partial<SportPrefs>>(PREFS_KEY, {})) });
export const setSportPrefs = (p: SportPrefs) => setKV(PREFS_KEY, p);
export function useSportPrefs(): SportPrefs {
  const v = useLiveQuery(() => db.kv.get(PREFS_KEY), []);
  return { ...DEFAULT_PREFS, ...((v?.value as Partial<SportPrefs>) ?? {}) };
}

export const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const WEEKDAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const PROGRAM_COLORS = ['#D183A9', '#8A5BB8', '#3E9C7A', '#5468B8', '#E39B3B', '#C25B7A'];
export const FEELINGS: { v: number; emoji: string; label: string }[] = [
  { v: 1, emoji: '😮‍💨', label: 'Difficile' },
  { v: 2, emoji: '😌', label: 'Correct' },
  { v: 3, emoji: '🙂', label: 'Bien' },
  { v: 4, emoji: '😊', label: 'Très bien' },
  { v: 5, emoji: '🤩', label: 'Au top' },
];
export const feelingOf = (v?: number | null) => FEELINGS.find((f) => f.v === v);

/* ---------------- Données ---------------- */

export const useExercises = () => useLiveQuery(() => db.spExercises.toArray().then((l) => l.sort((a, b) => a.name.localeCompare(b.name, 'fr'))), []);
export const useWorkouts = () => useLiveQuery(() => db.spWorkouts.toArray().then((l) => l.sort((a, b) => a.name.localeCompare(b.name, 'fr'))), []);
export const usePrograms = () => useLiveQuery(() => db.spPrograms.orderBy('order').toArray(), []);
export const useSessions = () => useLiveQuery(() => db.spSessions.orderBy('date').toArray(), []);

export function blankExercise(p: Partial<SpExercise> = {}): SpExercise {
  return { id: newId(), name: '', muscle: 'jambes', equipment: [], mode: 'reps', fileIds: [], createdAt: nowIso(), updatedAt: nowIso(), ...p };
}
export function blankItem(ex: Pick<SpExercise, 'id' | 'mode'>, rest = 60, p: Partial<SpWorkoutItem> = {}): SpWorkoutItem {
  return { id: newId(), exerciseId: ex.id, sets: 3, reps: ex.mode === 'reps' ? 12 : null, duration: ex.mode === 'time' ? 30 : null, weight: null, rest, ...p };
}
export function blankWorkout(p: Partial<SpWorkout> = {}): SpWorkout {
  return { id: newId(), name: '', emoji: '💪', items: [], createdAt: nowIso(), updatedAt: nowIso(), ...p };
}
export function blankProgram(p: Partial<SpProgram> = {}): SpProgram {
  return { id: newId(), name: '', color: PROGRAM_COLORS[0], workoutIds: [], days: [], active: true, order: 0, createdAt: nowIso(), updatedAt: nowIso(), ...p };
}

/** Trouve un exercice par son nom (sans accents ni majuscules). */
export function findExercise(list: SpExercise[], name: string): SpExercise | undefined {
  const n = normalize(name).trim();
  return list.find((e) => normalize(e.name) === n) ?? list.find((e) => normalize(e.name).replace(/s\b/g, '') === n.replace(/s\b/g, ''));
}

/** Supprime un exercice et le retire des séances. Renvoie une fonction d'annulation. */
export async function deleteExercise(ex: SpExercise): Promise<() => Promise<void>> {
  const used = (await db.spWorkouts.toArray()).filter((w) => w.items.some((i) => i.exerciseId === ex.id));
  await db.transaction('rw', db.spExercises, db.spWorkouts, async () => {
    await db.spExercises.delete(ex.id);
    for (const w of used) await db.spWorkouts.put({ ...w, items: w.items.filter((i) => i.exerciseId !== ex.id) });
  });
  return async () => {
    await db.spExercises.put(ex);
    await db.spWorkouts.bulkPut(used);
  };
}

/** Supprime une séance modèle (et la retire des programmes). */
export async function deleteWorkout(w: SpWorkout): Promise<() => Promise<void>> {
  const progs = (await db.spPrograms.toArray()).filter((p) => p.workoutIds.includes(w.id));
  await db.transaction('rw', db.spWorkouts, db.spPrograms, async () => {
    await db.spWorkouts.delete(w.id);
    for (const p of progs) await db.spPrograms.put({ ...p, workoutIds: p.workoutIds.filter((x) => x !== w.id) });
  });
  return async () => {
    await db.spWorkouts.put(w);
    await db.spPrograms.bulkPut(progs);
  };
}

/* ---------------- Durée estimée ---------------- */

/** Secondes par répétition et temps pour passer d'un exercice à l'autre. */
const REP_SEC = 3;
const TRANSITION = 40;

export function itemSeconds(i: Pick<SpWorkoutItem, 'sets' | 'reps' | 'duration' | 'rest'>, mode: SpMode): number {
  const sets = Math.max(1, i.sets || 1);
  const work = mode === 'time' ? (i.duration ?? 30) : (i.reps ?? 10) * REP_SEC;
  return sets * work + (sets - 1) * (i.rest || 0) + TRANSITION;
}

export function workoutSeconds(items: SpWorkoutItem[], exercises: SpExercise[]): number {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return items.reduce((n, i) => n + itemSeconds(i, byId.get(i.exerciseId)?.mode ?? 'reps'), 0);
}

/** « ≈ 35 min » (arrondi doux à 5 minutes au-delà de 10 minutes). */
export function minutesLabel(sec: number): string {
  const m = sec / 60;
  if (m < 1) return '≈ 1 min';
  const r = m > 10 ? Math.round(m / 5) * 5 : Math.round(m);
  return `≈ ${r} min`;
}

/** Matériel nécessaire pour une liste d'exercices. */
export function equipmentOf(items: { exerciseId: string }[], exercises: SpExercise[]): string[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return [...new Set(items.flatMap((i) => byId.get(i.exerciseId)?.equipment ?? []))];
}

/* ---------------- Adapter une séance ---------------- */

export interface Adaptation {
  items: SpWorkoutItem[];
  changes: string[];
  seconds: number;
}

/**
 * Adapte une séance au matériel disponible et au temps dont je dispose.
 * 1. Un exercice qui demande du matériel absent est remplacé par un exercice
 *    de la même zone (ou d'une zone proche) faisable avec ce que j'ai.
 * 2. Si la séance est trop longue : repos raccourcis, puis une série en
 *    moins (jamais sous 2), puis les derniers exercices sont retirés.
 */
export function adaptWorkout(items: SpWorkoutItem[], exercises: SpExercise[], opts: { equipment: string[] | null; minutes: number | null }): Adaptation {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const changes: string[] = [];
  let out: SpWorkoutItem[] = items.map((i) => ({ ...i }));

  if (opts.equipment) {
    const have = new Set(opts.equipment);
    const ok = (e: SpExercise) => e.equipment.every((x) => have.has(x));
    const result: SpWorkoutItem[] = [];
    for (const it of out) {
      const ex = byId.get(it.exerciseId);
      if (!ex || ok(ex)) {
        result.push(it);
        continue;
      }
      const used = new Set([...result, ...out].map((x) => x.exerciseId));
      const missing = ex.equipment.filter((x) => !have.has(x)).map(equipLabel).join(', ').toLowerCase();
      const pick = (muscles: string[]) =>
        exercises
          .filter((e) => muscles.includes(e.muscle) && ok(e) && !used.has(e.id))
          .sort((a, b) => Number(b.mode === ex.mode) - Number(a.mode === ex.mode) || Number(!!b.favorite) - Number(!!a.favorite) || b.equipment.length - a.equipment.length)[0];
      const alt = pick([ex.muscle]) ?? pick(RELATED[ex.muscle] ?? []);
      if (!alt) {
        changes.push(`${ex.name} retiré (pas de ${missing}, et pas d’exercice de remplacement)`);
        continue;
      }
      changes.push(`${ex.name} → ${alt.name} (pas de ${missing})`);
      result.push({
        ...it,
        exerciseId: alt.id,
        weight: null,
        reps: alt.mode === 'reps' ? (ex.mode === 'reps' ? it.reps : 12) : null,
        duration: alt.mode === 'time' ? (ex.mode === 'time' ? it.duration : 30) : null,
      });
    }
    out = result;
  }

  const secs = () => workoutSeconds(out, exercises);
  if (opts.minutes && opts.minutes > 0) {
    const target = opts.minutes * 60;
    if (secs() > target && out.some((i) => i.rest > 45)) {
      out = out.map((i) => ({ ...i, rest: Math.min(i.rest, 45) }));
      changes.push('Repos raccourcis à 45 s maximum');
    }
    const fewer: string[] = [];
    while (secs() > target) {
      const cand = [...out].reverse().find((i) => i.sets > 2 && i.sets === Math.max(...out.map((x) => x.sets)));
      if (!cand) break;
      cand.sets -= 1;
      const name = byId.get(cand.exerciseId)?.name ?? '';
      if (!fewer.includes(name)) fewer.push(name);
    }
    if (fewer.length) changes.push(`Une série en moins : ${fewer.join(', ')}`);
    const removed: string[] = [];
    while (secs() > target && out.length > 1) removed.unshift(byId.get(out.pop()!.exerciseId)?.name ?? '');
    if (removed.length) changes.push(`Gardé pour une prochaine fois : ${removed.join(', ')}`);
    if (secs() > target) changes.push(`La séance reste un peu plus longue que prévu (${minutesLabel(secs())})`);
  }
  return { items: out, changes, seconds: secs() };
}

/* ---------------- Programmes : quelle séance, quel jour ---------------- */

/** Séances prévues un jour donné par les programmes actifs (rotation des séances). */
export function plannedOn(day: string, programs: SpProgram[], workouts: SpWorkout[]): { program: SpProgram; workout: SpWorkout }[] {
  const out: { program: SpProgram; workout: SpWorkout }[] = [];
  const wd = getISODay(parse(day));
  for (const p of programs) {
    if (!p.active || !p.days.includes(wd) || !p.workoutIds.length) continue;
    const start = weekStart(p.createdAt.slice(0, 10));
    // Nombre de jours d'entraînement entre le début du programme et ce jour-là.
    let n = 0;
    const span = daysBetween(start, day);
    if (span < 0) continue;
    const perWeek = p.days.length;
    n = Math.floor(span / 7) * perWeek + p.days.filter((d) => d < wd).length;
    const ids = p.workoutIds.filter((id) => workouts.some((w) => w.id === id));
    if (!ids.length) continue;
    const w = workouts.find((x) => x.id === ids[n % ids.length]);
    if (w) out.push({ program: p, workout: w });
  }
  return out;
}

/* ---------------- Séances faites ---------------- */

/** Dernières valeurs utilisées pour un exercice (pour préremplir les charges). */
export function lastSetsOf(exerciseId: string, sessions: SpSession[]): SpSet[] | null {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    if (s.status !== 'faite') continue;
    const it = s.items.find((x) => x.exerciseId === exerciseId && x.sets.some((y) => y.done));
    if (it) return it.sets.filter((y) => y.done);
  }
  return null;
}

export function sessionItemFrom(it: SpWorkoutItem, ex: SpExercise | undefined, history: SpSession[]): SpSessionItem {
  const last = lastSetsOf(it.exerciseId, history);
  const lastWeight = last?.map((s) => s.weight).filter((w): w is number => w != null && w > 0).pop() ?? null;
  return {
    id: newId(),
    exerciseId: it.exerciseId,
    name: ex?.name ?? 'Exercice',
    mode: ex?.mode ?? 'reps',
    rest: it.rest,
    note: it.note,
    sets: Array.from({ length: Math.max(1, it.sets) }, () => ({ reps: it.reps ?? null, duration: it.duration ?? null, weight: it.weight ?? lastWeight, done: false })),
  };
}

/** Démarre une séance (en cours) à partir d'une liste d'exercices. */
export async function startSession(p: { name: string; items: SpWorkoutItem[]; workoutId?: string | null; programId?: string | null; adapted?: string }): Promise<SpSession> {
  const [exercises, history] = await Promise.all([db.spExercises.toArray(), db.spSessions.orderBy('date').toArray()]);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const s: SpSession = {
    id: newId(),
    date: today(),
    status: 'en_cours',
    name: p.name,
    workoutId: p.workoutId ?? null,
    programId: p.programId ?? null,
    startedAt: nowIso(),
    items: p.items.map((i) => sessionItemFrom(i, byId.get(i.exerciseId), history)),
    adapted: p.adapted,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  // Une seule séance en cours à la fois : l'ancienne est rangée dans l'historique.
  const running = await db.spSessions.where('status').equals('en_cours').toArray();
  for (const r of running) await finishSession(r, {});
  await db.spSessions.add(s);
  return s;
}

export const doneSets = (s: SpSession) => s.items.reduce((n, i) => n + i.sets.filter((x) => x.done).length, 0);

export function elapsedMin(s: SpSession, now = Date.now()): number {
  if (!s.startedAt) return 0;
  return Math.max(1, Math.round((now - new Date(s.startedAt).getTime()) / 60000));
}

/** Termine une séance. Renvoie les nouveaux records. */
export async function finishSession(s: SpSession, p: { durationMin?: number | null; feeling?: number | null; note?: string }): Promise<string[]> {
  const history = (await db.spSessions.orderBy('date').toArray()).filter((x) => x.status === 'faite' && x.id !== s.id);
  const records = newRecords(s, history);
  await db.spSessions.put({
    ...s,
    status: 'faite',
    endedAt: s.endedAt ?? nowIso(),
    durationMin: p.durationMin ?? s.durationMin ?? Math.min(elapsedMin(s), 240),
    feeling: p.feeling ?? s.feeling ?? null,
    note: p.note ?? s.note,
    updatedAt: nowIso(),
  });
  return records;
}

/* ---------------- Progression ---------------- */

export interface Best {
  weight: number | null;
  reps: number | null;
  duration: number | null;
  /** Volume d'une séance : répétitions × charge. */
  volume: number | null;
}

export function bestOf(items: SpSessionItem[]): Best {
  const sets = items.flatMap((i) => i.sets.filter((s) => s.done));
  const max = (xs: (number | null | undefined)[]) => {
    const v = xs.filter((x): x is number => x != null && x > 0);
    return v.length ? Math.max(...v) : null;
  };
  const vol = sets.reduce((n, s) => n + (s.reps ?? 0) * (s.weight ?? 0), 0);
  return { weight: max(sets.map((s) => s.weight)), reps: max(sets.map((s) => s.reps)), duration: max(sets.map((s) => s.duration)), volume: vol || null };
}

export type ProgressMetric = 'weight' | 'reps' | 'duration' | 'volume';
export const METRIC_LABEL: Record<ProgressMetric, string> = { weight: 'Charge max', reps: 'Répétitions max', duration: 'Durée max', volume: 'Volume (rép. × kg)' };

/** Points de progression d'un exercice, séance après séance. */
export function progressOf(exerciseId: string, sessions: SpSession[]): { d: string; best: Best }[] {
  return sessions
    .filter((s) => s.status === 'faite')
    .map((s) => ({ d: s.date, items: s.items.filter((i) => i.exerciseId === exerciseId && i.sets.some((x) => x.done)) }))
    .filter((x) => x.items.length)
    .map((x) => ({ d: x.d, best: bestOf(x.items) }));
}

/** La mesure la plus parlante pour un exercice. */
export function mainMetric(points: { best: Best }[], mode: SpMode): ProgressMetric {
  if (points.some((p) => p.best.weight)) return 'weight';
  return mode === 'time' ? 'duration' : 'reps';
}

export function fmtMetric(v: number | null | undefined, m: ProgressMetric): string {
  if (v == null) return '—';
  if (m === 'weight') return `${fmtKg(v)} kg`;
  if (m === 'duration') return fmtSec(v);
  if (m === 'volume') return `${Math.round(v).toLocaleString('de-CH')} kg`;
  return `${v} rép.`;
}

/** Records battus pendant cette séance (par rapport à avant). */
export function newRecords(s: SpSession, history: SpSession[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const it of s.items) {
    if (seen.has(it.exerciseId)) continue;
    seen.add(it.exerciseId);
    const now = bestOf(s.items.filter((x) => x.exerciseId === it.exerciseId));
    const before = progressOf(it.exerciseId, history);
    if (!before.length) continue;
    const prev = (k: keyof Best) => Math.max(0, ...before.map((p) => p.best[k] ?? 0));
    if (now.weight && now.weight > prev('weight') && prev('weight') > 0) out.push(`${it.name} : ${fmtKg(now.weight)} kg`);
    else if (!now.weight && it.mode === 'reps' && now.reps && now.reps > prev('reps') && prev('reps') > 0) out.push(`${it.name} : ${now.reps} répétitions`);
    else if (it.mode === 'time' && now.duration && now.duration > prev('duration') && prev('duration') > 0) out.push(`${it.name} : ${fmtSec(now.duration)}`);
  }
  return out;
}

/* ---------------- Formats ---------------- */

export const fmtKg = (n: number) => (Math.round(n * 100) / 100).toString().replace('.', ',');
export function fmtSec(s: number | null | undefined): string {
  if (s == null) return '—';
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${String(r).padStart(2, '0')}` : `${m} min`;
}
/** « 1:05 » pour un minuteur. */
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.floor(s)) % 60).padStart(2, '0')}`;

/** Lit « 12,5 », « 12.5 kg », « 1:30 » (minutes:secondes), « 90 s », « 2 min ». */
export function parseNumber(v: string): number | null {
  const s = v.trim().toLowerCase().replace(',', '.');
  if (!s) return null;
  const m = s.match(/^(\d+):(\d{1,2})$/);
  if (m) return +m[1] * 60 + +m[2];
  const min = s.match(/^([\d.]+)\s*min/);
  if (min) return Math.round(parseFloat(min[1]) * 60);
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

export function setLabel(s: SpSet, mode: SpMode): string {
  const main = mode === 'time' ? fmtSec(s.duration) : `${s.reps ?? '—'}`;
  return s.weight ? `${main} × ${fmtKg(s.weight)} kg` : main;
}

/** Résumé court d'un exercice prévu : « 3 × 12 · 8 kg · repos 60 s ». */
export function itemLabel(i: SpWorkoutItem, mode: SpMode): string {
  const main = mode === 'time' ? `${i.sets} × ${fmtSec(i.duration ?? 30)}` : `${i.sets} × ${i.reps ?? '—'}`;
  return [main, i.weight ? `${fmtKg(i.weight)} kg` : null, `repos ${fmtSec(i.rest)}`].filter(Boolean).join(' · ');
}

/* ---------------- Semaine ---------------- */

export function weekDays(ref = today()): string[] {
  const start = weekStart(ref);
  return Array.from({ length: 7 }, (_, i) => shift(start, i));
}

export function sessionsPerWeek(sessions: SpSession[], weeks = 8, ref = today()): { start: string; count: number; minutes: number }[] {
  const cur = weekStart(ref);
  return Array.from({ length: weeks }, (_, i) => {
    const start = shift(cur, (i - weeks + 1) * 7);
    const end = shift(start, 6);
    const list = sessions.filter((s) => s.status === 'faite' && s.date >= start && s.date <= end);
    return { start, count: list.length, minutes: list.reduce((n, s) => n + (s.durationMin ?? 0), 0) };
  });
}

/** Petit bip doux à la fin d'un minuteur (si le son est activé). */
let audio: AudioContext | null = null;
export function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    /* pas de son disponible */
  }
}
export function beep() {
  if (!audio) return;
  try {
    const t = audio.currentTime;
    for (const [i, f] of [660, 880].entries()) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.18);
      o.stop(t + i * 0.18 + 0.17);
    }
  } catch {
    /* rien */
  }
}

/** Recherche dans les exercices, séances et programmes. */
export function matches(text: string, q: string) {
  return normalize(text).includes(q);
}
