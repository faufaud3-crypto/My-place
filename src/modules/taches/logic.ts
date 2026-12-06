import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, nowIso } from '../../core/db';
import { nextOccurrence, occurrencesBetween, today } from '../../core/dates';
import type { CalEvent, Category, Task } from '../../core/types';

export function blankTask(partial: Partial<Task> = {}): Task {
  const now = nowIso();
  return {
    id: newId(),
    title: '',
    date: today(),
    priority: 'normale',
    status: 'a_faire',
    subtasks: [],
    fileIds: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function blankEvent(partial: Partial<CalEvent> = {}): CalEvent {
  const now = nowIso();
  return { id: newId(), title: '', date: today(), allDay: false, start: '09:00', end: '10:00', createdAt: now, updatedAt: now, ...partial };
}

export async function saveTask(t: Task): Promise<void> {
  await db.tasks.put({ ...t, updatedAt: nowIso() });
}

export const isOpen = (t: Task) => t.status !== 'fait';

/**
 * Coche une tâche. Une tâche récurrente n'est jamais « terminée » : elle avance
 * à sa prochaine date et garde l'historique. Renvoie une fonction pour annuler.
 */
export async function completeTask(t: Task): Promise<{ undo: () => Promise<void>; next?: string }> {
  const snapshot = structuredClone(t);
  const undo = async () => {
    await db.tasks.put(snapshot);
  };
  const doneDay = today();
  if (t.projectId) {
    const { logProject } = await import('../projets/logic');
    await logProject(t.projectId, `Tâche faite : ${t.title}`);
  }
  if (t.recurrence && t.date) {
    const after = t.date > doneDay ? t.date : doneDay;
    const next = nextOccurrence(t.recurrence, t.date, after);
    await saveTask({
      ...t,
      date: next,
      status: 'a_faire',
      focusDate: null,
      subtasks: t.subtasks.map((s) => ({ ...s, done: false })),
      completions: [...(t.completions ?? []), doneDay],
    });
    return { undo, next };
  }
  await saveTask({ ...t, status: 'fait', doneAt: nowIso() });
  return { undo };
}

export async function reopenTask(t: Task): Promise<void> {
  await saveTask({ ...t, status: 'a_faire', doneAt: null });
}

/** Reporte une tâche : seule la date change, rien ne devient « urgent ». */
export async function postponeTask(t: Task, date: string | null): Promise<() => Promise<void>> {
  const snapshot = structuredClone(t);
  await saveTask({ ...t, date, focusDate: t.focusDate && t.focusDate !== date ? null : t.focusDate });
  return async () => {
    await db.tasks.put(snapshot);
  };
}

export async function deleteTask(t: Task): Promise<() => Promise<void>> {
  const snapshot = structuredClone(t);
  await db.tasks.delete(t.id);
  return async () => {
    await db.tasks.put(snapshot);
  };
}

export const MAX_FOCUS = 3;

/** Ajoute ou retire une tâche des 3 priorités du jour. Renvoie false si déjà 3. */
export async function toggleFocus(t: Task, day = today()): Promise<boolean> {
  if (t.focusDate === day) {
    await saveTask({ ...t, focusDate: null });
    return true;
  }
  const count = await db.tasks.where('focusDate').equals(day).count();
  if (count >= MAX_FOCUS) return false;
  await saveTask({ ...t, focusDate: day, focusOrder: count, date: t.date === day ? t.date : day, status: t.status === 'fait' ? 'a_faire' : t.status });
  return true;
}

/* ------------------- Catégories ------------------- */

export function useCategories(): Category[] {
  return useLiveQuery(() => db.categories.orderBy('order').toArray(), []) ?? [];
}

export function categoryMap(cats: Category[]): Map<string, Category> {
  return new Map(cats.map((c) => [c.id, c]));
}

/* ------------------- Rendez-vous ------------------- */

export interface EventOccurrence {
  event: CalEvent;
  date: string;
}

/** Rendez-vous (avec répétitions) entre deux dates incluses, triés. */
export async function eventsBetween(from: string, to: string): Promise<EventOccurrence[]> {
  const all = await db.events.toArray();
  const out: EventOccurrence[] = [];
  for (const e of all) {
    if (e.recurrence) {
      for (const d of occurrencesBetween(e.recurrence, e.date, from, to)) out.push({ event: e, date: d });
    } else if (e.date >= from && e.date <= to) {
      out.push({ event: e, date: e.date });
    }
  }
  return out.sort((a, b) =>
    a.date !== b.date ? a.date.localeCompare(b.date) : (a.event.allDay ? '' : a.event.start ?? '').localeCompare(b.event.allDay ? '' : b.event.start ?? ''),
  );
}

export function eventMinutes(e: CalEvent): number {
  if (e.allDay || !e.start) return 0;
  if (!e.end) return 60;
  const [h1, m1] = e.start.split(':').map(Number);
  const [h2, m2] = e.end.split(':').map(Number);
  return Math.max(0, h2 * 60 + m2 - (h1 * 60 + m1));
}

/* ------------------- Tâches par jour ------------------- */

/** Tâches prévues un jour donné, plus les futures répétitions des tâches récurrentes. */
export function tasksForDay(tasks: Task[], day: string): { task: Task; ghost: boolean }[] {
  const out: { task: Task; ghost: boolean }[] = [];
  for (const t of tasks) {
    if (t.date === day) out.push({ task: t, ghost: false });
    else if (t.recurrence && t.date && t.date < day && isOpen(t) && occurrencesBetween(t.recurrence, t.date, day, day).length)
      out.push({ task: t, ghost: true });
  }
  return out;
}

export const DEFAULT_TASK_MIN = 20;

export type DayLoad = 'legere' | 'equilibree' | 'chargee';

export function dayLoad(tasks: Task[], events: CalEvent[]): { minutes: number; level: DayLoad } {
  const minutes =
    tasks.filter(isOpen).reduce((s, t) => s + (t.estimatedMin ?? DEFAULT_TASK_MIN), 0) +
    events.reduce((s, e) => s + eventMinutes(e), 0);
  const level: DayLoad = minutes <= 120 ? 'legere' : minutes <= 300 ? 'equilibree' : 'chargee';
  return { minutes, level };
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export function sortTasks(a: Task, b: Task): number {
  const rank = { haute: 0, normale: 1, basse: 2 } as const;
  if (a.status === 'fait' && b.status !== 'fait') return 1;
  if (b.status === 'fait' && a.status !== 'fait') return -1;
  return rank[a.priority] - rank[b.priority] || a.createdAt.localeCompare(b.createdAt);
}
