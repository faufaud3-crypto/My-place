import { db } from '../../core/db';
import { normalize, type SearchProvider } from '../../core/modules';
import { PLACE_LABEL, STORES, STORE_IDS, priceOf } from './logic';
import { money } from '../budget/logic';
import { qtyLabel } from './units';

export const recipeSearch: SearchProvider = {
  label: 'Recettes',
  async search(q) {
    const all = await db.recipes.toArray();
    return all
      .filter((r) => normalize([r.name, ...r.tags, ...r.ingredients.map((i) => i.name), r.notes ?? ''].join(' ')).includes(q))
      .slice(0, 20)
      .map((r) => ({ id: r.id, title: `${r.emoji} ${r.name}`, subtitle: [r.favorite ? '★ Favorite' : '', `${r.servings} pers.`, ...r.tags].filter(Boolean).join(' · '), to: `/repas?recette=${r.id}` }));
  },
};

export const pantrySearch: SearchProvider = {
  label: 'Placards',
  async search(q) {
    const all = await db.pantry.toArray();
    return all
      .filter((p) => normalize(p.name).includes(q))
      .slice(0, 20)
      .map((p) => ({ id: p.id, title: p.name, subtitle: [PLACE_LABEL[p.place], qtyLabel(p.qty, p.unit)].filter(Boolean).join(' · '), to: `/repas?placard=${p.id}` }));
  },
};

export const foodSearch: SearchProvider = {
  label: 'Prix des articles',
  async search(q) {
    const all = await db.foods.toArray();
    return all
      .filter((f) => normalize([f.name, ...f.aliases].join(' ')).includes(q))
      .slice(0, 20)
      .map((f) => ({
        id: f.id,
        title: f.name,
        subtitle: STORE_IDS.map((s) => { const p = priceOf(f, s); return p ? `${STORES[s].name} ${p.estimated ? '≈ ' : ''}${money(p.amount, STORES[s].currency)}` : ''; }).filter(Boolean).join(' · ') || 'pas encore de prix',
        to: `/repas?aliment=${f.id}`,
      }));
  },
};
