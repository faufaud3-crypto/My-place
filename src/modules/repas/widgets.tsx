import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { UtensilsCrossed } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { today } from '../../core/dates';
import type { MealSlot } from '../../core/types';
import type { WidgetDef, WidgetProps } from '../../core/modules';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { SLOT_LABEL, expiryLabel, expiryState, markMealDone } from './logic';

const ORDER: Record<MealSlot, number> = { matin: 0, midi: 1, soir: 2 };

function RepasWidget({ options }: WidgetProps) {
  const t0 = today();
  const toast = useToast();
  const data = useLiveQuery(async () => {
    const [meals, recipes, pantry, shopping] = await Promise.all([db.meals.where('date').equals(t0).toArray(), db.recipes.toArray(), db.pantry.toArray(), db.shopping.toArray()]);
    return { meals, recipes, soon: pantry.filter((p) => expiryState(p, t0)), toBuy: shopping.filter((s) => !s.done).length };
  }, [t0]);
  if (!data) return null;
  const meals = [...data.meals].sort((a, b) => ORDER[a.slot] - ORDER[b.slot]);
  const byId = new Map(data.recipes.map((r) => [r.id, r]));
  return (
    <section className="widget card">
      <div className="widget-head">
        <UtensilsCrossed size={18} />
        <h2>Repas du jour</h2>
        <Link className="link-btn" to="/repas?planning=1">Planning</Link>
      </div>
      {meals.length === 0 && <p className="muted small widget-empty">Rien de prévu aujourd’hui. <Link to="/repas?cuisiner=1">Que puis-je cuisiner ?</Link></p>}
      {meals.length > 0 && (
        <div className="list list-flat">
          {meals.map((m) => {
            const r = m.recipeId ? byId.get(m.recipeId) : undefined;
            return (
              <div key={m.id} className={`task ${m.done ? 'is-done' : ''}`}>
                <CheckCircle
                  done={m.done}
                  label={m.done ? 'Pas encore mangé' : 'C’est mangé'}
                  onClick={async () => {
                    if (m.done) return void db.meals.update(m.id, { done: false, updatedAt: nowIso() });
                    const undo = await markMealDone(m);
                    toast('Bon appétit 🌿', { label: 'Annuler', run: () => void undo() });
                  }}
                />
                <Link className="grow meal-open" to={r ? `/repas?recette=${r.id}` : '/repas?planning=1'}>
                  <div className="task-title"><span className="meal-slot">{SLOT_LABEL[m.slot]}</span> {r ? `${r.emoji} ${r.name}` : m.title}</div>
                  <div className="task-meta"><span>{m.servings} pers.</span>{m.note ? <span>{m.note}</span> : null}</div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
      {options.bientot && data.soon.length > 0 && (
        <p className="hint small" style={{ margin: '8px 2px 0' }}>
          À consommer bientôt : {data.soon.map((p) => `${p.name}${expiryLabel(p, t0)?.includes('passée') ? ' (à vérifier)' : ''}`).join(', ')}
        </p>
      )}
      {options.courses && data.toBuy > 0 && (
        <p className="small" style={{ margin: '8px 2px 0' }}>
          <Link to="/repas?courses=1">🛒 {data.toBuy} article{data.toBuy > 1 ? 's' : ''} sur la liste de courses</Link>
        </p>
      )}
    </section>
  );
}

export const REPAS_WIDGETS: WidgetDef[] = [
  {
    id: 'repas-jour',
    title: 'Repas du jour',
    description: 'Les repas prévus aujourd’hui, ce qui est à consommer bientôt et la liste de courses.',
    component: RepasWidget,
    defaultVisible: true,
    options: [
      { id: 'bientot', label: 'Afficher ce qui est à consommer bientôt', default: true },
      { id: 'courses', label: 'Rappeler la liste de courses', default: true },
    ],
  },
];
