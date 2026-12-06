import { db } from '../../core/db';
import { normalize, type SearchProvider } from '../../core/modules';
import { BUILTIN_QUOTES } from './data';
import { quoteSource } from './logic';

export const quoteSearch: SearchProvider = {
  label: 'Citations',
  async search(q) {
    const custom = await db.quotes.toArray();
    return [...custom, ...BUILTIN_QUOTES]
      .filter((x) => normalize(`${x.text} ${x.film} ${x.who ?? ''}`).includes(q))
      .slice(0, 12)
      .map((x) => ({ id: 'q-' + x.id, title: `« ${x.text.length > 70 ? x.text.slice(0, 68) + '…' : x.text} »`, subtitle: quoteSource(x), to: `/citations?q=${encodeURIComponent(x.film)}` }));
  },
};
