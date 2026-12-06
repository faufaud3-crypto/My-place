import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, Check, Clock, Pencil, ShoppingBasket, Star } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { useFileUrl } from '../../core/files';
import { today } from '../../core/dates';
import type { Meal, Recipe, StoreId } from '../../core/types';
import { Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { formatMinutes } from '../taches/logic';
import { money } from '../budget/logic';
import {
  STORES, STORE_IDS, addLinesToShopping, blankMeal, findFood, isStaple, looseMatch, recipeCost, scale, useFoods, usePantry, useRepasPrefs,
} from './logic';
import { MealSheet, Stepper } from './PlanningTab';
import { qtyLabel } from './units';

export function RecipeView({ recipeId, onClose, onEdit }: { recipeId: string; onClose: () => void; onEdit: (r: Recipe) => void }) {
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [recipeId]);
  const foods = useFoods() ?? [];
  const pantry = usePantry() ?? [];
  const prefs = useRepasPrefs();
  const toast = useToast();
  const [servings, setServings] = useState<number | null>(null);
  const [store, setStore] = useState<StoreId | null>(null);
  const [plan, setPlan] = useState<Meal | null>(null);
  const { url } = useFileUrl(recipe?.photoId ?? undefined);
  if (!recipe) return null;
  const n = servings ?? recipe.servings;
  const st = store ?? prefs.store;
  const cost = recipeCost(recipe, n, foods, st, prefs.staples);
  const atHome = (name: string, foodId?: string | null) => pantry.some((p) => (p.qty == null || p.qty > 0) && ((foodId && p.foodId === foodId) || looseMatch(p.name, name)));
  const steps = recipe.steps.split('\n').map((s) => s.trim()).filter(Boolean);

  async function addMissing() {
    const lines = recipe!.ingredients
      .filter((i) => i.name.trim() && !i.optional && !isStaple(i.name, prefs.staples) && !atHome(i.name, i.foodId))
      .map((i) => {
        const f = (i.foodId && foods.find((x) => x.id === i.foodId)) || findFood(foods, i.name);
        return { name: f?.name ?? i.name, qty: scale(i.qty, recipe!.servings, n), unit: i.unit, foodId: f?.id ?? null, rayon: f?.rayon };
      });
    if (!lines.length) {
      toast('Tout est déjà à la maison 🌿');
      return;
    }
    const k = await addLinesToShopping(lines);
    toast(`${k} ingrédient${k > 1 ? 's' : ''} sur la liste de courses 🛒`);
  }

  return (
    <Sheet title={recipe.name} onClose={onClose}>
      {url && <img className="recipe-photo" src={url} alt="" />}
      <div className="row-inline" style={{ gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 30 }}>{recipe.emoji}</span>
        <div className="grow task-meta">
          {recipe.prepMin ? <span><Clock size={13} /> Préparation {formatMinutes(recipe.prepMin)}</span> : null}
          {recipe.cookMin ? <span>Cuisson {formatMinutes(recipe.cookMin)}</span> : null}
          {recipe.freezes && <span>❄️ Se congèle</span>}
          {recipe.tags.map((t) => <span key={t}>{t}</span>)}
        </div>
        <button
          className={`icon-btn ${recipe.favorite ? 'is-fav' : ''}`}
          aria-label={recipe.favorite ? 'Retirer des favorites' : 'Ajouter aux favorites'}
          onClick={() => db.recipes.update(recipe.id, { favorite: !recipe.favorite, updatedAt: nowIso() })}
        >
          <Star size={20} fill={recipe.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="row-inline" style={{ justifyContent: 'space-between', margin: '6px 0 4px' }}>
        <strong>Ingrédients</strong>
        <div className="row-inline" style={{ gap: 8 }}>
          <span className="hint small">pers.</span>
          <Stepper value={n} min={1} onChange={setServings} />
        </div>
      </div>
      {recipe.ingredients.length === 0 ? (
        <p className="hint">Pas encore d’ingrédients.</p>
      ) : (
        <ul className="ing-list">
          {recipe.ingredients.map((i) => {
            const home = atHome(i.name, i.foodId);
            return (
              <li key={i.id} className={home ? 'home' : ''}>
                <span className="ing-qty">{qtyLabel(scale(i.qty, recipe.servings, n), i.unit)}</span>
                <span className="grow">
                  {i.name}
                  {i.optional && <span className="hint"> (facultatif)</span>}
                </span>
                {home && <span className="ing-home"><Check size={14} /> à la maison</span>}
              </li>
            );
          })}
        </ul>
      )}

      <div className="card card-soft" style={{ marginTop: 10 }}>
        <div className="row-inline" style={{ justifyContent: 'space-between', gap: 8 }}>
          <span>
            Coût estimé{' '}
            <strong>{cost.known ? `≈ ${money(cost.total, STORES[st].currency)}` : '—'}</strong>
            {cost.known > 0 && <span className="hint small"> ({money(cost.total / n, STORES[st].currency)} / pers.)</span>}
          </span>
          <Segmented label="Magasin" value={st} onChange={setStore} options={STORE_IDS.map((s) => ({ id: s, label: STORES[s].name }))} />
        </div>
        {cost.missing.length > 0 && <p className="hint small" style={{ margin: '6px 0 0' }}>Prix encore inconnu pour : {cost.missing.join(', ')}</p>}
      </div>

      {steps.length > 0 && (
        <>
          <strong style={{ display: 'block', margin: '14px 0 6px' }}>Préparation</strong>
          <ol className="steps">
            {steps.map((s, i) => <li key={i}>{s.replace(/^\d+[.)]\s*/, '')}</li>)}
          </ol>
        </>
      )}
      {recipe.notes && <p className="hint" style={{ whiteSpace: 'pre-wrap' }}>{recipe.notes}</p>}

      <div className="btn-row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => setPlan(blankMeal({ recipeId: recipe.id, title: recipe.name, servings: n, date: today() }))}>
          <CalendarPlus size={18} /> Planifier
        </button>
        <button className="btn btn-soft" onClick={addMissing}>
          <ShoppingBasket size={18} /> Ce qui manque aux courses
        </button>
        <button className="btn btn-ghost" onClick={() => onEdit(recipe)}>
          <Pencil size={18} /> Modifier
        </button>
      </div>
      {plan && <MealSheet meal={plan} isNew onClose={() => setPlan(null)} />}
    </Sheet>
  );
}
