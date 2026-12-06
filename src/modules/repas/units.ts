import { normalize } from '../../core/modules';

/* Unités de cuisine, conversions et affichage des quantités. */

export const UNITS = ['pièce', 'g', 'kg', 'ml', 'cl', 'l', 'c. à soupe', 'c. à café', 'pincée', 'tranche', 'gousse', 'sachet', 'boîte', 'pot', 'botte', 'portion'];

const ALIASES: Record<string, string> = {
  '': 'pièce', piece: 'pièce', pieces: 'pièce', pc: 'pièce', pcs: 'pièce', x: 'pièce', unite: 'pièce', unites: 'pièce',
  gr: 'g', gramme: 'g', grammes: 'g', kilo: 'kg', kilos: 'kg', kilogramme: 'kg',
  millilitre: 'ml', litre: 'l', litres: 'l', dl: 'dl', centilitre: 'cl',
  cas: 'c. à soupe', cs: 'c. à soupe', 'c.a.s': 'c. à soupe', 'c. a soupe': 'c. à soupe', 'cuillere a soupe': 'c. à soupe', 'cuilleres a soupe': 'c. à soupe', cuillere: 'c. à soupe',
  cac: 'c. à café', cc: 'c. à café', 'c.a.c': 'c. à café', 'c. a cafe': 'c. à café', 'cuillere a cafe': 'c. à café', 'cuilleres a cafe': 'c. à café',
  pincees: 'pincée', tranches: 'tranche', gousses: 'gousse', sachets: 'sachet', boites: 'boîte', boite: 'boîte', pots: 'pot', bottes: 'botte', portions: 'portion',
};

/** Ramène une unité écrite librement à une unité connue (« gr » → « g »). */
export function cleanUnit(u?: string | null): string {
  const s = normalize((u ?? '').trim()).replace(/\.$/, '');
  if (ALIASES[s] !== undefined) return ALIASES[s];
  const known = UNITS.find((x) => normalize(x) === s);
  return known ?? (u ?? '').trim();
}

type Base = { kind: 'masse' | 'volume'; v: number } | { kind: 'compte'; unit: string; v: number };

/** Convertit en grammes, millilitres, ou laisse un compte (pièces, tranches…). */
export function toBase(qty: number, unit: string): Base {
  const u = cleanUnit(unit);
  switch (u) {
    case 'g': return { kind: 'masse', v: qty };
    case 'kg': return { kind: 'masse', v: qty * 1000 };
    case 'ml': return { kind: 'volume', v: qty };
    case 'cl': return { kind: 'volume', v: qty * 10 };
    case 'dl': return { kind: 'volume', v: qty * 100 };
    case 'l': return { kind: 'volume', v: qty * 1000 };
    default: return { kind: 'compte', unit: u, v: qty };
  }
}

export const sameKind = (a: Base, b: Base) => a.kind === b.kind && (a.kind !== 'compte' || (b.kind === 'compte' && a.unit === b.unit));

/** Remet une quantité de base dans une unité agréable (1200 g → 1.2 kg). */
export function fromBase(b: Base): { qty: number; unit: string } {
  if (b.kind === 'masse') return b.v >= 1000 ? { qty: b.v / 1000, unit: 'kg' } : { qty: b.v, unit: 'g' };
  if (b.kind === 'volume') return b.v >= 1000 ? { qty: b.v / 1000, unit: 'l' } : { qty: b.v, unit: 'ml' };
  return { qty: b.v, unit: b.kind === 'compte' ? b.unit : '' };
}

/** Additionne deux quantités si c'est possible (sinon null). */
export function addQty(a: { qty: number; unit: string }, b: { qty: number; unit: string }): { qty: number; unit: string } | null {
  const x = toBase(a.qty, a.unit);
  const y = toBase(b.qty, b.unit);
  if (!sameKind(x, y)) return null;
  return fromBase({ ...x, v: x.v + y.v } as Base);
}

/** Arrondi doux pour l'affichage (0.333 → 0.33 ; 12.5 g → 13 g). */
export function niceNumber(n: number): string {
  const r = n >= 20 ? Math.round(n) : n >= 2 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  return String(r).replace('.', ',');
}

const PLURAL: Record<string, string> = { pièce: 'pièces', tranche: 'tranches', gousse: 'gousses', sachet: 'sachets', boîte: 'boîtes', pot: 'pots', botte: 'bottes', portion: 'portions', pincée: 'pincées' };

/** « 2 pièces », « 500 g », « 1,5 kg », « 3 » (sans unité). */
export function qtyLabel(qty?: number | null, unit?: string): string {
  if (qty == null || !Number.isFinite(qty)) return unit && unit !== 'pièce' ? unit : '';
  const u = cleanUnit(unit);
  if (!u || u === 'pièce') return niceNumber(qty);
  return `${niceNumber(qty)} ${qty > 1 && PLURAL[u] ? PLURAL[u] : u}`;
}

/** Lit « 2 », « 1,5 », « 1/2 », « ½ ». */
export function parseQty(s?: string | null): number | null {
  if (s == null) return null;
  const t = String(s).trim().replace(',', '.').replace('½', '0.5').replace('¼', '0.25').replace('¾', '0.75');
  const frac = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) return +frac[2] ? +frac[1] / +frac[2] : null;
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

/** Lit « 500 g », « 2 », « 1.5 kg », « 3x » en quantité + unité. */
export function parseQtyUnit(s?: string | null): { qty: number | null; unit: string } {
  const t = (s ?? '').trim();
  const m = t.match(/^([\d.,/½¼¾]+)\s*(.*)$/);
  if (!m) return { qty: null, unit: t ? cleanUnit(t) : 'pièce' };
  return { qty: parseQty(m[1]), unit: cleanUnit(m[2]) };
}
