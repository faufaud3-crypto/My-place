import { useState } from 'react';
import { CalendarRange, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { shift, suisse, today, weekStart } from '../../core/dates';
import type { Food, PriceInfo, Receipt, ShoppingItem, StoreId } from '../../core/types';
import { Chip, Field, Segmented, Toggle } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { useShopping, setShoppingDone, removeShopping } from '../courses/logic';
import { money, parseAmount, round2 } from '../budget/logic';
import {
  RAYONS, STORES, STORE_IDS, costOf, ensureFood, estimate, finishShopping, foodOf, guessRayon, priceOf, rayonOf, rememberPrice, saveRepasPrefs,
  shoppingQty, useFoods, useRepasPrefs,
} from './logic';
import { estimateFor } from './estimates';
import { ProposeShoppingSheet } from './PlanningTab';
import { UNITS, cleanUnit, parseQty, qtyLabel } from './units';

const perLabel = (p: PriceInfo['per']) => (p === 'kg' ? '/ kg' : p === 'l' ? '/ l' : '');

/** La liste de courses avec prix et total estimé (onglet Courses, et aussi depuis Maison). */
export function ShoppingList({ onOpenReceipt }: { onOpenReceipt?: (r: Receipt) => void }) {
  const items = useShopping();
  const foods = useFoods() ?? [];
  const prefs = useRepasPrefs();
  const toast = useToast();
  const [name, setName] = useState('');
  const [edit, setEdit] = useState<ShoppingItem | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [propose, setPropose] = useState(false);
  if (!items) return null;
  const store = prefs.store;
  const cur = STORES[store].currency;
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const est = estimate(open.concat(done), foods, store);
  const cart = estimate(done, foods, store);
  const groups = RAYONS.map((r) => ({ r, list: open.filter((i) => rayonOf(i, foods) === r) })).filter((g) => g.list.length);
  const t0 = today();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const raw = name.trim();
    if (!raw) return;
    const m = raw.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml|x)?\s+(.+)$/i);
    const label = m ? m[3] : raw;
    const food = foodOf({ name: label }, foods);
    const same = open.find((i) => i.name.toLowerCase() === (food?.name ?? label).toLowerCase());
    if (same) toast('Déjà sur la liste');
    else
      await db.shopping.add({
        id: crypto.randomUUID(), name: food?.name ?? label, qty: m ? parseQty(m[1]) : null, unit: m?.[2] && m[2].toLowerCase() !== 'x' ? cleanUnit(m[2]) : 'pièce',
        foodId: food?.id ?? null, rayon: food?.rayon ?? estimateFor(label)?.rayon ?? guessRayon(label), done: false, source: 'manuel', createdAt: nowIso(),
      });
    setName('');
  }

  async function check(i: ShoppingItem, value: boolean) {
    await setShoppingDone(i, value);
  }

  const line = (i: ShoppingItem) => {
    const food = foodOf(i, foods);
    const q = shoppingQty(i);
    const c = costOf(food, store, q.qty, q.unit, true, i.name);
    const p = priceOf(food, store, i.name);
    return (
      <div key={i.id} className={`task ${i.done ? 'is-done' : ''}`}>
        <CheckCircle done={i.done} label={i.done ? 'Pas encore pris' : 'Dans le panier'} onClick={() => check(i, !i.done)} />
        <button className="grow meal-open" onClick={() => setEdit(i)}>
          <div className="task-title">
            {i.name}
            {q.qty != null || i.quantity ? <span className="hint"> · {q.qty != null ? qtyLabel(q.qty, q.unit) : i.quantity}</span> : null}
          </div>
          {(i.source === 'menage' || i.note || (p && p.per !== 'unite')) && (
            <div className="task-meta">
              {i.source === 'menage' && <span>Produit ménager</span>}
              {p && p.per !== 'unite' && <span>{p.estimated ? '≈ ' : ''}{money(p.amount, cur)} {perLabel(p.per)}</span>}
              {i.note && <span>{i.note}</span>}
            </div>
          )}
        </button>
        <button className={`price-pill ${c == null ? 'unknown' : ''} ${p?.estimated && c != null ? 'estimated' : ''}`} onClick={() => setEdit(i)} aria-label={c == null ? 'Ajouter un prix' : p?.estimated ? `Prix estimé ${money(c, cur)}, modifier` : 'Modifier le prix'}>
          {c == null ? '+ prix' : `${p?.estimated ? '≈ ' : ''}${money(c, cur)}`}
          {p?.promo && c != null ? ' 🏷️' : ''}
        </button>
      </div>
    );
  };

  return (
    <>
      <div className="store-switch">
        <Segmented
          label="Magasin"
          value={store}
          onChange={(s) => saveRepasPrefs({ store: s })}
          options={STORE_IDS.map((s) => ({ id: s, label: `${STORES[s].name} · ${STORES[s].currency}` }))}
        />
      </div>

      <section className="card total-card">
        <div className="row-inline" style={{ justifyContent: 'space-between' }}>
          <span>Total estimé</span>
          <strong className="total-num">{money(est.total, cur)}</strong>
        </div>
        {done.length > 0 && (
          <div className="row-inline hint small" style={{ justifyContent: 'space-between' }}>
            <span>Dans le panier ({done.length})</span>
            <span>{money(cart.total, cur)}</span>
          </div>
        )}
        {est.estimated > 0 && <p className="hint small" style={{ margin: '4px 0 0' }}>≈ = prix estimé ({est.estimated} article{est.estimated > 1 ? 's' : ''}). Il est remplacé par le vrai prix dès que tu l’entres ou que tu importes un ticket.</p>}
        {est.unknown > 0 && <p className="hint small" style={{ margin: '4px 0 0' }}>{est.unknown} article{est.unknown > 1 ? 's' : ''} sans prix chez {STORES[store].name} : touche « + prix » pour l’ajouter.</p>}
        {items.length > 0 && (
          <button className="btn btn-block" style={{ marginTop: 10 }} onClick={() => setCheckout(true)} disabled={!done.length}>
            <ReceiptText size={18} /> J’ai fini mes courses
          </button>
        )}
        {items.length > 0 && !done.length && <p className="hint small" style={{ margin: '6px 0 0', textAlign: 'center' }}>Coche ce que tu mets dans le panier.</p>}
      </section>

      <form className="quick-add" onSubmit={add}>
        <Plus size={20} />
        <input className="input input-plain grow" placeholder="Ex. 2 avocats, 1 kg carottes…" value={name} onChange={(e) => setName(e.target.value)} />
      </form>
      <button className="link-btn" style={{ margin: '-4px 4px 8px' }} onClick={() => setPropose(true)}>
        <CalendarRange size={16} style={{ verticalAlign: -3 }} /> Ajouter les ingrédients des repas de la semaine
      </button>

      {items.length === 0 && (
        <div className="empty">
          <div className="big">🛒</div>
          <p>Ta liste est vide 🌿</p>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.r}>
          <h2 className="section-title">{g.r}</h2>
          <div className="list">{g.list.map(line)}</div>
        </section>
      ))}
      {done.length > 0 && (
        <>
          <div className="section-row" style={{ marginTop: 18 }}>
            <h2 className="section-title grow">Dans le panier ({done.length})</h2>
          </div>
          <div className="list">{done.map(line)}</div>
        </>
      )}

      {edit && <ShoppingItemSheet key={edit.id} item={edit} store={store} foods={foods} onClose={() => setEdit(null)} />}
      {checkout && (
        <CheckoutSheet
          store={store}
          onClose={() => setCheckout(false)}
          onSaved={(r) => {
            setCheckout(false);
            toast(`Ticket enregistré ✓ ${money(r.total, r.currency)} au budget Courses`, onOpenReceipt ? { label: 'Voir', run: () => onOpenReceipt(r) } : undefined);
          }}
        />
      )}
      {propose && <ProposeShoppingSheet from={t0} to={shift(weekStart(t0), 6)} onClose={() => setPropose(false)} />}
    </>
  );
}

function ShoppingItemSheet({ item, store, foods, onClose }: { item: ShoppingItem; store: StoreId; foods: Food[]; onClose: () => void }) {
  const food = foodOf(item, foods);
  const q0 = shoppingQty(item);
  const [d, setD] = useState({ name: item.name, qty: q0.qty, unit: q0.unit, rayon: item.rayon ?? food?.rayon ?? guessRayon(item.name), note: item.note ?? '' });
  const [st, setSt] = useState<StoreId>(store);
  const known = priceOf(food, st, item.name);
  const [price, setPrice] = useState<string>(known && !known.estimated ? String(known.amount) : '');
  const [per, setPer] = useState<PriceInfo['per']>(known?.per ?? 'unite');
  const toast = useToast();
  const set = (patch: Partial<typeof d>) => setD((x) => ({ ...x, ...patch }));

  function switchStore(s: StoreId) {
    setSt(s);
    const k = priceOf(food, s, item.name);
    setPrice(k && !k.estimated ? String(k.amount) : '');
    setPer(k?.per ?? 'unite');
  }

  async function save() {
    const f = food ?? (await ensureFood(d.name.trim(), { rayon: d.rayon }));
    const amount = parseAmount(price);
    if (amount > 0 && (!known || known.estimated || known.amount !== amount || known.per !== per)) await rememberPrice(f.id, st, { amount, per, date: today() });
    if (f.rayon !== d.rayon && !item.productId) await db.foods.update(f.id, { rayon: d.rayon, updatedAt: nowIso() });
    await db.shopping.update(item.id, { name: d.name.trim(), qty: d.qty, unit: d.unit, quantity: undefined, rayon: d.rayon, note: d.note || undefined, foodId: item.productId ? null : f.id });
    onClose();
  }
  async function remove() {
    await removeShopping(item);
    toast('Retiré de la liste', { label: 'Annuler', run: () => void db.shopping.put(item) });
    onClose();
  }
  const cur = STORES[st].currency;
  return (
    <Sheet
      title="Article"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" value={d.name} onChange={(e) => set({ name: e.target.value })} />
      <div className="field">
        <span className="field-label">Quantité</span>
        <div className="row-inline" style={{ gap: 8 }}>
          <input className="input input-num" inputMode="decimal" value={d.qty ?? ''} placeholder="—" aria-label="Quantité" onChange={(e) => set({ qty: parseQty(e.target.value) })} />
          <select className="input grow" value={cleanUnit(d.unit)} aria-label="Unité" onChange={(e) => set({ unit: e.target.value })}>
            {[...new Set([...UNITS, cleanUnit(d.unit)])].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <span className="field-label">Prix</span>
        <Segmented label="Magasin du prix" value={st} onChange={switchStore} options={STORE_IDS.map((s) => ({ id: s, label: STORES[s].name }))} />
        <div className="amount-row" style={{ marginTop: 8 }}>
          <input className="input amount-input" inputMode="decimal" placeholder={known?.estimated ? `≈ ${known.amount.toFixed(2)}` : '0.00'} aria-label="Prix" value={price} onChange={(e) => setPrice(e.target.value)} />
          <span className="hint">{cur}</span>
        </div>
        <div className="chips" style={{ marginTop: 8 }}>
          <Chip active={per === 'unite'} onClick={() => setPer('unite')}>la pièce / le paquet</Chip>
          <Chip active={per === 'kg'} onClick={() => setPer('kg')}>le kilo</Chip>
          <Chip active={per === 'l'} onClick={() => setPer('l')}>le litre</Chip>
        </div>
        {known?.estimated && <span className="field-hint">Prix estimé : ≈ {money(known.amount, cur)} {perLabel(known.per)}. Entre le vrai prix si tu le connais, l’app le retiendra.</span>}
        {known && !known.estimated && <span className="field-hint">Dernier prix connu : {money(known.amount, cur)} {perLabel(known.per)} le {suisse(known.date)}{known.promo ? ' (promo)' : ''}</span>}
        {!known && <span className="field-hint">L’app s’en souviendra et pré-remplira ce prix la prochaine fois.</span>}
      </div>
      <Field label="Rayon">
        <select className="input" value={d.rayon} onChange={(e) => set({ rayon: e.target.value })}>
          {RAYONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
      <Field label="Note">
        <input className="input" value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="Marque, taille…" />
      </Field>
      <button className="btn btn-ghost danger-text" onClick={remove}>
        <Trash2 size={18} /> Retirer de la liste
      </button>
    </Sheet>
  );
}

function CheckoutSheet({ store: store0, onClose, onSaved }: { store: StoreId; onClose: () => void; onSaved: (r: Receipt) => void }) {
  const items = (useShopping() ?? []).filter((i) => i.done);
  const foods = useFoods() ?? [];
  const [store, setStore] = useState<StoreId>(store0);
  const [date, setDate] = useState(today());
  const [total, setTotal] = useState('');
  const [prices, setPrices] = useState<Record<string, { v: string; per: PriceInfo['per']; promo: boolean }>>({});
  const [toPantry, setToPantry] = useState(true);
  const [refill, setRefill] = useState(true);
  const [busy, setBusy] = useState(false);
  const cur = STORES[store].currency;
  const amount = parseAmount(total);
  const est = estimate(items, foods, store);
  const estTotal = est.unknown === 0 ? est.total : null;
  const gap = estTotal != null && amount > 0 ? round2(amount - estTotal) : null;
  const partial = est.unknown > 0 && est.total > 0;
  const priceFor = (i: ShoppingItem) => {
    // Seuls les vrais prix sont pré-remplis : une estimation ne doit pas devenir un « prix connu ».
    const k = priceOf(foodOf(i, foods), store);
    return prices[i.id] ?? { v: k && !k.estimated ? String(k.amount) : '', per: k?.per ?? 'unite', promo: false };
  };
  const hasProducts = items.some((i) => i.productId);

  async function save() {
    setBusy(true);
    const r = await finishShopping({
      store, date, total: amount, estimated: estTotal ?? null,
      bought: items.map((item) => {
        const p = priceFor(item);
        const v = parseAmount(p.v);
        return { item, unitPrice: v > 0 ? v : null, per: p.per, promo: p.promo };
      }),
      toPantry, refillProducts: refill,
    });
    onSaved(r);
  }

  return (
    <Sheet
      title="J’ai fini mes courses"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!(amount > 0) || busy}>Enregistrer le ticket</button>
        </>
      }
    >
      <Segmented label="Magasin" value={store} onChange={setStore} options={STORE_IDS.map((s) => ({ id: s, label: STORES[s].name }))} />
      <div className="grid-2" style={{ marginTop: 12 }}>
        <Field label="Date">
          <input type="date" className="input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <div className="field">
          <span className="field-label">Total réel du ticket</span>
          <div className="amount-row">
            <input className="input amount-input" inputMode="decimal" placeholder="0.00" aria-label="Total réel" value={total} autoFocus onChange={(e) => setTotal(e.target.value)} />
            <span className="hint">{cur}</span>
          </div>
        </div>
      </div>
      <p className="hint small" style={{ marginTop: -4 }}>
        {store === 'leclerc'
          ? 'Le montant après les bons de réduction (« Reste à payer »), même si une partie est payée avec ton bon d’achat carte.'
          : 'Le total « Ton Prix Lidl » en bas du ticket.'}
      </p>
      {partial && (
        <div className="card card-soft gap-card">
          <div className="row-inline" style={{ justifyContent: 'space-between' }}><span>Estimé</span><span>{money(est.total, cur)}</span></div>
          <span className="hint small">Sans compter {est.unknown} article{est.unknown > 1 ? 's' : ''} sans prix : l’écart n’est pas calculé.</span>
        </div>
      )}
      {estTotal != null && (
        <div className="card card-soft gap-card">
          <div className="row-inline" style={{ justifyContent: 'space-between' }}><span>Estimé</span><span>{money(estTotal, cur)}</span></div>
          {gap != null && (
            <div className="row-inline" style={{ justifyContent: 'space-between' }}>
              <span>Écart</span>
              <strong>{gap === 0 ? 'pile comme prévu ✓' : `${gap > 0 ? '+' : '−'} ${money(Math.abs(gap), cur)} ${gap > 0 ? 'de plus que prévu' : 'de moins que prévu'}`}</strong>
            </div>
          )}
        </div>
      )}

      <h2 className="section-title">Prix payés ({items.length})</h2>
      <p className="hint small" style={{ margin: '-4px 4px 8px' }}>Facultatif : corrige un prix si besoin, l’app retient le dernier prix de chaque article.</p>
      <div className="list">
        {items.map((i) => {
          const p = priceFor(i);
          const q = shoppingQty(i);
          const set = (patch: Partial<typeof p>) => setPrices((x) => ({ ...x, [i.id]: { ...p, ...patch } }));
          return (
            <div key={i.id} className="task checkout-line">
              <div className="grow">
                <div className="task-title">{i.name}</div>
                <div className="task-meta">
                  {q.qty != null && <span>{qtyLabel(q.qty, q.unit)}</span>}
                  <button type="button" className={`mini-chip ${p.promo ? 'on' : ''}`} onClick={() => set({ promo: !p.promo })}>🏷️ promo</button>
                  <button type="button" className="mini-chip" onClick={() => set({ per: p.per === 'unite' ? 'kg' : p.per === 'kg' ? 'l' : 'unite' })}>
                    {p.per === 'unite' ? 'la pièce' : p.per === 'kg' ? 'le kilo' : 'le litre'}
                  </button>
                </div>
              </div>
              <input className="input price-input" inputMode="decimal" placeholder="—" aria-label={`Prix de ${i.name}`} value={p.v} onChange={(e) => set({ v: e.target.value })} />
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 12 }}>
        <Toggle checked={toPantry} onChange={setToPantry} label="Ranger les aliments dans mes placards" />
        {hasProducts && <Toggle checked={refill} onChange={setRefill} label="Remettre les produits ménagers à 100 %" />}
      </div>
      <p className="hint small">Le total part dans ton budget, catégorie « Courses ».</p>
    </Sheet>
  );
}
