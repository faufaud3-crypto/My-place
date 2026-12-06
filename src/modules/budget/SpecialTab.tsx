import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { suisse } from '../../core/dates';
import type { BudgetCategory, SpecialBudget, Transaction } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Chip, Field } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { blankSpecial, blankTransaction, money, parseAmount, round2 } from './logic';
import { LineRow } from './OperationsTab';

const EMOJIS = ['🎄', '🏖️', '🎁', '🛒', '✈️', '🎂', '🏠', '💄', '👗', '🐾', '📚', '💍', '🚗', '🌸'];
const IDEAS: [string, string][] = [['🎄', 'Noël'], ['🏖️', 'Vacances'], ['🎁', 'Cadeaux'], ['🛒', 'Courses']];

export function spentOn(b: SpecialBudget, txs: Transaction[]) {
  return round2(txs.filter((t) => t.specialBudgetId === b.id && t.type === 'depense').reduce((n, t) => n + t.chf, 0));
}

export function SpecialTab({ cats, onNewExpense, onOpenTx }: { cats: BudgetCategory[]; onNewExpense: (t: Transaction) => void; onOpenTx: (t: Transaction) => void }) {
  const budgets = useLiveQuery(() => db.specialBudgets.toArray(), []);
  const txs = useLiveQuery(() => db.transactions.filter((t) => !!t.specialBudgetId).toArray(), []) ?? [];
  const [edit, setEdit] = useState<{ b: SpecialBudget; isNew?: boolean } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  if (!budgets) return null;
  const list = budgets.filter((b) => b.archived === showArchived).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const opened = budgets.find((b) => b.id === open);

  return (
    <>
      <p className="hint small" style={{ margin: '0 4px 12px' }}>Une enveloppe pour un projet ou une période : Noël, vacances, cadeaux…</p>
      {list.length === 0 && !showArchived && (
        <div className="card">
          <p style={{ marginTop: 0 }}>Commencer avec :</p>
          <div className="chips">
            {IDEAS.map(([e, n]) => (
              <Chip key={n} onClick={() => setEdit({ b: blankSpecial({ emoji: e, name: n }), isNew: true })}>
                {e} {n}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <div className="special-grid">
        {list.map((b) => {
          const spent = spentOn(b, txs);
          const pct = b.amount ? Math.min(100, (spent / b.amount) * 100) : 0;
          return (
            <button key={b.id} className="card special" onClick={() => setOpen(b.id)}>
              <span className="special-emoji">{b.emoji}</span>
              <strong>{b.name}</strong>
              <div className="progress thin">
                <span style={{ width: `${pct}%` }} />
              </div>
              <span className="hint small">
                {money(spent)} / {money(b.amount)}
              </span>
              <span className="small">{b.amount - spent >= 0 ? `Reste ${money(b.amount - spent)}` : `Dépassé de ${money(spent - b.amount)}`}</span>
            </button>
          );
        })}
      </div>
      <div className="btn-row">
        <button className="btn btn-soft" onClick={() => setEdit({ b: blankSpecial(), isNew: true })}>
          <Plus size={18} /> Nouveau budget
        </button>
      </div>
      {budgets.some((b) => b.archived) && (
        <button className="link-btn" style={{ display: 'block', margin: '14px auto' }} onClick={() => setShowArchived(!showArchived)}>
          {showArchived ? 'Voir les budgets en cours' : 'Voir les budgets archivés'}
        </button>
      )}

      {opened && !edit && (
        <Sheet title={`${opened.emoji} ${opened.name}`} onClose={() => setOpen(null)}>
          <SpecialDetail b={opened} txs={txs.filter((t) => t.specialBudgetId === opened.id)} cats={cats} onOpenTx={(t) => { setOpen(null); onOpenTx(t); }} />
          <div className="btn-row">
            <button className="btn" onClick={() => { setOpen(null); onNewExpense(blankTransaction({ specialBudgetId: opened.id, label: '' })); }}>
              <Plus size={18} /> Ajouter une dépense
            </button>
          </div>
          <div className="btn-row">
            <button className="btn btn-soft" onClick={() => setEdit({ b: opened })}>
              <Pencil size={17} /> Modifier
            </button>
            <button
              className="btn btn-ghost"
              onClick={async () => {
                await db.specialBudgets.update(opened.id, { archived: !opened.archived, updatedAt: nowIso() });
                setOpen(null);
              }}
            >
              <Archive size={17} /> {opened.archived ? 'Désarchiver' : 'Archiver'}
            </button>
          </div>
        </Sheet>
      )}
      {edit && <SpecialSheet b={edit.b} isNew={edit.isNew} onClose={() => setEdit(null)} onDeleted={() => setOpen(null)} />}
    </>
  );
}

function SpecialDetail({ b, txs, cats, onOpenTx }: { b: SpecialBudget; txs: Transaction[]; cats: BudgetCategory[]; onOpenTx: (t: Transaction) => void }) {
  const spent = spentOn(b, txs);
  const catMap = new Map(cats.map((c) => [c.id, c]));
  return (
    <>
      <div className="stats-grid">
        <div className="card stat card-soft">
          <span className="stat-num stat-money">{money(b.amount - spent)}</span>
          <span className="hint">{b.amount - spent >= 0 ? 'encore disponible' : 'au-delà du budget'}</span>
        </div>
        <div className="card stat card-soft">
          <span className="stat-num stat-money">{money(spent)}</span>
          <span className="hint">dépensé sur {money(b.amount)}</span>
        </div>
      </div>
      {(b.start || b.end) && (
        <p className="hint small">
          {b.start ? `Du ${suisse(b.start)} ` : ''}
          {b.end ? `jusqu’au ${suisse(b.end)}` : ''}
        </p>
      )}
      {b.note && <p className="small">{b.note}</p>}
      {txs.length === 0 ? (
        <p className="muted small">Aucune dépense liée pour l’instant.</p>
      ) : (
        <div className="list">
          {txs
            .sort((x, y) => y.date.localeCompare(x.date))
            .map((t) => (
              <LineRow
                key={t.id}
                cats={catMap}
                onOpen={() => onOpenTx(t)}
                l={{ key: t.id, label: `${t.label}`, type: t.type, chf: t.chf, amount: t.amount, currency: t.currency, date: t.date, categoryId: t.categoryId, share: t.share, fixed: false, tx: t }}
              />
            ))}
        </div>
      )}
    </>
  );
}

function SpecialSheet({ b, isNew, onClose, onDeleted }: { b: SpecialBudget; isNew?: boolean; onClose: () => void; onDeleted: () => void }) {
  const [d, setD] = useState(b);
  const [amount, setAmount] = useState(b.amount ? String(b.amount) : '');
  const toast = useToast();
  const set = (patch: Partial<SpecialBudget>) => setD((x) => ({ ...x, ...patch }));
  return (
    <Sheet
      title={isNew ? 'Nouveau budget à part' : 'Modifier le budget'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button
            className="btn"
            disabled={!d.name.trim()}
            onClick={async () => {
              await db.specialBudgets.put({ ...d, name: d.name.trim(), amount: parseAmount(amount), updatedAt: nowIso() });
              onClose();
            }}
          >
            Enregistrer
          </button>
        </>
      }
    >
      <div className="chips" style={{ marginBottom: 12 }}>
        {EMOJIS.map((e) => (
          <button key={e} type="button" className={`emoji-choice ${d.emoji === e ? 'on' : ''}`} onClick={() => set({ emoji: e })}>
            {e}
          </button>
        ))}
      </div>
      <Field label="Nom">
        <input className="input" value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex. Noël 2026" />
      </Field>
      <Field label="Montant prévu (CHF)">
        <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
      </Field>
      <div className="grid-2">
        <Field label="Début (facultatif)">
          <input type="date" className="input" value={d.start ?? ''} onChange={(e) => set({ start: e.target.value || null })} />
        </Field>
        <Field label="Fin (facultatif)">
          <input type="date" className="input" value={d.end ?? ''} onChange={(e) => set({ end: e.target.value || null })} />
        </Field>
      </div>
      <Field label="Note">
        <textarea className="input" rows={2} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {!isNew && (
        <button
          className="btn btn-ghost danger-text"
          onClick={async () => {
            const linked = await db.transactions.where('specialBudgetId').equals(b.id).toArray();
            await db.transaction('rw', db.specialBudgets, db.transactions, async () => {
              await db.specialBudgets.delete(b.id);
              for (const t of linked) await db.transactions.update(t.id, { specialBudgetId: null });
            });
            toast('Budget supprimé (les dépenses sont gardées)', {
              label: 'Annuler',
              run: () => {
                void db.transaction('rw', db.specialBudgets, db.transactions, async () => {
                  await db.specialBudgets.put(b);
                  for (const t of linked) await db.transactions.update(t.id, { specialBudgetId: b.id });
                });
              },
            });
            onClose();
            onDeleted();
          }}
        >
          <Trash2 size={18} /> Supprimer ce budget
        </button>
      )}
    </Sheet>
  );
}
