import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, Minus, Plus, ShoppingBasket, Snowflake, Trash2 } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { jourCourt, jourLong, shift, today, weekStart } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { Meal, MealSlot, Recipe } from '../../core/types';
import { Chip, Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { money } from '../budget/logic';
import {
  SLOT_LABEL, STORES, addLinesToShopping, blankMeal, markMealDone, proposeShopping, recipeCost, useFoods, useMealsBetween, usePantry,
  useRecipes, useRepasPrefs, consumeIngredients, type ProposedLine,
} from './logic';
import { qtyLabel } from './units';

export function PlanningTab({ onOpenRecipe, onGoShopping }: { onOpenRecipe: (r: Recipe) => void; onGoShopping: () => void }) {
  const t0 = today();
  const [week, setWeek] = useState(weekStart(t0));
  const end = shift(week, 6);
  const meals = useMealsBetween(week, end);
  const recipes = useRecipes();
  const foods = useFoods() ?? [];
  const prefs = useRepasPrefs();
  const pantry = usePantry() ?? [];
  const toast = useToast();
  const [meal, setMeal] = useState<{ m: Meal; isNew?: boolean } | null>(null);
  const [propose, setPropose] = useState(false);
  const [showPast, setShowPast] = useState(false);
  if (!meals || !recipes) return null;

  const days = Array.from({ length: 7 }, (_, i) => shift(week, i));
  const byRecipe = new Map(recipes.map((r) => [r.id, r]));
  const isCurrent = week === weekStart(t0);
  const store = prefs.store;
  let cost = 0;
  let unknown = 0;
  for (const m of meals) {
    const r = m.recipeId ? byRecipe.get(m.recipeId) : undefined;
    if (!r || m.pantryId) continue;
    const c = recipeCost(r, m.servings + (m.extra ?? 0), foods, store, prefs.staples);
    cost += c.total;
    if (c.missing.length) unknown++;
  }
  const frozen = pantry.filter((p) => p.recipeId && (p.qty ?? 1) > 0);
  const planned = meals.filter((m) => !m.done).length;

  async function toggle(m: Meal) {
    if (m.done) {
      await db.meals.update(m.id, { done: false, updatedAt: nowIso() });
      return;
    }
    const undo = await markMealDone(m);
    toast(m.extra ? `Bon appétit 🌿 ${m.extra} portion${m.extra > 1 ? 's' : ''} au congélateur` : 'Bon appétit 🌿', { label: 'Annuler', run: () => void undo() });
  }

  return (
    <>
      <div className="nav-row">
        <button className="icon-btn" aria-label="Semaine précédente" onClick={() => setWeek(shift(week, -7))}>
          <ChevronLeft size={20} />
        </button>
        <strong className="nav-label">{isCurrent ? 'Cette semaine' : `Semaine du ${jourCourt(week)}`}</strong>
        <button className="icon-btn" aria-label="Semaine suivante" onClick={() => setWeek(shift(week, 7))}>
          <ChevronRight size={20} />
        </button>
      </div>
      {!isCurrent && (
        <button className="link-btn" style={{ display: 'block', margin: '-6px auto 8px' }} onClick={() => setWeek(weekStart(t0))}>
          Revenir à cette semaine
        </button>
      )}

      <section className="card plan-summary">
        <div className="grow">
          <strong>{meals.length ? `${meals.length} repas prévu${meals.length > 1 ? 's' : ''}` : 'Aucun repas prévu'}</strong>
          {cost > 0 && (
            <div className="hint">
              Coût estimé ≈ {money(cost, STORES[store].currency)} chez {STORES[store].name}
              {unknown ? ' (certains prix encore inconnus)' : ''}
            </div>
          )}
          {!meals.length && <div className="hint">Touche « + » sous un jour pour prévoir un repas, à ton rythme.</div>}
        </div>
        {planned > 0 && (
          <button className="btn btn-soft btn-small" style={{ marginTop: 10 }} onClick={() => setPropose(true)}>
            <ShoppingBasket size={17} /> Préparer les courses
          </button>
        )}
      </section>

      {frozen.length > 0 && (
        <p className="hint small" style={{ margin: '0 4px 10px' }}>
          <Snowflake size={14} style={{ verticalAlign: -2 }} /> Au congélateur : {frozen.map((p) => `${p.name} (${qtyLabel(p.qty, p.unit)})`).join(', ')}
        </p>
      )}

      {days.some((d) => d < t0) && !showPast && (
        <button className="link-btn" style={{ display: 'block', margin: '0 4px 8px' }} onClick={() => setShowPast(true)}>
          Voir les jours passés ({days.filter((d) => d < t0).length})
        </button>
      )}
      {days.filter((d) => showPast || d >= t0).map((d) => {
        const dayMeals = meals.filter((m) => m.date === d);
        const slots = [...new Set<MealSlot>([...prefs.slots, ...dayMeals.map((m) => m.slot)])].sort((a, b) => ORDER[a] - ORDER[b]);
        return (
          <div key={d} className={`week-day ${d === t0 ? 'is-today' : ''}`}>
            <div className="week-day-head">
              <span>{d === t0 ? `Aujourd’hui · ${jourCourt(d)}` : jourLong(d)}</span>
            </div>
            <div className="list">
              {slots.map((s) => {
                const ms = dayMeals.filter((m) => m.slot === s);
                return (
                  <div key={s}>
                    {ms.map((m) => {
                      const r = m.recipeId ? byRecipe.get(m.recipeId) : undefined;
                      return (
                        <div key={m.id} className={`task meal-row ${m.done ? 'is-done' : ''}`}>
                          <CheckCircle done={m.done} label={m.done ? 'Pas encore mangé' : 'C’est mangé'} onClick={() => toggle(m)} />
                          <button className="grow meal-open" onClick={() => setMeal({ m })}>
                            <div className="task-title">
                              <span className="meal-slot">{SLOT_LABEL[s]}</span> {r ? `${r.emoji} ${r.name}` : m.title || 'Repas'}
                            </div>
                            <div className="task-meta">
                              <span>{m.servings} pers.</span>
                              {m.extra ? <span>+ {m.extra} à congeler</span> : null}
                              {m.pantryId ? <span>❄️ déjà prêt</span> : null}
                              {m.note ? <span>{m.note}</span> : null}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                    {ms.length === 0 && (
                      <button className="task meal-empty" onClick={() => setMeal({ m: blankMeal({ date: d, slot: s, servings: prefs.people }), isNew: true })}>
                        <Plus size={18} />
                        <span className="meal-slot">{SLOT_LABEL[s]}</span>
                        <span className="hint">Prévoir</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {meal && (
        <MealSheet
          key={meal.m.id}
          meal={meal.m}
          isNew={meal.isNew}
          onClose={() => setMeal(null)}
          onOpenRecipe={(r) => {
            setMeal(null);
            onOpenRecipe(r);
          }}
        />
      )}
      {propose && <ProposeShoppingSheet from={week > t0 ? week : t0} to={end} onClose={() => setPropose(false)} onDone={onGoShopping} />}
    </>
  );
}

const ORDER: Record<MealSlot, number> = { matin: 0, midi: 1, soir: 2 };
const FREE = ['Restes', 'Resto', 'À emporter', 'Chez des amis', 'Pique-nique', 'Repas libre'];

export function MealSheet({ meal, isNew, onClose, onOpenRecipe }: { meal: Meal; isNew?: boolean; onClose: () => void; onOpenRecipe?: (r: Recipe) => void }) {
  const [d, setD] = useState(meal);
  const recipes = useRecipes() ?? [];
  const pantry = usePantry() ?? [];
  const foods = useFoods() ?? [];
  const prefs = useRepasPrefs();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'recette' | 'pret' | 'libre'>(meal.pantryId ? 'pret' : meal.recipeId || isNew ? 'recette' : 'libre');
  const set = (patch: Partial<Meal>) => setD((x) => ({ ...x, ...patch }));
  const recipe = recipes.find((r) => r.id === d.recipeId);
  const ready = pantry.filter((p) => p.recipeId || p.unit === 'portion');
  const list = useMemo(
    () => recipes.filter((r) => !q || normalize(r.name).includes(normalize(q))).sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name)),
    [recipes, q],
  );
  const cost = recipe ? recipeCost(recipe, d.servings + (d.extra ?? 0), foods, prefs.store, prefs.staples) : null;
  const valid = mode === 'recette' ? !!d.recipeId : mode === 'pret' ? !!d.pantryId : !!d.title.trim();

  async function save() {
    const clean: Meal = {
      ...d,
      recipeId: mode === 'recette' ? d.recipeId : mode === 'pret' ? (pantry.find((p) => p.id === d.pantryId)?.recipeId ?? null) : null,
      pantryId: mode === 'pret' ? d.pantryId : null,
      extra: mode === 'recette' ? d.extra : 0,
      title: mode === 'libre' ? d.title.trim() : mode === 'pret' ? (pantry.find((p) => p.id === d.pantryId)?.name ?? d.title) : (recipe?.name ?? ''),
      updatedAt: nowIso(),
    };
    await db.meals.put(clean);
    onClose();
  }
  async function remove() {
    await db.meals.delete(meal.id);
    toast('Repas retiré du planning', { label: 'Annuler', run: () => void db.meals.put(meal) });
    onClose();
  }

  return (
    <Sheet
      title={isNew ? 'Prévoir un repas' : 'Repas'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!valid}>Enregistrer</button>
        </>
      }
    >
      <div className="grid-2">
        <Field label="Jour">
          <input type="date" className="input" value={d.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        </Field>
        <Field label="Repas">
          <select className="input" value={d.slot} onChange={(e) => set({ slot: e.target.value as MealSlot })}>
            {(Object.keys(SLOT_LABEL) as MealSlot[]).map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
          </select>
        </Field>
      </div>
      <Segmented
        label="Quoi"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'recette', label: 'Une recette' },
          { id: 'pret', label: 'Déjà prêt' },
          { id: 'libre', label: 'Autre' },
        ]}
      />
      <div style={{ height: 12 }} />
      {mode === 'recette' && (
        <>
          {recipes.length === 0 ? (
            <p className="hint">Tu n’as pas encore de recette. Ajoute-en une dans l’onglet Recettes, ou choisis « Autre ».</p>
          ) : (
            <>
              <input className="input" placeholder="Chercher une recette…" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="pick-list">
                {list.map((r) => (
                  <button key={r.id} type="button" className={`pick ${d.recipeId === r.id ? 'on' : ''}`} onClick={() => set({ recipeId: r.id })}>
                    <span className="pick-emoji">{r.emoji}</span>
                    <span className="grow">{r.name}</span>
                    {r.favorite && <span aria-label="Favorite">★</span>}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {mode === 'pret' && (
        <>
          {ready.length === 0 ? (
            <p className="hint">Rien de prêt pour l’instant. Quand tu cuisines des portions en plus, elles arrivent ici, au congélateur.</p>
          ) : (
            <div className="pick-list">
              {ready.map((p) => (
                <button key={p.id} type="button" className={`pick ${d.pantryId === p.id ? 'on' : ''}`} onClick={() => set({ pantryId: p.id })}>
                  <span className="pick-emoji">{p.place === 'congelateur' ? '❄️' : '🍱'}</span>
                  <span className="grow">{p.name}</span>
                  <span className="hint">{qtyLabel(p.qty, p.unit)}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {mode === 'libre' && (
        <>
          <input className="input" placeholder="Ex. Restes, raclette chez Léa…" value={d.title} onChange={(e) => set({ title: e.target.value })} />
          <div className="chips" style={{ marginTop: 8 }}>
            {FREE.map((f) => <Chip key={f} active={d.title === f} onClick={() => set({ title: f })}>{f}</Chip>)}
          </div>
        </>
      )}

      <div className="field" style={{ marginTop: 14 }}>
        <span className="field-label">Pour combien de personnes ?</span>
        <Stepper value={d.servings} min={1} onChange={(v) => set({ servings: v })} />
      </div>
      {mode === 'recette' && recipe && (
        <div className="field">
          <span className="field-label">Portions en plus pour le congélateur</span>
          <Stepper value={d.extra ?? 0} min={0} onChange={(v) => set({ extra: v })} />
          <span className="field-hint">
            {recipe.freezes ? 'Cette recette se congèle bien. ' : ''}Quand tu coches le repas, les portions en plus se rangent au congélateur.
          </span>
        </div>
      )}
      {cost && cost.total > 0 && (
        <p className="hint small">
          Coût estimé ≈ {money(cost.total, STORES[prefs.store].currency)} chez {STORES[prefs.store].name}
          {cost.missing.length ? ` · sans prix : ${cost.missing.join(', ')}` : ''}
        </p>
      )}
      <Field label="Note">
        <input className="input" value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} placeholder="Ex. Sortir la viande la veille" />
      </Field>
      {recipe && onOpenRecipe && (
        <button className="btn btn-soft btn-block" onClick={() => onOpenRecipe(recipe)}>
          Voir la recette
        </button>
      )}
      {!isNew && meal.done && recipe && (
        <button
          className="btn btn-ghost btn-block"
          onClick={async () => {
            const r = await consumeIngredients(meal);
            if (!r.count) toast('Rien à retirer (quantités non renseignées dans tes placards)');
            else toast(`${r.count} ingrédient${r.count > 1 ? 's' : ''} retiré${r.count > 1 ? 's' : ''} des placards`, { label: 'Annuler', run: () => void r.undo() });
          }}
        >
          Retirer les ingrédients utilisés des placards
        </button>
      )}
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Retirer ce repas
        </button>
      )}
    </Sheet>
  );
}

export function Stepper({ value, min = 0, max = 99, onChange }: { value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <div className="stepper" style={{ alignSelf: 'flex-start' }}>
      <button type="button" aria-label="Moins" onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={16} />
      </button>
      <span>{value}</span>
      <button type="button" aria-label="Plus" onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={16} />
      </button>
    </div>
  );
}

/** Ingrédients des repas prévus → liste de courses (avec aperçu à cocher). */
export function ProposeShoppingSheet({ from, to, onClose, onDone }: { from: string; to: string; onClose: () => void; onDone?: () => void }) {
  const [lines, setLines] = useState<ProposedLine[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const lowProducts = useLiveQuery(() => db.products.filter((p) => p.level <= p.alertAt).toArray(), []) ?? [];
  const [withProducts, setWithProducts] = useState(true);
  const toast = useToast();
  useEffect(() => {
    proposeShopping(from, to).then((l) => {
      setLines(l);
      setPicked(new Set(l.filter((x) => !x.atHome && !x.onList).map((x) => x.key)));
    });
  }, [from, to]);
  if (!lines) return null;
  const toggle = (k: string) => setPicked((s) => {
    const n = new Set(s);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  });

  async function add() {
    const chosen = lines!.filter((l) => picked.has(l.key));
    let n = await addLinesToShopping(chosen.map((l) => ({ ...l, source: 'repas' })));
    if (withProducts) {
      const { addToShopping } = await import('../courses/logic');
      for (const p of lowProducts) if (await addToShopping(p.name, { productId: p.id, source: 'menage', rayon: 'Entretien' })) n++;
    }
    toast(`${n} article${n > 1 ? 's' : ''} sur la liste 🛒`);
    onClose();
    onDone?.();
  }

  return (
    <Sheet
      title="Courses pour les repas prévus"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={add} disabled={!picked.size && !(withProducts && lowProducts.length)}>
            Ajouter ({picked.size + (withProducts ? lowProducts.length : 0)})
          </button>
        </>
      }
    >
      <p className="hint small">
        Du {jourCourt(from)} au {jourCourt(to)}. Ce que tu as déjà dans tes placards est décoché. Tu choisis ce que tu ajoutes.
      </p>
      {lines.length === 0 && <p className="empty">Les repas prévus n’ont pas encore d’ingrédients (ou ce sont des repas « Autre »).</p>}
      {lines.length > 0 && (
        <div className="list">
          {lines.map((l) => (
            <label key={l.key} className="task import-item">
              <input type="checkbox" className="checkbox" checked={picked.has(l.key)} onChange={() => toggle(l.key)} />
              <div className="grow">
                <div className="task-title">
                  {l.name} {l.qty != null && <span className="hint">· {qtyLabel(l.qty, l.unit)}</span>}
                </div>
                <div className="task-meta">
                  <span>{l.for.join(', ')}</span>
                  {l.atHome && <span className="tag-soft tag">déjà à la maison ?</span>}
                  {l.onList && <span className="tag-soft tag">déjà sur la liste</span>}
                </div>
              </div>
            </label>
          ))}
        </div>
      )}
      {lowProducts.length > 0 && (
        <label className="toggle-row" style={{ marginTop: 12 }}>
          <span className="grow">Ajouter aussi les produits ménagers bientôt vides ({lowProducts.map((p) => p.name).join(', ')})</span>
          <input type="checkbox" className="switch" checked={withProducts} onChange={(e) => setWithProducts(e.target.checked)} />
        </label>
      )}
    </Sheet>
  );
}
