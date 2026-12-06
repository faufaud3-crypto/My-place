import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Home, ShoppingBasket } from 'lucide-react';
import { db } from '../../core/db';
import { today } from '../../core/dates';
import type { WidgetDef, WidgetProps } from '../../core/modules';
import type { Chore } from '../../core/types';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { formatMinutes } from '../taches/logic';
import { assigneeInfo, countsForMe, dueInfo, markChoreDone, removeLog, usePeople } from './logic';

function MenageWidget({ options }: WidgetProps) {
  const t0 = today();
  const toast = useToast();
  const people = usePeople();
  const meId = people[0]?.id ?? 'moi';
  const data = useLiveQuery(async () => {
    const [slots, chores, products] = await Promise.all([db.choreSlots.where('date').equals(t0).toArray(), db.chores.toArray(), db.products.toArray()]);
    return { slots, chores, low: products.filter((p) => p.quantity <= p.threshold).length };
  }, [t0]);
  if (!data) return null;
  const byId = new Map(data.chores.map((c) => [c.id, c]));
  const mine = (c: Chore) => options.tous || countsForMe(c.assignee, meId);
  const slots = data.slots.filter((s) => byId.has(s.choreId) && mine(byId.get(s.choreId)!)).sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt));
  const fallback = slots.length ? [] : data.chores.filter((c) => mine(c) && dueInfo(c, t0).ready && c.lastDone !== t0).slice(0, 5);
  const left = slots.filter((s) => !s.doneAt).reduce((n, s) => n + (byId.get(s.choreId)!.estimatedMin ?? 0), 0);

  return (
    <section className="widget card">
      <div className="widget-head">
        <Home size={18} />
        <h2>Ménage du jour</h2>
        <Link className="link-btn" to="/maison">
          Planning
        </Link>
      </div>
      {data.chores.length === 0 ? (
        <p className="muted small widget-empty">
          Aucune tâche ménagère pour l’instant. <Link to="/maison">Les configurer</Link>
        </p>
      ) : slots.length === 0 && fallback.length === 0 ? (
        <p className="muted small widget-empty">Rien de prévu aujourd’hui 🌿</p>
      ) : null}
      {slots.length > 0 && (
        <div className="list list-flat">
          {slots.map((s) => {
            const c = byId.get(s.choreId)!;
            const w = options.tous ? assigneeInfo(c.assignee, people) : null;
            return (
              <div key={s.id} className={`task ${s.doneAt ? 'is-done' : ''}`}>
                <CheckCircle
                  done={!!s.doneAt}
                  label={s.doneAt ? 'Pas encore faite' : 'C’est fait'}
                  onClick={async () => {
                    if (s.doneAt) {
                      const log = s.logId ? await db.choreLogs.get(s.logId) : undefined;
                      if (log) await removeLog(log);
                      else await db.choreSlots.update(s.id, { doneAt: null });
                      return;
                    }
                    const r = await markChoreDone(c, { slotId: s.id });
                    toast('C’est fait ✓', { label: 'Annuler', run: r.undo });
                  }}
                />
                <div className="grow">
                  <div className="task-title">{c.name}</div>
                  <div className="task-meta">
                    {c.estimatedMin ? <span>{formatMinutes(c.estimatedMin)}</span> : null}
                    {w && <span className="meta-cat"><span className="dot" style={{ background: w.color }} />{w.name}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {slots.length > 0 && left > 0 && <p className="hint small" style={{ margin: '6px 2px 0' }}>Encore environ {formatMinutes(left)}, à ton rythme.</p>}
      {fallback.length > 0 && (
        <>
          <p className="hint small" style={{ margin: '0 2px 6px' }}>Pas de planning aujourd’hui. Si tu as un moment :</p>
          <div className="list list-flat">
            {fallback.map((c) => (
              <div key={c.id} className="task">
                <CheckCircle
                  done={false}
                  label="C’est fait"
                  onClick={async () => {
                    const r = await markChoreDone(c);
                    toast('C’est fait ✓', { label: 'Annuler', run: r.undo });
                  }}
                />
                <div className="grow task-title">{c.name}</div>
              </div>
            ))}
          </div>
        </>
      )}
      {options.produits && data.low > 0 && (
        <Link to="/maison?courses=1" className="low-line">
          <ShoppingBasket size={16} />
          {data.low} produit{data.low > 1 ? 's' : ''} ménager{data.low > 1 ? 's' : ''} bientôt vide{data.low > 1 ? 's' : ''}
        </Link>
      )}
    </section>
  );
}

export const MAISON_WIDGETS: WidgetDef[] = [
  {
    id: 'menage', title: 'Ménage du jour', description: 'Les tâches ménagères prévues aujourd’hui.', component: MenageWidget, defaultVisible: true,
    options: [
      { id: 'tous', label: 'Afficher aussi les tâches des autres personnes', default: false },
      { id: 'produits', label: 'Signaler les produits bientôt vides', default: true },
    ],
  },
];
