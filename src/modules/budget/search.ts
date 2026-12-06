import { db } from '../../core/db';
import { suisse } from '../../core/dates';
import { normalize, type SearchProvider } from '../../core/modules';
import { money } from './logic';

export const txSearch: SearchProvider = {
  label: 'Budget : opérations',
  async search(q) {
    const [txs, cats] = await Promise.all([db.transactions.toArray(), db.budgetCategories.toArray()]);
    const names = new Map(cats.map((c) => [c.id, c.name]));
    return txs
      .filter((t) => normalize([t.label, t.note ?? '', names.get(t.categoryId ?? '') ?? ''].join(' ')).includes(q))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 20)
      .map((t) => ({ id: t.id, title: t.label || names.get(t.categoryId ?? '') || 'Opération', subtitle: `${money(t.amount, t.currency)} · ${suisse(t.date)}`, to: `/budget?op=${t.id}` }));
  },
};

export const recurringSearch: SearchProvider = {
  label: 'Budget : charges & abonnements',
  async search(q) {
    const recs = await db.recurring.toArray();
    return recs
      .filter((r) => normalize([r.label, r.note ?? ''].join(' ')).includes(q))
      .slice(0, 20)
      .map((r) => ({ id: r.id, title: r.label, subtitle: money(r.amount, r.currency), to: `/budget?fixe=${r.id}` }));
  },
};

export const specialSearch: SearchProvider = {
  label: 'Budgets à part',
  async search(q) {
    const all = await db.specialBudgets.toArray();
    return all
      .filter((b) => normalize(b.name + ' ' + (b.note ?? '')).includes(q))
      .map((b) => ({ id: b.id, title: `${b.emoji} ${b.name}`, subtitle: money(b.amount), to: `/budget?budgets=1` }));
  },
};
