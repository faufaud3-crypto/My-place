import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { db } from '../../core/db';
import type { BudgetCategory, Recurring } from '../../core/types';
import { FREQ_LABEL, KIND_LABEL, blankRecurring, money, monthlyEquivalent, round2 } from './logic';

const ORDER: Recurring['kind'][] = ['revenu', 'fixe', 'abonnement', 'epargne'];

export function FixesTab({ rate, cats, onOpen }: { rate: number; cats: BudgetCategory[]; onOpen: (r: Recurring, isNew?: boolean) => void }) {
  const recs = useLiveQuery(() => db.recurring.toArray(), []);
  if (!recs) return null;
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const total = (k: Recurring['kind']) => round2(recs.filter((r) => r.kind === k && r.active).reduce((n, r) => n + monthlyEquivalent(r, r.rate ?? rate), 0));
  const left = total('revenu') - total('fixe') - total('abonnement') - total('epargne');

  return (
    <>
      <section className="card">
        <p className="hint small" style={{ marginTop: 0 }}>
          Tout ce qui revient régulièrement, saisi une seule fois. C’est compté automatiquement chaque mois.
        </p>
        <div className="reste-lines">
          <span>Revenus</span><b>+ {money(total('revenu'))}</b>
          <span>Charges fixes</span><b>− {money(total('fixe'))}</b>
          <span>Abonnements</span><b>− {money(total('abonnement'))}</b>
          <span>Épargne</span><b>− {money(total('epargne'))}</b>
          <span><strong>Reste pour le quotidien</strong></span><b>{money(left)}</b>
        </div>
        <p className="hint small" style={{ margin: '6px 0 0' }}>Moyenne par mois (un paiement annuel compte pour 1/12).</p>
      </section>
      {ORDER.map((k) => {
        const items = recs.filter((r) => r.kind === k).sort((a, b) => Number(b.active) - Number(a.active) || a.day - b.day);
        return (
          <section key={k}>
            <div className="row-inline section-row">
              <h2 className="section-title grow">
                {KIND_LABEL[k]} <span className="count">{money(total(k))} / mois</span>
              </h2>
              <button className="link-btn" aria-label={`Ajouter : ${KIND_LABEL[k]}`} onClick={() => onOpen(blankRecurring({ kind: k }), true)}>
                <Plus size={17} />
              </button>
            </div>
            {items.length === 0 ? (
              <button className="slot" onClick={() => onOpen(blankRecurring({ kind: k }), true)}>
                <Plus size={18} /> {{ revenu: 'Ajouter un revenu (salaire…)', fixe: 'Ajouter une charge (loyer, assurance…)', abonnement: 'Ajouter un abonnement', epargne: 'Ajouter une épargne régulière' }[k]}
              </button>
            ) : (
              <div className="list">
                {items.map((r) => (
                  <button key={r.id} className={`list-item money-row ${r.active ? '' : 'is-disabled'}`} onClick={() => onOpen(r)}>
                    <span className="cat-icon" style={{ background: (r.categoryId && catMap.get(r.categoryId)?.color) || 'var(--border)' }} />
                    <span className="grow">
                      {r.label}
                      <div className="hint">
                        Le {r.day} · {FREQ_LABEL[r.freq]}
                        {r.share === 'commun' && k !== 'revenu' ? ' · commun' : ''}
                        {!r.active ? ' · en pause' : ''}
                      </div>
                    </span>
                    <span className={`amount ${k === 'revenu' ? 'revenu' : 'depense'}`}>
                      {money(r.amount, r.currency)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
