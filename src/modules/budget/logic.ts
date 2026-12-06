import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, differenceInCalendarMonths, format, getDaysInMonth, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { db, getKV, newId, nowIso, setKV } from '../../core/db';
import { today } from '../../core/dates';
import type { BudgetCategory, Currency, MoneyType, Recurring, SpecialBudget, Transaction } from '../../core/types';

/* ---------------- Réglages ---------------- */

export interface BudgetSettings {
  /** 1 EUR = rate CHF (réglé par toi). */
  rate: number;
  /** Budget mensuel pour les dépenses du quotidien (variables). 0 = pas de budget. */
  monthlyBudget: number;
}

export const BUDGET_KEY = 'budget.settings';
export const DEFAULT_BUDGET: BudgetSettings = { rate: 0.94, monthlyBudget: 0 };

export function useBudgetSettings(): BudgetSettings | undefined {
  const r = useLiveQuery(async () => ({ row: await db.kv.get(BUDGET_KEY) }), []);
  if (!r) return undefined;
  return { ...DEFAULT_BUDGET, ...((r.row?.value as Partial<BudgetSettings>) ?? {}) };
}

export async function getBudgetSettings(): Promise<BudgetSettings> {
  return { ...DEFAULT_BUDGET, ...(await getKV<Partial<BudgetSettings>>(BUDGET_KEY, {})) };
}

export async function saveBudgetSettings(patch: Partial<BudgetSettings>): Promise<void> {
  await setKV(BUDGET_KEY, { ...(await getBudgetSettings()), ...patch });
}

/* ---------------- Montants ---------------- */

// Format suisse : « CHF 1’234.50 », « EUR 64.20 ».
const num = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n: number, cur: Currency = 'CHF') => `${cur} ${num.format(Math.round(n * 100) / 100 || 0)}`;
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const toChf = (amount: number, cur: Currency, rate: number) => round2(cur === 'EUR' ? amount * rate : amount);

/** Lit un montant tapé au clavier (« 12,50 », « 1’200 »…). */
export function parseAmount(s: string): number {
  const n = Number(s.replace(/[’'\s]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/* ---------------- Mois ---------------- */

export const monthOf = (date: string) => date.slice(0, 7);
export const thisMonth = () => monthOf(today());
export const shiftMonth = (m: string, n: number) => format(addMonths(parseISO(m + '-01'), n), 'yyyy-MM');
export const monthLabel = (m: string) => format(parseISO(m + '-01'), 'MMMM yyyy', { locale: fr });
export const monthShort = (m: string) => format(parseISO(m + '-01'), 'MMM', { locale: fr }).replace('.', '');
export const monthBounds = (m: string) => [`${m}-01`, `${m}-${String(getDaysInMonth(parseISO(m + '-01'))).padStart(2, '0')}`] as const;

/* ---------------- Opérations régulières ---------------- */

export const KIND_LABEL: Record<Recurring['kind'], string> = {
  revenu: 'Revenus', fixe: 'Charges fixes', abonnement: 'Abonnements', epargne: 'Épargne',
};
export const FREQ_LABEL: Record<Recurring['freq'], string> = { mois: 'chaque mois', trimestre: 'tous les 3 mois', an: 'chaque année' };

export const recurringType = (r: Recurring): MoneyType => (r.kind === 'revenu' ? 'revenu' : r.kind === 'epargne' ? 'epargne' : 'depense');

export function recurringInMonth(r: Recurring, m: string): boolean {
  if (!r.active || m < r.startMonth || (r.endMonth && m > r.endMonth)) return false;
  const diff = differenceInCalendarMonths(parseISO(m + '-01'), parseISO(r.startMonth + '-01'));
  return r.freq === 'mois' ? true : r.freq === 'trimestre' ? diff % 3 === 0 : diff % 12 === 0;
}

export function recurringDate(r: Recurring, m: string): string {
  const max = getDaysInMonth(parseISO(m + '-01'));
  return `${m}-${String(Math.min(Math.max(1, r.day), max)).padStart(2, '0')}`;
}

/** Équivalent mensuel (pour les totaux « par mois »). */
export const monthlyEquivalent = (r: Recurring, rate: number) => toChf(r.amount, r.currency, rate) / (r.freq === 'mois' ? 1 : r.freq === 'trimestre' ? 3 : 12);

/* ---------------- Bilan du mois ---------------- */

/** Une ligne du mois : opération saisie ou opération régulière prévue. */
export interface MonthLine {
  key: string;
  label: string;
  type: MoneyType;
  chf: number;
  amount: number;
  currency: Currency;
  date: string;
  categoryId: string | null;
  share: 'perso' | 'commun';
  fixed: boolean;
  tx?: Transaction;
  rec?: Recurring;
}

export function monthLines(m: string, txs: Transaction[], recs: Recurring[], rate: number): MonthLine[] {
  const lines: MonthLine[] = txs
    .filter((t) => monthOf(t.date) === m)
    .map((t) => ({
      key: t.id, label: t.label, type: t.type, chf: t.chf, amount: t.amount, currency: t.currency, date: t.date,
      categoryId: t.categoryId, share: t.share, fixed: t.nature === 'fixe', tx: t,
    }));
  for (const r of recs.filter((r) => recurringInMonth(r, m))) {
    lines.push({
      key: `${r.id}:${m}`, label: r.label, type: recurringType(r), chf: toChf(r.amount, r.currency, r.rate ?? rate), amount: r.amount, currency: r.currency,
      date: recurringDate(r, m), categoryId: r.categoryId, share: r.share, fixed: true, rec: r,
    });
  }
  return lines.sort((a, b) => b.date.localeCompare(a.date));
}

export interface MonthSummary {
  income: number;
  fixed: number;
  savings: number;
  variable: number;
  /** Ce qui restera à la fin du mois si tout se passe comme prévu. */
  reste: number;
  /** Budget du quotidien (0 = non défini) et ce qu'il en reste. */
  budget: number;
  available: number;
  upcoming: MonthLine[];
  byCategory: Map<string | null, number>;
  perso: number;
  commun: number;
}

export function summarize(lines: MonthLine[], settings: BudgetSettings, t0 = today()): MonthSummary {
  const sum = (f: (l: MonthLine) => boolean) => round2(lines.filter(f).reduce((s, l) => s + l.chf, 0));
  const income = sum((l) => l.type === 'revenu');
  const fixed = sum((l) => l.type === 'depense' && l.fixed);
  const savings = sum((l) => l.type === 'epargne');
  const variable = sum((l) => l.type === 'depense' && !l.fixed);
  const byCategory = new Map<string | null, number>();
  for (const l of lines.filter((l) => l.type === 'depense')) byCategory.set(l.categoryId, round2((byCategory.get(l.categoryId) ?? 0) + l.chf));
  return {
    income, fixed, savings, variable,
    reste: round2(income - fixed - savings - variable),
    budget: settings.monthlyBudget,
    available: round2(settings.monthlyBudget - variable),
    upcoming: lines.filter((l) => l.date > t0 && l.type !== 'revenu').sort((a, b) => a.date.localeCompare(b.date)),
    byCategory,
    perso: sum((l) => l.type === 'depense' && l.share === 'perso'),
    commun: sum((l) => l.type === 'depense' && l.share === 'commun'),
  };
}

/** Données d'un mois, prêtes à afficher. */
export function useMonth(m: string) {
  const settings = useBudgetSettings();
  const data = useLiveQuery(async () => {
    const [from, to] = monthBounds(m);
    const [txs, recs] = await Promise.all([db.transactions.where('date').between(from, to, true, true).toArray(), db.recurring.toArray()]);
    return { txs, recs };
  }, [m]);
  if (!settings || !data) return undefined;
  const lines = monthLines(m, data.txs, data.recs, settings.rate);
  return { settings, lines, summary: summarize(lines, settings) };
}

/* ---------------- Catégories ---------------- */

export function useBudgetCategories(): BudgetCategory[] | undefined {
  return useLiveQuery(() => db.budgetCategories.orderBy('order').toArray(), []);
}

/* ---------------- Enregistrement ---------------- */

export function blankTransaction(partial: Partial<Transaction> = {}): Transaction {
  const now = nowIso();
  return {
    id: newId(), type: 'depense', label: '', amount: 0, currency: 'CHF', chf: 0, date: today(), categoryId: null,
    nature: 'variable', share: 'perso', createdAt: now, updatedAt: now, ...partial,
  };
}

export async function saveTransaction(t: Transaction, rate: number): Promise<void> {
  await db.transactions.put({ ...t, label: t.label.trim(), chf: toChf(t.amount, t.currency, rate), updatedAt: nowIso() });
}

export function blankRecurring(partial: Partial<Recurring> = {}): Recurring {
  const now = nowIso();
  return {
    id: newId(), kind: 'fixe', label: '', amount: 0, currency: 'CHF', categoryId: null, day: 1, freq: 'mois',
    startMonth: thisMonth(), share: 'perso', active: true, createdAt: now, updatedAt: now, ...partial,
  };
}

export function blankSpecial(partial: Partial<SpecialBudget> = {}): SpecialBudget {
  const now = nowIso();
  return { id: newId(), name: '', emoji: '🎁', amount: 0, archived: false, createdAt: now, updatedAt: now, ...partial };
}

/**
 * Pour le futur module Repas & Courses : le total réel d'un ticket part
 * dans la catégorie « Courses ».
 */
export async function recordReceipt(total: number, currency: Currency, label: string, date = today()): Promise<string> {
  const settings = await getBudgetSettings();
  const cat = await db.budgetCategories.filter((c) => c.type === 'depense' && c.name === 'Courses').first();
  const t = blankTransaction({ label, amount: total, currency, date, categoryId: cat?.id ?? null, share: 'commun', source: 'courses' });
  await saveTransaction(t, settings.rate);
  return t.id;
}

/* ---------------- Simulateur ---------------- */

export type Verdict = 'ok' | 'juste' | 'difficile';

export function simulate(s: MonthSummary, price: number, categoryLimit?: { limit: number; spent: number } | null) {
  const resteAfter = round2(s.reste - price);
  const availableAfter = s.budget ? round2(s.available - price) : null;
  const limitAfter = categoryLimit ? round2(categoryLimit.limit - categoryLimit.spent - price) : null;
  const margin = s.income > 0 ? resteAfter / s.income : resteAfter > 0 ? 1 : -1;
  const verdict: Verdict = resteAfter < 0 ? 'difficile' : margin < 0.05 || (availableAfter !== null && availableAfter < 0) ? 'juste' : 'ok';
  return { resteAfter, availableAfter, limitAfter, verdict };
}
