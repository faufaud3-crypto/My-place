import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText } from 'lucide-react';
import { db } from '../../core/db';
import { today } from '../../core/dates';
import type { WidgetDef } from '../../core/modules';
import { adCat, deadlineLabel, isOpen, nextActionLabel, toWatch, urgency } from './logic';

function AdminWidget() {
  const t0 = today();
  const list = useLiveQuery(() => db.adProcedures.toArray(), []);
  if (!list) return null;
  const watch = toWatch(list, t0);
  const open = list.filter(isOpen).length;
  return (
    <section className="widget card">
      <div className="widget-head">
        <FileText size={18} />
        <h2>Démarches</h2>
        <Link className="link-btn" to="/administratif">Tout voir</Link>
      </div>
      {watch.length === 0 ? (
        <p className="muted small widget-empty">{open ? `Aucune date limite proche 🌿 · ${open} démarche${open > 1 ? 's' : ''} en route` : 'Aucune démarche en cours 🌿'}</p>
      ) : (
        <div className="list list-flat">
          {watch.slice(0, 4).map((a) => (
            <Link key={a.id} className="task meal-open" to={`/administratif?demarche=${a.id}`} style={{ display: 'flex' }}>
              <div className="grow">
                <div className="task-title">{adCat(a.category).emoji} {a.name}</div>
                <div className="task-meta">
                  {deadlineLabel(a, t0) && urgency(a, t0) !== 'loin' && <span className={`ad-dl ad-dl-${urgency(a, t0)}`}>{deadlineLabel(a, t0)}</span>}
                  {nextActionLabel(a, t0) && <span>→ {nextActionLabel(a, t0)}</span>}
                </div>
              </div>
            </Link>
          ))}
          {watch.length > 4 && <p className="hint small" style={{ margin: '6px 2px 0' }}>et {watch.length - 4} autre{watch.length > 5 ? 's' : ''}</p>}
        </div>
      )}
    </section>
  );
}

export const ADMIN_WIDGETS: WidgetDef[] = [
  {
    id: 'admin-dates',
    title: 'Démarches',
    description: 'Les démarches dont la date limite approche (14 jours) et les prochaines actions prévues.',
    component: AdminWidget,
    defaultVisible: true,
    essential: true,
  },
];
