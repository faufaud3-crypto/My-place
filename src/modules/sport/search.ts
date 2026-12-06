import { db } from '../../core/db';
import { jourCourt } from '../../core/dates';
import { normalize, type SearchProvider } from '../../core/modules';
import { equipText, muscleInfo } from './logic';

export const sportSearch: SearchProvider = {
  label: 'Sport',
  async search(q) {
    const [exercises, workouts, sessions] = await Promise.all([db.spExercises.toArray(), db.spWorkouts.toArray(), db.spSessions.orderBy('date').reverse().toArray()]);
    const has = (...t: (string | undefined)[]) => t.some((x) => x && normalize(x).includes(q));
    return [
      ...workouts.filter((w) => has(w.name, w.note)).map((w) => ({ id: w.id, title: `${w.emoji ?? '💪'} ${w.name}`, subtitle: 'Séance', to: `/sport?onglet=seances` })),
      ...exercises.filter((e) => has(e.name, e.tips, muscleInfo(e.muscle).label)).slice(0, 15).map((e) => ({ id: e.id, title: e.name, subtitle: `Exercice · ${muscleInfo(e.muscle).label} · ${equipText(e.equipment)}`, to: `/sport?exercice=${e.id}` })),
      ...sessions.filter((s) => s.status === 'faite' && has(s.name, s.note)).slice(0, 10).map((s) => ({ id: s.id, title: s.name, subtitle: `Séance faite · ${jourCourt(s.date)}`, to: `/sport?seance=${s.id}` })),
    ];
  },
};
