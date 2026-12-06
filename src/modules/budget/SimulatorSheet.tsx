import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../core/db';
import type { Currency } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Chip, Field } from '../../components/Form';
import { AmountField } from './AmountField';
import { money, monthLabel, shiftMonth, simulate, thisMonth, toChf, useBudgetCategories, useMonth } from './logic';
import { spentOn } from './SpecialTab';

/** « Et si j'achetais… ? » : l'effet d'un achat sur le mois, sans rien enregistrer. */
export function SimulatorSheet({ onClose }: { onClose: () => void }) {
  const [amount, setAmount] = useState(0);
  const [currency, setCurrency] = useState<Currency>('CHF');
  const [month, setMonth] = useState(thisMonth());
  const [catId, setCatId] = useState<string | null>(null);
  const [specialId, setSpecialId] = useState('');
  const data = useMonth(month);
  const cats = (useBudgetCategories() ?? []).filter((c) => c.type === 'depense');
  const specials = useLiveQuery(() => db.specialBudgets.filter((b) => !b.archived).toArray(), []) ?? [];
  const specialTxs = useLiveQuery(() => db.transactions.filter((t) => !!t.specialBudgetId).toArray(), []) ?? [];
  if (!data) return null;
  const price = toChf(amount, currency, data.settings.rate);
  const cat = cats.find((c) => c.id === catId);
  const r = simulate(data.summary, price, cat?.limit ? { limit: cat.limit, spent: data.summary.byCategory.get(cat.id) ?? 0 } : null);
  const special = specials.find((b) => b.id === specialId);
  const message = {
    ok: 'Ça passe tranquillement 🌿',
    juste: `C’est possible, mais ça laisse peu de marge ${month === thisMonth() ? 'ce mois-ci' : 'ce mois-là'}.`,
    difficile: month === thisMonth() ? 'Ce mois-ci, ce serait difficile. Peut-être le mois prochain ?' : 'Ce mois-là, ce serait difficile. Peut-être un peu plus tard ?',
  }[r.verdict];

  return (
    <Sheet title="Simulateur d’achat" onClose={onClose}>
      <p className="hint small" style={{ marginTop: 0 }}>Rien n’est enregistré : c’est juste pour voir.</p>
      <AmountField amount={amount} currency={currency} rate={data.settings.rate} label="Prix de l’achat" autoFocus onChange={(a, c) => { setAmount(a); setCurrency(c); }} />
      <Field label="Quand ?">
        <div className="chips">
          {[0, 1, 2].map((n) => {
            const m = shiftMonth(thisMonth(), n);
            return (
              <Chip key={m} active={month === m} onClick={() => setMonth(m)}>
                <span className="cap">{n === 0 ? 'Ce mois-ci' : monthLabel(m)}</span>
              </Chip>
            );
          })}
        </div>
      </Field>
      {cats.some((c) => c.limit) && (
        <Field label="Catégorie (facultatif)">
          <select className="input" value={catId ?? ''} onChange={(e) => setCatId(e.target.value || null)}>
            <option value="">—</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {specials.length > 0 && (
        <Field label="Sur un budget à part (facultatif)">
          <select className="input" value={specialId} onChange={(e) => setSpecialId(e.target.value)}>
            <option value="">—</option>
            {specials.map((b) => (
              <option key={b.id} value={b.id}>
                {b.emoji} {b.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      {price > 0 && (
        <section className={`card sim sim-${r.verdict}`}>
          <strong>{message}</strong>
          <div className="reste-lines" style={{ marginTop: 10 }}>
            <span>Reste à vivre ({monthLabel(month)})</span>
            <b>
              {money(data.summary.reste)} → {money(r.resteAfter)}
            </b>
            {r.availableAfter !== null && (
              <>
                <span>Budget du quotidien disponible</span>
                <b>
                  {money(data.summary.available)} → {money(r.availableAfter)}
                </b>
              </>
            )}
            {cat?.limit && r.limitAfter !== null && (
              <>
                <span>Plafond « {cat.name} »</span>
                <b>reste {money(r.limitAfter)}</b>
              </>
            )}
            {special && (
              <>
                <span>
                  {special.emoji} {special.name}
                </span>
                <b>reste {money(special.amount - spentOn(special, specialTxs) - price)}</b>
              </>
            )}
          </div>
          {r.verdict !== 'ok' && month === thisMonth() && <p className="hint small" style={{ margin: '8px 0 0' }}>Astuce : choisis un autre mois ci-dessus pour comparer.</p>}
        </section>
      )}
    </Sheet>
  );
}
