import { db, newId } from '../../core/db';
import type { BudgetCategory, MoneyType } from '../../core/types';

const CATS: [string, string, MoneyType][] = [
  ['Courses', '#3E9C7A', 'depense'],
  ['Logement', '#5468B8', 'depense'],
  ['Assurances & santé', '#4F9DB8', 'depense'],
  ['Transports', '#8A5BB8', 'depense'],
  ['Abonnements', '#B48CC8', 'depense'],
  ['Restaurants & sorties', '#E39B3B', 'depense'],
  ['Shopping & beauté', '#D183A9', 'depense'],
  ['Cadeaux', '#E0607E', 'depense'],
  ['Maison', '#A3683E', 'depense'],
  ['Loisirs & créations', '#F10393', 'depense'],
  ['Autres dépenses', '#9A8C92', 'depense'],
  ['Salaire', '#3E9C7A', 'revenu'],
  ['Ventes & royalties', '#F10393', 'revenu'],
  ['Autres revenus', '#9A8C92', 'revenu'],
  ['Épargne', '#5468B8', 'epargne'],
];

/** Catégories de départ (toutes modifiables). */
export async function seedBudget(): Promise<void> {
  const rows: BudgetCategory[] = CATS.map(([name, color, type], order) => ({ id: newId(), name, color, type, order, limit: null }));
  await db.budgetCategories.bulkAdd(rows);
}
