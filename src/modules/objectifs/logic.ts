import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, nowIso } from '../../core/db';
import { daysBetween, shift, today, weekStart } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { Objective, GoalStatus, Task } from '../../core/types';

export const GOAL_EMOJIS = ['🎯', '🌱', '📚', '✍️', '💪', '🧘‍♀️', '💧', '🌙', '🎨', '💼', '💰', '🏡', '🎬', '✨', '❤️', '🚶‍♀️'];

export const STATUS_LABEL: Record<'projet' | 'habitude', Partial<Record<GoalStatus, string>>> = {
  projet: { en_cours: 'En cours', atteint: 'Atteint', abandonne: 'Abandonné' },
  habitude: { en_cours: 'Active', en_pause: 'En pause', abandonne: 'Arrêtée' },
};
export const statusLabel = (g: Pick<Objective, 'kind' | 'status'>) => STATUS_LABEL[g.kind][g.status] ?? g.status;

export const useGoals = () => useLiveQuery(() => db.goals.toArray(), []);

export function blankGoal(p: Partial<Objective> = {}): Objective {
  return {
    id: newId(), kind: 'projet', title: '', area: 'perso', emoji: '🎯', status: 'en_cours', steps: [], days: [], taskIds: [], history: [], perWeek: 3,
    createdAt: nowIso(), updatedAt: nowIso(), ...p,
  };
}

/** Enregistre en notant dans l'historique ce qui a changé (statut, étapes). */
export async function saveGoal(g: Objective, before?: Objective): Promise<void> {
  const t0 = today();
  const log: { date: string; text: string }[] = [];
  if (!before) log.push({ date: t0, text: g.kind === 'habitude' ? 'Habitude créée' : 'Objectif créé' });
  else {
    if (before.status !== g.status) log.push({ date: t0, text: `Statut : ${statusLabel(g)}` });
    for (const s of g.steps) {
      const old = before.steps.find((x) => x.id === s.id);
      if (s.done && !old?.done) log.push({ date: t0, text: `Étape faite : ${s.text}` });
      if (!old) log.push({ date: t0, text: `Étape ajoutée : ${s.text}` });
    }
    if (before.deadline !== g.deadline && g.deadline) log.push({ date: t0, text: `Date limite : ${g.deadline.split('-').reverse().join('.')}` });
    if (before.perWeek !== g.perWeek && g.kind === 'habitude') log.push({ date: t0, text: `Fréquence : ${freqLabel(g.perWeek)}` });
  }
  await db.goals.put({ ...g, title: g.title.trim(), history: [...log.reverse(), ...g.history], updatedAt: nowIso() });
}

/* ---------------- Projets à terminer ---------------- */

/** Avancement : étapes cochées + tâches liées faites. */
export function progress(g: Objective, tasks: Task[]): { done: number; total: number; pct: number } {
  const linked = tasks.filter((t) => g.taskIds.includes(t.id));
  const total = g.steps.length + linked.length;
  const done = g.steps.filter((s) => s.done).length + linked.filter((t) => t.status === 'fait').length;
  const pct = g.status === 'atteint' ? 100 : total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}

export function deadlineText(g: Objective, ref = today()): string | null {
  if (!g.deadline || g.kind !== 'projet') return null;
  const d = daysBetween(ref, g.deadline);
  const date = g.deadline.split('-').reverse().join('.');
  if (g.status !== 'en_cours') return `prévu pour le ${date}`;
  if (d < 0) return `prévu pour le ${date}`;
  if (d === 0) return 'pour aujourd’hui';
  if (d <= 31) return `dans ${d} jour${d > 1 ? 's' : ''}`;
  return `pour le ${date}`;
}

/* ---------------- Habitudes ---------------- */

export const freqLabel = (n?: number) => (!n || n >= 7 ? 'Tous les jours' : `${n} fois par semaine`);

export function weekCount(g: Objective, ref = today()): number {
  const start = weekStart(ref);
  const end = shift(start, 6);
  return g.days.filter((d) => d >= start && d <= end).length;
}

/**
 * Série en cours, affichée avec douceur.
 * Tous les jours : jours d'affilée (aujourd'hui pas encore coché ne casse rien).
 * N fois par semaine : semaines d'affilée où l'objectif est atteint (la semaine en cours compte si elle l'est déjà).
 */
export function streak(g: Objective, ref = today()): { n: number; unit: 'jour' | 'semaine' } {
  const days = new Set(g.days);
  if ((g.perWeek ?? 7) >= 7) {
    let d = days.has(ref) ? ref : shift(ref, -1);
    let n = 0;
    while (days.has(d)) {
      n++;
      d = shift(d, -1);
    }
    return { n, unit: 'jour' };
  }
  const target = g.perWeek ?? 1;
  let w = weekStart(ref);
  let n = 0;
  if (weekCount(g, w) >= target) n++;
  w = shift(w, -7);
  while (weekCount(g, w) >= target) {
    n++;
    w = shift(w, -7);
  }
  return { n, unit: 'semaine' };
}

export function streakLabel(g: Objective, ref = today()): string | null {
  const s = streak(g, ref);
  if (s.n < 2) return null;
  return `🌱 ${s.n} ${s.unit}s d’affilée`;
}

export async function toggleDay(g: Objective, date = today()): Promise<boolean> {
  const fresh = (await db.goals.get(g.id)) ?? g;
  const on = !fresh.days.includes(date);
  await db.goals.put({ ...fresh, days: on ? [...fresh.days, date].sort() : fresh.days.filter((d) => d !== date), updatedAt: nowIso() });
  return on;
}

export const isActive = (g: Objective) => g.status === 'en_cours';

export function matchesGoal(g: Objective, q: string): boolean {
  return [g.title, g.note, ...g.steps.map((s) => s.text)].some((t) => t && normalize(t).includes(q));
}
