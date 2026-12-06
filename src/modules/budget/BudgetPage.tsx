import { useEffect, useState } from 'react';
import { Link, Route, Routes, useSearchParams } from 'react-router-dom';
import { Calculator, ChevronLeft, ChevronRight, Plus, Search, Settings2 } from 'lucide-react';
import { db } from '../../core/db';
import type { Recurring, Transaction } from '../../core/types';
import { Segmented } from '../../components/Form';
import { blankTransaction, monthLabel, shiftMonth, thisMonth, useBudgetCategories, useMonth, type MonthLine } from './logic';
import { MonthTab } from './MonthTab';
import { OperationsTab } from './OperationsTab';
import { FixesTab } from './FixesTab';
import { SpecialTab } from './SpecialTab';
import { TransactionSheet } from './TransactionSheet';
import { RecurringSheet } from './RecurringSheet';
import { SimulatorSheet } from './SimulatorSheet';
import BudgetReglages from './BudgetReglages';

export default function BudgetPage() {
  return (
    <Routes>
      <Route index element={<Budget />} />
      <Route path="reglages" element={<BudgetReglages />} />
    </Routes>
  );
}

type Tab = 'mois' | 'operations' | 'fixes' | 'budgets';

function Budget() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('budget.tab') as Tab) || 'mois');
  const [month, setMonth] = useState(() => sessionStorage.getItem('budget.mois') ?? thisMonth());
  const [tx, setTx] = useState<{ t: Transaction; isNew?: boolean } | null>(null);
  const [rec, setRec] = useState<{ r: Recurring; isNew?: boolean } | null>(null);
  const [sim, setSim] = useState(false);
  const data = useMonth(month);
  const cats = useBudgetCategories();

  const changeTab = (t: Tab) => {
    sessionStorage.setItem('budget.tab', t);
    setTab(t);
  };
  const changeMonth = (m: string) => {
    sessionStorage.setItem('budget.mois', m);
    setMonth(m);
  };

  // Liens directs : ?op=… ?fixe=… ?budget=… ?simulateur=1
  useEffect(() => {
    const op = params.get('op');
    const fx = params.get('fixe');
    if (op) db.transactions.get(op).then((t) => t && setTx({ t }));
    if (fx) {
      changeTab('fixes');
      db.recurring.get(fx).then((r) => r && setRec({ r }));
    }
    if (params.get('budgets')) changeTab('budgets');
    if (params.get('simulateur')) setSim(true);
    if (params.get('nouvelle')) setTx({ t: blankTransaction(), isNew: true });
    if ([...params.keys()].length) setParams({}, { replace: true });
  }, [params, setParams]);

  if (!data || !cats) return null;
  const openLine = (l: MonthLine) => (l.tx ? setTx({ t: l.tx }) : l.rec && setRec({ r: l.rec }));
  const showMonth = tab === 'mois' || tab === 'operations';

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Budget</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={20} />
          </Link>
          <button className="icon-btn" aria-label="Simulateur d’achat" onClick={() => setSim(true)}>
            <Calculator size={20} />
          </button>
          <Link to="/budget/reglages" className="icon-btn" aria-label="Réglages du budget">
            <Settings2 size={20} />
          </Link>
          <button className="icon-btn icon-btn-primary" aria-label="Nouvelle opération" onClick={() => setTx({ t: blankTransaction(month !== thisMonth() ? { date: `${month}-01` } : {}), isNew: true })}>
            <Plus size={22} />
          </button>
        </div>
      </div>

      <div className="tabs-scroll">
        <Segmented
          label="Onglets"
          value={tab}
          onChange={changeTab}
          options={[
            { id: 'mois', label: 'Mon mois' },
            { id: 'operations', label: 'Opérations' },
            { id: 'fixes', label: 'Fixes' },
            { id: 'budgets', label: 'Budgets à part' },
          ]}
        />
      </div>

      {showMonth && (
        <div className="nav-row">
          <button className="icon-btn" aria-label="Mois précédent" onClick={() => changeMonth(shiftMonth(month, -1))}>
            <ChevronLeft size={20} />
          </button>
          <strong className="nav-label">{monthLabel(month)}</strong>
          <button className="icon-btn" aria-label="Mois suivant" onClick={() => changeMonth(shiftMonth(month, 1))}>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
      {showMonth && month !== thisMonth() && (
        <button className="link-btn" style={{ display: 'block', margin: '-6px auto 8px' }} onClick={() => changeMonth(thisMonth())}>
          Revenir à ce mois-ci
        </button>
      )}

      {tab === 'mois' && <MonthTab month={month} s={data.summary} settings={data.settings} cats={cats} onOpenLine={openLine} />}
      {tab === 'operations' && <OperationsTab month={month} lines={data.lines} cats={cats} onOpen={openLine} />}
      {tab === 'fixes' && <FixesTab rate={data.settings.rate} cats={cats} onOpen={(r, isNew) => setRec({ r, isNew })} />}
      {tab === 'budgets' && <SpecialTab cats={cats} onNewExpense={(t) => setTx({ t, isNew: true })} onOpenTx={(t) => setTx({ t })} />}

      {tx && <TransactionSheet key={tx.t.id} tx={tx.t} isNew={tx.isNew} onClose={() => setTx(null)} />}
      {rec && <RecurringSheet key={rec.r.id} rec={rec.r} isNew={rec.isNew} onClose={() => setRec(null)} />}
      {sim && <SimulatorSheet onClose={() => setSim(false)} />}
    </>
  );
}
