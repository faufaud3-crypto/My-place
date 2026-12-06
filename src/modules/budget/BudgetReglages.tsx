import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { db, newId } from '../../core/db';
import type { BudgetCategory, MoneyType } from '../../core/types';
import { BackLink } from '../../components/BackLink';
import { Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { money, parseAmount, saveBudgetSettings, useBudgetCategories, useBudgetSettings } from './logic';

const COLORS = ['#3E9C7A', '#5468B8', '#4F9DB8', '#8A5BB8', '#B48CC8', '#E39B3B', '#D183A9', '#E0607E', '#A3683E', '#F10393', '#9A8C92'];

export default function BudgetReglages() {
  const settings = useBudgetSettings();
  const [rate, setRate] = useState<string | null>(null);
  const [budget, setBudget] = useState<string | null>(null);
  if (!settings) return null;
  return (
    <>
      <BackLink to="/budget" label="Budget" />
      <h1 className="page-title">Réglages du budget</h1>
      <p className="page-subtitle">Tout reste sur ton téléphone. Aucun taux n’est récupéré en ligne.</p>

      <h2 className="section-title">Taux de change</h2>
      <section className="card">
        <Field label="1 € vaut combien de CHF ?" hint="Utilisé pour convertir tes dépenses en euros. Les opérations déjà saisies gardent le taux du moment.">
          <div className="row-inline">
            <span>1 € =</span>
            <input
              className="input"
              inputMode="decimal"
              aria-label="Taux EUR CHF"
              value={rate ?? String(settings.rate)}
              onChange={(e) => setRate(e.target.value)}
              onBlur={() => {
                const v = parseAmount(rate ?? '');
                if (v > 0) saveBudgetSettings({ rate: Math.round(v * 10000) / 10000 });
                setRate(null);
              }}
            />
            <span>CHF</span>
          </div>
        </Field>
      </section>

      <h2 className="section-title">Budget du quotidien</h2>
      <section className="card">
        <Field label="Budget mensuel pour les dépenses variables (CHF)" hint="Courses, sorties, shopping… sans les charges fixes. Laisse 0 pour ne pas en avoir.">
          <input
            className="input"
            inputMode="decimal"
            aria-label="Budget mensuel"
            value={budget ?? String(settings.monthlyBudget)}
            onChange={(e) => setBudget(e.target.value)}
            onBlur={() => {
              if (budget !== null) saveBudgetSettings({ monthlyBudget: parseAmount(budget) });
              setBudget(null);
            }}
          />
        </Field>
      </section>

      <CategoriesEditor />
    </>
  );
}

function CategoriesEditor() {
  const cats = useBudgetCategories();
  const [type, setType] = useState<MoneyType>('depense');
  const [name, setName] = useState('');
  const [limitFor, setLimitFor] = useState<BudgetCategory | null>(null);
  const toast = useToast();
  if (!cats) return null;
  const list = cats.filter((c) => c.type === type);

  const move = async (i: number, dir: -1 | 1) => {
    const a = list[i];
    const b = list[i + dir];
    await db.transaction('rw', db.budgetCategories, async () => {
      await db.budgetCategories.update(a.id, { order: b.order });
      await db.budgetCategories.update(b.id, { order: a.order });
    });
  };
  const remove = async (c: BudgetCategory) => {
    const [txs, recs] = await Promise.all([db.transactions.where('categoryId').equals(c.id).toArray(), db.recurring.filter((r) => r.categoryId === c.id).toArray()]);
    await db.transaction('rw', db.budgetCategories, db.transactions, db.recurring, async () => {
      await db.budgetCategories.delete(c.id);
      for (const t of txs) await db.transactions.update(t.id, { categoryId: null });
      for (const r of recs) await db.recurring.update(r.id, { categoryId: null });
    });
    toast(`« ${c.name} » supprimée${txs.length + recs.length ? ' (les opérations sont gardées, sans catégorie)' : ''}`, {
      label: 'Annuler',
      run: () => {
        void db.transaction('rw', db.budgetCategories, db.transactions, db.recurring, async () => {
          await db.budgetCategories.put(c);
          for (const t of txs) await db.transactions.update(t.id, { categoryId: c.id });
          for (const r of recs) await db.recurring.update(r.id, { categoryId: c.id });
        });
      },
    });
  };

  return (
    <>
      <h2 className="section-title">Catégories</h2>
      <Segmented
        label="Type de catégorie"
        value={type}
        onChange={setType}
        options={[
          { id: 'depense', label: 'Dépenses' },
          { id: 'revenu', label: 'Revenus' },
          { id: 'epargne', label: 'Épargne' },
        ]}
      />
      <div className="list" style={{ marginTop: 12 }}>
        {list.map((c, i) => (
          <div key={c.id} className="list-item cat-row">
            <label className="color-dot" style={{ background: c.color }} aria-label="Couleur">
              <select value={c.color} onChange={(e) => db.budgetCategories.update(c.id, { color: e.target.value })}>
                {COLORS.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <span className="grow">
              <input className="input input-plain" aria-label="Nom de la catégorie" value={c.name} onChange={(e) => db.budgetCategories.update(c.id, { name: e.target.value })} />
              {type === 'depense' && (
                <button className="link-btn small" style={{ padding: '0 4px' }} onClick={() => setLimitFor(c)}>
                  {c.limit ? `Plafond : ${money(c.limit)} / mois` : 'Ajouter un plafond'}
                </button>
              )}
            </span>
            <button className="icon-btn" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp size={17} />
            </button>
            <button className="icon-btn" aria-label="Descendre" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown size={17} />
            </button>
            <button className="icon-btn" aria-label={`Supprimer ${c.name}`} onClick={() => remove(c)}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        <form
          className="list-item"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await db.budgetCategories.add({ id: newId(), name: name.trim(), color: COLORS[list.length % COLORS.length], type, order: (cats.at(-1)?.order ?? 0) + 1, limit: null });
            setName('');
          }}
        >
          <Plus size={20} color="var(--primary)" />
          <input className="input input-plain grow" placeholder="Nouvelle catégorie" value={name} onChange={(e) => setName(e.target.value)} />
        </form>
      </div>
      {limitFor && <LimitSheet cat={limitFor} onClose={() => setLimitFor(null)} />}
    </>
  );
}

function LimitSheet({ cat, onClose }: { cat: BudgetCategory; onClose: () => void }) {
  const [v, setV] = useState(cat.limit ? String(cat.limit) : '');
  return (
    <Sheet
      title={`Plafond « ${cat.name} »`}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn btn-ghost"
            onClick={async () => {
              await db.budgetCategories.update(cat.id, { limit: null });
              onClose();
            }}
          >
            Sans plafond
          </button>
          <button
            className="btn"
            onClick={async () => {
              const n = parseAmount(v);
              await db.budgetCategories.update(cat.id, { limit: n || null });
              onClose();
            }}
          >
            Enregistrer
          </button>
        </>
      }
    >
      <Field label="Montant maximum par mois (CHF)" hint="Juste un repère : rien n’est bloqué si tu le dépasses.">
        <input className="input" inputMode="decimal" autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="0.00" />
      </Field>
    </Sheet>
  );
}
