import { db, newId, nowIso } from '../../core/db';
import { iso, jourCourt, jourLong, occurrencesBetween, shift, today } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { Category, ChoreFreq, MealSlot, PantryPlace, Priority, Project, ProjectStatus, Receipt, ReceiptLine, Recipe, Recurrence, Room } from '../../core/types';
import { blankEvent, blankTask, eventsBetween, formatMinutes, isOpen } from '../taches/logic';
import { blankProject, section, STATUS } from '../projets/logic';
import { blankChore, freqLabel } from '../maison/logic';
import { addToShopping } from '../courses/logic';
import { money } from '../budget/logic';
import {
  PLACE_LABEL, SLOT_LABEL, STORES, addLinesToShopping, addToPantry, blankIngredient, blankMeal, blankRecipe, expiryLabel, findFood, getRepasPrefs, guessRayon,
  placeForRayon, sameReceipt, saveImportedReceipt, storeFromText,
} from '../repas/logic';
import { cleanUnit, parseQty, qtyLabel } from '../repas/units';
import { TK_CATEGORIES, TK_FORMATS, TK_STATUS, blankContent, catInfo, hashtagHint, needsYear } from '../tiktok/logic';
import type { SpExercise, SpProgram, TkStatus } from '../../core/types';
import {
  EQUIPMENT, MUSCLES, WEEKDAY_NAMES, blankExercise, blankItem, blankProgram, blankWorkout, equipText, findExercise, getSportPrefs, itemLabel, progressOf, mainMetric, fmtMetric,
} from '../sport/logic';
import { AD_CATEGORIES, AD_STATUS, DOC_STATE, adCat, blankDoc, blankProcedure, deadlineLabel, isOpen as adIsOpen, saveProcedure, sortOpen } from '../admin/logic';
import type { AdDocState, AdStatus, MediaStatus } from '../../core/types';
import { blankGoal, deadlineText, freqLabel as goalFreq, progress as goalProgress, saveGoal, streakLabel, weekCount } from '../objectifs/logic';
import { MEDIA_STATUS, blankMedia, progressLabel as mediaProgress, saveMedia } from '../films/logic';

/* =====================================================================
 * Échange avec Claude par copier-coller. Rien ne quitte le téléphone tout
 * seul : c'est toi qui copies, colles et choisis ce qui est ajouté.
 * ===================================================================== */

/* ---------------- 1. Résumé à copier pour Claude ---------------- */

export interface SummaryOptions {
  days: number;
  taches: boolean;
  rdv: boolean;
  projets: boolean;
  menage: boolean;
  idees: boolean;
  repas?: boolean;
  tiktok?: boolean;
  sport?: boolean;
  admin?: boolean;
  objectifs?: boolean;
  films?: boolean;
}

export async function buildSummary(o: SummaryOptions): Promise<string> {
  const t0 = today();
  const end = shift(t0, o.days - 1);
  const [cats, projects, rooms] = await Promise.all([db.categories.orderBy('order').toArray(), db.projects.toArray(), db.rooms.orderBy('order').toArray()]);
  const catName = (id?: string | null) => (id ? cats.find((c) => c.id === id)?.name : undefined);
  const projName = (id?: string | null) => (id ? projects.find((p) => p.id === id)?.name : undefined);
  const out: string[] = [`Voici mon résumé My Place, du ${jourLong(t0)} au ${jourLong(end)} ${end.slice(0, 4)}.`, ''];

  if (o.taches) {
    const tasks = (await db.tasks.toArray()).filter(isOpen);
    const lines: [string, string][] = [];
    for (const t of tasks) {
      const meta = [catName(t.categoryId), projName(t.projectId) && `projet ${projName(t.projectId)}`, t.priority === 'haute' && 'priorité haute', t.estimatedMin && `~${formatMinutes(t.estimatedMin)}`, t.dueDate && `échéance ${t.dueDate}`]
        .filter(Boolean)
        .join(', ');
      const label = `${t.title}${meta ? ` (${meta})` : ''}`;
      if (!t.date) lines.push(['9999', `- Sans date : ${label}`]);
      else if (t.date < t0) lines.push(['0000' + t.date, `- À replanifier (prévue le ${jourCourt(t.date)}) : ${label}`]);
      else if (t.date <= end) lines.push([t.date, `- ${jourCourt(t.date)} : ${label}${t.recurrence ? ' [répétée]' : ''}`]);
      if (t.recurrence && t.date && t.date >= t0)
        for (const d of occurrencesBetween(t.recurrence, t.date, shift(t.date, 1), end)) lines.push([d, `- ${jourCourt(d)} : ${label} [répétée]`]);
    }
    const focus = tasks.filter((t) => t.focusDate === t0).map((t) => t.title);
    out.push('TÂCHES');
    out.push(...(lines.length ? lines.sort((a, b) => a[0].localeCompare(b[0])).map((l) => l[1]) : ['- (aucune)']));
    if (focus.length) out.push(`Mes 3 priorités d’aujourd’hui : ${focus.join(' · ')}`);
    out.push('');
  }
  if (o.rdv) {
    const evs = await eventsBetween(t0, end);
    out.push('RENDEZ-VOUS');
    out.push(
      ...(evs.length
        ? evs.map(({ event: e, date }) => `- ${jourCourt(date)}${e.allDay ? ' (journée)' : ` ${e.start ?? ''}${e.end ? '–' + e.end : ''}`} : ${e.title}${e.location ? ` (${e.location})` : ''}`)
        : ['- (aucun)']),
    );
    out.push('');
  }
  if (o.projets) {
    const act = projects.filter((p) => !p.parentId && ['en_cours', 'a_commencer', 'en_pause', 'idee'].includes(p.status));
    out.push('PROJETS');
    out.push(...(act.length ? act.map((p) => `- ${p.name} [${STATUS[p.status].label}]${p.nextAction ? ` — prochaine action : ${p.nextAction}` : ''}`) : ['- (aucun)']));
    out.push('');
  }
  if (o.menage) {
    const [slots, chores] = await Promise.all([db.choreSlots.where('date').between(t0, end, true, true).toArray(), db.chores.toArray()]);
    const byId = new Map(chores.map((c) => [c.id, c]));
    const planned = slots.filter((s) => !s.doneAt && byId.has(s.choreId)).sort((a, b) => a.date.localeCompare(b.date));
    out.push('MÉNAGE PRÉVU');
    out.push(
      ...(planned.length
        ? planned.map((s) => {
            const c = byId.get(s.choreId)!;
            const r = rooms.find((x) => x.id === c.roomId)?.name;
            return `- ${jourCourt(s.date)} : ${c.name}${r ? ` (${r})` : ''}${c.estimatedMin ? `, ${formatMinutes(c.estimatedMin)}` : ''}`;
          })
        : ['- (rien de planifié)']),
    );
    const waiting = chores.filter((c) => c.nextDue && c.nextDue <= t0 && !planned.some((s) => s.choreId === c.id));
    if (waiting.length) out.push(`À faire quand je peux : ${waiting.map((c) => c.name).join(', ')}`);
    out.push('');
  }
  if (o.idees) {
    const ideas = (await db.ideas.toArray()).filter((i) => i.status === 'inbox');
    out.push('IDÉES EN ATTENTE');
    out.push(...(ideas.length ? ideas.map((i) => `- ${i.text.split('\n')[0]}`) : ['- (aucune)']));
    out.push('');
  }
  if (o.repas) {
    const [meals, recipes, pantry] = await Promise.all([db.meals.where('date').between(t0, end, true, true).toArray(), db.recipes.toArray(), db.pantry.toArray()]);
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const order: Record<MealSlot, number> = { matin: 0, midi: 1, soir: 2 };
    out.push('REPAS PRÉVUS');
    out.push(
      ...(meals.length
        ? meals
            .sort((a, b) => a.date.localeCompare(b.date) || order[a.slot] - order[b.slot])
            .map((m) => `- ${jourCourt(m.date)} ${SLOT_LABEL[m.slot].toLowerCase()} : ${(m.recipeId && byId.get(m.recipeId)?.name) || m.title} (${m.servings} pers.)`)
        : ['- (aucun)']),
    );
    const soon = pantry.filter((p) => expiryLabel(p, t0));
    if (soon.length) out.push(`À consommer bientôt : ${soon.map((p) => `${p.name} (${expiryLabel(p, t0)!.toLowerCase()})`).join(', ')}`);
    const frozen = pantry.filter((p) => p.recipeId);
    if (frozen.length) out.push(`Plats maison au congélateur : ${frozen.map((p) => `${p.name} (${qtyLabel(p.qty, p.unit)})`).join(', ')}`);
    const stock = pantry.filter((p) => !p.recipeId).map((p) => p.name);
    if (stock.length) out.push(`Dans mes placards : ${stock.slice(0, 60).join(', ')}`);
    if (recipes.length)
      out.push(`Mes recettes : ${[...recipes].sort((a, b) => Number(b.favorite) - Number(a.favorite)).slice(0, 50).map((r) => r.name + (r.favorite ? ' ★' : '')).join(', ')}`);
    out.push('');
  }
  if (o.tiktok) {
    const all = await db.tkContents.toArray();
    const planned = all.filter((c) => c.status !== 'idee' && c.status !== 'publie').sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
    out.push('TIKTOK NOSTALGIE');
    out.push(
      ...(planned.length
        ? planned.map((c) => `- ${c.date ? jourCourt(c.date) : 'sans date'} : ${c.title} [${TK_STATUS[c.status].label}, ${catInfo(c.category).label}${c.yearFr ? `, ${c.yearFr}` : ''}]`)
        : ['- (rien en préparation)']),
    );
    const ideas = all.filter((c) => c.status === 'idee');
    if (ideas.length) out.push(`Idées en réserve : ${ideas.slice(0, 40).map((c) => c.title).join(', ')}`);
    const pub = all.filter((c) => c.status === 'publie').sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')).slice(0, 10);
    if (pub.length) out.push(`Dernières vidéos publiées : ${pub.map((c) => c.title).join(', ')}`);
    out.push('');
  }
  if (o.sport) {
    const [sessions, workouts, programs, exercises, prefs] = await Promise.all([
      db.spSessions.orderBy('date').toArray(), db.spWorkouts.toArray(), db.spPrograms.toArray(), db.spExercises.toArray(), getSportPrefs(),
    ]);
    const exById = new Map(exercises.map((e) => [e.id, e]));
    const done = sessions.filter((s) => s.status === 'faite');
    const recent = done.filter((s) => s.date >= shift(t0, -28));
    out.push('SPORT');
    out.push(`Séances des 4 dernières semaines (${recent.length}) :`);
    out.push(
      ...(recent.length
        ? recent.map((s) => `- ${jourCourt(s.date)} : ${s.name}${s.durationMin ? `, ${s.durationMin} min` : ''}${s.feeling ? `, ressenti ${s.feeling}/5` : ''}${s.note ? ` (${s.note})` : ''}`)
        : ['- (aucune)']),
    );
    for (const w of workouts) out.push(`Séance « ${w.name} » : ${w.items.map((i) => `${exById.get(i.exerciseId)?.name ?? '?'} ${itemLabel(i, exById.get(i.exerciseId)?.mode ?? 'reps')}`).join(' ; ') || '(vide)'}`);
    for (const p of programs.filter((x) => x.active))
      out.push(`Programme « ${p.name} » : ${[...p.days].sort().map((d) => WEEKDAY_NAMES[d - 1]).join(', ') || 'sans jours'} → ${p.workoutIds.map((id) => workouts.find((w) => w.id === id)?.name).filter(Boolean).join(', ')}`);
    const prog = exercises
      .map((e) => ({ e, pts: progressOf(e.id, done) }))
      .filter((x) => x.pts.length)
      .map(({ e, pts }) => {
        const m = mainMetric(pts, e.mode);
        const vals = pts.map((p) => p.best[m]).filter((v): v is number => v != null);
        return vals.length ? `${e.name} ${fmtMetric(vals[0], m)} → ${fmtMetric(vals[vals.length - 1], m)} (${pts.length} fois)` : null;
      })
      .filter(Boolean);
    if (prog.length) out.push(`Progrès (première → dernière fois) : ${prog.slice(0, 25).join(' ; ')}`);
    out.push(`Mon matériel : ${equipText(prefs.equipment)}`);
    out.push('');
  }
  if (o.admin) {
    const list = sortOpen((await db.adProcedures.toArray()).filter(adIsOpen));
    out.push('DÉMARCHES ADMINISTRATIVES EN COURS');
    out.push(
      ...(list.length
        ? list.map((a) => {
            const missing = a.docs.filter((d) => d.state === 'manquant').map((d) => d.name);
            const meta = [AD_STATUS[a.status].label, a.organisme, adCat(a.category).label, deadlineLabel(a, t0), a.nextAction && `prochaine action : ${a.nextAction}${a.nextActionDate ? ` (${jourCourt(a.nextActionDate)})` : ''}`, missing.length && `documents à rassembler : ${missing.join(', ')}`]
              .filter(Boolean)
              .join(' · ');
            return `- ${a.name} — ${meta}`;
          })
        : ['- (aucune)']),
    );
    out.push('');
  }
  if (o.objectifs) {
    const [goals, tasks] = await Promise.all([db.goals.toArray(), db.tasks.toArray()]);
    const open = goals.filter((g) => g.status === 'en_cours');
    out.push('MES OBJECTIFS EN COURS');
    out.push(
      ...(open.length
        ? open.map((g) => {
            if (g.kind === 'habitude') return `- Habitude : ${g.title} — ${goalFreq(g.perWeek)} · ${weekCount(g, t0)} fois cette semaine${streakLabel(g, t0) ? ` · ${streakLabel(g, t0)}` : ''}`;
            const pr = goalProgress(g, tasks);
            const todo = g.steps.filter((x) => !x.done).map((x) => x.text);
            return `- Objectif : ${g.title} — ${pr.total ? `${pr.done}/${pr.total} étapes` : 'sans étapes'}${g.deadline ? ` · ${deadlineText(g, t0)}` : ''}${todo.length ? ` · reste : ${todo.slice(0, 8).join(', ')}` : ''}`;
          })
        : ['- (aucun)']),
    );
    out.push('');
  }
  if (o.films) {
    const media = await db.media.toArray();
    const by = (st: MediaStatus) => media.filter((m) => m.status === st);
    const name = (m: (typeof media)[number]) => `${m.title}${m.kind === 'serie' ? ' (série)' : ''}`;
    out.push('FILMS & SÉRIES');
    out.push(`- En cours : ${by('en_cours').map((m) => `${name(m)}${mediaProgress(m) ? ' ' + mediaProgress(m) : ''}`).join(', ') || '(rien)'}`);
    out.push(`- À voir : ${by('a_voir').map(name).join(', ') || '(rien)'}`);
    const seen = by('vu').sort((a, b) => (b.watchedOn ?? '').localeCompare(a.watchedOn ?? '')).slice(0, 30);
    out.push(`- Vus récemment : ${seen.map((m) => `${name(m)}${m.rating ? ` ${m.rating}/5` : ''}${m.favorite ? ' ♥' : ''}`).join(', ') || '(rien)'}`);
    out.push('');
  }
  out.push(`Mes catégories : ${cats.map((c) => c.name).join(', ')}`);
  return out.join('\n').trim();
}

/* ---------------- 2. Texte à garder dans Claude ---------------- */

export async function buildInstructions(): Promise<string> {
  const [cats, projects, rooms, recipes, exercises, prefs] = await Promise.all([
    db.categories.orderBy('order').toArray(), db.projects.toArray(), db.rooms.orderBy('order').toArray(), db.recipes.toArray(), db.spExercises.toArray(), getSportPrefs(),
  ]);
  const active = projects.filter((p) => p.status !== 'archive').map((p) => p.name);
  return `J’utilise une app d’organisation personnelle appelée My Place. Quand je te demande de m’aider à planifier (tâches, rendez-vous, ménage, idées, projets, repas, recettes, courses, vidéos TikTok, séances de sport, démarches administratives, objectifs, habitudes, films et séries) ou de lire un ticket de caisse, termine ta réponse par un bloc à copier que l’app sait lire, en respectant exactement ce format :

#MYPLACE
TACHE | titre | date=2026-12-08 | categorie=Pro | priorite=haute | duree=30 | projet=Nom du projet | repeter=semaine | note=…
RDV | titre | date=2026-12-09 | debut=14:00 | fin=15:00 | lieu=… | categorie=Perso | note=…
IDEE | texte de l’idée
PROJET | nom | statut=a_commencer | description=… | prochaine=prochaine action
MENAGE | nom | piece=Cuisine | frequence=semaine | duree=15 | qui=moi
COURSES | article | quantite=2 | unite=kg
CATEGORIE | nom
REPAS | nom de la recette ou du repas | date=2026-12-08 | moment=soir | personnes=2
RECETTE | nom | personnes=4 | preparation=20 | cuisson=40 | etiquettes=Rapide, Batch cooking | congelable=oui
INGREDIENT | nom | quantite=250 | unite=g
ETAPE | texte de l’étape
PLACARD | article | quantite=2 | unite=pièce | lieu=frigo | peremption=2026-12-10
TICKET | Lidl | date=2026-10-23 | total=164.61
ARTICLE | nom lisible | prix=12.25 | quantite=0.307 | unite=kg | prixunitaire=49.90 | promo=oui | ticket=nom sur le ticket
TIKTOK | titre | categorie=dessins animés | sujet=Totally Spies | annee=2002 | format=Voix off | statut=idee | date=2026-12-10 | concept=… | description=texte #tag1 #tag2 #tag3 #tag4 #tag5
SCRIPT | une ligne du script
SEANCE | nom de la séance | emoji=🍑 | programme=Nom du programme | jours=lundi, jeudi
EXO | nom de l’exercice | series=3 | reps=12 | charge=8 | repos=60 | zone=fessiers | materiel=haltères
DEMARCHE | nom | organisme=… | categorie=impots | statut=a_faire | limite=2027-03-31 | prochaine=prochaine action | prochainedate=2026-12-15 | reference=… | note=…
DOCUMENT | nom du document | etat=manquant
OBJECTIF | titre | emoji=🎯 | limite=2027-03-31 | domaine=perso | projet=Nom du projet
ETAPE | une étape de l’objectif
HABITUDE | titre | emoji=💧 | fois=3 | domaine=perso
FILM | titre | type=film | statut=a_voir | annee=2001 | genres=Comédie, Romance | saison=2 | episode=5 | note=4 | vu=2026-12-01 | avis=… | plateforme=Netflix
#FIN

Règles :
- Une ligne par élément. Seul le premier champ après le type est obligatoire ; tous les autres sont facultatifs.
- Dates au format AAAA-MM-JJ. Heures au format HH:MM. Durées en minutes.
- priorite = basse, normale ou haute (jamais d’urgence imposée).
- repeter = jour, semaine, mois ou an.
- statut (projet) = idee, a_commencer, en_cours ou en_pause.
- frequence (ménage) = jour, 2xsemaine, 3xsemaine, semaine, 2semaines, mois, 3mois, an ou besoin.
- qui (ménage) = moi, compagnon ou ensemble.
- moment (repas) = matin, midi ou soir. Si le repas correspond à une de mes recettes, écris son nom exact.
- Les lignes INGREDIENT et ETAPE suivent directement leur RECETTE. Unités : pièce, g, kg, ml, cl, l, c. à soupe, c. à café, pincée, tranche, gousse, sachet, boîte.
- lieu (placard) = placard, frigo ou congelateur.
- N’utilise pas le caractère | à l’intérieur d’un texte.

TikTok Nostalgie (années 2000) :
- categorie = ${TK_CATEGORIES.map((c) => c.label.toLowerCase()).join(', ')}.
- Pour un dessin animé ou une série, annee = l’année de diffusion en France (obligatoire).
- statut = idee, a_preparer, a_monter ou pret. format = ${TK_FORMATS.join(', ')} (ou autre).
- La description contient exactement 5 hashtags. Ton nostalgique, années 2000.
- Les lignes SCRIPT (une par ligne du script) suivent directement leur TIKTOK.

Sport :
- Les lignes EXO suivent directement leur SEANCE, dans l’ordre de la séance.
- reps = répétitions, OU duree = durée d’une série en secondes (gainage, cardio). charge en kg (facultatif), repos en secondes.
- Si l’exercice existe dans ma bibliothèque, écris son nom exact. Sinon, précise zone = ${MUSCLES.map((m) => m.id).join(', ')} et materiel = ${EQUIPMENT.map((e) => e.label.toLowerCase()).join(', ')} (rien = poids du corps).
- programme et jours sont facultatifs : ils rangent la séance dans un programme, sur ces jours de la semaine.

Démarches administratives :
- categorie = ${AD_CATEGORIES.map((c) => c.id).join(', ')}. statut = a_faire, en_cours, en_attente ou termine.
- limite = la date limite. Les lignes DOCUMENT (documents nécessaires) suivent directement leur DEMARCHE ; etat = manquant, pret ou envoye.
- Je vis en Suisse (et j’ai aussi parfois des démarches en France) : ne donne une date limite officielle que si tu en es sûr, sinon laisse-la vide.

Objectifs, habitudes, films :
- Les lignes ETAPE qui suivent un OBJECTIF sont ses étapes. domaine = perso ou pro. Pour une HABITUDE, fois = nombre de fois par semaine (7 = tous les jours) ; reste doux et réaliste.
- FILM : type = film ou serie ; statut = a_voir, en_cours ou vu ; note de 1 à 5 ; saison et episode = où j’en suis dans une série.

Tickets de caisse (quand je t’envoie la photo ou la capture d’un ticket) :
- Une ligne TICKET (magasin = Lidl ou Leclerc), puis une ligne ARTICLE par produit, juste en dessous.
- total = le montant final après les bons de réduction : « Ton Prix Lidl » chez Lidl, « Reste à payer » chez Leclerc (même si une partie est payée avec le bon d’achat de la carte).
- prix = ce qui est payé pour la ligne, après rabais. Une ligne « 4 x 4.55 » : quantite=4, prixunitaire=4.55, prix=18.20.
- Produit au poids (« 0.532 kg x 4.49 CHF/kg ») : quantite=0.532, unite=kg, prixunitaire=4.49.
- Un rabais ou une promo : intègre-le dans le prix de l’article et ajoute promo=oui.
- Donne un nom lisible en français (« ECO+LAIT 1/2 ECREME BRICK 6X1L » → « Lait demi-écrémé 6 × 1 L ») et garde le nom d’origine dans ticket=.
- Ignore les lignes de TVA, de bons et de paiement. Pour un ticket, réponds seulement avec le bloc, sans commentaire.
- Ton doux, jamais culpabilisant ; une journée chargée peut être allégée.

Mes catégories : ${cats.map((c) => c.name).join(', ')}
Mes projets : ${active.join(', ') || '(aucun)'}
Mes pièces : ${rooms.map((r) => r.name).join(', ')}
Mes magasins : Lidl Suisse (CHF), Leclerc France (EUR)
Mes recettes : ${recipes.map((r) => r.name).join(', ') || '(aucune pour l’instant)'}
Mon matériel de sport : ${equipText(prefs.equipment)}
Mes exercices : ${exercises.map((e) => e.name).sort((a, b) => a.localeCompare(b, 'fr')).join(', ') || '(aucun)'}`;
}

/* ---------------- 3. Lecture d'un texte venant de Claude ---------------- */

export type ImportKind = 'tache' | 'rdv' | 'idee' | 'projet' | 'menage' | 'courses' | 'categorie' | 'repas' | 'recette' | 'placard' | 'ticket' | 'tiktok' | 'seance' | 'demarche' | 'objectif' | 'habitude' | 'film';
type ChildKind = 'ingredient' | 'etape' | 'article' | 'script' | 'exo' | 'document';

export interface ImportItem {
  key: string;
  kind: ImportKind;
  title: string;
  fields: Record<string, string>;
  /** Résumé lisible des champs reconnus. */
  details: string[];
  /** Remarques douces (catégorie inconnue, date non comprise…). */
  warnings: string[];
  /** Lignes rattachées (ingrédients et étapes d'une recette, articles d'un ticket). */
  children?: { kind: ChildKind; title: string; fields: Record<string, string> }[];
  /** Décoché par défaut (ex. ticket déjà enregistré). */
  skip?: boolean;
}

export const KIND_LABEL: Record<ImportKind, string> = {
  tache: 'Tâche', rdv: 'Rendez-vous', idee: 'Idée', projet: 'Projet', menage: 'Tâche ménagère', courses: 'Courses', categorie: 'Catégorie',
  repas: 'Repas', recette: 'Recette', placard: 'Placards', ticket: 'Ticket', tiktok: 'TikTok', seance: 'Séance de sport', demarche: 'Démarche', objectif: 'Objectif', habitude: 'Habitude', film: 'Film / série',
};

const CHILD_KINDS: Record<string, ChildKind> = { ingredient: 'ingredient', ingredients: 'ingredient', etape: 'etape', step: 'etape', article: 'article', ligne: 'article', script: 'script', exo: 'exo', exercice: 'exo', exercise: 'exo', document: 'document', doc: 'document', piece: 'document' };

const KINDS: Record<string, ImportKind> = {
  tache: 'tache', taches: 'tache', task: 'tache', todo: 'tache',
  rdv: 'rdv', 'rendez-vous': 'rdv', rendezvous: 'rdv', evenement: 'rdv', event: 'rdv',
  idee: 'idee', idees: 'idee', idea: 'idee',
  projet: 'projet', project: 'projet',
  menage: 'menage', chore: 'menage',
  courses: 'courses', course: 'courses', achat: 'courses',
  categorie: 'categorie', category: 'categorie',
  repas: 'repas', meal: 'repas', menu: 'repas',
  recette: 'recette', recipe: 'recette',
  placard: 'placard', placards: 'placard', stock: 'placard', inventaire: 'placard', frigo: 'placard', congelateur: 'placard',
  ticket: 'ticket', receipt: 'ticket',
  tiktok: 'tiktok', video: 'tiktok', contenu: 'tiktok',
  seance: 'seance', workout: 'seance', entrainement: 'seance',
  demarche: 'demarche', administratif: 'demarche', dossier: 'demarche',
  objectif: 'objectif', objectifs: 'objectif', goal: 'objectif', but: 'objectif',
  habitude: 'habitude', habitudes: 'habitude', habit: 'habitude', routine: 'habitude',
  film: 'film', films: 'film', serie: 'film', series: 'film', movie: 'film',
};

/** Accepte « 2026-12-08 », « 08.12.2026 », « 8/12/2026 », « aujourd'hui », « demain ». */
export function parseDate(v: string): string | null {
  const s = normalize(v.trim());
  if (s === "aujourd'hui" || s === 'aujourdhui') return today();
  if (s === 'demain') return shift(today(), 1);
  if (s === 'apres-demain') return shift(today(), 2);
  const valid = (y: number, mo: number, d: number) => {
    const dt = new Date(y, mo - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? iso(dt) : null;
  };
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}

const parseTime = (v?: string) => {
  const m = v?.trim().match(/^(\d{1,2})[:h.](\d{2})?$/i);
  return m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : null;
};

export function parseImport(
  text: string,
  ctx: { categories: Category[]; projects: Project[]; rooms: Room[]; recipes?: Recipe[]; receipts?: Receipt[]; exercises?: SpExercise[] },
): { items: ImportItem[]; ignored: string[] } {
  const items: ImportItem[] = [];
  const ignored: string[] = [];
  const findCat = (n: string) => ctx.categories.find((c) => normalize(c.name) === normalize(n));
  const findProj = (n: string) => ctx.projects.find((p) => normalize(p.name) === normalize(n)) ?? ctx.projects.find((p) => normalize(p.name).includes(normalize(n)));
  const newCats = new Set<string>();
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim().replace(/^[-*•>]\s*/, '').replace(/^`+|`+$/g, '').trim();
    if (!line || /^#(myplace|fin)\b/i.test(line) || line.startsWith('```')) continue;
    const parts = line.split('|').map((p) => p.trim());
    // « EXO: Gainage | … » : le type suivi de deux-points est aussi accepté.
    const colon = parts[0].match(/^([A-Za-zÀ-ÿ-]+)\s*:\s*(.+)$/);
    if (colon && (KINDS[normalize(colon[1])] || CHILD_KINDS[normalize(colon[1])])) parts.splice(0, 1, colon[1], colon[2]);
    const head = normalize(parts[0]).replace(/\s+/g, '').replace(/:$/, '');
    const child = CHILD_KINDS[head];
    if (child && parts[1]) {
      const parent = items[items.length - 1];
      const ok =
        parent &&
        ((child === 'article' && parent.kind === 'ticket') || (child === 'script' && parent.kind === 'tiktok') || (child === 'exo' && parent.kind === 'seance') || (child === 'document' && parent.kind === 'demarche') || ((child === 'ingredient' || child === 'etape') && parent.kind === 'recette') || (child === 'etape' && parent.kind === 'objectif'));
      if (!ok) {
        ignored.push(raw.trim());
        continue;
      }
      const cf: Record<string, string> = {};
      for (const p of parts.slice(2)) {
        const i = p.indexOf('=');
        if (i > 0) cf[normalize(p.slice(0, i).trim())] = p.slice(i + 1).trim();
        else if (child === 'ingredient' && p) {
          // « INGREDIENT | farine | 200 | g » (sans « = »)
          if (cf.quantite === undefined && parseQty(p) != null) cf.quantite = p;
          else if (cf.unite === undefined) cf.unite = p;
        }
      }
      // Une étape peut contenir des « | » : on garde tout le texte.
      const title = child === 'etape' || child === 'script' ? parts.slice(1).join(' | ') : parts[1];
      (parent.children ??= []).push({ kind: child, title, fields: cf });
      continue;
    }
    const kind = KINDS[head];
    if (!kind || parts.length < 2 || !parts[1]) {
      if (line.includes('|') || /^[A-ZÉÈ]{3,}\b/.test(line)) ignored.push(raw.trim());
      continue;
    }
    const fields: Record<string, string> = {};
    for (const p of parts.slice(2)) {
      const i = p.indexOf('=');
      if (i > 0) fields[normalize(p.slice(0, i).trim())] = p.slice(i + 1).trim();
    }
    if (kind === 'film' && head.startsWith('serie') && !fields.type) fields.type = 'serie';
    const it: ImportItem = { key: newId(), kind, title: parts[1], fields, details: [], warnings: [] };
    const f = fields;
    if (f.date) {
      const d = parseDate(f.date);
      if (d) it.details.push(jourCourt(d));
      else it.warnings.push(`date « ${f.date} » non comprise : ${kind === 'rdv' ? 'aujourd’hui' : 'sans date'}`);
    }
    if (kind === 'rdv') {
      const a = parseTime(f.debut);
      const b = parseTime(f.fin);
      if (a) it.details.push(b ? `${a}–${b}` : a);
      else it.details.push('toute la journée');
      if (f.lieu) it.details.push(f.lieu);
    }
    if (f.categorie && ['tache', 'rdv', 'projet', 'categorie'].includes(kind)) {
      if (findCat(f.categorie)) it.details.push(findCat(f.categorie)!.name);
      else {
        it.details.push(`${f.categorie} (nouvelle catégorie)`);
        newCats.add(f.categorie);
      }
    }
    if (f.projet) {
      const p = findProj(f.projet);
      if (p) it.details.push(`projet ${p.name}`);
      else it.warnings.push(`projet « ${f.projet} » introuvable : non relié`);
    }
    if (f.priorite) it.details.push(`priorité ${normalize(f.priorite)}`);
    if (f.duree && Number(f.duree)) it.details.push(formatMinutes(Number(f.duree)));
    if (f.repeter) it.details.push(`répétée (${f.repeter})`);
    if (kind === 'projet' && f.statut) it.details.push(STATUS[toStatus(f.statut)].label);
    if (kind === 'menage') {
      it.details.push(freqLabel(toFreq(f.frequence)));
      if (f.piece) {
        const r = ctx.rooms.find((x) => normalize(x.name) === normalize(f.piece));
        if (r) it.details.push(r.name);
        else it.warnings.push(`pièce « ${f.piece} » inconnue : toute la maison`);
      }
      if (f.qui) it.details.push(f.qui);
    }
    if (kind === 'courses' && f.quantite) it.details.push(f.unite ? qtyLabel(parseQty(f.quantite), f.unite) : `× ${f.quantite}`);
    if (kind === 'repas') {
      it.details.push(SLOT_LABEL[toSlot(f.moment)]);
      if (f.personnes) it.details.push(`${f.personnes} pers.`);
      const r = ctx.recipes?.find((x) => normalize(x.name) === normalize(it.title));
      const inBlock = items.some((x) => x.kind === 'recette' && normalize(x.title) === normalize(it.title));
      it.details.push(r ? `recette ${r.name}` : inBlock ? 'avec la nouvelle recette' : 'repas libre (pas de recette à ce nom)');
      if (!f.date) it.warnings.push('pas de date : aujourd’hui');
    }
    if (kind === 'recette' && ctx.recipes?.some((x) => normalize(x.name) === normalize(it.title))) {
      it.warnings.push('une recette porte déjà ce nom : une deuxième sera créée');
      it.skip = true;
    }
    if (kind === 'tiktok') {
      const cat = toTkCategory(f.categorie);
      it.details.push(`${catInfo(cat).emoji} ${catInfo(cat).label}`);
      if (f.sujet) it.details.push(f.sujet);
      if (f.annee) it.details.push(f.annee);
      it.details.push(TK_STATUS[toTkStatus(f.statut)].label);
      if (f.format) it.details.push(f.format);
      if (needsYear({ category: cat }) && !parseInt(f.annee ?? '', 10)) it.warnings.push('année de diffusion en France manquante : à compléter dans l’app');
      if (f.description && !hashtagHint(f.description).ok) it.warnings.push(hashtagHint(f.description).label);
    }
    if (kind === 'placard') {
      if (f.quantite) it.details.push(qtyLabel(parseQty(f.quantite), f.unite ?? 'pièce'));
      it.details.push(PLACE_LABEL[toPlace(f.lieu, it.title)]);
      if (f.peremption) {
        const d = parseDate(f.peremption);
        if (d) it.details.push(`avant le ${jourCourt(d)}`);
        else it.warnings.push(`date « ${f.peremption} » non comprise`);
      }
    }
    if (kind === 'ticket') {
      const store = storeFromText(it.title);
      const total = parseMoney(f.total);
      if (!store) it.warnings.push('magasin non reconnu (Lidl ou Leclerc) : ce ticket ne sera pas ajouté');
      if (total == null) it.warnings.push('total manquant : ce ticket ne sera pas ajouté');
      if (store && total != null) {
        it.details.push(money(total, STORES[store].currency));
        const d = f.date ? parseDate(f.date) : null;
        if (ctx.receipts && sameReceipt(ctx.receipts, store, d ?? today(), total)) {
          it.warnings.push('un ticket identique est déjà enregistré');
          it.skip = true;
        }
      }
      if (!f.date) it.warnings.push('pas de date : aujourd’hui');
    }

    if (kind === 'categorie' && findCat(it.title)) it.warnings.push('existe déjà');
    items.push(it);
  }
  for (const it of items) {
    const ch = it.children ?? [];
    if (it.kind === 'recette') {
      if (it.fields.personnes) it.details.push(`${it.fields.personnes} pers.`);
      const ni = ch.filter((c) => c.kind === 'ingredient').length;
      const ns = ch.filter((c) => c.kind === 'etape').length;
      it.details.push(`${ni} ingrédient${ni > 1 ? 's' : ''}`, `${ns} étape${ns > 1 ? 's' : ''}`);
    }
    if (it.kind === 'tiktok' && ch.length) it.details.push(`script de ${ch.length} ligne${ch.length > 1 ? 's' : ''}`);
    if (it.kind === 'demarche') {
      const ff = it.fields;
      it.details.push(AD_STATUS[toAdStatus(ff.statut)].label, adCat(toAdCat(ff.categorie)).label);
      if (ff.organisme) it.details.push(ff.organisme);
      if (ff.limite) {
        const dl = parseDate(ff.limite);
        if (dl) it.details.push(`date limite ${jourCourt(dl)}`);
        else it.warnings.push(`date limite « ${ff.limite} » non comprise : sans date limite`);
      }
      if (ff.prochaine) it.details.push(`→ ${ff.prochaine}`);
      const docs = ch.filter((c) => c.kind === 'document');
      if (docs.length) it.details.push(`${docs.length} document${docs.length > 1 ? 's' : ''}`);
    }
    if (it.kind === 'objectif') {
      const ns = ch.filter((c) => c.kind === 'etape').length;
      if (ns) it.details.push(`${ns} étape${ns > 1 ? 's' : ''}`);
      if (it.fields.limite) {
        const dl = parseDate(it.fields.limite);
        if (dl) it.details.push(`pour le ${jourCourt(dl)}`);
        else it.warnings.push(`date « ${it.fields.limite} » non comprise : sans échéance`);
      }
    }
    if (it.kind === 'habitude') it.details.push(goalFreq(toPerWeek(it.fields.fois)));
    if (it.kind === 'film') {
      const m = toMediaFields(it);
      it.details.push(m.kind === 'serie' ? 'Série' : 'Film', MEDIA_STATUS[m.status].label);
      if (m.rating) it.details.push(`${m.rating}/5`);
      if (mediaProgress(m)) it.details.push(mediaProgress(m));
    }
    if (it.kind === 'seance') {
      const exos = ch.filter((c) => c.kind === 'exo');
      it.details.push(`${exos.length} exercice${exos.length > 1 ? 's' : ''}`);
      const fresh = exos.filter((c) => !findExercise(ctx.exercises ?? [], c.title)).map((c) => c.title);
      if (fresh.length) it.details.push(`nouveaux dans la bibliothèque : ${fresh.join(', ')}`);
      if (it.fields.programme) it.details.push(`programme ${it.fields.programme}`);
      if (it.fields.jours) {
        const days = toWeekdays(it.fields.jours);
        if (days.length) it.details.push(days.map((d) => WEEKDAY_NAMES[d - 1]).join(', '));
        else it.warnings.push(`jours « ${it.fields.jours} » non compris`);
      }
      if (!exos.length) it.warnings.push('aucun exercice : la séance sera vide');
    }
    if (it.kind === 'ticket') {
      const arts = ch.filter((c) => c.kind === 'article');
      const sum = arts.reduce((n, a) => n + (parseMoney(a.fields.prix) ?? 0), 0);
      it.details.push(`${arts.length} article${arts.length > 1 ? 's' : ''}${arts.length ? ` (somme ${sum.toFixed(2)})` : ''}`);
      if (arts.some((a) => /^(oui|yes|1|true)$/i.test(a.fields.promo ?? ''))) it.details.push('promos repérées');
    }
  }
  return { items, ignored };
}

const parseMoney = (v?: string) => {
  if (v == null) return null;
  const n = parseFloat(v.replace(/[^\d.,-]/g, '').replace(/’/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const toTkCategory = (v?: string): string => {
  const s = normalize(v ?? '').replace(/[’'_-]/g, ' ');
  const found = TK_CATEGORIES.find((c) => normalize(c.label).replace(/[’'_-]/g, ' ') === s || c.id.replace(/_/g, ' ') === s);
  if (found) return found.id;
  if (s.includes('dessin') || s.includes('anime')) return 'dessins_animes';
  if (s.includes('serie')) return 'series';
  if (s.includes('film')) return 'films';
  if (s.includes('jouet')) return 'jouets';
  if (s.includes('jeu')) return 'jeux_video';
  if (s.includes('quiz')) return 'quiz';
  if (s.includes('concept')) return 'concepts';
  return 'souvenirs';
};
const toTkStatus = (v?: string): TkStatus => {
  const s = normalize(v ?? '').replace(/[\s-]/g, '_');
  if (s.startsWith('a_prep') || s.startsWith('prep')) return 'a_preparer';
  if (s.startsWith('a_mont') || s.startsWith('mont')) return 'a_monter';
  if (s.startsWith('pret')) return 'pret';
  return 'idee';
};
const toAdStatus = (v?: string): AdStatus => {
  const s = normalize(v ?? '').replace(/[\s-]/g, '_');
  if (s.startsWith('en_c') || s === 'encours') return 'en_cours';
  if (s.startsWith('en_a') || s.startsWith('attente')) return 'en_attente';
  if (s.startsWith('termin') || s === 'fini' || s === 'fait') return 'termine';
  return 'a_faire';
};
const toAdCat = (v?: string): string => {
  const s = normalize(v ?? '');
  const c = AD_CATEGORIES.find((x) => x.id === s || normalize(x.label) === s || normalize(x.label).startsWith(s.slice(0, 5)));
  return c?.id ?? 'autre';
};
const toDocState = (v?: string): AdDocState => {
  const s = normalize(v ?? '');
  return (Object.keys(DOC_STATE) as AdDocState[]).find((k) => s.startsWith(k.slice(0, 4))) ?? (s.startsWith('pre') ? 'pret' : 'manquant');
};
const toWeekdays = (v: string): number[] => {
  const out = new Set<number>();
  for (const part of normalize(v).split(/[\s,;/]+|\bet\b/)) {
    const p = part.trim();
    if (p.length < 2) continue;
    const i = WEEKDAY_NAMES.findIndex((d) => d.startsWith(p.slice(0, 3)));
    if (i >= 0) out.add(i + 1);
  }
  return [...out].sort();
};
const toMuscle = (v?: string): string => {
  const s = normalize(v ?? '');
  const m = MUSCLES.find((x) => x.id === s.replace(/\s+/g, '_') || normalize(x.label) === s);
  if (m) return m.id;
  if (/fess|glute/.test(s)) return 'fessiers';
  if (/jamb|cuiss|quadri|ischio|mollet/.test(s)) return 'jambes';
  if (/dos/.test(s)) return 'dos';
  if (/pec|poitrine/.test(s)) return 'pectoraux';
  if (/epaul/.test(s)) return 'epaules';
  if (/bras|bicep|tricep/.test(s)) return 'bras';
  if (/abdo|gain|core|sangle/.test(s)) return 'abdos';
  if (/cardio/.test(s)) return 'cardio';
  if (/mobil|etir|souplesse|yoga/.test(s)) return 'mobilite';
  return 'corps_entier';
};
const toEquipment = (v?: string): string[] => {
  const s = normalize(v ?? '');
  if (!s || /poids du corps|aucun|rien/.test(s)) return [];
  return EQUIPMENT.filter((e) => {
    const l = normalize(e.label);
    return s.includes(l) || s.includes(e.id) || (e.id === 'halteres' && /haltere/.test(s)) || (e.id === 'elastique' && /elastique|bande/.test(s)) || (e.id === 'chaise' && /chaise|marche|step/.test(s));
  }).map((e) => e.id);
};
const yes = (v?: string) => /^(oui|yes|1|true|vrai)$/i.test((v ?? '').trim());
const toSlot = (v?: string): MealSlot => {
  const s = normalize(v ?? '');
  if (s.startsWith('mat') || s.includes('petit')) return 'matin';
  if (s.startsWith('mid') || s.includes('dejeuner')) return 'midi';
  return 'soir';
};
const toPlace = (v: string | undefined, name: string): PantryPlace => {
  const s = normalize(v ?? '');
  if (s.startsWith('frigo') || s.startsWith('refri')) return 'frigo';
  if (s.startsWith('congel') || s.startsWith('surgel')) return 'congelateur';
  if (s.startsWith('placard') || s.startsWith('cellier') || s.startsWith('epicerie')) return 'placard';
  return placeForRayon(guessRayon(name));
};

const toPerWeek = (v?: string) => Math.min(7, Math.max(1, parseInt(v ?? '', 10) || 3));
function toMediaFields(it: ImportItem) {
  const f = it.fields;
  const typ = normalize(f.type ?? '');
  const st = normalize(f.statut ?? '').replace(/[\s-]/g, '_');
  const status: MediaStatus = st.startsWith('vu') || st === 'termine' ? 'vu' : st.startsWith('en_cours') || st === 'commence' ? 'en_cours' : 'a_voir';
  const num = (v?: string) => (parseInt(v ?? '', 10) > 0 ? parseInt(v!, 10) : null);
  const rating = num(f.note);
  return blankMedia({
    title: it.title.trim(), kind: /serie|series/.test(typ) ? 'serie' : 'film', status, year: num(f.annee),
    genres: (f.genres ?? f.genre ?? '').split(',').map((g) => g.trim()).filter(Boolean),
    season: num(f.saison), episode: num(f.episode), rating: rating ? Math.min(5, rating) : null,
    watchedOn: f.vu ? parseDate(f.vu) : null, review: f.avis, platform: f.plateforme,
  });
}

function toStatus(v?: string): ProjectStatus {
  const s = normalize(v ?? '').replace(/[\s-]/g, '_');
  return (['idee', 'a_commencer', 'en_cours', 'en_pause'] as ProjectStatus[]).find((x) => x === s) ?? 'a_commencer';
}

function toFreq(v?: string): ChoreFreq {
  const s = normalize(v ?? 'semaine').replace(/\s/g, '');
  const m = s.match(/^(\d)x?(semaine|parsemaine|foisparsemaine)/);
  if (m) return { kind: 'xsemaine', times: Math.min(6, Math.max(2, +m[1])) };
  const map: Record<string, ChoreFreq['kind']> = {
    jour: 'jour', quotidien: 'jour', quotidienne: 'jour', semaine: 'semaine', hebdo: 'semaine', hebdomadaire: 'semaine',
    '2semaines': '2semaines', mois: 'mois', mensuel: 'mois', mensuelle: 'mois', '3mois': '3mois', trimestre: '3mois', an: 'an', annuel: 'an', besoin: 'besoin',
  };
  return { kind: map[s] ?? 'semaine' };
}

const toRecurrence = (v?: string): Recurrence | null => {
  const s = normalize(v ?? '');
  const freq = ({ jour: 'jour', semaine: 'semaine', mois: 'mois', an: 'an', annee: 'an' } as Record<string, Recurrence['freq']>)[s];
  return freq ? { freq, interval: 1 } : null;
};

/** Ajoute les éléments choisis. Renvoie le nombre d'éléments ajoutés. */
export async function applyImport(items: ImportItem[]): Promise<number> {
  let n = 0;
  const cats = await db.categories.orderBy('order').toArray();
  const projects = await db.projects.toArray();
  const rooms = await db.rooms.toArray();
  const people = ((await db.kv.get('maison.people'))?.value as { id: string; name: string }[] | undefined) ?? [];
  const palette = ['#D183A9', '#5468B8', '#3E9C7A', '#E39B3B', '#8A5BB8', '#A3683E'];
  const catId = async (name?: string) => {
    if (!name) return null;
    let c = cats.find((x) => normalize(x.name) === normalize(name));
    if (!c) {
      c = { id: newId(), name: name.trim(), color: palette[cats.length % palette.length], order: cats.length };
      await db.categories.add(c);
      cats.push(c);
    }
    return c.id;
  };
  const projId = (name?: string) => (name ? (projects.find((p) => normalize(p.name) === normalize(name)) ?? projects.find((p) => normalize(p.name).includes(normalize(name))))?.id ?? null : null);

  for (const it of items) {
    const f = it.fields;
    const date = f.date ? parseDate(f.date) : null;
    switch (it.kind) {
      case 'tache': {
        const rec = toRecurrence(f.repeter);
        const prio = (['basse', 'normale', 'haute'].includes(normalize(f.priorite ?? '')) ? normalize(f.priorite!) : 'normale') as Priority;
        await db.tasks.add(blankTask({
          title: it.title, date: date ?? (rec ? today() : null), priority: prio, categoryId: await catId(f.categorie), projectId: projId(f.projet),
          estimatedMin: Number(f.duree) || null, recurrence: rec, notes: f.note, dueDate: f.echeance ? parseDate(f.echeance) : null,
        }));
        break;
      }
      case 'rdv': {
        const a = parseTime(f.debut);
        const b = parseTime(f.fin);
        await db.events.add(blankEvent({
          title: it.title, date: date ?? today(), allDay: !a, start: a ?? undefined, end: b ?? (a ? undefined : undefined), location: f.lieu, notes: f.note,
          categoryId: await catId(f.categorie), recurrence: toRecurrence(f.repeter),
        }));
        break;
      }
      case 'idee':
        await db.ideas.add({ id: newId(), text: [it.title, f.note].filter(Boolean).join('\n'), fileIds: [], status: 'inbox', createdAt: nowIso(), updatedAt: nowIso() });
        break;
      case 'projet':
        await db.projects.add(blankProject({
          name: it.title, description: f.description, status: toStatus(f.statut), nextAction: f.prochaine, categoryId: await catId(f.categorie), sections: [section('Notes')],
        }));
        break;
      case 'menage': {
        const room = f.piece ? rooms.find((r) => normalize(r.name) === normalize(f.piece)) : undefined;
        const qui = normalize(f.qui ?? '');
        const assignee = qui === 'ensemble' ? 'ensemble' : qui === 'moi' ? (people[0]?.id ?? 'moi') : qui ? (people.find((p, i) => i > 0 && (normalize(p.name).includes(qui) || qui.includes('compagnon')))?.id ?? null) : null;
        await db.chores.add(blankChore({ name: it.title, roomId: room?.id ?? null, freq: toFreq(f.frequence), estimatedMin: Number(f.duree) || 15, assignee, nextDue: date ?? today() }));
        break;
      }
      case 'courses': {
        const qty = parseQty(f.quantite);
        if (qty != null) {
          const foods = await db.foods.toArray();
          const food = findFood(foods, it.title);
          await addLinesToShopping([{ name: food?.name ?? it.title, qty, unit: cleanUnit(f.unite || 'pièce'), foodId: food?.id ?? null, rayon: food?.rayon, source: 'claude' }]);
        } else if (!(await addToShopping(it.title, { source: 'claude', rayon: guessRayon(it.title) }))) continue;
        break;
      }
      case 'categorie':
        if (cats.some((c) => normalize(c.name) === normalize(it.title))) continue;
        await catId(it.title);
        break;
      case 'repas': {
        const recipes = await db.recipes.toArray();
        const r = recipes.find((x) => normalize(x.name) === normalize(it.title));
        const prefs = await getRepasPrefs();
        await db.meals.add(blankMeal({ date: date ?? today(), slot: toSlot(f.moment), recipeId: r?.id ?? null, title: r?.name ?? it.title, servings: Number(f.personnes) || prefs.people, note: f.note }));
        break;
      }
      case 'recette': {
        const foods = await db.foods.toArray();
        const ch = it.children ?? [];
        await db.recipes.add(blankRecipe({
          name: it.title,
          servings: Number(f.personnes) || 2,
          prepMin: Number(f.preparation) || null,
          cookMin: Number(f.cuisson) || null,
          tags: (f.etiquettes ?? '').split(',').map((t) => t.trim()).filter(Boolean),
          freezes: yes(f.congelable),
          notes: f.note,
          emoji: f.emoji || '🍲',
          ingredients: ch
            .filter((c) => c.kind === 'ingredient')
            .map((c) => blankIngredient({ name: c.title, qty: parseQty(c.fields.quantite), unit: cleanUnit(c.fields.unite || 'pièce'), optional: yes(c.fields.facultatif), foodId: findFood(foods, c.title)?.id ?? null })),
          steps: ch.filter((c) => c.kind === 'etape').map((c) => c.title).join('\n'),
        }));
        break;
      }
      case 'placard': {
        const foods = await db.foods.toArray();
        const food = findFood(foods, it.title);
        await addToPantry([{
          name: food?.name ?? it.title, foodId: food?.id ?? null, qty: parseQty(f.quantite), unit: cleanUnit(f.unite || 'pièce'), place: toPlace(f.lieu, it.title),
          expires: f.peremption ? parseDate(f.peremption) : null,
        }]);
        break;
      }
      case 'tiktok': {
        const accounts = await db.tkAccounts.orderBy('order').toArray();
        const acc = f.compte ? accounts.find((a) => normalize(a.name).includes(normalize(f.compte))) : undefined;
        const year = parseInt(f.annee ?? '', 10);
        const cat = toTkCategory(f.categorie);
        await db.tkContents.add(blankContent({
          title: it.title, category: cat, subject: f.sujet, yearFr: Number.isFinite(year) ? year : null, format: f.format, concept: f.concept,
          description: f.description, status: toTkStatus(f.statut), date: date, notes: f.note,
          accountIds: acc ? [acc.id] : accounts.length === 1 ? [accounts[0].id] : [],
          script: (it.children ?? []).filter((c) => c.kind === 'script').map((c) => c.title).join('\n') || undefined,
        }));
        break;
      }
      case 'demarche': {
        const docs = (it.children ?? []).filter((c) => c.kind === 'document').map((c) => {
          const st = toDocState(c.fields.etat);
          return blankDoc(c.title.trim(), { state: st, sentOn: st === 'envoye' ? today() : null });
        });
        await saveProcedure(blankProcedure({
          name: it.title.trim(), organisme: f.organisme, category: toAdCat(f.categorie), status: toAdStatus(f.statut),
          deadline: f.limite ? parseDate(f.limite) : null, nextAction: f.prochaine, nextActionDate: f.prochainedate ? parseDate(f.prochainedate) : null,
          reference: f.reference, contact: f.contact, notes: f.note, docs,
        }));
        break;
      }
      case 'objectif': {
        const steps = (it.children ?? []).filter((c) => c.kind === 'etape').map((c) => ({ id: newId(), text: c.title.trim(), done: false }));
        await saveGoal(blankGoal({
          kind: 'projet', title: it.title.trim(), emoji: f.emoji?.trim() || '🎯', area: normalize(f.domaine ?? '') === 'pro' ? 'pro' : 'perso',
          deadline: f.limite ? parseDate(f.limite) : null, steps, projectId: projId(f.projet), note: f.note,
        }));
        break;
      }
      case 'habitude': {
        await saveGoal(blankGoal({ kind: 'habitude', title: it.title.trim(), emoji: f.emoji?.trim() || '🌱', area: normalize(f.domaine ?? '') === 'pro' ? 'pro' : 'perso', perWeek: toPerWeek(f.fois), note: f.note }));
        break;
      }
      case 'film': {
        await saveMedia(toMediaFields(it));
        break;
      }
      case 'seance': {
        const exercises = await db.spExercises.toArray();
        const prefs = await getSportPrefs();
        const items = [];
        for (const c of (it.children ?? []).filter((x) => x.kind === 'exo')) {
          let ex = findExercise(exercises, c.title);
          const cf = c.fields;
          const dur = parseInt(cf.duree ?? '', 10);
          if (!ex) {
            ex = blankExercise({ name: c.title.trim(), muscle: toMuscle(cf.zone), equipment: toEquipment(cf.materiel), mode: Number.isFinite(dur) && !cf.reps ? 'time' : 'reps', tips: cf.note });
            await db.spExercises.add(ex);
            exercises.push(ex);
          }
          const reps = parseInt(cf.reps ?? cf.repetitions ?? '', 10);
          const weight = parseMoney(cf.charge);
          const rest = parseInt(cf.repos ?? '', 10);
          items.push(blankItem(ex, Number.isFinite(rest) ? rest : prefs.restDefault, {
            sets: Math.max(1, parseInt(cf.series ?? '', 10) || 3),
            reps: ex.mode === 'reps' ? (Number.isFinite(reps) ? reps : 12) : null,
            duration: ex.mode === 'time' ? (Number.isFinite(dur) ? dur : 30) : null,
            weight: weight != null && weight > 0 ? weight : null,
            note: ex.tips === cf.note ? undefined : cf.note,
          }));
        }
        const w = blankWorkout({ name: it.title, emoji: f.emoji || '💪', items, note: f.note });
        await db.spWorkouts.add(w);
        if (f.programme) {
          const programs = await db.spPrograms.toArray();
          const days = f.jours ? toWeekdays(f.jours) : [];
          const found: SpProgram | undefined = programs.find((p) => normalize(p.name) === normalize(f.programme));
          if (found) await db.spPrograms.put({ ...found, workoutIds: [...found.workoutIds, w.id], days: days.length ? [...new Set([...found.days, ...days])].sort() : found.days, updatedAt: nowIso() });
          else await db.spPrograms.add(blankProgram({ name: f.programme.trim(), workoutIds: [w.id], days, order: programs.length }));
        }
        break;
      }
      case 'ticket': {
        const store = storeFromText(it.title);
        const total = parseMoney(f.total);
        if (!store || total == null) continue;
        const foods = await db.foods.toArray();
        const lines: (ReceiptLine & { ticketName?: string })[] = (it.children ?? [])
          .filter((c) => c.kind === 'article')
          .map((c) => {
            const unit = cleanUnit(c.fields.unite || 'pièce');
            const per = unit === 'kg' ? 'kg' : unit === 'l' ? 'l' : 'unite';
            const qty = parseQty(c.fields.quantite);
            const price = parseMoney(c.fields.prix);
            const unitPrice = parseMoney(c.fields.prixunitaire) ?? (price != null ? (per === 'unite' && qty ? Math.round((price / qty) * 100) / 100 : per !== 'unite' && qty ? Math.round((price / qty) * 100) / 100 : price) : null);
            const food = (c.fields.ticket && findFood(foods, c.fields.ticket)) || findFood(foods, c.title);
            return { name: food?.name ?? c.title, foodId: food?.id ?? null, qty, unit, price, unitPrice, per: per as ReceiptLine['per'], promo: yes(c.fields.promo), ticketName: c.fields.ticket };
          });
        const r = await saveImportedReceipt(store, date ?? today(), total, lines.map(({ ticketName: _t, ...l }) => l), f.note);
        // Garde le nom du ticket comme « autre nom » de l'article (pour les prochains tickets).
        for (const [i, l] of lines.entries()) {
          const id = r.lines[i]?.foodId;
          if (!id || !l.ticketName) continue;
          const food = await db.foods.get(id);
          if (food && !food.aliases.some((a) => normalize(a) === normalize(l.ticketName!))) await db.foods.update(id, { aliases: [...food.aliases, l.ticketName] });
        }
        break;
      }
    }
    n++;
  }
  return n;
}
