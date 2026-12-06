import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { addToShopping, clearDoneShopping, removeShopping, setShoppingDone, useShopping } from './logic';

/** Liste de courses simple (magasins et prix arriveront avec « Repas & Courses »). */
export function ShoppingSheet({ onClose }: { onClose: () => void }) {
  const items = useShopping() ?? [];
  const [name, setName] = useState('');
  const toast = useToast();
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);

  async function check(id: string, value: boolean) {
    const item = items.find((i) => i.id === id)!;
    await setShoppingDone(item, value);
    if (value && item.productId) {
      const p = await db.products.get(item.productId);
      if (p)
        toast(`Acheté ✓ « ${p.name} » est de nouveau plein ?`, {
          label: 'Remettre à 100 %',
          run: () => void db.products.update(p.id, { level: 100, updatedAt: nowIso() }),
        });
    }
  }

  return (
    <Sheet title="Liste de courses" onClose={onClose}>
      <form
        className="quick-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await addToShopping(name);
          if (!ok && name.trim()) toast('Déjà sur la liste');
          setName('');
        }}
      >
        <Plus size={20} />
        <input className="input input-plain grow" placeholder="Ajouter un article…" value={name} onChange={(e) => setName(e.target.value)} />
      </form>
      {items.length === 0 && <p className="empty">Ta liste est vide 🌿</p>}
      {open.length > 0 && (
        <div className="list">
          {open.map((i) => (
            <div key={i.id} className="task">
              <CheckCircle done={false} label="Acheté" onClick={() => check(i.id, true)} />
              <div className="grow">
                <div className="task-title">
                  {i.name}
                  {i.quantity ? <span className="hint"> × {i.quantity}</span> : null}
                </div>
                {i.source === 'menage' && <div className="task-meta"><span>Produit ménager</span></div>}
              </div>
              <button className="icon-btn" aria-label="Retirer" onClick={() => removeShopping(i)}>
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
      )}
      {done.length > 0 && (
        <>
          <div className="row-inline" style={{ margin: '16px 4px 8px' }}>
            <span className="field-label grow" style={{ margin: 0 }}>Dans le panier ({done.length})</span>
            <button
              className="link-btn"
              onClick={async () => {
                const removed = await clearDoneShopping();
                toast('Articles achetés retirés', { label: 'Annuler', run: () => void db.shopping.bulkPut(removed) });
              }}
            >
              Vider
            </button>
          </div>
          <div className="list">
            {done.map((i) => (
              <div key={i.id} className="task is-done">
                <CheckCircle done label="Pas encore acheté" onClick={() => setShoppingDone(i, false)} />
                <div className="grow task-title">{i.name}</div>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="hint small" style={{ marginTop: 14 }}>Les magasins, les prix et les totaux arriveront avec le module Repas & Courses.</p>
    </Sheet>
  );
}
