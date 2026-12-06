import { db } from '../../core/db';
import type { SearchProvider } from '../../core/modules';
import { matchesGoal, statusLabel } from './logic';

export const goalSearch: SearchProvider = {
  label: 'Objectifs',
  async search(q) {
    const all = await db.goals.toArray();
    return all
      .filter((g) => matchesGoal(g, q))
      .slice(0, 20)
      .map((g) => ({ id: g.id, title: `${g.emoji} ${g.title}`, subtitle: `${g.kind === 'habitude' ? 'Habitude' : 'Objectif'} · ${statusLabel(g)}`, to: `/objectifs?objectif=${g.id}` }));
  },
};
