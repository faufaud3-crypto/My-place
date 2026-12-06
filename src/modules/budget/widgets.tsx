import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { relatif } from '../../core/dates';
import type { WidgetDef, WidgetProps } from '../../core/modules';
import { money, thisMonth, useMonth } from './logic';

function BudgetWidget({ options }: WidgetProps) {
  const data = useMonth(thisMonth());
  if (!data) return null;
  const s = data.summary;
  const next = s.upcoming[0];
  return (
    <section className="widget card">
      <div className="widget-head">
        <Wallet size={18} />
        <h2>Budget du mois</h2>
        <Link className="link-btn" to="/budget">
          Détails
        </Link>
      </div>
      {s.income === 0 && s.fixed === 0 && s.variable === 0 ? (
        <p className="muted small widget-empty">
          Rien de saisi pour l’instant. <Link to="/budget">Commencer</Link>
        </p>
      ) : (
        <>
          <div className="budget-mini">
            <div>
              <span className="hint small">Reste à vivre estimé</span>
              <strong className={s.reste < 0 ? 'neg' : ''}>{money(s.reste)}</strong>
            </div>
            {s.budget > 0 && (
              <div>
                <span className="hint small">Quotidien disponible</span>
                <strong>{money(s.available)}</strong>
              </div>
            )}
          </div>
          {s.budget > 0 && (
            <div className="progress" style={{ marginTop: 8 }}>
              <span style={{ width: `${Math.min(100, (s.variable / s.budget) * 100)}%` }} />
            </div>
          )}
          {options.avenir && next && (
            <p className="hint small" style={{ margin: '8px 2px 0' }}>
              Prochaine dépense : {next.label} · {money(next.chf)} · <span className="cap-inline">{relatif(next.date).toLowerCase()}</span>
            </p>
          )}
        </>
      )}
    </section>
  );
}

export const BUDGET_WIDGETS: WidgetDef[] = [
  {
    id: 'budget', title: 'Budget du mois', description: 'Reste à vivre et budget du quotidien.', component: BudgetWidget, defaultVisible: true,
    options: [{ id: 'avenir', label: 'Afficher la prochaine dépense prévue', default: true }],
  },
];
