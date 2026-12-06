import { db } from '../../core/db';
import { normalize, type SearchProvider } from '../../core/modules';
import { STATUS } from './logic';

export const projectSearch: SearchProvider = {
  label: 'Projets',
  async search(q) {
    const all = await db.projects.toArray();
    return all
      .filter((p) => normalize([p.name, p.description ?? '', p.notes ?? '', p.nextAction ?? '', ...p.goals.map((g) => g.text)].join(' ')).includes(q))
      .slice(0, 20)
      .map((p) => ({ id: p.id, title: p.name, subtitle: STATUS[p.status].label, to: `/projets/${p.id}` }));
  },
};

export const entrySearch: SearchProvider = {
  label: 'Fiches de projets',
  async search(q) {
    const [entries, projects] = await Promise.all([db.projectEntries.toArray(), db.projects.toArray()]);
    const names = new Map(projects.map((p) => [p.id, p.name]));
    return entries
      .filter((e) => normalize(e.title + ' ' + e.content).includes(q))
      .slice(0, 30)
      .map((e) => ({ id: e.id, title: e.title || 'Fiche sans titre', subtitle: names.get(e.projectId), to: `/projets/${e.projectId}` }));
  },
};
