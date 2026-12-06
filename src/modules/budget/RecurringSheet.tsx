import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import type { Recurring } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Chip, Field, Segmented, Toggle } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { AmountField } from './AmountField';
import { FREQ_LABEL, KIND_LABEL, monthLabel, recurringType, useBudgetCategories, useBudgetSettings } from './logic';

const KIND_SINGULIER: Record<Recurring['kind'], string> = { revenu: 'Revenu régulier', fixe: 'Charge fixe', abonnement: 'Abonnement', epargne: 'Épargne régulière' };

export function RecurringSheet({ rec, isNew, onClose }: { rec: Recurring; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(rec);
  const settings = useBudgetSettings();
  const cats = (useBudgetCategories() ?? []).filter((c) => c.type === recurringType(d));
  const toast = useToast();
  const set = (patch: Partial<Recurring>) => setD((x) => ({ ...x, ...patch }));
  if (!settings) return null;

  async function save() {
    await db.recurring.put({ ...d, label: d.label.trim() || KIND_SINGULIER[d.kind], day: Math.min(31, Math.max(1, d.day || 1)), updatedAt: nowIso() });
    onClose();
  }
  async function remove() {
    await db.recurring.delete(rec.id);
    toast('Supprimé', { label: 'Annuler', run: () => void db.recurring.put(rec) });
    onClose();
  }

  return (
    <Sheet
      title={isNew ? `Nouveau : ${KIND_SINGULIER[d.kind].toLowerCase()}` : KIND_SINGULIER[d.kind]}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn" onClick={save} disabled={!d.amount}>
            Enregistrer
          </button>
        </>
      }
    >
      <Field label="Genre">
        <div className="chips">
          {(Object.keys(KIND_LABEL) as Recurring['kind'][]).map((k) => (
            <Chip key={k} active={d.kind === k} onClick={() => set({ kind: k, categoryId: recurringType({ ...d, kind: k }) === recurringType(d) ? d.categoryId : null })}>
              {KIND_SINGULIER[k]}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="Libellé">
        <input className="input" value={d.label} autoFocus={isNew} onChange={(e) => set({ label: e.target.value })} placeholder="Ex. Loyer, Netflix, salaire…" />
      </Field>
      <AmountField amount={d.amount} currency={d.currency} rate={d.rate ?? settings.rate} onChange={(amount, currency) => set({ amount, currency })} />
      <div className="grid-2">
        <Field label="Fréquence">
          <select className="input" value={d.freq} onChange={(e) => set({ freq: e.target.value as Recurring['freq'] })}>
            {(Object.keys(FREQ_LABEL) as Recurring['freq'][]).map((f) => (
              <option key={f} value={f}>
                {FREQ_LABEL[f][0].toUpperCase() + FREQ_LABEL[f].slice(1)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Le jour">
          <input className="input" type="number" inputMode="numeric" min={1} max={31} value={d.day} onChange={(e) => set({ day: Number(e.target.value) })} />
        </Field>
        <Field label={d.freq === 'mois' ? 'À partir de' : 'Prochain paiement'}>
          <input type="month" className="input" value={d.startMonth} onChange={(e) => e.target.value && set({ startMonth: e.target.value })} />
        </Field>
        <Field label="Jusqu’à (facultatif)">
          <input type="month" className="input" value={d.endMonth ?? ''} onChange={(e) => set({ endMonth: e.target.value || null })} />
        </Field>
      </div>
      {d.freq !== 'mois' && <p className="hint small" style={{ marginTop: -6 }}>Compté en {monthLabel(d.startMonth)}, puis {FREQ_LABEL[d.freq]}.</p>}
      <Field label="Catégorie">
        <div className="chips">
          {cats.map((c) => (
            <Chip key={c.id} color={c.color} active={d.categoryId === c.id} onClick={() => set({ categoryId: d.categoryId === c.id ? null : c.id })}>
              {c.name}
            </Chip>
          ))}
        </div>
      </Field>
      {d.kind !== 'revenu' && (
        <Field label="Pour qui ?">
          <Segmented
            label="Pour qui"
            value={d.share}
            onChange={(share) => set({ share })}
            options={[
              { id: 'perso', label: 'Perso' },
              { id: 'commun', label: 'Commun' },
            ]}
          />
        </Field>
      )}
      <Toggle checked={d.active} onChange={(active) => set({ active })} label={<>Actif<div className="hint">Désactive-le pour le mettre en pause sans le supprimer.</div></>} />
      <Field label="Note">
        <textarea className="input" rows={2} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer
        </button>
      )}
    </Sheet>
  );
}
