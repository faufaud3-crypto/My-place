import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../../core/db';
import type { MoneyType, Transaction } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Chip, Field, Segmented } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { AmountField } from './AmountField';
import { saveTransaction, useBudgetCategories, useBudgetSettings } from './logic';

export const TYPE_LABEL: Record<MoneyType, string> = { depense: 'Dépense', revenu: 'Revenu', epargne: 'Épargne' };

export function TransactionSheet({ tx, isNew, onClose }: { tx: Transaction; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(tx);
  const settings = useBudgetSettings();
  const cats = (useBudgetCategories() ?? []).filter((c) => c.type === d.type);
  const specials = useLiveQuery(() => db.specialBudgets.filter((b) => !b.archived || b.id === tx.specialBudgetId).toArray(), []) ?? [];
  const toast = useToast();
  const set = (patch: Partial<Transaction>) => setD((x) => ({ ...x, ...patch }));
  if (!settings) return null;

  async function save() {
    await saveTransaction(d, settings!.rate);
    onClose();
  }
  async function remove() {
    await db.transactions.delete(tx.id);
    toast('Opération supprimée', { label: 'Annuler', run: () => void db.transactions.put(tx) });
    onClose();
  }

  return (
    <Sheet
      title={isNew ? 'Nouvelle opération' : TYPE_LABEL[d.type]}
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
      <Segmented
        label="Type"
        value={d.type}
        onChange={(type) => set({ type, categoryId: null, nature: type === 'depense' ? d.nature : 'variable', specialBudgetId: type === 'depense' ? d.specialBudgetId : null })}
        options={(['depense', 'revenu', 'epargne'] as MoneyType[]).map((t) => ({ id: t, label: TYPE_LABEL[t] }))}
      />
      <div style={{ height: 12 }} />
      <AmountField amount={d.amount} currency={d.currency} rate={settings.rate} autoFocus={isNew} onChange={(amount, currency) => set({ amount, currency })} />
      <Field label="Libellé">
        <input className="input" value={d.label} onChange={(e) => set({ label: e.target.value })} placeholder={d.type === 'revenu' ? 'Ex. Salaire, vente…' : 'Ex. Pharmacie, cinéma…'} />
      </Field>
      <Field label="Date">
        <input type="date" className="input" value={d.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
      </Field>
      <Field label="Catégorie">
        <div className="chips">
          {cats.map((c) => (
            <Chip key={c.id} color={c.color} active={d.categoryId === c.id} onClick={() => set({ categoryId: d.categoryId === c.id ? null : c.id })}>
              {c.name}
            </Chip>
          ))}
        </div>
      </Field>
      {d.type === 'depense' && (
        <>
          <div className="grid-2">
            <Field label="Type de dépense">
              <Segmented
                label="Type de dépense"
                value={d.nature}
                onChange={(nature) => set({ nature })}
                options={[
                  { id: 'variable', label: 'Variable' },
                  { id: 'fixe', label: 'Fixe' },
                ]}
              />
            </Field>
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
          </div>
          {specials.length > 0 && (
            <Field label="Budget à part (facultatif)">
              <select className="input" value={d.specialBudgetId ?? ''} onChange={(e) => set({ specialBudgetId: e.target.value || null })}>
                <option value="">Aucun</option>
                {specials.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.emoji} {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </>
      )}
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
