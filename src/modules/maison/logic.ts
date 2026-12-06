import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, getISODay, parseISO } from 'date-fns';
import { db, getKV, newId, nowIso, setKV } from '../../core/db';
import { iso, shift, today, weekStart } from '../../core/dates';
import type { Assignee, Chore, ChoreFreq, ChoreFreqKind, ChoreLog, ChoreSlot, Person, Room } from '../../core/types';

/* ---------------- Fréquences ---------------- */

export const FREQ_KINDS: { id: ChoreFreqKind; label: string }[] = [
  { id: 'jour', label: 'Tous les jours' },
  { id: 'xsemaine', label: 'Plusieurs fois par semaine' },
  { id: 'semaine', label: 'Chaque semaine' },
  { id: '2semaines', label: 'Toutes les deux semaines' },
  { id: 'mois', label: 'Chaque mois' },
  { id: '3mois', label: 'Tous les trois mois' },
  { id: 'an', label: 'Chaque année' },
  { id: 'besoin', label: 'Selon besoin' },
  { id: 'perso', label: 'Personnalisée' },
];

const UNIT_LABEL = { jour: ['jour', 'jours'], semaine: ['semaine', 'semaines'], mois: ['mois', 'mois'] } as const;

export function freqLabel(f: ChoreFreq): string {
  if (f.kind === 'xsemaine') return `${f.times ?? 2} fois par semaine`;
  if (f.kind === 'perso') {
    const n = Math.max(1, f.n ?? 1);
    const u = UNIT_LABEL[f.unit ?? 'jour'];
    return n === 1 ? `Chaque ${u[0]}` : `Tous les ${n} ${u[1]}`;
  }
  return FREQ_KINDS.find((k) => k.id === f.kind)!.label;
}

/** Intervalle approximatif en jours (null = selon besoin). */
export function intervalDays(f: ChoreFreq): number | null {
  switch (f.kind) {
    case 'jour': return 1;
    case 'xsemaine': return Math.max(1, Math.round(7 / Math.max(1, f.times ?? 2)));
    case 'semaine': return 7;
    case '2semaines': return 14;
    case 'mois': return 30;
    case '3mois': return 91;
    case 'an': return 365;
    case 'besoin': return null;
    case 'perso': {
      const n = Math.max(1, f.n ?? 1);
      return f.unit === 'mois' ? n * 30 : f.unit === 'semaine' ? n * 7 : n;
    }
  }
}

/** Prochaine échéance après une réalisation le jour `date`. */
export function nextAfter(f: ChoreFreq, date: string): string | null {
  const d = parseISO(date);
  switch (f.kind) {
    case 'mois': return iso(addMonths(d, 1));
    case '3mois': return iso(addMonths(d, 3));
    case 'an': return iso(addMonths(d, 12));
    case 'perso': if (f.unit === 'mois') return iso(addMonths(d, Math.max(1, f.n ?? 1)));
  }
  const days = intervalDays(f);
  return days === null ? null : shift(date, days);
}

/* ---------------- Tâches ménagères ---------------- */

export const DUREES = [5, 10, 15, 20, 30, 45, 60, 90, 120];
export const DEFAULT_CHORE_MIN = 15;

export function blankChore(partial: Partial<Chore> = {}): Chore {
  const now = nowIso();
  return {
    id: newId(), name: '', roomId: null, freq: { kind: 'semaine' }, estimatedMin: 15, assignee: null,
    lastDone: null, nextDue: today(), priority: null, subtasks: [], createdAt: now, updatedAt: now, ...partial,
  };
}

export async function saveChore(c: Chore): Promise<void> {
  await db.chores.put({ ...c, name: c.name.trim() || 'Tâche sans nom', updatedAt: nowIso() });
}

/**
 * Coche une tâche ménagère : elle rejoint l'historique et sa prochaine
 * échéance se recalcule toute seule. Renvoie une fonction pour annuler.
 */
export async function markChoreDone(c: Chore, opts: { date?: string; slotId?: string; by?: Assignee } = {}) {
  const date = opts.date ?? today();
  const snapshot = structuredClone(c);
  const log: ChoreLog = {
    id: newId(), choreId: c.id, name: c.name, roomId: c.roomId, date, by: opts.by !== undefined ? opts.by : c.assignee, minutes: c.estimatedMin,
  };
  const next = nextAfter(c.freq, date);
  let slot: ChoreSlot | undefined;
  await db.transaction('rw', db.chores, db.choreLogs, db.choreSlots, async () => {
    await db.choreLogs.add(log);
    await saveChore({
      ...c, lastDone: !c.lastDone || date > c.lastDone ? date : c.lastDone, nextDue: next, subtasks: c.subtasks.map((s) => ({ ...s, done: false })),
    });
    // Le créneau du planning correspondant passe en « fait ».
    slot = opts.slotId
      ? await db.choreSlots.get(opts.slotId)
      : (await db.choreSlots.where('choreId').equals(c.id).toArray()).filter((s) => !s.doneAt && s.date <= shift(date, 3) && s.date >= weekStart(date)).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (slot) await db.choreSlots.update(slot.id, { doneAt: nowIso(), logId: log.id });
  });
  const slotSnap = slot ? structuredClone(slot) : undefined;
  return {
    next,
    undo: async () => {
      await db.transaction('rw', db.chores, db.choreLogs, db.choreSlots, async () => {
        await db.chores.put(snapshot);
        await db.choreLogs.delete(log.id);
        if (slotSnap) await db.choreSlots.put(slotSnap);
      });
    },
  };
}

/**
 * Retire une réalisation de l'historique (erreur, case décochée) : le créneau
 * du planning redevient « à faire » et l'échéance se recalcule.
 */
export async function removeLog(log: ChoreLog): Promise<() => Promise<void>> {
  const c0 = await db.chores.get(log.choreId);
  const slots0 = await db.choreSlots.where('choreId').equals(log.choreId).toArray();
  await db.transaction('rw', db.chores, db.choreLogs, db.choreSlots, async () => {
    await db.choreLogs.delete(log.id);
    for (const s of slots0.filter((x) => x.logId === log.id)) await db.choreSlots.update(s.id, { doneAt: null, logId: null });
    const c = await db.chores.get(log.choreId);
    if (!c) return;
    const logs = (await db.choreLogs.where('choreId').equals(c.id).toArray()).sort((a, b) => b.date.localeCompare(a.date));
    const last = logs[0]?.date ?? null;
    await saveChore({ ...c, lastDone: last, nextDue: last ? nextAfter(c.freq, last) : c.freq.kind === 'besoin' ? null : log.date });
  });
  return async () => {
    await db.transaction('rw', db.chores, db.choreLogs, db.choreSlots, async () => {
      await db.choreLogs.put(log);
      if (c0) await db.chores.put(c0);
      await db.choreSlots.bulkPut(slots0);
    });
  };
}

/** Décoche ce qui a été fait aujourd'hui (dernière réalisation du jour). */
export async function undoToday(c: Chore, date = today()) {
  const logs = (await db.choreLogs.where('choreId').equals(c.id).toArray()).filter((l) => l.date === date);
  const last = logs[logs.length - 1];
  return last ? removeLog(last) : null;
}

export async function deleteChore(c: Chore) {
  const slots = await db.choreSlots.where('choreId').equals(c.id).toArray();
  await db.transaction('rw', db.chores, db.choreSlots, async () => {
    await db.chores.delete(c.id);
    await db.choreSlots.bulkDelete(slots.map((s) => s.id));
  });
  return async () => {
    await db.chores.put(c);
    await db.choreSlots.bulkPut(slots);
  };
}

/** Situation douce d'une tâche : jamais « en retard », seulement « quand tu peux ». */
export function dueInfo(c: Chore, t0 = today()): { label: string; ready: boolean } {
  if (!c.nextDue) return { label: c.freq.kind === 'besoin' ? 'Selon besoin' : 'Pas de date prévue', ready: false };
  if (c.nextDue < t0) return { label: 'À faire quand tu peux', ready: true };
  if (c.nextDue === t0) return { label: "Prévue aujourd'hui", ready: true };
  return { label: '', ready: false };
}

/* ---------------- Personnes & pièces ---------------- */

export const PEOPLE_KEY = 'maison.people';
export const ENSEMBLE_COLOR = '#B48CC8';
export const DEFAULT_PEOPLE: Person[] = [
  { id: 'moi', name: 'Moi', color: '#D183A9' },
  { id: 'compagnon', name: 'Mon compagnon', color: '#5468B8' },
];

export function usePeople(): Person[] {
  const row = useLiveQuery(() => db.kv.get(PEOPLE_KEY), []);
  return (row?.value as Person[] | undefined) ?? DEFAULT_PEOPLE;
}

export async function savePeople(p: Person[]): Promise<void> {
  await setKV(PEOPLE_KEY, p);
}

export function assigneeInfo(a: Assignee, people: Person[]): { name: string; color: string } | null {
  if (a === 'ensemble') return { name: 'Ensemble', color: ENSEMBLE_COLOR };
  if (!a) return null;
  const p = people.find((x) => x.id === a);
  return p ? { name: p.name, color: p.color } : null;
}

export function useRooms(): Room[] | undefined {
  return useLiveQuery(() => db.rooms.orderBy('order').toArray(), []);
}

/* ---------------- Préférences du planning ---------------- */

export interface PlanPrefs {
  /** Jours ISO (1 = lundi … 7 = dimanche). */
  preferredDays: number[];
  restDays: number[];
  /** Temps de ménage souhaité par semaine (pour moi + les tâches communes). */
  weeklyMinutes: number;
}

export const PREFS_KEY = 'maison.prefs';
export const DEFAULT_PREFS: PlanPrefs = { preferredDays: [], restDays: [], weeklyMinutes: 180 };

export function usePlanPrefs(): PlanPrefs {
  const row = useLiveQuery(() => db.kv.get(PREFS_KEY), []);
  return { ...DEFAULT_PREFS, ...((row?.value as Partial<PlanPrefs>) ?? {}) };
}

export async function savePlanPrefs(p: PlanPrefs): Promise<void> {
  await setKV(PREFS_KEY, p);
}

export async function getPlanPrefs(): Promise<PlanPrefs> {
  return { ...DEFAULT_PREFS, ...(await getKV<Partial<PlanPrefs>>(PREFS_KEY, {})) };
}

export const JOURS_COURTS = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/* ---------------- Proposition de planning (simple algorithme) ---------------- */

export interface PlanProposal {
  /** Jours de la semaine pris en compte (sans les jours de repos ni les jours passés). */
  days: string[];
  slots: { choreId: string; date: string }[];
  /** Tâches qui peuvent attendre la semaine suivante (temps souhaité atteint). */
  later: string[];
  /** Minutes prévues pour « moi + ensemble » sur la semaine. */
  plannedMinutes: number;
  /** Semaine déjà commencée : seul le temps des jours restants compte. */
  partial?: boolean;
  /** Créneaux non faits remplacés par la proposition. */
  replace: string[];
  budget: number;
}

/** Compte-t-elle dans « mon » temps de ménage ? (moi, ensemble ou personne en particulier) */
export const countsForMe = (a: Assignee, meId: string) => !a || a === 'ensemble' || a === meId;

/** Compte dans le temps souhaité : mes tâches, sauf la petite routine quotidienne. */
export const inBudget = (c: Chore, meId: string) => countsForMe(c.assignee, meId) && c.freq.kind !== 'jour';

export function proposePlan(input: {
  week: string;
  t0: string;
  chores: Chore[];
  logs: ChoreLog[];
  weekSlots: ChoreSlot[];
  prefs: PlanPrefs;
  meId: string;
}): PlanProposal {
  const { week, t0, chores, logs, weekSlots, prefs, meId } = input;
  const weekEnd = shift(week, 6);
  const all = Array.from({ length: 7 }, (_, i) => shift(week, i));
  const days = all.filter((d) => d >= t0 && !prefs.restDays.includes(getISODay(parseISO(d))));
  // On garde les créneaux faits et ceux posés à la main sur un jour de repos à venir.
  const keptSlots = weekSlots.filter((s) => s.doneAt || (s.date >= t0 && !days.includes(s.date)));
  const proposal: PlanProposal = {
    days, slots: [], later: [], plannedMinutes: 0, budget: prefs.weeklyMinutes,
    replace: weekSlots.filter((s) => !keptSlots.includes(s)).map((s) => s.id),
  };
  if (!days.length) return proposal;

  const weekLogs = logs.filter((l) => l.date >= week && l.date <= weekEnd);
  const byId = new Map(chores.map((c) => [c.id, c]));
  const weight = (d: string) => (prefs.preferredDays.includes(getISODay(parseISO(d))) ? 2 : 1);
  const totalWeight = days.reduce((s, d) => s + weight(d), 0);
  // En cours de semaine, seul le temps des jours restants est disponible.
  const weekWeight = all.filter((d) => !prefs.restDays.includes(getISODay(parseISO(d)))).reduce((s, d) => s + weight(d), 0);
  const budget = Math.round((prefs.weeklyMinutes * totalWeight) / Math.max(1, weekWeight));
  proposal.budget = budget;
  proposal.partial = t0 > week;
  // Ce qui est déjà fait ces jours-là et les créneaux gardés comptent déjà.
  const doneMinutes = weekLogs
    .filter((l) => days.includes(l.date) && byId.has(l.choreId) && inBudget(byId.get(l.choreId)!, meId))
    .reduce((s, l) => s + (l.minutes ?? DEFAULT_CHORE_MIN), 0);
  const keptMine = keptSlots.filter((s) => !s.doneAt && days.includes(s.date)).map((s) => byId.get(s.choreId)).filter((c): c is Chore => !!c && inBudget(c, meId));
  let used = doneMinutes + keptMine.reduce((s, c) => s + (c.estimatedMin ?? DEFAULT_CHORE_MIN), 0);
  const cap = (d: string) => (budget * weight(d)) / totalWeight;
  const load = new Map<string, number>(days.map((d) => [d, 0]));
  const otherLoad = new Map<string, number>(days.map((d) => [d, 0]));
  const place = (c: Chore, d: string) => {
    const m = c.estimatedMin ?? DEFAULT_CHORE_MIN;
    const map = countsForMe(c.assignee, meId) ? load : otherLoad;
    map.set(d, (map.get(d) ?? 0) + m);
    proposal.slots.push({ choreId: c.id, date: d });
    if (inBudget(c, meId)) used += m;
  };
  const keptFor = (id: string) => keptSlots.filter((s) => s.choreId === id && !s.doneAt).length;

  const routine: { c: Chore; count: number }[] = [];
  const single: { c: Chore; ideal: string }[] = [];
  for (const c of chores) {
    if (c.freq.kind === 'besoin' && !c.nextDue) continue;
    const due = c.nextDue ?? t0;
    if (due > weekEnd) continue;
    const interval = intervalDays(c.freq) ?? 7;
    if (interval < 7) {
      const doneThisWeek = weekLogs.filter((l) => l.choreId === c.id).length + keptFor(c.id);
      const start = due > days[0] ? days.filter((d) => d >= due) : days;
      let count: number;
      if (c.freq.kind === 'jour') count = start.length;
      else if (c.freq.kind === 'xsemaine') count = Math.min(start.length, Math.max(0, (c.freq.times ?? 2) - doneThisWeek));
      else count = Math.min(start.length, Math.ceil(start.length / interval));
      if (count > 0) routine.push({ c, count });
    } else if (!keptFor(c.id)) {
      single.push({ c, ideal: due < days[0] ? days[0] : due });
    }
  }

  // 1) Les tâches répétées dans la semaine, réparties régulièrement.
  for (const { c, count } of routine) {
    const due = c.nextDue ?? t0;
    const pool = due > days[0] ? days.filter((d) => d >= due) : days;
    const taken = new Set([
      ...keptSlots.filter((s) => s.choreId === c.id).map((s) => s.date),
      ...weekLogs.filter((l) => l.choreId === c.id).map((l) => l.date),
    ]);
    const free = pool.filter((d) => !taken.has(d));
    const n = Math.min(count, free.length);
    for (let i = 0; i < n; i++) place(c, free[Math.min(free.length - 1, Math.round(((i + 0.5) * free.length) / n - 0.5))]);
  }

  // 2) Les autres : les plus importantes d'abord, puis celles qui attendent depuis le plus longtemps.
  const rank = { haute: 0, normale: 1, basse: 2 } as const;
  single.sort(
    (a, b) =>
      rank[a.c.priority ?? 'normale'] - rank[b.c.priority ?? 'normale'] ||
      a.ideal.localeCompare(b.ideal) ||
      (b.c.estimatedMin ?? 0) - (a.c.estimatedMin ?? 0),
  );
  for (const { c, ideal } of single) {
    const m = c.estimatedMin ?? DEFAULT_CHORE_MIN;
    const mine = countsForMe(c.assignee, meId);
    if (mine && used + m > budget && c.priority !== 'haute') {
      proposal.later.push(c.id);
      continue;
    }
    const candidates = days.filter((d) => d >= ideal);
    const pool = candidates.length ? candidates : days;
    const map = mine ? load : otherLoad;
    let best = pool[0];
    let bestScore = Infinity;
    for (const d of pool) {
      const score = ((map.get(d) ?? 0) + m) / (mine ? cap(d) : weight(d));
      if (score < bestScore - 1e-9) {
        bestScore = score;
        best = d;
      }
    }
    place(c, best);
  }
  proposal.plannedMinutes = used;
  return proposal;
}

/** Applique la proposition : remplace les créneaux non faits des jours concernés. */
export async function applyPlan(p: PlanProposal): Promise<void> {
  await db.transaction('rw', db.choreSlots, async () => {
    await db.choreSlots.bulkDelete(p.replace);
    await db.choreSlots.bulkAdd(p.slots.map((s) => ({ id: newId(), choreId: s.choreId, date: s.date, doneAt: null })));
  });
}

export async function addSlot(choreId: string, date: string): Promise<void> {
  await db.choreSlots.add({ id: newId(), choreId, date, doneAt: null });
}
