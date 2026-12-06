import { db } from '../../core/db';
import type { SpMode } from '../../core/types';
import { blankExercise, blankItem, blankWorkout } from './logic';

/** Bibliothèque de départ (modifiable et supprimable). Les photos sont à ajouter soi-même. */
const BASE: [string, string, SpMode, string[], string][] = [
  ['Squat', 'jambes', 'reps', [], 'Pieds largeur d’épaules, pointes légèrement ouvertes. Pousse les fesses en arrière comme pour t’asseoir, dos droit, genoux dans l’axe des pieds. Descends aussi bas que c’est confortable.'],
  ['Squat gobelet', 'jambes', 'reps', ['halteres'], 'Tiens un haltère contre la poitrine, coudes vers le bas. Même mouvement que le squat, buste bien droit.'],
  ['Fentes avant', 'jambes', 'reps', [], 'Grand pas en avant, descends le genou arrière vers le sol. Le genou avant reste au-dessus de la cheville. Alterne les jambes.'],
  ['Fentes avec haltères', 'jambes', 'reps', ['halteres'], 'Un haltère dans chaque main, bras le long du corps. Même mouvement que les fentes avant.'],
  ['Chaise contre le mur', 'jambes', 'time', [], 'Dos collé au mur, cuisses parallèles au sol, genoux à 90°. Respire calmement et tiens la position.'],
  ['Montées sur chaise', 'jambes', 'reps', ['chaise'], 'Monte sur une chaise stable ou une marche en poussant sur le talon, puis redescends en contrôlant. Alterne les jambes.'],
  ['Pont fessier', 'fessiers', 'reps', [], 'Allongée sur le dos, genoux pliés, pieds à plat. Monte le bassin en serrant les fessiers, marque une pause en haut, redescends doucement.'],
  ['Pont fessier avec haltère', 'fessiers', 'reps', ['halteres'], 'Comme le pont fessier, avec un haltère posé sur le bassin et tenu à deux mains.'],
  ['Pas latéraux avec élastique', 'fessiers', 'reps', ['elastique'], 'Mini-bande au-dessus des genoux ou aux chevilles, légère flexion. Fais des pas sur le côté en gardant la tension.'],
  ['Ruades à quatre pattes', 'fessiers', 'reps', [], 'À quatre pattes, dos plat. Pousse un talon vers le plafond, jambe pliée, sans cambrer le bas du dos. Change de côté.'],
  ['Soulevé de terre jambes tendues', 'fessiers', 'reps', ['halteres'], 'Haltères devant les cuisses, genoux légèrement fléchis. Bascule le buste en poussant les fesses en arrière, dos droit, puis remonte en serrant les fessiers.'],
  ['Rowing haltère un bras', 'dos', 'reps', ['halteres'], 'Une main et un genou en appui (chaise, banc ou canapé), dos plat. Tire l’haltère vers la hanche, coude près du corps.'],
  ['Tirage élastique', 'dos', 'reps', ['elastique'], 'Élastique accroché devant toi à hauteur de poitrine. Tire vers toi en rapprochant les omoplates, coudes près du corps.'],
  ['Superman', 'dos', 'reps', [], 'Allongée sur le ventre, décolle doucement bras et jambes du sol, regard vers le sol. Tiens une seconde puis relâche.'],
  ['Tractions', 'dos', 'reps', ['barre_traction'], 'Mains un peu plus larges que les épaules. Tire jusqu’à passer le menton au-dessus de la barre, redescends en contrôlant.'],
  ['Pompes', 'pectoraux', 'reps', [], 'Mains un peu plus larges que les épaules, corps gainé de la tête aux pieds. Descends la poitrine vers le sol, coudes à environ 45°.'],
  ['Pompes sur les genoux', 'pectoraux', 'reps', [], 'Comme les pompes, en appui sur les genoux. Garde une ligne droite des genoux à la tête.'],
  ['Développé au sol avec haltères', 'pectoraux', 'reps', ['halteres'], 'Allongée sur le dos, genoux pliés. Pousse les haltères vers le plafond puis redescends jusqu’à ce que les coudes touchent le sol.'],
  ['Développé épaules', 'epaules', 'reps', ['halteres'], 'Assise ou debout, haltères à hauteur des épaules. Pousse vers le haut sans cambrer, puis redescends lentement.'],
  ['Élévations latérales', 'epaules', 'reps', ['halteres'], 'Haltères légers, bras presque tendus. Monte les bras sur les côtés jusqu’à hauteur d’épaules, puis redescends lentement.'],
  ['Curl biceps', 'bras', 'reps', ['halteres'], 'Coudes collés au corps, monte les haltères vers les épaules sans balancer le buste.'],
  ['Curl biceps élastique', 'bras', 'reps', ['elastique'], 'Pieds sur l’élastique, coudes collés au corps. Monte les mains vers les épaules.'],
  ['Dips sur chaise', 'bras', 'reps', ['chaise'], 'Mains sur le bord d’une chaise stable, fesses dans le vide. Plie les coudes vers l’arrière pour descendre, puis pousse pour remonter.'],
  ['Extension triceps', 'bras', 'reps', ['halteres'], 'Un haltère tenu à deux mains au-dessus de la tête. Plie les coudes pour le descendre derrière la nuque, puis tends les bras.'],
  ['Gainage planche', 'abdos', 'time', [], 'Sur les avant-bras, coudes sous les épaules, corps aligné. Serre le ventre et les fessiers, respire normalement.'],
  ['Gainage latéral', 'abdos', 'time', [], 'Sur un avant-bras, corps aligné de côté, bassin levé. Fais les deux côtés.'],
  ['Crunch', 'abdos', 'reps', [], 'Allongée, genoux pliés. Enroule le haut du dos en soufflant, sans tirer sur la nuque.'],
  ['Dead bug', 'abdos', 'reps', [], 'Sur le dos, bras vers le plafond, genoux à 90°. Allonge un bras et la jambe opposée sans décoller le bas du dos. Alterne.'],
  ['Relevés de jambes', 'abdos', 'reps', [], 'Allongée, mains sous les fesses. Monte les jambes tendues vers le plafond puis redescends lentement sans toucher le sol.'],
  ['Mountain climbers', 'cardio', 'time', [], 'En position de pompe, ramène les genoux vers la poitrine l’un après l’autre, à ton rythme.'],
  ['Jumping jacks', 'cardio', 'time', [], 'Saute en écartant bras et jambes, puis reviens pieds joints. Version douce : un pas sur le côté au lieu de sauter.'],
  ['Montées de genoux', 'cardio', 'time', [], 'Sur place, monte les genoux vers la hauteur des hanches en alternant, bras actifs.'],
  ['Corde à sauter', 'cardio', 'time', ['corde'], 'Petits sauts sur l’avant des pieds, coudes près du corps, poignets qui tournent.'],
  ['Burpees', 'corps_entier', 'reps', [], 'Squat, mains au sol, pieds en arrière (planche), retour des pieds, puis petit saut. Version douce : sans saut et en reculant un pied après l’autre.'],
  ['Kettlebell swing', 'corps_entier', 'reps', ['kettlebell'], 'Pieds écartés, balance la kettlebell entre les jambes puis pousse les hanches vers l’avant pour la monter à hauteur de poitrine. Le mouvement vient des hanches, pas des bras.'],
  ['Chat-vache', 'mobilite', 'time', [], 'À quatre pattes : arrondis le dos en expirant, puis creuse doucement en inspirant. Mouvement lent.'],
  ['Posture de l’enfant', 'mobilite', 'time', [], 'Assise sur les talons, buste penché en avant, bras allongés devant. Respire profondément.'],
  ['Étirement des ischio-jambiers', 'mobilite', 'time', [], 'Jambe tendue devant toi, penche-toi doucement en avant, dos droit, jusqu’à sentir l’étirement derrière la cuisse. Fais les deux côtés.'],
  ['Fente basse (ouverture de hanches)', 'mobilite', 'time', [], 'Un genou au sol, l’autre pied devant. Avance doucement le bassin pour étirer l’avant de la hanche. Change de côté.'],
];

export async function seedSport(): Promise<void> {
  if ((await db.spExercises.count()) > 0) return;
  const list = BASE.map(([name, muscle, mode, equipment, tips]) => blankExercise({ name, muscle, mode, equipment, tips }));
  await db.spExercises.bulkAdd(list);
  const ex = (n: string) => list.find((e) => e.name === n)!;
  await db.spWorkouts.add(
    blankWorkout({
      name: 'Full body maison',
      emoji: '🏡',
      note: 'Une séance d’exemple : modifie-la ou supprime-la librement.',
      items: [
        blankItem(ex('Squat'), 60),
        blankItem(ex('Pompes sur les genoux'), 60, { reps: 10 }),
        blankItem(ex('Pont fessier'), 45, { reps: 15 }),
        blankItem(ex('Rowing haltère un bras'), 60, { reps: 10 }),
        blankItem(ex('Gainage planche'), 45),
        blankItem(ex('Jumping jacks'), 30, { sets: 2 }),
      ],
    }),
  );
}
