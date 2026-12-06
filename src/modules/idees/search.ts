import { db } from '../../core/db';
import { normalize, type SearchProvider } from '../../core/modules';
import { ideaTitle } from './logic';

export const ideaSearch: SearchProvider = {
  label: 'Idées',
  async search(q) {
    const all = await db.ideas.toArray();
    return all
      .filter((i) => normalize(i.text).includes(q))
      .slice(0, 30)
      .map((i) => ({ id: i.id, title: ideaTitle(i), subtitle: i.status === 'inbox' ? 'À trier' : 'Classée', to: `/idees?idee=${i.id}` }));
  },
};
