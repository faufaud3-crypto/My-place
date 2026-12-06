import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, nowIso } from '../../core/db';
import { daysBetween, jourCourt, relatif, today } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { AdDoc, AdDocState, AdProcedure, AdStatus } from '../../core/types';

export const AD_STATUS: Record<AdStatus, { label: string; color: string }> = {
  a_faire: { label: 'À faire', color: '#B9A7D6' },
  en_cours: { label: 'En cours', color: '#D183A9' },
  en_attente: { label: 'En attente', color: '#E39B3B' },
  termine: { label: 'Terminé', color: '#3E9C7A' },
};
export const AD_STATUS_ORDER: AdStatus[] = ['a_faire', 'en_cours', 'en_attente', 'termine'];

export const AD_CATEGORIES: { id: string; label: string; emoji: string }[] = [
  { id: 'impots', label: 'Impôts', emoji: '🧾' },
  { id: 'sante', label: 'Santé & assurance maladie', emoji: '🩺' },
  { id: 'assurances', label: 'Assurances', emoji: '🛡️' },
  { id: 'logement', label: 'Logement', emoji: '🏠' },
  { id: 'banque', label: 'Banque', emoji: '🏦' },
  { id: 'travail', label: 'Travail & AVS', emoji: '💼' },
  { id: 'identite', label: 'Papiers & permis', emoji: '🪪' },
  { id: 'vehicule', label: 'Véhicule', emoji: '🚗' },
  { id: 'abonnements', label: 'Abonnements & contrats', emoji: '📱' },
  { id: 'france', label: 'Démarches en France', emoji: '🇫🇷' },
  { id: 'autre', label: 'Autre', emoji: '📁' },
];
export const adCat = (id: string) => AD_CATEGORIES.find((c) => c.id === id) ?? AD_CATEGORIES[AD_CATEGORIES.length - 1];

export const DOC_STATE: Record<AdDocState, { label: string; next: AdDocState }> = {
  manquant: { label: 'À rassembler', next: 'pret' },
  pret: { label: 'Prêt', next: 'envoye' },
  envoye: { label: 'Envoyé', next: 'manquant' },
};

/** Documents souvent demandés, proposés en un geste. */
export const COMMON_DOCS = [
  'Pièce d’identité', 'Permis de séjour', 'Attestation de domicile', 'Contrat de travail', 'Fiches de salaire', 'Certificat de salaire',
  'Relevé bancaire', 'Police d’assurance', 'Facture', 'Formulaire signé', 'Photo d’identité', 'Acte de naissance', 'Décompte',
];

/** Une date limite est « proche » à 14 jours ou moins. */
export const SOON_DAYS = 14;

export const useProcedures = () => useLiveQuery(() => db.adProcedures.toArray(), []);

export function blankProcedure(p: Partial<AdProcedure> = {}): AdProcedure {
  return { id: newId(), name: '', category: 'autre', createdOn: today(), status: 'a_faire', docs: [], fileIds: [], log: [], createdAt: nowIso(), updatedAt: nowIso(), ...p };
}
export const blankDoc = (name: string, p: Partial<AdDoc> = {}): AdDoc => ({ id: newId(), name, state: 'manquant', ...p });

export const isOpen = (a: AdProcedure) => a.status !== 'termine';

export async function saveProcedure(a: AdProcedure): Promise<void> {
  const closedOn = a.status === 'termine' ? (a.closedOn ?? today()) : null;
  await db.adProcedures.put({ ...a, name: a.name.trim(), closedOn, updatedAt: nowIso() });
}

/** Jours restants avant la date limite (négatif = date passée). */
export const daysLeft = (a: Pick<AdProcedure, 'deadline'>, ref = today()) => (a.deadline ? daysBetween(ref, a.deadline) : null);

/** « dans 3 jours », « aujourd’hui », « date passée depuis 2 jours » — toujours doux. */
export function deadlineLabel(a: Pick<AdProcedure, 'deadline'>, ref = today()): string | null {
  const d = daysLeft(a, ref);
  if (d == null) return null;
  if (d < 0) return `date limite passée (${jourCourt(a.deadline!)})`;
  if (d === 0) return 'date limite aujourd’hui';
  if (d === 1) return 'date limite demain';
  if (d <= SOON_DAYS) return `date limite dans ${d} jours`;
  return `avant le ${jourCourt(a.deadline!)}`;
}

export type Urgency = 'passee' | 'proche' | 'loin' | null;
export function urgency(a: AdProcedure, ref = today()): Urgency {
  if (!isOpen(a)) return null;
  const d = daysLeft(a, ref);
  if (d == null) return null;
  return d < 0 ? 'passee' : d <= SOON_DAYS ? 'proche' : 'loin';
}

export function nextActionLabel(a: AdProcedure, ref = today()): string | null {
  if (!a.nextAction) return null;
  return a.nextActionDate ? `${a.nextAction} · ${a.nextActionDate < ref ? `prévu ${jourCourt(a.nextActionDate)}` : relatif(a.nextActionDate, ref).toLowerCase()}` : a.nextAction;
}

export function docsProgress(a: AdProcedure): { ready: number; sent: number; total: number } {
  return { ready: a.docs.filter((d) => d.state !== 'manquant').length, sent: a.docs.filter((d) => d.state === 'envoye').length, total: a.docs.length };
}

/** Tri : dates passées, puis dates proches, puis prochaines actions, puis le reste. */
export function sortOpen(list: AdProcedure[]): AdProcedure[] {
  const key = (a: AdProcedure) => {
    const d = a.deadline ?? '9999-12-31';
    const n = a.nextActionDate ?? '9999-12-31';
    return [d < n ? d : n, a.name.toLowerCase()].join('|');
  };
  return [...list].sort((a, b) => key(a).localeCompare(key(b)));
}

/** Démarches à surveiller : date limite passée ou dans les 14 jours, ou prochaine action due. */
export function toWatch(list: AdProcedure[], ref = today()): AdProcedure[] {
  return sortOpen(
    list.filter((a) => isOpen(a) && (urgency(a, ref) === 'passee' || urgency(a, ref) === 'proche' || (a.nextActionDate != null && a.nextActionDate <= ref))),
  );
}

export function matchesProcedure(a: AdProcedure, q: string): boolean {
  return [a.name, a.organisme, a.reference, a.contact, a.notes, a.nextAction, adCat(a.category).label, ...a.docs.map((d) => d.name), ...a.log.map((l) => l.text)].some(
    (t) => t && normalize(t).includes(q),
  );
}
