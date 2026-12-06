import { useState } from 'react';
import { ChefHat, Minus, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { shift, suisse, today } from '../../core/dates';
import type { PantryItem, PantryPlace, Recipe } from '../../core/types';
import { Chip, Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import {
  PLACE_EMOJI, PLACE_LABEL, addLinesToShopping, addToPantry, expiryLabel, expiryState, findFood, guessRayon, placeForRayon, useFoods, usePantry,
  useRecipes, useRepasPrefs, whatCanICook,
} from './logic';
import { RecipeThumb } from './RecipesTab';
import { UNITS, cleanUnit, parseQtyUnit, qtyLabel } from './units';

const PLACES: PantryPlace[] = ['frigo', 'congelateur', 'placard'];
const COUNT_UNITS = new Set(['pièce', 'portion', 'boîte', 'sachet', 'pot', 'tranche', 'botte']);

export function PantryTab({ onOpen, onCook }: { onOpen: (p: PantryItem) => void; onCook: () => void }) {
  const items = usePantry();
  const foods = useFoods() ?? [];
  const toast = useToast();
  const [name, setName] = useState('');
  const [place, setPlace] = useState<PantryPlace | 'auto'>('auto');
  if (!items) return null;
  const t0 = today();
  const soon = items.filter((p) => expiryState(p, t0)).sort((a, b) => (a.expires ?? '').localeCompare(b.expires ?? ''));

  async function quickAdd(e: React.FormEvent) {
    e.preventDefault();
    // « 2 kg pommes de terre », « 6 oeufs » ou juste « riz »
    const raw = name.trim();
    if (!raw) return;
    const m = raw.match(/^([\d.,/½]+\s*(?:kg|g|l|cl|ml|pièces?|portions?|boîtes?|sachets?|pots?)?)\s+(.+)$/i);
    const q = m ? parseQtyUnit(m[1]) : { qty: null, unit: 'pièce' };
    const label = m ? m[2] : raw;
    const food = findFood(foods, label);
    const where = place === 'auto' ? placeForRayon(food?.rayon ?? guessRayon(label)) : place;
    await addToPantry([{ name: food?.name ?? label, foodId: food?.id ?? null, qty: q.qty, unit: q.unit, place: where }]);
    toast(`Ajouté : ${PLACE_LABEL[where]}`);
    setName('');
  }

  async function step(p: PantryItem, delta: number) {
    const next = Math.max(0, (p.qty ?? 0) + delta);
    if (next === 0) {
      await db.pantry.delete(p.id);
      toast(`« ${p.name} » terminé`, {
        label: 'Ajouter aux courses',
        run: () => void addLinesToShopping([{ name: p.name, qty: null, unit: p.unit, foodId: p.foodId, source: 'placards' }]),
      });
    } else await db.pantry.update(p.id, { qty: next, updatedAt: nowIso() });
  }

  const row = (p: PantryItem) => {
    const exp = expiryLabel(p, t0);
    const state = expiryState(p, t0);
    return (
      <div key={p.id} className="task pantry-row">
        <button className="grow meal-open" onClick={() => onOpen(p)}>
          <div className="task-title">{p.recipeId ? '🍱 ' : ''}{p.name}</div>
          <div className="task-meta">
            {p.qty != null && <span>{qtyLabel(p.qty, p.unit)}</span>}
            {exp ? <span className={`exp exp-${state}`}>{exp}</span> : p.expires ? <span>jusqu’au {suisse(p.expires)}</span> : null}
          </div>
        </button>
        {p.qty != null && COUNT_UNITS.has(cleanUnit(p.unit)) && (
          <div className="stepper">
            <button type="button" aria-label="Un de moins" onClick={() => step(p, -1)}><Minus size={16} /></button>
            <span>{p.qty}</span>
            <button type="button" aria-label="Un de plus" onClick={() => step(p, 1)}><Plus size={16} /></button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <button className="card card-soft cook-card" onClick={onCook}>
        <ChefHat size={22} />
        <div className="grow">
          <strong>Que puis-je cuisiner ?</strong>
          <div className="hint small">Tes recettes possibles avec ce que tu as, en priorité ce qui est à consommer bientôt.</div>
        </div>
      </button>

      <form className="quick-add" onSubmit={quickAdd}>
        <Plus size={20} />
        <input className="input input-plain grow" placeholder="Ex. 6 œufs, 1 kg riz, épinards…" value={name} onChange={(e) => setName(e.target.value)} />
      </form>
      <div className="chips" style={{ margin: '-4px 0 12px' }}>
        <Chip active={place === 'auto'} onClick={() => setPlace('auto')}>Rangement auto</Chip>
        {PLACES.map((pl) => <Chip key={pl} active={place === pl} onClick={() => setPlace(pl)}>{PLACE_EMOJI[pl]} {PLACE_LABEL[pl]}</Chip>)}
      </div>

      {items.length === 0 && (
        <div className="empty">
          <div className="big">🧺</div>
          <p>Tes placards sont vides ici.</p>
          <p className="hint small">Ajoute ce que tu as sous la main, ou laisse l’app ranger tes courses quand tu termines un ticket.</p>
        </div>
      )}

      {soon.length > 0 && (
        <>
          <h2 className="section-title">À consommer bientôt</h2>
          <div className="list">{soon.map(row)}</div>
        </>
      )}
      {PLACES.map((pl) => {
        const list = items.filter((p) => p.place === pl).sort((a, b) => a.name.localeCompare(b.name));
        if (!list.length) return null;
        return (
          <section key={pl}>
            <h2 className="section-title">{PLACE_EMOJI[pl]} {PLACE_LABEL[pl]} ({list.length})</h2>
            <div className="list">{list.map(row)}</div>
          </section>
        );
      })}
    </>
  );
}

const EXPIRY_CHIPS: [string, number][] = [['3 jours', 3], ['1 semaine', 7], ['1 mois', 30], ['3 mois', 90]];

export function PantrySheet({ item, isNew, onClose }: { item: PantryItem; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(item);
  const foods = useFoods() ?? [];
  const toast = useToast();
  const set = (patch: Partial<PantryItem>) => setD((x) => ({ ...x, ...patch }));

  async function save() {
    const food = findFood(foods, d.name);
    await db.pantry.put({ ...d, name: d.name.trim(), unit: cleanUnit(d.unit), foodId: food?.id ?? d.foodId ?? null, updatedAt: nowIso() });
    onClose();
  }
  async function remove() {
    await db.pantry.delete(item.id);
    toast('Retiré des placards', { label: 'Annuler', run: () => void db.pantry.put(item) });
    onClose();
  }
  return (
    <Sheet
      title={isNew ? 'Ajouter aux placards' : d.name || 'Article'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>Enregistrer</button>
        </>
      }
    >
      <datalist id="foods-pantry">{foods.map((f) => <option key={f.id} value={f.name} />)}</datalist>
      <input
        className="input input-title"
        list="foods-pantry"
        placeholder="Ex. Riz basmati"
        value={d.name}
        autoFocus={isNew}
        onChange={(e) => set({ name: e.target.value, ...(isNew ? { place: placeForRayon(findFood(foods, e.target.value)?.rayon ?? guessRayon(e.target.value)) } : {}) })}
      />
      <div className="field">
        <span className="field-label">Quantité (facultatif)</span>
        <div className="row-inline" style={{ gap: 8 }}>
          <input className="input input-num" inputMode="decimal" value={d.qty ?? ''} placeholder="—" aria-label="Quantité" onChange={(e) => set({ qty: e.target.value === '' ? null : parseFloat(e.target.value.replace(',', '.')) || 0 })} />
          <select className="input grow" value={cleanUnit(d.unit)} aria-label="Unité" onChange={(e) => set({ unit: e.target.value })}>
            {[...new Set([...UNITS, cleanUnit(d.unit)])].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
      </div>
      <Field label="Rangé où ?">
        <Segmented label="Endroit" value={d.place} onChange={(place) => set({ place })} options={PLACES.map((p) => ({ id: p, label: PLACE_LABEL[p] }))} />
      </Field>
      <Field label="À consommer avant (facultatif)">
        <input type="date" className="input" value={d.expires ?? ''} onChange={(e) => set({ expires: e.target.value || null })} />
        <div className="chips" style={{ marginTop: 8 }}>
          {EXPIRY_CHIPS.map(([l, n]) => <Chip key={l} active={d.expires === shift(today(), n)} onClick={() => set({ expires: shift(today(), n) })}>{l}</Chip>)}
          {d.expires && <Chip onClick={() => set({ expires: null })}>Sans date</Chip>}
        </div>
      </Field>
      {!isNew && (
        <>
          <button
            className="btn btn-soft btn-block"
            onClick={async () => {
              await addLinesToShopping([{ name: item.name, qty: null, unit: item.unit, foodId: item.foodId, source: 'placards' }]);
              toast('Ajouté aux courses 🛒');
            }}
          >
            <ShoppingBasket size={18} /> Ajouter aux courses
          </button>
          <button className="btn btn-ghost danger-text" onClick={remove}>
            <Trash2 size={18} /> Retirer des placards
          </button>
        </>
      )}
    </Sheet>
  );
}

export function CookableSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (r: Recipe) => void }) {
  const recipes = useRecipes() ?? [];
  const pantry = usePantry() ?? [];
  const prefs = useRepasPrefs();
  const toast = useToast();
  const list = whatCanICook(recipes, pantry, prefs.staples);
  const ready = list.filter((c) => c.missing.length === 0);
  const almost = list.filter((c) => c.missing.length > 0 && c.missing.length <= 2);
  const block = (title: string, items: typeof list) =>
    items.length > 0 && (
      <>
        <h2 className="section-title">{title}</h2>
        <div className="list">
          {items.map((c) => (
            <div key={c.recipe.id} className="list-item">
              <button className="row-inline grow meal-open" style={{ gap: 12 }} onClick={() => onOpen(c.recipe)}>
                <RecipeThumb recipe={c.recipe} size={44} />
                <div className="grow">
                  <div className="task-title">{c.recipe.name}</div>
                  <div className="task-meta">
                    {c.missing.length ? <span>Il manque : {c.missing.join(', ')}</span> : <span>Tout est là ✓</span>}
                    {c.usesSoon.length > 0 && <span className="exp exp-bientot">utilise {c.usesSoon.join(', ')}</span>}
                  </div>
                </div>
              </button>
              {c.missing.length > 0 && (
                <button
                  className="icon-btn"
                  aria-label="Ajouter ce qui manque aux courses"
                  onClick={async () => {
                    await addLinesToShopping(c.missing.map((n) => ({ name: n, qty: null, unit: 'pièce' })));
                    toast('Ajouté aux courses 🛒');
                  }}
                >
                  <ShoppingBasket size={18} />
                </button>
              )}
            </div>
          ))}
        </div>
      </>
    );
  return (
    <Sheet title="Que puis-je cuisiner ?" onClose={onClose}>
      <p className="hint small">
        D’après tes placards (sans regarder les quantités). Le sel, le poivre et l’huile sont considérés comme toujours à la maison : tu peux changer
        cette liste dans les réglages des repas.
      </p>
      {recipes.length === 0 && <p className="empty">Ajoute d’abord quelques recettes 🍲</p>}
      {recipes.length > 0 && pantry.length === 0 && <p className="empty">Ajoute ce que tu as dans tes placards pour voir les idées.</p>}
      {block('Tu as tout ce qu’il faut', ready)}
      {block('Il manque presque rien', almost)}
      {recipes.length > 0 && pantry.length > 0 && !ready.length && !almost.length && <p className="empty">Rien de complet pour l’instant. Ce n’est pas grave 🌿</p>}
    </Sheet>
  );
}
