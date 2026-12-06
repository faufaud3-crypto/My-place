import { format, differenceInCalendarDays, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

/** « samedi 6 décembre 2026 » */
export const dateLongue = (d: Date) => format(d, 'EEEE d MMMM yyyy', { locale: fr });
/** Format suisse « 06.12.2026 » */
export const dateCourte = (d: Date) => format(d, 'dd.MM.yyyy', { locale: fr });
/** « 6 décembre 2026 à 14:05 » */
export const dateHeure = (d: Date) => format(d, "d MMMM yyyy 'à' HH:mm", { locale: fr });

export function joursDepuis(iso: string, now = new Date()): number {
  return differenceInCalendarDays(now, parseISO(iso));
}

/** Montant en francs suisses : « CHF 1’234.50 » */
export const chf = (n: number) =>
  `CHF ${new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.round(n * 100) / 100 || 0)}`;
