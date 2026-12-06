import { db } from '../../core/db';
import { normalize, type SearchProvider } from '../../core/modules';
import { freqLabel } from './logic';

export const choreSearch: SearchProvider = {
  label: 'Tâches ménagères',
  async search(q) {
    const [chores, rooms] = await Promise.all([db.chores.toArray(), db.rooms.toArray()]);
    const names = new Map(rooms.map((r) => [r.id, r.name]));
    return chores
      .filter((c) => normalize([c.name, c.notes ?? '', names.get(c.roomId ?? '') ?? '', ...c.subtasks.map((s) => s.title)].join(' ')).includes(q))
      .slice(0, 20)
      .map((c) => ({ id: c.id, title: c.name, subtitle: [names.get(c.roomId ?? ''), freqLabel(c.freq)].filter(Boolean).join(' · '), to: `/maison?tache=${c.id}` }));
  },
};

export const productSearch: SearchProvider = {
  label: 'Produits ménagers',
  async search(q) {
    const all = await db.products.toArray();
    return all
      .filter((p) => normalize([p.name, p.category, p.location, p.notes ?? ''].join(' ')).includes(q))
      .slice(0, 20)
      .map((p) => ({ id: p.id, title: p.name, subtitle: [p.category, p.location].filter(Boolean).join(' · '), to: `/maison?produit=${p.id}` }));
  },
};
