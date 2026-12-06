import { db, getKV, newId, setKV } from '../../core/db';
import type { ChoreFreq } from '../../core/types';
import { DEFAULT_PEOPLE, PEOPLE_KEY } from './logic';

export const DEFAULT_ROOMS = ['Cuisine', 'Salon', 'Chambre', 'Salle de bain', 'WC', 'Entrée', 'Balcon'];

/** Pièces et personnes de départ (modifiables ensuite). Aucune tâche n'est imposée. */
export async function seedMaison(): Promise<void> {
  if ((await db.rooms.count()) === 0) {
    await db.rooms.bulkAdd(DEFAULT_ROOMS.map((name, order) => ({ id: newId(), name, order })));
  }
  if (!(await getKV(PEOPLE_KEY, null))) await setKV(PEOPLE_KEY, DEFAULT_PEOPLE);
}

/** Idées de tâches courantes, proposées (jamais imposées) quand la liste est vide. */
export const CHORE_SUGGESTIONS: { name: string; room: string | null; freq: ChoreFreq; min: number }[] = [
  { name: 'Vaisselle / lave-vaisselle', room: 'Cuisine', freq: { kind: 'jour' }, min: 15 },
  { name: 'Essuyer le plan de travail', room: 'Cuisine', freq: { kind: 'jour' }, min: 5 },
  { name: 'Sortir les poubelles', room: 'Cuisine', freq: { kind: 'xsemaine', times: 2 }, min: 5 },
  { name: 'Nettoyer l’évier et les plaques', room: 'Cuisine', freq: { kind: 'semaine' }, min: 15 },
  { name: 'Nettoyer le frigo', room: 'Cuisine', freq: { kind: 'mois' }, min: 30 },
  { name: 'Nettoyer le four', room: 'Cuisine', freq: { kind: '3mois' }, min: 45 },
  { name: 'Aspirateur', room: 'Salon', freq: { kind: 'xsemaine', times: 2 }, min: 30 },
  { name: 'Serpillière', room: 'Salon', freq: { kind: 'semaine' }, min: 30 },
  { name: 'Dépoussiérer les meubles', room: 'Salon', freq: { kind: 'semaine' }, min: 15 },
  { name: 'Changer les draps', room: 'Chambre', freq: { kind: '2semaines' }, min: 20 },
  { name: 'Ranger la chambre', room: 'Chambre', freq: { kind: 'semaine' }, min: 15 },
  { name: 'Douche / baignoire', room: 'Salle de bain', freq: { kind: 'semaine' }, min: 20 },
  { name: 'Lavabo et miroir', room: 'Salle de bain', freq: { kind: 'semaine' }, min: 10 },
  { name: 'Nettoyer les WC', room: 'WC', freq: { kind: 'semaine' }, min: 10 },
  { name: 'Secouer le paillasson', room: 'Entrée', freq: { kind: '2semaines' }, min: 5 },
  { name: 'Nettoyer le balcon', room: 'Balcon', freq: { kind: 'mois' }, min: 30 },
  { name: 'Lessive', room: null, freq: { kind: 'xsemaine', times: 2 }, min: 15 },
  { name: 'Laver les vitres', room: null, freq: { kind: '3mois' }, min: 60 },
];
