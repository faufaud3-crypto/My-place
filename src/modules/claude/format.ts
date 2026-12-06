import { db, newId, nowIso } from '../../core/db';
import { iso, jourCourt, jourLong, occurrencesBetween, shift, today } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { Category, ChoreFreq, Priority, Project, ProjectStatus, Recurrence, Room } from '../../core/types';
import { blankEvent, blankTask, eventsBetween, formatMinutes, isOpen } from '../taches/logic';
import { blankProject, section, STATUS } from '../projets/logic';
import { blankChore, freqLabel } from '../maison/logic';
import { addToShopping } from '../courses/logic';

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
  out.push(`Mes catégories : ${cats.map((c) => c.name).join(', ')}`);
  return out.join('\n').trim();
}

/* ---------------- 2. Texte à garder dans Claude ---------------- */

export async function buildInstructions(): Promise<string> {
  const [cats, projects, rooms] = await Promise.all([db.categories.orderBy('order').toArray(), db.projects.toArray(), db.rooms.orderBy('order').toArray()]);
  const active = projects.filter((p) => p.status !== 'archive').map((p) => p.name);
  return `J’utilise une app d’organisation personnelle appelée My Place. Quand je te demande de m’aider à planifier (tâches, rendez-vous, ménage, idées, projets, courses), termine ta réponse par un bloc à copier que l’app sait lire, en respectant exactement ce format :

#MYPLACE
TACHE | titre | date=2026-12-08 | categorie=Pro | priorite=haute | duree=30 | projet=Nom du projet | repeter=semaine | note=…
RDV | titre | date=2026-12-09 | debut=14:00 | fin=15:00 | lieu=… | categorie=Perso | note=…
IDEE | texte de l’idée
PROJET | nom | statut=a_commencer | description=… | prochaine=prochaine action
MENAGE | nom | piece=Cuisine | frequence=semaine | duree=15 | qui=moi
COURSES | article | quantite=2
CATEGORIE | nom
#FIN

Règles :
- Une ligne par élément. Seul le premier champ après le type est obligatoire ; tous les autres sont facultatifs.
- Dates au format AAAA-MM-JJ. Heures au format HH:MM. Durées en minutes.
- priorite = basse, normale ou haute (jamais d’urgence imposée).
- repeter = jour, semaine, mois ou an.
- statut (projet) = idee, a_commencer, en_cours ou en_pause.
- frequence (ménage) = jour, 2xsemaine, 3xsemaine, semaine, 2semaines, mois, 3mois, an ou besoin.
- qui (ménage) = moi, compagnon ou ensemble.
- N’utilise pas le caractère | à l’intérieur d’un texte.
- Ton doux, jamais culpabilisant ; une journée chargée peut être allégée.

Mes catégories : ${cats.map((c) => c.name).join(', ')}
Mes projets : ${active.join(', ') || '(aucun)'}
Mes pièces : ${rooms.map((r) => r.name).join(', ')}`;
}

/* ---------------- 3. Lecture d'un texte venant de Claude ---------------- */

export type ImportKind = 'tache' | 'rdv' | 'idee' | 'projet' | 'menage' | 'courses' | 'categorie';

export interface ImportItem {
  key: string;
  kind: ImportKind;
  title: string;
  fields: Record<string, string>;
  /** Résumé lisible des champs reconnus. */
  details: string[];
  /** Remarques douces (catégorie inconnue, date non comprise…). */
  warnings: string[];
}

export const KIND_LABEL: Record<ImportKind, string> = {
  tache: 'Tâche', rdv: 'Rendez-vous', idee: 'Idée', projet: 'Projet', menage: 'Tâche ménagère', courses: 'Courses', categorie: 'Catégorie',
};

const KINDS: Record<string, ImportKind> = {
  tache: 'tache', taches: 'tache', task: 'tache', todo: 'tache',
  rdv: 'rdv', 'rendez-vous': 'rdv', rendezvous: 'rdv', evenement: 'rdv', event: 'rdv',
  idee: 'idee', idees: 'idee', idea: 'idee',
  projet: 'projet', project: 'projet',
  menage: 'menage', chore: 'menage',
  courses: 'courses', course: 'courses', achat: 'courses',
  categorie: 'categorie', category: 'categorie',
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

export function parseImport(text: string, ctx: { categories: Category[]; projects: Project[]; rooms: Room[] }): { items: ImportItem[]; ignored: string[] } {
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
    const kind = KINDS[normalize(parts[0]).replace(/\s+/g, '').replace(/:$/, '')];
    if (!kind || parts.length < 2 || !parts[1]) {
      if (line.includes('|') || /^[A-ZÉÈ]{3,}\b/.test(line)) ignored.push(raw.trim());
      continue;
    }
    const fields: Record<string, string> = {};
    for (const p of parts.slice(2)) {
      const i = p.indexOf('=');
      if (i > 0) fields[normalize(p.slice(0, i).trim())] = p.slice(i + 1).trim();
    }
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
    if (f.categorie && kind !== 'menage' && kind !== 'courses') {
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
    if (kind === 'courses' && f.quantite) it.details.push(`× ${f.quantite}`);
    if (kind === 'categorie' && findCat(it.title)) it.warnings.push('existe déjà');
    items.push(it);
  }
  return { items, ignored };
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
      case 'courses':
        if (!(await addToShopping(it.title, { quantity: f.quantite, source: 'claude' }))) continue;
        break;
      case 'categorie':
        if (cats.some((c) => normalize(c.name) === normalize(it.title))) continue;
        await catId(it.title);
        break;
    }
    n++;
  }
  return n;
}
