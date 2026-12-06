import { db } from '../../core/db';
import type { SearchProvider } from '../../core/modules';
import { KIND_LABEL, MEDIA_STATUS, matchesMedia, progressLabel } from './logic';

export const mediaSearch: SearchProvider = {
  label: 'Films & séries',
  async search(q) {
    const all = await db.media.toArray();
    return all
      .filter((m) => matchesMedia(m, q))
      .slice(0, 20)
      .map((m) => ({ id: m.id, title: `${m.kind === 'film' ? '🎬' : '📺'} ${m.title}`, subtitle: [KIND_LABEL[m.kind], MEDIA_STATUS[m.status].label, progressLabel(m)].filter(Boolean).join(' · '), to: `/films?titre=${m.id}` }));
  },
};
