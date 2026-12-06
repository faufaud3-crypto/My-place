import {
  addDays, addMonths, addWeeks, differenceInCalendarDays, differenceInCalendarMonths, differenceInCalendarWeeks,
  format, getISODay, getDate, getMonth, lastDayOfMonth, parseISO, startOfWeek,
} from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Recurrence } from './types';

/** Date du jour au format 'yyyy-MM-dd' (heure locale). */
export const iso = (d: Date) => format(d, 'yyyy-MM-dd');
export const today = () => iso(new Date());
export const parse = (s: string) => parseISO(s);
export const shift = (s: string, days: number) => iso(addDays(parseISO(s), days));
export const weekStart = (s: string) => iso(startOfWeek(parseISO(s), { weekStartsOn: 1 }));
export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a));

/** « lun. 14 déc. » */
export const jourCourt = (s: string) => format(parseISO(s), 'EEE d MMM', { locale: fr });
/** « lundi 14 décembre » */
export const jourLong = (s: string) => format(parseISO(s), 'EEEE d MMMM', { locale: fr });
/** « 14.12.2026 » */
export const suisse = (s: string) => format(parseISO(s), 'dd.MM.yyyy');

/** Libellé relatif doux : Aujourd'hui, Demain, Hier, sinon « lun. 14 déc. ». */
export function relatif(s: string, ref = today()): string {
  const d = daysBetween(ref, s);
  if (d === 0) return "Aujourd'hui";
  if (d === 1) return 'Demain';
  if (d === -1) return 'Hier';
  if (d > 1 && d < 7) return format(parseISO(s), 'EEEE', { locale: fr });
  return jourCourt(s);
}

/** Est-ce que la règle de récurrence (ancrée sur `anchor`) tombe ce jour-là ? */
export function occursOn(rule: Recurrence, anchor: string, day: string): boolean {
  if (day < anchor) return false;
  const a = parseISO(anchor);
  const d = parseISO(day);
  const n = Math.max(1, rule.interval || 1);
  switch (rule.freq) {
    case 'jour':
      return differenceInCalendarDays(d, a) % n === 0;
    case 'semaine': {
      const days = rule.weekdays?.length ? rule.weekdays : [getISODay(a)];
      if (!days.includes(getISODay(d))) return false;
      return differenceInCalendarWeeks(d, a, { weekStartsOn: 1 }) % n === 0;
    }
    case 'mois': {
      if (differenceInCalendarMonths(d, a) % n !== 0) return false;
      const target = Math.min(getDate(a), getDate(lastDayOfMonth(d)));
      return getDate(d) === target;
    }
    case 'an':
      return getMonth(d) === getMonth(a) && getDate(d) === Math.min(getDate(a), getDate(lastDayOfMonth(d)));
  }
}

/** Prochaine occurrence strictement après `after`. */
export function nextOccurrence(rule: Recurrence, anchor: string, after: string): string {
  let d = after < anchor ? shift(anchor, -1) : after;
  for (let i = 0; i < 3 * 366 + 10; i++) {
    d = shift(d, 1);
    if (occursOn(rule, anchor, d)) return d;
  }
  return shift(after, 1);
}

/** Toutes les occurrences entre from et to (inclus). */
export function occurrencesBetween(rule: Recurrence, anchor: string, from: string, to: string): string[] {
  const out: string[] = [];
  let d = from < anchor ? anchor : from;
  while (d <= to) {
    if (occursOn(rule, anchor, d)) out.push(d);
    d = shift(d, 1);
  }
  return out;
}

/** « Aujourd'hui · dimanche 6 décembre » ou « mardi 8 décembre ». */
export function dayLabel(s: string): string {
  const r = relatif(s);
  return ["Aujourd'hui", 'Demain', 'Hier'].includes(r) ? `${r} · ${jourLong(s)}` : jourLong(s);
}

const JOURS = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export function recurrenceLabel(r: Recurrence | null | undefined): string {
  if (!r) return 'Jamais';
  const n = Math.max(1, r.interval || 1);
  switch (r.freq) {
    case 'jour':
      return n === 1 ? 'Tous les jours' : `Tous les ${n} jours`;
    case 'semaine': {
      const days = (r.weekdays ?? []).slice().sort().map((w) => JOURS[w]).join(', ');
      const base = n === 1 ? 'Chaque semaine' : `Toutes les ${n} semaines`;
      return days ? `${base} (${days})` : base;
    }
    case 'mois':
      return n === 1 ? 'Chaque mois' : `Tous les ${n} mois`;
    case 'an':
      return n === 1 ? 'Chaque année' : `Tous les ${n} ans`;
  }
}

export { addWeeks, addMonths };
