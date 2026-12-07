import { useLiveQuery } from 'dexie-react-hooks';
import { db, getKV, newId, nowIso, setKV } from '../../core/db';
import { daysBetween, shift, today } from '../../core/dates';
import { normalize } from '../../core/modules';
import type {
  Currency, Food, Meal, MealSlot, PantryItem, PantryPlace, PriceInfo, Receipt, ReceiptLine, Recipe, RecipeIngredient, ShoppingItem, StoreId,
} from '../../core/types';
import { estimateFor, type PriceEstimate } from './estimates';
import { getBudgetSettings, recordReceipt, round2, saveTransaction } from '../budget/logic';
import { addQty, cleanUnit, fromBase, sameKind, toBase } from './units';

/* ---------------- Magasins ---------------- */

export const STORES: Record<StoreId, { id: StoreId; name: string; country: string; currency: Currency; color: string }> = {
  lidl: { id: 'lidl', name: 'Lidl', country: 'Suisse', currency: 'CHF', color: '#0050AA' },
  leclerc: { id: 'leclerc', name: 'Leclerc', country: 'France', currency: 'EUR', color: '#E36A1E' },
};
export const STORE_IDS: StoreId[] = ['lidl', 'leclerc'];

export function storeFromText(s?: string): StoreId | null {
  const t = normalize(s ?? '');
  if (t.includes('lidl')) return 'lidl';
  if (t.includes('leclerc')) return 'leclerc';
  return null;
}

/* ---------------- Rayons ---------------- */

export const RAYONS = [
  'Fruits & légumes', 'Viande & poisson', 'Frais & crèmerie', 'Boulangerie', 'Épicerie salée', 'Épicerie sucrée', 'Surgelés', 'Boissons',
  'Hygiène & beauté', 'Entretien', 'Autre',
];

const RAYON_WORDS: [string, string[]][] = [
  ['Surgelés', ['surgele', 'congele', 'glace', 'frites', 'batonnet']],
  ['Viande & poisson', ['poulet', 'volaille', 'boeuf', 'porc', 'veau', 'agneau', 'dinde', 'jambon', 'lard', 'lardon', 'saucisse', 'cipollata', 'steak', 'hache', 'entrecote', 'emince', 'viande', 'poisson', 'saumon', 'thon frais', 'cabillaud', 'crevette', 'surimi', 'burger', 'poitrine', 'charcuterie', 'chorizo', 'salami']],
  ['Frais & crèmerie', ['lait', 'creme', 'beurre', 'yaourt', 'yogourt', 'skyr', 'fromage', 'mozzarella', 'comte', 'gruyere', 'emmental', 'parmesan', 'boursin', 'chevre', 'feta', 'oeuf', 'pate brisee', 'pate feuilletee', 'pate a pizza', 'ravioli', 'lasagne fraiche', 'tortellini', 'dessert', 'liegeois', 'mousse']],
  ['Fruits & légumes', ['pomme', 'poire', 'banane', 'orange', 'citron', 'fraise', 'myrtille', 'framboise', 'raisin', 'kiwi', 'mangue', 'avocat', 'tomate', 'carotte', 'courgette', 'poireau', 'oignon', 'ail', 'echalote', 'salade', 'roquette', 'epinard', 'champignon', 'poivron', 'concombre', 'brocoli', 'chou', 'patate', 'pomme de terre', 'potiron', 'courge', 'haricot vert', 'herbes', 'persil', 'basilic', 'legume', 'fruit']],
  ['Boulangerie', ['pain', 'baguette', 'brioche', 'croissant', 'muffin', 'tortilla', 'wrap']],
  ['Épicerie sucrée', ['sucre', 'chocolat', 'nutella', 'confiture', 'miel', 'biscuit', 'gaufre', 'speculoos', 'cereale', 'muesli', 'cacao', 'poulain', 'donut', 'bonbon', 'farine', 'levure', 'vanille', 'cafe', 'the']],
  ['Épicerie salée', ['pate', 'pates', 'spaghetti', 'coquillette', 'penne', 'lasagne', 'riz', 'semoule', 'quinoa', 'lentille', 'pois chiche', 'conserve', 'thon', 'sardine', 'sauce', 'ketchup', 'mayonnaise', 'moutarde', 'huile', 'vinaigre', 'sel', 'poivre', 'epice', 'bouillon', 'olive', 'chips', 'petits pois', 'haricot']],
  ['Boissons', ['eau', 'jus', 'soda', 'sirop', 'vin', 'biere', 'bouteille']],
  ['Hygiène & beauté', ['shampo', 'shampoing', 'apres-shampo', 'masque', 'gel douche', 'savon', 'deo', 'deodorant', 'dentifrice', 'brosse a dent', 'coton', 'rasoir', 'axe', 'elseve']],
  ['Entretien', ['lessive', 'adoucissant', 'lenor', 'ariel', 'liquide vaisselle', 'eponge', 'javel', 'nettoyant', 'sac poubelle', 'essuie-tout', 'papier toilette', 'allumette']],
];

/** Minuscules sans accents, avec « œ » → « oe ». */
const plain = (s: string) => normalize(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae');

export function guessRayon(name: string): string {
  const n = ` ${plain(name)} `;
  for (const [rayon, words] of RAYON_WORDS) if (words.some((w) => n.includes(` ${w}`))) return rayon;
  return 'Autre';
}

/** Rayons qui ne vont pas dans les placards (hygiène, entretien). */
export const NOT_FOOD = new Set(['Hygiène & beauté', 'Entretien']);

export function placeForRayon(rayon: string): PantryPlace {
  if (rayon === 'Surgelés') return 'congelateur';
  if (rayon === 'Viande & poisson' || rayon === 'Frais & crèmerie') return 'frigo';
  return 'placard';
}

/* ---------------- Réglages ---------------- */

export interface RepasPrefs {
  /** Nombre de personnes par défaut pour un repas. */
  people: number;
  /** Magasin choisi pour la liste de courses. */
  store: StoreId;
  /** Repas affichés dans le planning. */
  slots: MealSlot[];
  /** Ce qu'on a toujours à la maison (pas ajouté aux courses). */
  staples: string[];
}

export const PREFS_KEY = 'repas.prefs';
export const DEFAULT_PREFS: RepasPrefs = { people: 2, store: 'lidl', slots: ['midi', 'soir'], staples: ['Sel', 'Poivre', 'Eau', 'Huile d’olive', 'Huile'] };

export function useRepasPrefs(): RepasPrefs {
  const v = useLiveQuery(() => db.kv.get(PREFS_KEY), []);
  return { ...DEFAULT_PREFS, ...((v?.value as Partial<RepasPrefs>) ?? {}) };
}
export async function getRepasPrefs(): Promise<RepasPrefs> {
  return { ...DEFAULT_PREFS, ...(await getKV<Partial<RepasPrefs>>(PREFS_KEY, {})) };
}
export async function saveRepasPrefs(patch: Partial<RepasPrefs>): Promise<void> {
  await setKV(PREFS_KEY, { ...(await getRepasPrefs()), ...patch });
}

export const SLOT_LABEL: Record<MealSlot, string> = { matin: 'Petit-déj', midi: 'Midi', soir: 'Soir' };
export const PLACE_LABEL: Record<PantryPlace, string> = { frigo: 'Frigo', congelateur: 'Congélateur', placard: 'Placards' };
export const PLACE_EMOJI: Record<PantryPlace, string> = { frigo: '🧊', congelateur: '❄️', placard: '🗄️' };

/* ---------------- Correspondance des noms ---------------- */

/** Clé de comparaison : minuscules, sans accents, sans pluriel simple. */
export function matchKey(s: string): string {
  return plain(s)
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/(s|x)$/, '') : w))
    .join(' ');
}

/** Est-ce que deux noms désignent la même chose (« tomates » ≈ « Tomates cerises ») ? */
export function looseMatch(a: string, b: string): boolean {
  const x = matchKey(a);
  const y = matchKey(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return ` ${long} `.includes(` ${short} `);
}

export function findFood(foods: Food[], name: string): Food | undefined {
  const k = matchKey(name);
  return foods.find((f) => matchKey(f.name) === k || f.aliases.some((a) => matchKey(a) === k));
}

export const isStaple = (name: string, staples: string[]) => staples.some((s) => matchKey(s) === matchKey(name));

/* ---------------- Aliments et prix ---------------- */

export function useFoods(): Food[] | undefined {
  return useLiveQuery(() => db.foods.orderBy('name').toArray(), []);
}

export function blankFood(partial: Partial<Food> = {}): Food {
  const now = nowIso();
  const name = partial.name ?? '';
  return { id: newId(), name, aliases: [], rayon: guessRayon(name), prices: {}, promos: {}, createdAt: now, updatedAt: now, ...partial };
}

/** Retrouve un aliment par son nom, ou le crée. */
export async function ensureFood(name: string, patch: Partial<Food> = {}): Promise<Food> {
  const foods = await db.foods.toArray();
  const found = findFood(foods, name);
  if (found) return found;
  const f = blankFood({ name: name.trim(), ...patch });
  await db.foods.add(f);
  return f;
}

/** Prix habituel, sinon le dernier prix en promo. */
export type KnownPrice = PriceInfo & { promo?: boolean; estimated?: boolean };

/** Le prix à utiliser : le vrai prix connu, sinon le dernier prix promo, sinon le prix estimé intégré à l'app. */
export function priceOf(food: Food | undefined, store: StoreId, name?: string): KnownPrice | null {
  const p = food?.prices?.[store];
  if (p) return p;
  const q = food?.promos?.[store];
  if (q) return { ...q, promo: true };
  const e = estimateOf(food, name);
  return e ? { amount: e.prices[store], per: e.per, date: '', estimated: true } : null;
}

/** L'estimation qui correspond à un aliment (son nom, puis ses autres noms) ou à un nom libre. */
export function estimateOf(food: Food | undefined, name?: string): PriceEstimate | undefined {
  if (food) for (const n of [food.name, ...food.aliases]) {
    const e = estimateFor(n);
    if (e) return e;
  }
  return name ? estimateFor(name) : undefined;
}

/** Mémorise un prix (le plus récent gagne ; une promo est rangée à part). */
export async function rememberPrice(foodId: string, store: StoreId, info: PriceInfo, promo = false): Promise<void> {
  const f = await db.foods.get(foodId);
  if (!f) return;
  const key = promo ? 'promos' : 'prices';
  const cur = f[key]?.[store];
  if (cur && cur.date > info.date) return;
  await db.foods.put({ ...f, [key]: { ...(f[key] ?? {}), [store]: info }, updatedAt: nowIso() });
}

/**
 * Coût d'une quantité d'un aliment dans un magasin (dans la devise du magasin).
 * `whole` : on achète des paquets entiers (liste de courses) ; sinon on compte
 * juste la part utilisée (coût d'une recette).
 */
export function costOf(food: Food | undefined, store: StoreId, qty: number | null | undefined, unit: string | undefined, whole: boolean, name?: string): number | null {
  const p = priceOf(food, store, name);
  if (!p) return null;
  // Taille du paquet / poids d'une pièce : celle de l'aliment, sinon celle de l'estimation.
  const est = estimateOf(food, name);
  const e = food?.packQty && food.packUnit ? null : est;
  const packQty = food?.packQty || e?.packQty;
  const packUnit = (food?.packQty && food.packUnit) || e?.packUnit;
  // Liste de courses sans quantité, article au kilo ou au litre : on compte un achat habituel (ex. un sac de pommes de terre).
  if (whole && qty == null && p.per !== 'unite' && est?.buy && est.per === p.per) return round2((est.buy / 1000) * p.amount);
  const q = qty ?? 1;
  const u = cleanUnit(unit || 'pièce');
  const b = toBase(q, u);
  if (p.per === 'kg' || p.per === 'l') {
    const want = p.per === 'kg' ? 'masse' : 'volume';
    if (b.kind === want) return round2((b.v / 1000) * p.amount);
    // « 2 poireaux » au prix du kilo : on utilise le poids d'une pièce s'il est connu.
    if (u === 'pièce' && packQty && packUnit) {
      const pk = toBase(packQty, packUnit);
      if (pk.kind === want) return round2(((q * pk.v) / 1000) * p.amount);
    }
    return null;
  }
  // Prix à la pièce / au paquet.
  if (packQty && packUnit) {
    const pk = toBase(packQty, packUnit);
    if (sameKind(b, pk) && pk.v > 0) {
      const packs = b.v / pk.v;
      return round2((whole ? Math.max(1, Math.ceil(packs - 0.001)) : packs) * p.amount);
    }
  }
  if (u === 'pièce' || b.kind === 'compte') return round2(q * p.amount);
  // 500 g sans taille de paquet connue : on compte un paquet pour les courses.
  return whole ? p.amount : null;
}

/* ---------------- Recettes ---------------- */

export function useRecipes(): Recipe[] | undefined {
  return useLiveQuery(() => db.recipes.orderBy('name').toArray(), []);
}

export function blankIngredient(partial: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return { id: newId(), name: '', qty: null, unit: 'pièce', ...partial };
}

export function blankRecipe(partial: Partial<Recipe> = {}): Recipe {
  const now = nowIso();
  return {
    id: newId(), name: '', emoji: '🍲', servings: 2, prepMin: null, cookMin: null, tags: [], favorite: false, ingredients: [], steps: '',
    createdAt: now, updatedAt: now, ...partial,
  };
}

export const RECIPE_TAGS = ['Rapide', 'Batch cooking', 'Végétarien', 'Réconfort', 'Léger', 'Four', 'Dessert', 'Petit-déj', 'Invités'];
export const RECIPE_EMOJIS = ['🍲', '🍝', '🍕', '🥗', '🍛', '🥘', '🍜', '🍳', '🥧', '🌮', '🍔', '🥙', '🍣', '🐟', '🍗', '🥩', '🧀', '🥞', '🍰', '🍪', '🧁', '🍫', '🥣', '🍞'];

export const scale = (qty: number | null, from: number, to: number) => (qty == null || !from ? qty : (qty * to) / from);

/** Coût estimé d'une recette pour un nombre de portions. */
export function recipeCost(r: Recipe, servings: number, foods: Food[], store: StoreId, staples: string[]): { total: number; missing: string[]; known: number } {
  let total = 0;
  let known = 0;
  const missing: string[] = [];
  for (const ing of r.ingredients) {
    if (ing.optional || isStaple(ing.name, staples)) continue;
    const food = (ing.foodId && foods.find((f) => f.id === ing.foodId)) || findFood(foods, ing.name);
    const c = costOf(food, store, scale(ing.qty, r.servings, servings), ing.unit, false, ing.name);
    if (c == null) missing.push(ing.name);
    else {
      total += c;
      known++;
    }
  }
  return { total: round2(total), missing, known };
}

/* ---------------- Placards ---------------- */

export function usePantry(): PantryItem[] | undefined {
  return useLiveQuery(() => db.pantry.toArray(), []);
}

export function blankPantry(partial: Partial<PantryItem> = {}): PantryItem {
  const now = nowIso();
  return { id: newId(), name: '', qty: null, unit: 'pièce', place: 'placard', expires: null, createdAt: now, updatedAt: now, ...partial };
}

export const SOON_DAYS = 3;

/** « bientot » (≤ 3 jours), « passee » (à vérifier), sinon null. */
export function expiryState(p: { expires?: string | null }, t0 = today()): 'bientot' | 'passee' | null {
  if (!p.expires) return null;
  const d = daysBetween(t0, p.expires);
  return d < 0 ? 'passee' : d <= SOON_DAYS ? 'bientot' : null;
}

export function expiryLabel(p: { expires?: string | null }, t0 = today()): string | null {
  if (!p.expires) return null;
  const d = daysBetween(t0, p.expires);
  if (d < 0) return 'Date passée · à vérifier';
  if (d === 0) return 'À consommer aujourd’hui';
  if (d === 1) return 'À consommer demain';
  if (d <= SOON_DAYS) return `À consommer d’ici ${d} jours`;
  return null;
}

const pantryMatches = (p: PantryItem, ing: { name: string; foodId?: string | null }) => (ing.foodId && p.foodId === ing.foodId) || looseMatch(p.name, ing.name);

/** Ajoute aux placards (fusionne avec un article identique au même endroit, sans date). */
export async function addToPantry(items: Partial<PantryItem>[]): Promise<number> {
  const all = await db.pantry.toArray();
  let n = 0;
  for (const it of items) {
    const name = (it.name ?? '').trim();
    if (!name) continue;
    const place = it.place ?? 'placard';
    const same = all.find((p) => p.place === place && matchKey(p.name) === matchKey(name) && !p.expires && !it.expires && !p.recipeId);
    if (same && same.qty != null && it.qty != null) {
      const sum = addQty({ qty: same.qty, unit: same.unit }, { qty: it.qty, unit: it.unit ?? 'pièce' });
      if (sum) {
        await db.pantry.update(same.id, { qty: Math.round(sum.qty * 1000) / 1000, unit: sum.unit, updatedAt: nowIso() });
        n++;
        continue;
      }
    }
    const row = blankPantry({ ...it, name, place });
    await db.pantry.add(row);
    all.push(row);
    n++;
  }
  return n;
}

/* ---------------- « Que puis-je cuisiner ? » ---------------- */

export interface Cookable {
  recipe: Recipe;
  missing: string[];
  needed: number;
  /** Ingrédients des placards à consommer bientôt que la recette utilise. */
  usesSoon: string[];
}

export function whatCanICook(recipes: Recipe[], pantry: PantryItem[], staples: string[], t0 = today()): Cookable[] {
  const stock = pantry.filter((p) => p.qty == null || p.qty > 0);
  return recipes
    .map((recipe) => {
      const needed = recipe.ingredients.filter((i) => !i.optional && !isStaple(i.name, staples) && i.name.trim());
      const missing = needed.filter((i) => !stock.some((p) => pantryMatches(p, i))).map((i) => i.name);
      const usesSoon = needed
        .map((i) => stock.find((p) => pantryMatches(p, i) && expiryState(p, t0)))
        .filter((p): p is PantryItem => !!p)
        .map((p) => p.name);
      return { recipe, missing, needed: needed.length, usesSoon: [...new Set(usesSoon)] };
    })
    .filter((c) => c.needed > 0 && c.missing.length < c.needed)
    .sort((a, b) => a.missing.length - b.missing.length || b.usesSoon.length - a.usesSoon.length || a.recipe.name.localeCompare(b.recipe.name));
}

/* ---------------- Planning des repas ---------------- */

export function blankMeal(partial: Partial<Meal> = {}): Meal {
  const now = nowIso();
  return { id: newId(), date: today(), slot: 'soir', recipeId: null, title: '', servings: 2, done: false, createdAt: now, updatedAt: now, ...partial };
}

export function useMealsBetween(from: string, to: string): Meal[] | undefined {
  return useLiveQuery(() => db.meals.where('date').between(from, to, true, true).toArray(), [from, to]);
}

/**
 * Coche un repas « c'est mangé ». Portions en plus → congélateur ;
 * plat pris au congélateur → une portion de moins. Renvoie une annulation.
 */
export async function markMealDone(meal: Meal): Promise<() => Promise<void>> {
  const now = nowIso();
  let createdId: string | null = null;
  let before: PantryItem | undefined;
  if (meal.extra && meal.extra > 0 && meal.recipeId) {
    const r = await db.recipes.get(meal.recipeId);
    const row = blankPantry({ name: r?.name ?? meal.title, qty: meal.extra, unit: 'portion', place: 'congelateur', recipeId: meal.recipeId, expires: shift(meal.date, 90) });
    await db.pantry.add(row);
    createdId = row.id;
  }
  if (meal.pantryId) {
    before = await db.pantry.get(meal.pantryId);
    if (before) {
      const left = (before.qty ?? 1) - meal.servings;
      if (left > 0.001) await db.pantry.update(before.id, { qty: left, updatedAt: now });
      else await db.pantry.delete(before.id);
    }
  }
  await db.meals.update(meal.id, { done: true, updatedAt: now });
  return async () => {
    if (createdId) await db.pantry.delete(createdId);
    if (before) await db.pantry.put(before);
    await db.meals.update(meal.id, { done: false, updatedAt: nowIso() });
  };
}

/** Retire des placards ce qu'une recette a utilisé (quand c'est mesurable). Renvoie une annulation. */
export async function consumeIngredients(meal: Meal): Promise<{ count: number; undo: () => Promise<void> }> {
  const r = meal.recipeId ? await db.recipes.get(meal.recipeId) : undefined;
  if (!r) return { count: 0, undo: async () => {} };
  const pantry = await db.pantry.toArray();
  const changed: PantryItem[] = [];
  for (const ing of r.ingredients) {
    const p = pantry.find((x) => !x.recipeId && pantryMatches(x, ing));
    if (!p || p.qty == null || ing.qty == null) continue;
    const have = toBase(p.qty, p.unit);
    const use = toBase(scale(ing.qty, r.servings, meal.servings + (meal.extra ?? 0))!, ing.unit);
    if (!sameKind(have, use)) continue;
    changed.push({ ...p });
    const left = have.v - use.v;
    if (left <= 0.001) await db.pantry.delete(p.id);
    else {
      const q = fromBase({ ...have, v: left });
      await db.pantry.update(p.id, { qty: Math.round(q.qty * 1000) / 1000, unit: q.unit, updatedAt: nowIso() });
    }
  }
  return { count: changed.length, undo: async () => void (await db.pantry.bulkPut(changed)) };
}

/* ---------------- Liste de courses à partir du planning ---------------- */

export interface ProposedLine {
  key: string;
  name: string;
  qty: number | null;
  unit: string;
  foodId: string | null;
  rayon: string;
  /** Pour quelles recettes. */
  for: string[];
  /** Déjà à la maison (selon les placards). */
  atHome: boolean;
  /** Déjà sur la liste de courses. */
  onList: boolean;
}

export async function proposeShopping(from: string, to: string): Promise<ProposedLine[]> {
  const [meals, recipes, foods, pantry, shopping, prefs] = await Promise.all([
    db.meals.where('date').between(from, to, true, true).toArray(),
    db.recipes.toArray(), db.foods.toArray(), db.pantry.toArray(), db.shopping.toArray(), getRepasPrefs(),
  ]);
  const lines = new Map<string, ProposedLine>();
  for (const m of meals) {
    if (m.done || m.pantryId || !m.recipeId) continue;
    const r = recipes.find((x) => x.id === m.recipeId);
    if (!r) continue;
    for (const ing of r.ingredients) {
      if (!ing.name.trim() || ing.optional || isStaple(ing.name, prefs.staples)) continue;
      const food = (ing.foodId && foods.find((f) => f.id === ing.foodId)) || findFood(foods, ing.name);
      const key = food?.id ?? matchKey(ing.name);
      const qty = scale(ing.qty, r.servings, m.servings + (m.extra ?? 0));
      const prev = lines.get(key);
      if (prev) {
        if (!prev.for.includes(r.name)) prev.for.push(r.name);
        if (prev.qty != null && qty != null) {
          const sum = addQty({ qty: prev.qty, unit: prev.unit }, { qty, unit: ing.unit });
          if (sum) Object.assign(prev, sum);
        }
        continue;
      }
      lines.set(key, {
        key, name: food?.name ?? ing.name.trim(), qty, unit: cleanUnit(ing.unit), foodId: food?.id ?? null,
        rayon: food?.rayon ?? guessRayon(ing.name), for: [r.name], atHome: false, onList: false,
      });
    }
  }
  const open = shopping.filter((s) => !s.done);
  for (const l of lines.values()) {
    l.onList = open.some((s) => (l.foodId && s.foodId === l.foodId) || matchKey(s.name) === matchKey(l.name));
    const have = pantry.filter((p) => !p.recipeId && pantryMatches(p, { name: l.name, foodId: l.foodId }) && (p.qty == null || p.qty > 0));
    if (!have.length) continue;
    // On retire ce qu'on a déjà quand c'est comparable ; sinon « déjà à la maison ? ».
    if (l.qty != null) {
      let need = toBase(l.qty, l.unit);
      let comparable = false;
      for (const p of have) {
        if (p.qty == null) continue;
        const h = toBase(p.qty, p.unit);
        if (sameKind(h, need)) {
          comparable = true;
          need = { ...need, v: need.v - h.v };
        }
      }
      if (comparable) {
        if (need.v <= 0.001) l.atHome = true;
        else Object.assign(l, fromBase(need));
        continue;
      }
    }
    l.atHome = true;
  }
  return [...lines.values()].sort((a, b) => RAYONS.indexOf(a.rayon) - RAYONS.indexOf(b.rayon) || a.name.localeCompare(b.name));
}

/* ---------------- Liste de courses ---------------- */

export function shoppingQty(i: ShoppingItem): { qty: number | null; unit: string } {
  if (i.qty != null) return { qty: i.qty, unit: i.unit ?? 'pièce' };
  if (i.quantity) {
    const m = i.quantity.trim().match(/^([\d.,]+)\s*(.*)$/);
    if (m) return { qty: parseFloat(m[1].replace(',', '.')), unit: cleanUnit(m[2]) };
  }
  return { qty: null, unit: i.unit ?? 'pièce' };
}

/** Ajoute des articles en fusionnant les quantités avec ce qui est déjà sur la liste. */
export async function addLinesToShopping(lines: { name: string; qty: number | null; unit: string; foodId?: string | null; rayon?: string; source?: string }[]): Promise<number> {
  const open = (await db.shopping.toArray()).filter((s) => !s.done);
  let n = 0;
  for (const l of lines) {
    const same = open.find((s) => (l.foodId && s.foodId === l.foodId) || matchKey(s.name) === matchKey(l.name));
    if (same) {
      const cur = shoppingQty(same);
      if (cur.qty != null && l.qty != null) {
        const sum = addQty({ qty: cur.qty, unit: cur.unit }, { qty: l.qty, unit: l.unit });
        if (sum) await db.shopping.update(same.id, { qty: Math.round(sum.qty * 1000) / 1000, unit: sum.unit, quantity: undefined });
      }
      n++;
      continue;
    }
    const row: ShoppingItem = {
      id: newId(), name: l.name, qty: l.qty != null ? Math.round(l.qty * 1000) / 1000 : null, unit: l.unit, foodId: l.foodId ?? null,
      rayon: l.rayon ?? guessRayon(l.name), done: false, source: l.source ?? 'repas', createdAt: nowIso(),
    };
    await db.shopping.add(row);
    open.push(row);
    n++;
  }
  return n;
}

/** Rayon d'un article de la liste. */
export function rayonOf(i: ShoppingItem, foods: Food[]): string {
  if (i.rayon) return i.rayon;
  if (i.source === 'menage' || i.productId) return 'Entretien';
  const f = (i.foodId && foods.find((x) => x.id === i.foodId)) || findFood(foods, i.name);
  return f?.rayon ?? guessRayon(i.name);
}

export function foodOf(i: { name: string; foodId?: string | null }, foods: Food[]): Food | undefined {
  return (i.foodId && foods.find((x) => x.id === i.foodId)) || findFood(foods, i.name);
}

/** Total estimé de la liste dans un magasin. */
export function estimate(items: ShoppingItem[], foods: Food[], store: StoreId): { total: number; unknown: number; estimated: number } {
  let total = 0;
  let unknown = 0;
  let estimated = 0;
  for (const i of items) {
    const q = shoppingQty(i);
    const food = foodOf(i, foods);
    const c = costOf(food, store, q.qty, q.unit, true, i.name);
    if (c == null) unknown++;
    else {
      total += c;
      if (priceOf(food, store, i.name)?.estimated) estimated++;
    }
  }
  return { total: round2(total), unknown, estimated };
}

/* ---------------- Tickets ---------------- */

export function useReceipts(): Receipt[] | undefined {
  return useLiveQuery(() => db.receipts.orderBy('date').reverse().toArray(), []);
}

const receiptLabel = (store: StoreId) => `Courses ${STORES[store].name}`;

/** Mémorise les prix des lignes d'un ticket (crée les aliments inconnus). */
async function learnPrices(store: StoreId, date: string, receiptId: string, lines: ReceiptLine[]): Promise<ReceiptLine[]> {
  const out: ReceiptLine[] = [];
  for (const l of lines) {
    const unitPrice = l.unitPrice ?? (l.price != null && l.qty && (l.per ?? 'unite') === 'unite' ? round2(l.price / l.qty) : l.price);
    const food = l.foodId ? await db.foods.get(l.foodId) : await ensureFood(l.name);
    if (food && unitPrice != null && unitPrice > 0) {
      await rememberPrice(food.id, store, { amount: unitPrice, per: l.per ?? 'unite', date, receiptId }, !!l.promo);
    }
    out.push({ ...l, foodId: food?.id ?? null, unitPrice });
  }
  return out;
}

export interface CheckoutInput {
  store: StoreId;
  date: string;
  total: number;
  estimated: number | null;
  /** Articles cochés, avec le prix payé (facultatif). */
  bought: { item: ShoppingItem; unitPrice: number | null; per: PriceInfo['per']; promo: boolean }[];
  toPantry: boolean;
  refillProducts: boolean;
}

/** « J'ai fini mes courses » : ticket, budget, prix, placards, liste vidée. */
export async function finishShopping(c: CheckoutInput): Promise<Receipt> {
  const now = nowIso();
  const currency = STORES[c.store].currency;
  const id = newId();
  const lines: ReceiptLine[] = c.bought.map(({ item, unitPrice, per, promo }) => {
    const q = shoppingQty(item);
    const b = q.qty != null ? toBase(q.qty, q.unit) : null;
    const price =
      unitPrice == null ? null
      : per === 'unite' ? round2(unitPrice * (b?.kind === 'compte' ? q.qty! : 1))
      : b && b.kind !== 'compte' ? round2((b.v / 1000) * unitPrice)
      : unitPrice;
    return { name: item.name, foodId: item.foodId ?? null, qty: q.qty, unit: q.unit, price, unitPrice, per, promo };
  });
  const isFood = c.bought.map((b) => !b.item.productId);
  const learned = await learnPrices(c.store, c.date, id, lines.filter((_, i) => isFood[i]));
  let k = 0;
  const finalLines = lines.map((l, i) => (isFood[i] ? learned[k++] : l));
  const transactionId = c.total > 0 ? await recordReceipt(c.total, currency, receiptLabel(c.store), c.date) : null;
  const r: Receipt = { id, store: c.store, date: c.date, total: c.total, currency, estimated: c.estimated, lines: finalLines, transactionId, createdAt: now, updatedAt: now };
  await db.receipts.add(r);

  if (c.toPantry) {
    const foods = await db.foods.toArray();
    await addToPantry(
      c.bought
        .filter(({ item }) => !item.productId && item.source !== 'menage')
        .map(({ item }) => {
          const food = foodOf(item, foods);
          const rayon = rayonOf(item, foods);
          const q = shoppingQty(item);
          return NOT_FOOD.has(rayon) ? {} : { name: food?.name ?? item.name, foodId: food?.id ?? null, qty: q.qty, unit: q.unit, place: placeForRayon(rayon) };
        }),
    );
  }
  if (c.refillProducts) {
    for (const { item } of c.bought) if (item.productId) await db.products.update(item.productId, { level: 100, updatedAt: now });
  }
  await db.shopping.bulkDelete(c.bought.map((b) => b.item.id));
  return r;
}

/** Un ticket venant de Claude (ou saisi à la main) : budget + prix. */
export async function saveImportedReceipt(store: StoreId, date: string, total: number, lines: ReceiptLine[], note?: string): Promise<Receipt> {
  const now = nowIso();
  const id = newId();
  const currency = STORES[store].currency;
  const learned = await learnPrices(store, date, id, lines);
  const transactionId = total > 0 ? await recordReceipt(total, currency, receiptLabel(store), date) : null;
  const r: Receipt = { id, store, date, total, currency, estimated: null, lines: learned, transactionId, note, createdAt: now, updatedAt: now };
  await db.receipts.add(r);
  return r;
}

/** Modifie un ticket et garde la dépense du budget à jour. */
export async function updateReceipt(r: Receipt): Promise<void> {
  const currency = STORES[r.store].currency;
  const next = { ...r, currency, updatedAt: nowIso() };
  const t = r.transactionId ? await db.transactions.get(r.transactionId) : undefined;
  if (t) {
    const { rate } = await getBudgetSettings();
    await saveTransaction({ ...t, amount: r.total, currency, date: r.date, label: receiptLabel(r.store) }, rate);
  } else if (r.total > 0) {
    next.transactionId = await recordReceipt(r.total, currency, receiptLabel(r.store), r.date);
  }
  await db.receipts.put(next);
}

/** Supprime un ticket et sa dépense. Renvoie une annulation. */
export async function deleteReceipt(r: Receipt): Promise<() => Promise<void>> {
  const t = r.transactionId ? await db.transactions.get(r.transactionId) : undefined;
  await db.receipts.delete(r.id);
  if (t) await db.transactions.delete(t.id);
  return async () => {
    await db.receipts.put(r);
    if (t) await db.transactions.put(t);
  };
}

export function sameReceipt(list: Receipt[], store: StoreId, date: string, total: number): Receipt | undefined {
  return list.find((r) => r.store === store && r.date === date && Math.abs(r.total - total) < 0.01);
}
