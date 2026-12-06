import { useRef, useState } from 'react';
import { Camera, ClipboardList, Plus, Trash2, X } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { useFileUrl } from '../../core/files';
import { deleteFile, saveFile } from '../../core/images';
import type { Recipe, RecipeIngredient } from '../../core/types';
import { Chip, Field, Toggle } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { RECIPE_EMOJIS, RECIPE_TAGS, blankIngredient, findFood, useFoods } from './logic';
import { Stepper } from './PlanningTab';
import { UNITS, cleanUnit, parseQty } from './units';

/** Lit une liste collée : « 200 g de farine », « 3 œufs », « sel ». */
export function parseIngredientLines(text: string): RecipeIngredient[] {
  const unitWords = UNITS.concat(['gr', 'cl', 'dl', 'cas', 'cac', 'cs', 'cc', 'tranches', 'gousses', 'sachets', 'boîtes', 'pots', 'pincées', 'portions']);
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•·\s]+/, '').trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^([\d.,/½¼¾]+)\s*(.*)$/);
      if (!m) return blankIngredient({ name: l, qty: null, unit: 'pièce' });
      let rest = m[2].trim();
      let unit = 'pièce';
      const u = unitWords
        .sort((a, b) => b.length - a.length)
        .find((w) => rest.toLowerCase().startsWith(w.toLowerCase() + ' ') || rest.toLowerCase() === w.toLowerCase());
      if (u) {
        unit = cleanUnit(u);
        rest = rest.slice(u.length).trim();
      }
      rest = rest.replace(/^(de |d’|d'|des )/i, '').trim();
      return blankIngredient({ name: rest || l, qty: parseQty(m[1]), unit });
    });
}

export function RecipeSheet({ recipe, isNew, onClose }: { recipe: Recipe; isNew?: boolean; onClose: (saved?: Recipe) => void }) {
  const [d, setD] = useState<Recipe>(recipe);
  const [paste, setPaste] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const foods = useFoods() ?? [];
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const { url } = useFileUrl(d.photoId ?? undefined);
  const set = (patch: Partial<Recipe>) => setD((x) => ({ ...x, ...patch }));
  const setIng = (id: string, patch: Partial<RecipeIngredient>) => set({ ingredients: d.ingredients.map((i) => (i.id === id ? { ...i, ...patch } : i)) });

  async function save() {
    const clean: Recipe = {
      ...d,
      name: d.name.trim(),
      ingredients: d.ingredients
        .filter((i) => i.name.trim())
        .map((i) => ({ ...i, name: i.name.trim(), unit: cleanUnit(i.unit), foodId: findFood(foods, i.name)?.id ?? i.foodId ?? null })),
      updatedAt: nowIso(),
    };
    await db.recipes.put(clean);
    if (recipe.photoId && recipe.photoId !== clean.photoId) await deleteFile(recipe.photoId);
    onClose(clean);
  }
  async function remove() {
    await db.recipes.delete(recipe.id);
    toast('Recette supprimée', { label: 'Annuler', run: () => void db.recipes.put(recipe) });
    onClose();
  }
  async function pickPhoto(f?: File) {
    if (!f) return;
    const id = await saveFile(f);
    if (d.photoId && d.photoId !== recipe.photoId) await deleteFile(d.photoId);
    set({ photoId: id });
  }

  return (
    <Sheet
      title={isNew ? 'Nouvelle recette' : 'Modifier la recette'}
      onClose={() => onClose()}
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => onClose()}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>Enregistrer</button>
        </>
      }
    >
      <div className="row-inline" style={{ gap: 10 }}>
        <button type="button" className="emoji-choice big-emoji" aria-label="Choisir un emoji" onClick={() => setEmojiOpen((v) => !v)}>
          {d.emoji}
        </button>
        <input className="input input-title grow" placeholder="Ex. Lasagnes maison" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      </div>
      {emojiOpen && (
        <div className="emoji-grid" style={{ margin: '8px 0' }}>
          {RECIPE_EMOJIS.map((e) => (
            <button key={e} type="button" className={d.emoji === e ? 'on' : ''} onClick={() => { set({ emoji: e }); setEmojiOpen(false); }}>
              {e}
            </button>
          ))}
        </div>
      )}

      <div className="field">
        <span className="field-label">Photo</span>
        {url ? (
          <div className="recipe-photo-edit">
            <img src={url} alt="" />
            <button type="button" className="icon-btn" aria-label="Retirer la photo" onClick={() => set({ photoId: null })}>
              <X size={18} />
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-soft btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => fileRef.current?.click()}>
            <Camera size={17} /> Ajouter une photo
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
      </div>

      <div className="field">
        <span className="field-label">Pour combien de personnes ?</span>
        <Stepper value={d.servings} min={1} onChange={(v) => set({ servings: v })} />
      </div>
      <div className="grid-2">
        <Field label="Préparation (min)">
          <input className="input" inputMode="numeric" value={d.prepMin ?? ''} onChange={(e) => set({ prepMin: Number(e.target.value) || null })} />
        </Field>
        <Field label="Cuisson (min)">
          <input className="input" inputMode="numeric" value={d.cookMin ?? ''} onChange={(e) => set({ cookMin: Number(e.target.value) || null })} />
        </Field>
      </div>

      <div className="field">
        <span className="field-label">Ingrédients</span>
        <datalist id="foods-list">{foods.map((f) => <option key={f.id} value={f.name} />)}</datalist>
        <datalist id="units-list">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
        {d.ingredients.map((i) => (
          <div key={i.id} className="ing-edit">
            <input className="input input-num" inputMode="decimal" placeholder="Qté" aria-label="Quantité" value={i.qty ?? ''} onChange={(e) => setIng(i.id, { qty: parseQty(e.target.value) })} />
            <input className="input ing-unit" list="units-list" aria-label="Unité" value={i.unit} onChange={(e) => setIng(i.id, { unit: e.target.value })} />
            <input className="input grow" list="foods-list" placeholder="Ingrédient" aria-label="Ingrédient" value={i.name} onChange={(e) => setIng(i.id, { name: e.target.value })} />
            <button type="button" className="icon-btn" aria-label="Retirer l’ingrédient" onClick={() => set({ ingredients: d.ingredients.filter((x) => x.id !== i.id) })}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <div className="row-inline" style={{ gap: 8, marginTop: 6 }}>
          <button type="button" className="btn btn-soft btn-small" onClick={() => set({ ingredients: [...d.ingredients, blankIngredient()] })}>
            <Plus size={16} /> Ingrédient
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setPaste('')}>
            <ClipboardList size={16} /> Coller une liste
          </button>
        </div>
        {paste !== null && (
          <div style={{ marginTop: 8 }}>
            <textarea className="input" rows={5} placeholder={'Une ligne par ingrédient :\n200 g de farine\n3 œufs\n25 cl de lait'} value={paste} onChange={(e) => setPaste(e.target.value)} />
            <button
              type="button"
              className="btn btn-small"
              style={{ marginTop: 6 }}
              onClick={() => {
                set({ ingredients: [...d.ingredients.filter((i) => i.name.trim()), ...parseIngredientLines(paste)] });
                setPaste(null);
              }}
            >
              Ajouter ces ingrédients
            </button>
          </div>
        )}
      </div>

      <Field label="Préparation" hint="Une étape par ligne.">
        <textarea className="input" rows={6} value={d.steps} onChange={(e) => set({ steps: e.target.value })} placeholder={'Préchauffer le four à 180 °C.\nMélanger…'} />
      </Field>
      <Field label="Étiquettes">
        <div className="chips">
          {[...new Set([...RECIPE_TAGS, ...d.tags])].map((t) => (
            <Chip key={t} active={d.tags.includes(t)} onClick={() => set({ tags: d.tags.includes(t) ? d.tags.filter((x) => x !== t) : [...d.tags, t] })}>
              {t}
            </Chip>
          ))}
        </div>
      </Field>
      <Toggle checked={!!d.freezes} onChange={(v) => set({ freezes: v })} label="Se congèle bien (batch cooking)" />
      <Toggle checked={d.favorite} onChange={(v) => set({ favorite: v })} label="★ Favorite" />
      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Astuces, variantes, source…" />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer cette recette
        </button>
      )}
    </Sheet>
  );
}
