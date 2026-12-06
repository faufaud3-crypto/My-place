import { db } from '../../core/db';
import { normalize, type SearchProvider } from '../../core/modules';
import { relatif } from '../../core/dates';

export const taskSearch: SearchProvider = {
  label: 'Tâches',
  async search(q) {
    const all = await db.tasks.toArray();
    return all
      .filter((t) => normalize([t.title, t.notes ?? '', ...t.subtasks.map((s) => s.title)].join(' ')).includes(q))
      .slice(0, 30)
      .map((t) => ({
        id: t.id,
        title: t.title,
        subtitle: t.status === 'fait' ? 'Faite' : t.date ? relatif(t.date) : 'Sans date',
        to: `/calendrier?tache=${t.id}`,
      }));
  },
};

export const eventSearch: SearchProvider = {
  label: 'Rendez-vous',
  async search(q) {
    const all = await db.events.toArray();
    return all
      .filter((e) => normalize([e.title, e.location ?? '', e.notes ?? ''].join(' ')).includes(q))
      .slice(0, 30)
      .map((e) => ({ id: e.id, title: e.title, subtitle: relatif(e.date), to: `/calendrier?rdv=${e.id}` }));
  },
};
