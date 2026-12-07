import { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { jourCourt, suisse, today } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { Food, PriceInfo, Receipt, ReceiptLine, StoreId } from '../../core/types';
import { Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { money, parseAmount, toChf, useBudgetSettings } from '../budget/logic';
import { RAYONS, STORES, STORE_IDS, deleteReceipt, priceOf, saveImportedReceipt, updateReceipt, useFoods, useReceipts } from './logic';
import { UNITS, parseQty, qtyLabel } from './units';

const perLabel = (p: PriceInfo['per']) => (p === 'kg' ? ' / kg' : p === 'l' ? ' / l' : '');

export function blankReceipt(): Receipt {
  const now = nowIso();
  return { id: newId(), store: 'lidl', date: today(), total: 0, currency: 'CHF', lines: [], createdAt: now, updatedAt: now };
}

export function PricesTab({
  onOpenFood, onNewFood, onOpenReceipt, onNewReceipt,
}: { onOpenFood: (f: Food) => void; onNewFood: () => void; onOpenReceipt: (r: Receipt) => void; onNewReceipt: () => void }) {
  const [view, setView] = useState<'prix' | 'tickets'>('prix');
  return (
    <>
      <Segmented
        label="Vue"
        value={view}
        onChange={setView}
        options={[
          { id: 'prix', label: 'Mes prix' },
          { id: 'tickets', label: 'Mes tickets' },
        ]}
      />
      <div style={{ height: 12 }} />
      {view === 'prix' ? <PriceList onOpen={onOpenFood} onNew={onNewFood} /> : <ReceiptList onOpen={onOpenReceipt} onNew={onNewReceipt} />}
    </>
  );
}

function PriceList({ onOpen, onNew }: { onOpen: (f: Food) => void; onNew: () => void }) {
  const foods = useFoods();
  const rate = useBudgetSettings()?.rate ?? 0.94;
  const [q, setQ] = useState('');
  if (!foods) return null;
  const shown = foods.filter((f) => !q || normalize([f.name, ...f.aliases, f.rayon].join(' ')).includes(normalize(q)));
  const withPrice = foods.filter((f) => STORE_IDS.some((s) => priceOf(f, s) && !priceOf(f, s)?.estimated)).length;

  return (
    <>
      <p className="hint small" style={{ margin: '0 4px 10px' }}>
        {withPrice} article{withPrice > 1 ? 's' : ''} avec un prix. Les prix se remplissent tout seuls à chaque ticket. Pour comparer, les euros sont
        convertis avec ton taux (1 € = {rate} CHF).
      </p>
      <div className="row-inline" style={{ gap: 8, marginBottom: 10 }}>
        <div className="search-box grow" style={{ margin: 0 }}>
          <Search size={18} />
          <input className="input input-plain grow" placeholder="Chercher un article…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="icon-btn icon-btn-primary" aria-label="Nouvel article" onClick={onNew}>
          <Plus size={20} />
        </button>
      </div>
      {foods.length === 0 && (
        <div className="empty">
          <div className="big">🏷️</div>
          <p>Aucun prix pour l’instant.</p>
          <p className="hint small">Ajoute un prix depuis ta liste de courses (« + prix »), termine tes courses, ou fais lire un ticket par Claude.</p>
        </div>
      )}
      {RAYONS.map((r) => {
        const list = shown.filter((f) => (f.rayon || 'Autre') === r);
        if (!list.length) return null;
        return (
          <section key={r}>
            <h2 className="section-title">{r}</h2>
            <div className="list">
              {list.map((f) => {
                const ps = STORE_IDS.map((s) => ({ s, p: priceOf(f, s) }));
                const both = ps.every((x) => x.p && !x.p.estimated) && ps[0].p!.per === ps[1].p!.per;
                const chf = both ? ps.map((x) => toChf(x.p!.amount, STORES[x.s].currency, rate)) : [];
                const cheaper = both && Math.abs(chf[0] - chf[1]) >= 0.05 ? (chf[0] < chf[1] ? 'lidl' : 'leclerc') : null;
                return (
                  <button key={f.id} className="list-item" onClick={() => onOpen(f)}>
                    <div className="grow">
                      <div className="task-title">{f.name}</div>
                      <div className="task-meta">
                        {ps.map(({ s, p }) =>
                          p ? (
                            <span key={s} className={cheaper === s ? 'cheaper' : ''}>
                              {STORES[s].name} {p.estimated ? '≈ ' : ''}{money(p.amount, STORES[s].currency)}{perLabel(p.per)}{p.promo ? ' 🏷️' : ''}
                            </span>
                          ) : null,
                        )}
                        {!ps.some((x) => x.p) && <span>pas encore de prix</span>}
                      </div>
                    </div>
                    {cheaper && <span className="tag tag-soft">moins cher chez {STORES[cheaper].name}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

function ReceiptList({ onOpen, onNew }: { onOpen: (r: Receipt) => void; onNew: () => void }) {
  const receipts = useReceipts();
  const rate = useBudgetSettings()?.rate ?? 0.94;
  if (!receipts) return null;
  const month = today().slice(0, 7);
  const thisMonth = receipts.filter((r) => r.date.startsWith(month));
  const totalChf = thisMonth.reduce((n, r) => n + toChf(r.total, r.currency, rate), 0);
  return (
    <>
      <section className="card">
        <div className="row-inline" style={{ justifyContent: 'space-between' }}>
          <span>Courses ce mois-ci</span>
          <strong>{money(totalChf)}</strong>
        </div>
        <div className="hint small">
          {STORE_IDS.map((s) => {
            const t = thisMonth.filter((r) => r.store === s).reduce((n, r) => n + r.total, 0);
            return t ? `${STORES[s].name} ${money(t, STORES[s].currency)}` : null;
          }).filter(Boolean).join(' · ') || 'Aucun ticket ce mois-ci'}
        </div>
        <button className="btn btn-soft btn-small" style={{ marginTop: 10 }} onClick={onNew}>
          <Plus size={16} /> Saisir un ticket
        </button>
      </section>
      {receipts.length === 0 && <p className="empty">Tes tickets apparaîtront ici 🧾</p>}
      {receipts.length > 0 && (
        <div className="list">
          {receipts.map((r) => (
            <button key={r.id} className="list-item" onClick={() => onOpen(r)}>
              <span className="store-dot" style={{ background: STORES[r.store].color }} />
              <div className="grow">
                <div className="task-title">{STORES[r.store].name} · {jourCourt(r.date)}</div>
                <div className="task-meta">
                  <span>{r.lines.length} article{r.lines.length > 1 ? 's' : ''}</span>
                  {r.estimated != null && Math.abs(r.total - r.estimated) >= 0.01 && (
                    <span>estimé {money(r.estimated, r.currency)}</span>
                  )}
                </div>
              </div>
              <strong>{money(r.total, r.currency)}</strong>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function FoodSheet({ food, isNew, onClose }: { food: Food; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(food);
  const [aliases, setAliases] = useState(food.aliases.join(', '));
  const [prices, setPrices] = useState(() =>
    Object.fromEntries(STORE_IDS.map((s) => [s, { v: food.prices[s] ? String(food.prices[s]!.amount) : '', per: food.prices[s]?.per ?? 'unite' }])) as Record<StoreId, { v: string; per: PriceInfo['per'] }>,
  );
  const toast = useToast();
  const set = (patch: Partial<Food>) => setD((x) => ({ ...x, ...patch }));

  async function save() {
    const next: Food = { ...d, name: d.name.trim(), aliases: aliases.split(',').map((a) => a.trim()).filter(Boolean), prices: { ...d.prices }, updatedAt: nowIso() };
    for (const s of STORE_IDS) {
      const a = parseAmount(prices[s].v);
      const cur = d.prices[s];
      if (a > 0 && (!cur || cur.amount !== a || cur.per !== prices[s].per)) next.prices[s] = { amount: a, per: prices[s].per, date: today() };
      if (!prices[s].v.trim()) delete next.prices[s];
    }
    await db.foods.put(next);
    onClose();
  }
  async function remove() {
    await db.foods.delete(food.id);
    toast('Article supprimé', { label: 'Annuler', run: () => void db.foods.put(food) });
    onClose();
  }
  return (
    <Sheet
      title={isNew ? 'Nouvel article' : 'Article et prix'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Lait demi-écrémé" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      <Field label="Rayon">
        <select className="input" value={d.rayon} onChange={(e) => set({ rayon: e.target.value })}>
          {RAYONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
      {STORE_IDS.map((s) => {
        const promo = d.promos?.[s];
        const cur = d.prices[s];
        return (
          <div key={s} className="field">
            <span className="field-label">Prix {STORES[s].name} ({STORES[s].currency})</span>
            <div className="row-inline" style={{ gap: 8 }}>
              <input
                className="input amount-input"
                inputMode="decimal"
                placeholder="—"
                aria-label={`Prix ${STORES[s].name}`}
                value={prices[s].v}
                onChange={(e) => setPrices((x) => ({ ...x, [s]: { ...x[s], v: e.target.value } }))}
              />
              <select className="input" aria-label="Prix par" value={prices[s].per} onChange={(e) => setPrices((x) => ({ ...x, [s]: { ...x[s], per: e.target.value as PriceInfo['per'] } }))}>
                <option value="unite">la pièce</option>
                <option value="kg">le kilo</option>
                <option value="l">le litre</option>
              </select>
            </div>
            <span className="field-hint">
              {cur ? `Depuis le ${suisse(cur.date)}.` : 'Pas encore de prix habituel.'}
              {promo ? ` Vu en promo : ${money(promo.amount, STORES[s].currency)}${perLabel(promo.per)} le ${suisse(promo.date)}.` : ''}
            </span>
          </div>
        );
      })}
      <div className="field">
        <span className="field-label">Contenu d’un paquet (facultatif)</span>
        <div className="row-inline" style={{ gap: 8 }}>
          <input className="input input-num" inputMode="decimal" placeholder="500" aria-label="Contenu" value={d.packQty ?? ''} onChange={(e) => set({ packQty: parseQty(e.target.value) })} />
          <select className="input grow" aria-label="Unité du paquet" value={d.packUnit ?? 'g'} onChange={(e) => set({ packUnit: e.target.value })}>
            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <span className="field-hint">Sert à estimer le coût d’une recette (ex. 250 g de pâtes sur un paquet de 500 g). Pour un produit au kilo : le poids d’une pièce.</span>
      </div>
      <Field label="Autres noms" hint="Séparés par des virgules. Ex. le nom abrégé sur le ticket.">
        <input className="input" value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="ECO+LAIT 1/2 ECREME" />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer cet article
        </button>
      )}
    </Sheet>
  );
}

export function ReceiptSheet({ receipt, isNew, onClose }: { receipt: Receipt; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(receipt);
  const [total, setTotal] = useState(receipt.total ? String(receipt.total) : '');
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  const set = (patch: Partial<Receipt>) => setD((x) => ({ ...x, ...patch }));
  const cur = STORES[d.store].currency;
  const setLine = (i: number, patch: Partial<ReceiptLine>) => set({ lines: d.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) });
  const sumLines = d.lines.reduce((n, l) => n + (l.price ?? 0), 0);

  async function save() {
    const amount = parseAmount(total);
    const lines = d.lines.filter((l) => l.name.trim());
    if (isNew) await saveImportedReceipt(d.store, d.date, amount, lines.map((l) => ({ ...l, unitPrice: l.unitPrice ?? (l.price != null && l.qty ? l.price / l.qty : l.price) })), d.note);
    else await updateReceipt({ ...d, total: amount, lines });
    toast(isNew ? `Ticket enregistré ✓ ${money(amount, cur)} au budget Courses` : 'Ticket modifié ✓');
    onClose();
  }
  async function remove() {
    const undo = await deleteReceipt(receipt);
    toast('Ticket supprimé (et sa dépense)', { label: 'Annuler', run: () => void undo() });
    onClose();
  }
  return (
    <Sheet
      title={isNew ? 'Saisir un ticket' : `Ticket ${STORES[d.store].name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!(parseAmount(total) > 0)}>Enregistrer</button>
        </>
      }
    >
      <Segmented label="Magasin" value={d.store} onChange={(store) => set({ store })} options={STORE_IDS.map((s) => ({ id: s, label: STORES[s].name }))} />
      <div className="grid-2" style={{ marginTop: 12 }}>
        <Field label="Date">
          <input type="date" className="input" value={d.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        </Field>
        <div className="field">
          <span className="field-label">Total réel</span>
          <div className="amount-row">
            <input className="input amount-input" inputMode="decimal" placeholder="0.00" aria-label="Total réel" value={total} onChange={(e) => setTotal(e.target.value)} />
            <span className="hint">{cur}</span>
          </div>
        </div>
      </div>
      <p className="hint small" style={{ marginTop: -4 }}>
        {d.store === 'leclerc' ? 'Après les bons de réduction (« Reste à payer »).' : 'Le total « Ton Prix Lidl ».'} Il part dans ton budget, catégorie « Courses ».
      </p>
      {!isNew && d.estimated != null && <p className="hint small">Estimé avant les courses : {money(d.estimated, cur)}</p>}

      <h2 className="section-title">Articles {d.lines.length > 0 && `(${d.lines.length} · ${money(sumLines, cur)})`}</h2>
      <p className="hint small" style={{ margin: '-4px 4px 8px' }}>Facultatif. Avec un prix, l’app retient le prix de l’article dans ce magasin.</p>
      {d.lines.map((l, i) => (
        <div key={i} className="ing-edit">
          <input className="input grow" placeholder="Article" aria-label="Article" value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} />
          <input className="input input-num" inputMode="decimal" placeholder="Qté" aria-label="Quantité" value={l.qty ?? ''} onChange={(e) => setLine(i, { qty: parseQty(e.target.value) })} />
          <input className="input price-input" inputMode="decimal" placeholder="Prix" aria-label="Prix payé" value={l.price ?? ''} onChange={(e) => setLine(i, { price: e.target.value === '' ? null : parseAmount(e.target.value), unitPrice: null })} />
          <button type="button" className="icon-btn" aria-label="Retirer la ligne" onClick={() => set({ lines: d.lines.filter((_, k) => k !== i) })}>
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      {!isNew && d.lines.some((l) => l.unit && l.unit !== 'pièce') && (
        <p className="hint small">{d.lines.filter((l) => l.unit && l.unit !== 'pièce').map((l) => `${l.name} : ${qtyLabel(l.qty, l.unit)}`).join(' · ')}</p>
      )}
      <button type="button" className="btn btn-soft btn-small" onClick={() => set({ lines: [...d.lines, { name: '', qty: null, price: null, unit: UNITS[0] }] })}>
        <Plus size={16} /> Ligne
      </button>
      <Field label="Note">
        <input className="input" value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {!isNew &&
        (confirm ? (
          <div className="card card-soft">
            <p style={{ marginTop: 0 }}>Supprimer ce ticket et la dépense liée dans ton budget ?</p>
            <div className="btn-row">
              <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Non</button>
              <button className="btn btn-danger" onClick={remove}>Oui, supprimer</button>
            </div>
          </div>
        ) : (
          <button className="btn btn-ghost danger-text" onClick={() => setConfirm(true)}>
            <Trash2 size={18} /> Supprimer ce ticket
          </button>
        ))}
    </Sheet>
  );
}
