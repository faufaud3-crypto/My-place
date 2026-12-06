import { db } from '../../core/db';
import type { SearchProvider } from '../../core/modules';
import { TK_STATUS, catInfo, search } from './logic';

export const tiktokSearch: SearchProvider = {
  label: 'TikTok',
  async search(q) {
    const all = await db.tkContents.toArray();
    return search(all, q)
      .slice(0, 20)
      .map((c) => ({ id: c.id, title: `${catInfo(c.category).emoji} ${c.title}`, subtitle: [TK_STATUS[c.status].label, catInfo(c.category).label, c.yearFr].filter(Boolean).join(' · '), to: `/tiktok?contenu=${c.id}` }));
  },
};
