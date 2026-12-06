import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Megaphone, Plus, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { db, newId } from '../../core/db';
import { suisse, today } from '../../core/dates';
import type { Project, Promo, Review, Sale } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Field } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { logProject } from './logic';

const DEVISES = ['EUR', 'USD', 'CHF', 'GBP'];
export const money = (n: number, cur: string) =>
  new Intl.NumberFormat('fr-CH', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n);
const moisLabel = (m: string) => format(parseISO(m + '-01'), 'MMMM yyyy', { locale: fr });
const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

type Editing = { kind: 'sale'; item: Sale; isNew: boolean } | { kind: 'review'; item: Review; isNew: boolean } | { kind: 'promo'; item: Promo; isNew: boolean } | null;

/** Suivi d'un produit publié : ventes et royalties par mois, avis, promotion. Saisie manuelle. */
export function SuiviPanel({ project }: { project: Project }) {
  const sales = useLiveQuery(() => db.sales.where('projectId').equals(project.id).reverse().sortBy('month'), [project.id]) ?? [];
  const reviews = useLiveQuery(() => db.reviews.where('projectId').equals(project.id).reverse().sortBy('date'), [project.id]) ?? [];
  const promos = useLiveQuery(() => db.promos.where('projectId').equals(project.id).reverse().sortBy('date'), [project.id]) ?? [];
  const [editing, setEditing] = useState<Editing>(null);

  const units = sales.reduce((s, x) => s + x.units, 0);
  const byCur = new Map<string, number>();
  sales.forEach((s) => byCur.set(s.currency, (byCur.get(s.currency) ?? 0) + s.royalties));
  const rated = reviews.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length : null;

  // Historique mensuel (12 derniers mois saisis)
  const months = [...new Set(sales.map((s) => s.month))].sort().slice(-12);
  const perMonth = months.map((m) => ({ m, units: sales.filter((s) => s.month === m).reduce((a, s) => a + s.units, 0) }));
  const maxU = Math.max(1, ...perMonth.map((x) => x.units));
  const thisMonth = today().slice(0, 7);

  return (
    <>
      <div className="stats-grid">
        <div className="stat card">
          <span className="stat-num">{units}</span>
          <span className="hint">ventes au total</span>
        </div>
        <div className="stat card">
          <span className="stat-num stat-money">{byCur.size ? [...byCur].map(([c, v]) => money(v, c)).join(' · ') : '—'}</span>
          <span className="hint">royalties</span>
        </div>
        <div className="stat card">
          <span className="stat-num">{avg ? avg.toFixed(1).replace('.', ',') + ' ★' : '—'}</span>
          <span className="hint">{reviews.length} avis</span>
        </div>
        <div className="stat card">
          <span className="stat-num">{promos.length}</span>
          <span className="hint">actions de promo</span>
        </div>
      </div>

      {perMonth.length > 0 && (
        <section className="card">
          <h3 className="mini-title">Ventes par mois</h3>
          <div className="bars">
            {perMonth.map((x) => (
              <div key={x.m} className="bar-col">
                <span className="bar-val">{x.units}</span>
                <div className="bar" style={{ height: `${(x.units / maxU) * 100}%` }} />
                <span className="bar-label">{format(parseISO(x.m + '-01'), 'MMM', { locale: fr })}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="widget-head section-head">
        <ShoppingBag size={18} />
        <h2>Ventes & royalties</h2>
        <button
          className="link-btn"
          onClick={() =>
            setEditing({ kind: 'sale', isNew: true, item: { id: newId(), projectId: project.id, month: thisMonth, units: 0, royalties: 0, currency: sales[0]?.currency ?? 'EUR' } })
          }
        >
          <Plus size={15} /> Ajouter
        </button>
      </div>
      {sales.length === 0 ? (
        <p className="muted small widget-empty">Aucune vente saisie. Ajoute un mois quand tu veux.</p>
      ) : (
        <div className="list">
          {sales.map((s) => (
            <button key={s.id} className="list-item" onClick={() => setEditing({ kind: 'sale', item: s, isNew: false })}>
              <span className="grow" style={{ textTransform: 'capitalize' }}>
                {moisLabel(s.month)}
                {s.marketplace && <div className="hint">{s.marketplace}</div>}
              </span>
              <span className="hint">
                {s.units} vente{s.units > 1 ? 's' : ''} · {money(s.royalties, s.currency)}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="widget-head section-head">
        <Star size={18} />
        <h2>Avis</h2>
        <button className="link-btn" onClick={() => setEditing({ kind: 'review', isNew: true, item: { id: newId(), projectId: project.id, date: today(), rating: 5 } })}>
          <Plus size={15} /> Ajouter
        </button>
      </div>
      {reviews.length === 0 ? (
        <p className="muted small widget-empty">Aucun avis noté.</p>
      ) : (
        <div className="list">
          {reviews.map((r) => (
            <button key={r.id} className="list-item" onClick={() => setEditing({ kind: 'review', item: r, isNew: false })}>
              <span className="grow">
                {r.rating ? '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating) : 'Sans note'}
                {r.text && <div className="hint clamp-2">{r.text}</div>}
              </span>
              <span className="hint">
                {suisse(r.date)}
                {r.source ? ` · ${r.source}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="widget-head section-head">
        <Megaphone size={18} />
        <h2>Promotion</h2>
        <button className="link-btn" onClick={() => setEditing({ kind: 'promo', isNew: true, item: { id: newId(), projectId: project.id, date: today(), action: '' } })}>
          <Plus size={15} /> Ajouter
        </button>
      </div>
      {promos.length === 0 ? (
        <p className="muted small widget-empty">Aucune action de promotion notée.</p>
      ) : (
        <div className="list">
          {promos.map((p) => (
            <button key={p.id} className="list-item" onClick={() => setEditing({ kind: 'promo', item: p, isNew: false })}>
              <span className="grow">
                {p.action}
                {(p.channel || p.result) && <div className="hint clamp-2">{[p.channel, p.result].filter(Boolean).join(' · ')}</div>}
              </span>
              <span className="hint">{suisse(p.date)}</span>
            </button>
          ))}
        </div>
      )}

      {editing?.kind === 'sale' && <SaleSheet sale={editing.item} isNew={editing.isNew} onClose={() => setEditing(null)} />}
      {editing?.kind === 'review' && <ReviewSheet review={editing.item} isNew={editing.isNew} onClose={() => setEditing(null)} />}
      {editing?.kind === 'promo' && <PromoSheet promo={editing.item} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </>
  );
}

function useRemove<T extends { id: string; projectId: string }>(table: 'sales' | 'reviews' | 'promos', message: string) {
  const toast = useToast();
  return async (item: T, onClose: () => void) => {
    await db.table(table).delete(item.id);
    toast(message, { label: 'Annuler', run: () => db.table(table).put(item).then(() => {}) });
    onClose();
  };
}

function Footer({ onClose, onSave, ok }: { onClose: () => void; onSave: () => void; ok: boolean }) {
  return (
    <>
      <button className="btn btn-ghost" onClick={onClose}>
        Annuler
      </button>
      <button className="btn" onClick={onSave} disabled={!ok}>
        Enregistrer
      </button>
    </>
  );
}

function SaleSheet({ sale, isNew, onClose }: { sale: Sale; isNew: boolean; onClose: () => void }) {
  const [d, setD] = useState(sale);
  const [units, setUnits] = useState(isNew ? '' : String(sale.units));
  const [roy, setRoy] = useState(isNew ? '' : String(sale.royalties));
  const remove = useRemove<Sale>('sales', 'Mois supprimé');
  const ok = !!d.month && num(units) !== null && !Number.isNaN(num(units)) && !Number.isNaN(num(roy) ?? 0);
  const save = async () => {
    await db.sales.put({ ...d, units: Math.max(0, Math.round(num(units) ?? 0)), royalties: num(roy) ?? 0 });
    await logProject(d.projectId, `Ventes ${moisLabel(d.month)} : ${num(units)} vente(s)`);
    onClose();
  };
  return (
    <Sheet title={isNew ? 'Ventes d’un mois' : moisLabel(d.month)} onClose={onClose} footer={<Footer onClose={onClose} onSave={save} ok={ok} />}>
      <Field label="Mois">
        <input type="month" className="input" value={d.month} onChange={(e) => setD({ ...d, month: e.target.value })} />
      </Field>
      <div className="grid-2">
        <Field label="Nombre de ventes">
          <input className="input" inputMode="numeric" value={units} onChange={(e) => setUnits(e.target.value)} />
        </Field>
        <Field label="Royalties">
          <input className="input" inputMode="decimal" value={roy} onChange={(e) => setRoy(e.target.value)} />
        </Field>
      </div>
      <Field label="Devise">
        <div className="chips">
          {DEVISES.map((c) => (
            <button key={c} className={`chip ${d.currency === c ? 'on' : ''}`} onClick={() => setD({ ...d, currency: c })}>
              {c}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Marketplace (facultatif)">
        <input className="input" placeholder="Amazon.fr, Amazon.de…" value={d.marketplace ?? ''} onChange={(e) => setD({ ...d, marketplace: e.target.value })} />
      </Field>
      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost btn-block danger-text" onClick={() => remove(sale, onClose)}>
          <Trash2 size={16} /> Supprimer ce mois
        </button>
      )}
    </Sheet>
  );
}

function ReviewSheet({ review, isNew, onClose }: { review: Review; isNew: boolean; onClose: () => void }) {
  const [d, setD] = useState(review);
  const remove = useRemove<Review>('reviews', 'Avis supprimé');
  const save = async () => {
    await db.reviews.put(d);
    if (isNew) await logProject(d.projectId, `Nouvel avis${d.rating ? ` ${d.rating}★` : ''}`);
    onClose();
  };
  return (
    <Sheet title={isNew ? 'Nouvel avis' : 'Avis'} onClose={onClose} footer={<Footer onClose={onClose} onSave={save} ok={!!d.date} />}>
      <Field label="Note">
        <div className="stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={(d.rating ?? 0) >= n ? 'on' : ''} onClick={() => setD({ ...d, rating: d.rating === n ? null : n })} aria-label={`${n} étoile${n > 1 ? 's' : ''}`}>
              ★
            </button>
          ))}
        </div>
      </Field>
      <div className="grid-2">
        <Field label="Date">
          <input type="date" className="input" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </Field>
        <Field label="Source">
          <input className="input" placeholder="Amazon.fr" value={d.source ?? ''} onChange={(e) => setD({ ...d, source: e.target.value })} />
        </Field>
      </div>
      <Field label="Texte de l’avis">
        <textarea className="input" rows={4} value={d.text ?? ''} onChange={(e) => setD({ ...d, text: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost btn-block danger-text" onClick={() => remove(review, onClose)}>
          <Trash2 size={16} /> Supprimer l’avis
        </button>
      )}
    </Sheet>
  );
}

function PromoSheet({ promo, isNew, onClose }: { promo: Promo; isNew: boolean; onClose: () => void }) {
  const [d, setD] = useState(promo);
  const [cost, setCost] = useState(promo.cost != null ? String(promo.cost) : '');
  const remove = useRemove<Promo>('promos', 'Action supprimée');
  const save = async () => {
    await db.promos.put({ ...d, action: d.action.trim(), cost: num(cost), currency: d.currency ?? 'CHF' });
    if (isNew) await logProject(d.projectId, `Promotion : ${d.action.trim()}`);
    onClose();
  };
  return (
    <Sheet title={isNew ? 'Action de promotion' : 'Promotion'} onClose={onClose} footer={<Footer onClose={onClose} onSave={save} ok={!!d.action.trim() && !Number.isNaN(num(cost) ?? 0)} />}>
      <input className="input input-title" placeholder="Ex. vidéo TikTok de présentation" value={d.action} autoFocus={isNew} onChange={(e) => setD({ ...d, action: e.target.value })} />
      <div className="grid-2">
        <Field label="Date">
          <input type="date" className="input" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </Field>
        <Field label="Canal">
          <input className="input" placeholder="TikTok, Pinterest…" value={d.channel ?? ''} onChange={(e) => setD({ ...d, channel: e.target.value })} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="Coût (facultatif)">
          <input className="input" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
        </Field>
        <Field label="Devise">
          <select className="input" value={d.currency ?? 'CHF'} onChange={(e) => setD({ ...d, currency: e.target.value })}>
            {DEVISES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Résultat / notes">
        <textarea className="input" rows={3} value={d.result ?? ''} onChange={(e) => setD({ ...d, result: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost btn-block danger-text" onClick={() => remove(promo, onClose)}>
          <Trash2 size={16} /> Supprimer l’action
        </button>
      )}
    </Sheet>
  );
}
