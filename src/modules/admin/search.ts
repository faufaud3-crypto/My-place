import { db } from '../../core/db';
import type { SearchProvider } from '../../core/modules';
import { AD_STATUS, adCat, matchesProcedure } from './logic';

export const adminSearch: SearchProvider = {
  label: 'Démarches',
  async search(q) {
    const all = await db.adProcedures.toArray();
    return all
      .filter((a) => matchesProcedure(a, q))
      .slice(0, 20)
      .map((a) => ({ id: a.id, title: `${adCat(a.category).emoji} ${a.name}`, subtitle: [AD_STATUS[a.status].label, a.organisme].filter(Boolean).join(' · '), to: `/administratif?demarche=${a.id}` }));
  },
};
