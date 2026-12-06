import { useState } from 'react';
import { nextMonday } from 'date-fns';
import { Sheet } from '../../components/Sheet';
import { iso, jourCourt, relatif, shift, today } from '../../core/dates';
import type { Task } from '../../core/types';
import { useTaskActions } from './useTaskActions';

/** Choisir une nouvelle date, sans pression. */
export function PostponeSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const actions = useTaskActions();
  const t0 = today();
  const [custom, setCustom] = useState(task.date ?? t0);
  const options: { label: string; date: string | null }[] = [];
  if (task.date !== t0) options.push({ label: "Aujourd'hui", date: t0 });
  options.push({ label: 'Demain', date: shift(t0, 1) });
  options.push({ label: 'Après-demain', date: shift(t0, 2) });
  options.push({ label: 'Lundi prochain', date: iso(nextMonday(new Date())) });
  options.push({ label: 'Dans une semaine', date: shift(t0, 7) });
  const pick = async (d: string | null) => {
    await actions.postpone(task, d);
    onClose();
  };
  return (
    <Sheet title="Choisir une autre date" onClose={onClose}>
      <p className="muted small" style={{ marginTop: 0 }}>
        « {task.title} » — rien ne presse, choisis ce qui te convient.
      </p>
      <div className="list">
        {options.map((o) => (
          <button key={o.label} className="list-item" onClick={() => pick(o.date)}>
            <span className="grow">{o.label}</span>
            <span className="hint">{o.date && jourCourt(o.date)}</span>
          </button>
        ))}
        <button className="list-item" onClick={() => pick(null)}>
          <span className="grow">Sans date (plus tard)</span>
        </button>
      </div>
      <div className="row-inline" style={{ marginTop: 14 }}>
        <input type="date" className="input" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <button className="btn" onClick={() => custom && pick(custom)} disabled={!custom}>
          {custom ? relatif(custom) : 'Choisir'}
        </button>
      </div>
    </Sheet>
  );
}
