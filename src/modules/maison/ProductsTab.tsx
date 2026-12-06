import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Minus, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import type { HouseProduct } from '../../core/types';
import { Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { addToShopping, useShopping } from '../courses/logic';

export const PRODUCT_CATEGORIES = ['Nettoyants', 'Vaisselle', 'Lessive', 'Salle de bain', 'Papier & sacs', 'Entretien des sols', 'Accessoires'];
export const PRODUCT_PLACES = ['Sous l’évier', 'Placard de la salle de bain', 'Buanderie', 'Placard de l’entrée', 'Cave'];

export const isLow = (p: HouseProduct) => p.quantity <= p.threshold;

export function blankProduct(partial: Partial<HouseProduct> = {}): HouseProduct {
  const now = nowIso();
  return { id: newId(), name: '', category: '', quantity: 1, threshold: 0, location: '', createdAt: now, updatedAt: now, ...partial };
}

export function ProductsTab({ onOpen, onNew }: { onOpen: (p: HouseProduct) => void; onNew: () => void }) {
  const products = useLiveQuery(() => db.products.toArray(), []);
  const shopping = useShopping() ?? [];
  const toast = useToast();
  if (!products) return null;
  const onList = (p: HouseProduct) => shopping.some((i) => !i.done && (i.productId === p.id || i.name.toLowerCase() === p.name.toLowerCase()));
  const low = products.filter(isLow);
  const lowNotListed = low.filter((p) => !onList(p));
  const cats = [...new Set(products.map((p) => p.category.trim() || 'Autres'))].sort((a, b) => (a === 'Autres' ? 1 : b === 'Autres' ? -1 : a.localeCompare(b)));

  const addOne = async (p: HouseProduct) => {
    const ok = await addToShopping(p.name, { productId: p.id, source: 'menage' });
    toast(ok ? `« ${p.name} » ajouté à la liste de courses` : 'Déjà sur la liste de courses');
  };
  const addAll = async () => {
    for (const p of lowNotListed) await addToShopping(p.name, { productId: p.id, source: 'menage' });
    toast(`${lowNotListed.length} produit${lowNotListed.length > 1 ? 's' : ''} ajouté${lowNotListed.length > 1 ? 's' : ''} à la liste de courses`);
  };
  const step = async (p: HouseProduct, delta: number) => {
    await db.products.update(p.id, { quantity: Math.max(0, Math.round((p.quantity + delta) * 100) / 100), updatedAt: nowIso() });
  };

  if (products.length === 0)
    return (
      <div className="empty card">
        <div className="big">🧴</div>
        <p>Note ici tes produits ménagers : l’app te dira doucement quand l’un d’eux arrive à sa fin.</p>
        <button className="btn" onClick={onNew}>
          <Plus size={18} /> Ajouter un produit
        </button>
      </div>
    );

  return (
    <>
      {lowNotListed.length > 0 && (
        <div className="banner">
          <ShoppingBasket size={22} color="var(--primary)" />
          <div className="grow">
            <strong>
              {lowNotListed.length} produit{lowNotListed.length > 1 ? 's' : ''} bientôt vide{lowNotListed.length > 1 ? 's' : ''}
            </strong>
            <p>{lowNotListed.map((p) => p.name).join(', ')}</p>
            <button className="btn btn-small" style={{ marginTop: 8 }} onClick={addAll}>
              Tout ajouter aux courses
            </button>
          </div>
        </div>
      )}
      {cats.map((cat) => (
        <section key={cat}>
          <h2 className="section-title">{cat}</h2>
          <div className="list">
            {products
              .filter((p) => (p.category.trim() || 'Autres') === cat)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <div key={p.id} className="list-item product" onClick={() => onOpen(p)}>
                  <span className="grow">
                    <span className="task-title">{p.name}</span>
                    <div className="task-meta">
                      {isLow(p) && <span className="tag tag-soft">Bientôt vide</span>}
                      {p.location && <span>{p.location}</span>}
                    </div>
                  </span>
                  <div className="stepper" onClick={(e) => e.stopPropagation()}>
                    <button aria-label="Moins" onClick={() => step(p, -1)}>
                      <Minus size={16} />
                    </button>
                    <span>
                      {p.quantity}
                      {p.unit ? <small> {p.unit}</small> : null}
                    </span>
                    <button aria-label="Plus" onClick={() => step(p, 1)}>
                      <Plus size={16} />
                    </button>
                  </div>
                  <button
                    className={`icon-btn cart-btn ${onList(p) ? 'on' : ''}`}
                    aria-label={onList(p) ? 'Déjà sur la liste de courses' : 'Ajouter à la liste de courses'}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!onList(p)) addOne(p);
                      else toast('Déjà sur la liste de courses');
                    }}
                  >
                    {onList(p) ? <Check size={18} /> : <ShoppingBasket size={18} />}
                  </button>
                </div>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}

export function ProductSheet({ product, isNew, onClose }: { product: HouseProduct; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(product);
  const toast = useToast();
  const existing = useLiveQuery(() => db.products.toArray(), []) ?? [];
  const set = (patch: Partial<HouseProduct>) => setD((x) => ({ ...x, ...patch }));
  const catList = [...new Set([...PRODUCT_CATEGORIES, ...existing.map((p) => p.category).filter(Boolean)])];
  const placeList = [...new Set([...PRODUCT_PLACES, ...existing.map((p) => p.location).filter(Boolean)])];
  const num = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0);

  async function save() {
    await db.products.put({ ...d, name: d.name.trim(), category: d.category.trim(), location: d.location.trim(), updatedAt: nowIso() });
    onClose();
  }
  async function remove() {
    await db.products.delete(product.id);
    toast('Produit supprimé', { label: 'Annuler', run: () => void db.products.put(product) });
    onClose();
  }
  return (
    <Sheet
      title={isNew ? 'Nouveau produit' : 'Produit ménager'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>
            Enregistrer
          </button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Liquide vaisselle" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      <Field label="Catégorie">
        <input className="input" list="cat-produits" value={d.category} onChange={(e) => set({ category: e.target.value })} placeholder="Ex. Nettoyants" />
        <datalist id="cat-produits">
          {catList.map((c) => <option key={c} value={c} />)}
        </datalist>
      </Field>
      <div className="grid-2">
        <Field label="Quantité restante">
          <input className="input" inputMode="decimal" value={String(d.quantity)} onChange={(e) => set({ quantity: num(e.target.value) })} />
        </Field>
        <Field label="Unité (facultatif)">
          <input className="input" value={d.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} placeholder="flacon, rouleau…" />
        </Field>
      </div>
      <Field label="Seuil de réapprovisionnement" hint="À ce niveau ou en dessous, le produit est signalé « bientôt vide ».">
        <input className="input" inputMode="decimal" value={String(d.threshold)} onChange={(e) => set({ threshold: num(e.target.value) })} />
      </Field>
      <Field label="Rangé où ?">
        <input className="input" list="lieux-produits" value={d.location} onChange={(e) => set({ location: e.target.value })} placeholder="Ex. Sous l’évier" />
        <datalist id="lieux-produits">
          {placeList.map((c) => <option key={c} value={c} />)}
        </datalist>
      </Field>
      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Marque préférée, parfum…" />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer ce produit
        </button>
      )}
    </Sheet>
  );
}
