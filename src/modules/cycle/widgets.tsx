import { Link } from 'react-router-dom';
import { Moon } from 'lucide-react';
import { jourCourt, today } from '../../core/dates';
import type { WidgetDef } from '../../core/modules';
import { isOngoing, nextLabel, predict, useCycle } from './logic';

function CycleWidget() {
  const data = useCycle();
  if (!data) return null;
  const t0 = today();
  const pr = predict(data, t0);
  const last = [...data.periods].sort((a, b) => a.start.localeCompare(b.start)).filter((p) => p.start <= t0).at(-1);
  return (
    <section className="widget card">
      <div className="widget-head">
        <Moon size={18} />
        <h2>Cycle</h2>
        <Link className="link-btn" to="/cycle">Ouvrir</Link>
      </div>
      {pr ? (
        <>
          <p style={{ margin: '2px 2px 0' }}><strong>{nextLabel(pr, isOngoing(last, t0))}</strong></p>
          <p className="hint small" style={{ margin: '2px 2px 0' }}>Jour {pr.dayOfCycle} du cycle · prévision vers le {jourCourt(pr.nextStart)} (estimation)</p>
        </>
      ) : (
        <p className="muted small widget-empty">Note le début de tes prochaines règles pour voir les prévisions.</p>
      )}
    </section>
  );
}

export const CYCLE_WIDGETS: WidgetDef[] = [
  { id: 'cycle-prevision', title: 'Cycle', description: 'La prévision de tes prochaines règles (estimation).', component: CycleWidget, defaultVisible: true },
];
