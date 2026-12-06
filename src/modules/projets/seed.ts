import { db, newId } from '../../core/db';
import { blankProject, section } from './logic';

/** Les trois projets actuels, créés une seule fois. */
export async function seedProjects(): Promise<void> {
  let creation = await db.categories.filter((c) => c.name === 'Création').first();
  if (!creation) {
    creation = { id: newId(), name: 'Création', color: '#F10393', order: (await db.categories.count()) + 1 };
    await db.categories.add(creation);
  }
  const projects = [
    blankProject({
      name: 'TikTok Nostalgie années 2000',
      description:
        'Des vidéos nostalgiques sur les années 2000 : dessins animés, films, séries, jouets, jeux vidéo, souvenirs d’enfance, quiz. Le module TikTok complet (calendrier éditorial, statistiques) arrivera à l’étape 7.',
      categoryId: creation.id,
      cover: { kind: 'gradient', value: '#1C1859,#F10393' },
      sections: ['Idées de contenus', 'Calendrier éditorial', 'Scripts & descriptions', 'Suivi des publications', 'Statistiques'].map(section),
    }),
    blankProject({
      name: 'Les Chroniques de Demyoria',
      description: 'Mon univers : lore, personnages, royaumes, magie et épisodes.',
      categoryId: creation.id,
      cover: { kind: 'gradient', value: '#3A345B,#D183A9' },
      sections: ['Univers & lore', 'Personnages', 'Lieux & royaumes', 'Système de magie', 'Illustrations & références', 'Idées d’épisodes'].map(section),
    }),
    blankProject({
      name: 'Livre de coloriage The It Girl',
      description: 'Livre de coloriage publié sur Amazon KDP.',
      categoryId: creation.id,
      kind: 'publie',
      status: 'publie',
      cover: { kind: 'gradient', value: '#FB8BA3,#FFD4C9' },
      sections: ['Idées de futurs livres', 'Notes'].map(section),
    }),
  ];
  await db.projects.bulkAdd(projects);
  await db.projectLogs.bulkAdd(projects.map((p) => ({ id: newId(), projectId: p.id, at: p.createdAt, text: 'Projet créé' })));
}
