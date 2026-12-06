import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarClock, Info } from 'lucide-react';
import { db } from '../../core/db';
import { relatif } from '../../core/dates';
import type { BudgetCategory } from '../../core/types';
import { monthBounds, monthLines, monthShort, money, shiftMonth, summarize, type BudgetSettings, type MonthLine, type MonthSummary } from './logic';

export function MonthTab({
  month, s, settings, cats, onOpenLine,
}: { month: string; s: MonthSummary; settings: BudgetSettings; cats: BudgetCategory[]; onOpenLine: (l: MonthLine) => void }) {
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const used = s.budget ? Math.min(100, (s.variable / Math.max(1, s.budget)) * 100) : 0;
  const catRows = [...s.byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const limited = cats.filter((c) => c.type === 'depense' && c.limit);

  return (
    <>
      <section className={`card reste ${s.reste < 0 ? 'neg' : ''}`}>
        <div className="hint">Reste à vivre estimé</div>
        <div className="reste-num">{money(s.reste)}</div>
        <div className="reste-lines">
          <span>Revenus</span><b>+ {money(s.income)}</b>
          <span>Charges fixes & abonnements</span><b>− {money(s.fixed)}</b>
          <span>Épargne</span><b>− {money(s.savings)}</b>
          <span>Dépenses du quotidien</span><b>− {money(s.variable)}</b>
        </div>
        {s.income === 0 && (
          <p className="hint small" style={{ margin: '8px 0 0' }}>
            <Info size={13} /> Ajoute tes revenus dans l’onglet « Fixes » pour une estimation juste.
          </p>
        )}
        {s.reste < 0 && s.income > 0 && <p className="small" style={{ margin: '8px 0 0' }}>Ce mois-ci est un peu serré. Ça arrive, on regarde ça tranquillement 🌿</p>}
      </section>

      <section className="card">
        <div className="row-inline">
          <strong className="grow">Budget du quotidien</strong>
          {s.budget ? <span className="hint">{money(s.budget)} / mois</span> : null}
        </div>
        {s.budget ? (
          <>
            <div className="progress" style={{ margin: '10px 0 6px' }}>
              <span style={{ width: `${used}%` }} />
            </div>
            <div className="row-inline small">
              <span className="grow muted">Dépensé : {money(s.variable)}</span>
              <strong>{s.available >= 0 ? `Disponible : ${money(s.available)}` : `Dépassé de ${money(-s.available)}`}</strong>
            </div>
          </>
        ) : (
          <p className="hint small" style={{ margin: '6px 0 0' }}>
            Dépensé ce mois-ci : {money(s.variable)}. Tu peux fixer un budget mensuel dans les réglages du budget.
          </p>
        )}
      </section>

      {s.upcoming.length > 0 && (
        <>
          <h2 className="section-title">
            <CalendarClock size={13} /> À venir ce mois-ci
          </h2>
          <div className="list">
            {s.upcoming.slice(0, 8).map((l) => (
              <button key={l.key} className="list-item" onClick={() => onOpenLine(l)}>
                <span className="grow">
                  {l.label}
                  <div className="hint cap">{relatif(l.date)}{l.rec ? ' · régulier' : ''}</div>
                </span>
                <strong>{money(l.chf)}</strong>
              </button>
            ))}
          </div>
          <p className="hint small" style={{ margin: '6px 4px 0' }}>
            Total à venir : {money(s.upcoming.reduce((n, l) => n + l.chf, 0))}
          </p>
        </>
      )}

      <History month={month} settings={settings} />

      {catRows.length > 0 && (
        <>
          <h2 className="section-title">Dépenses par catégorie</h2>
          <section className="card cat-bars">
            {catRows.map(([id, v]) => {
              const c = id ? catMap.get(id) : undefined;
              const max = catRows[0][1] || 1;
              return (
                <div key={id ?? 'none'} className="cat-bar">
                  <div className="row-inline small">
                    <span className="dot" style={{ background: c?.color ?? 'var(--border)' }} />
                    <span className="grow">{c?.name ?? 'Sans catégorie'}</span>
                    <strong>{money(v)}</strong>
                  </div>
                  <div className="progress thin">
                    <span style={{ width: `${(v / max) * 100}%`, background: c?.color }} />
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}

      {limited.length > 0 && (
        <>
          <h2 className="section-title">Plafonds par catégorie</h2>
          <section className="card cat-bars">
            {limited.map((c) => {
              const spent = s.byCategory.get(c.id) ?? 0;
              const left = c.limit! - spent;
              return (
                <div key={c.id} className="cat-bar">
                  <div className="row-inline small">
                    <span className="dot" style={{ background: c.color }} />
                    <span className="grow">{c.name}</span>
                    <span className="hint">
                      {money(spent)} / {money(c.limit!)}
                    </span>
                  </div>
                  <div className="progress thin">
                    <span style={{ width: `${Math.min(100, (spent / c.limit!) * 100)}%` }} />
                  </div>
                  <div className="hint small">{left >= 0 ? `Encore ${money(left)}` : `Dépassé de ${money(-left)}`}</div>
                </div>
              );
            })}
          </section>
        </>
      )}

      {(s.perso > 0 || s.commun > 0) && (
        <div className="stats-grid" style={{ marginTop: 12 }}>
          <div className="card stat">
            <span className="stat-num stat-money">{money(s.perso)}</span>
            <span className="hint">dépenses perso</span>
          </div>
          <div className="card stat">
            <span className="stat-num stat-money">{money(s.commun)}</span>
            <span className="hint">dépenses communes</span>
          </div>
        </div>
      )}
    </>
  );
}

/** Graphique des 6 derniers mois : revenus et dépenses. */
function History({ month, settings }: { month: string; settings: BudgetSettings }) {
  const first = shiftMonth(month, -5);
  const data = useLiveQuery(async () => {
    const [txs, recs] = await Promise.all([
      db.transactions.where('date').between(monthBounds(first)[0], monthBounds(month)[1], true, true).toArray(),
      db.recurring.toArray(),
    ]);
    return Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonth(first, i);
      const s = summarize(monthLines(m, txs, recs, settings.rate), settings);
      return { m, income: s.income, out: s.fixed + s.variable };
    });
  }, [month, settings.rate]);
  if (!data || data.every((d) => !d.income && !d.out)) return null;
  const max = Math.max(...data.map((d) => Math.max(d.income, d.out)), 1);
  return (
    <>
      <h2 className="section-title">Les 6 derniers mois</h2>
      <section className="card">
        <div className="bars bars-duo">
          {data.map((d) => (
            <div key={d.m} className={`bar-col ${d.m === month ? 'cur' : ''}`}>
              <div className="duo">
                <div className="bar bar-in" style={{ height: `${(d.income / max) * 100}%` }} title={`Revenus ${money(d.income)}`} />
                <div className="bar" style={{ height: `${(d.out / max) * 100}%` }} title={`Dépenses ${money(d.out)}`} />
              </div>
              <span className="bar-label">{monthShort(d.m)}</span>
            </div>
          ))}
        </div>
        <div className="legend small">
          <span><i className="lg-in" /> Revenus</span>
          <span><i className="lg-out" /> Dépenses</span>
        </div>
      </section>
    </>
  );
}
