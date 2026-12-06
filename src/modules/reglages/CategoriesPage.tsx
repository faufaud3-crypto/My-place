import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { db, newId } from '../../core/db';
import { useCategories } from '../taches/logic';
import { BackLink } from '../../components/BackLink';
import { Sheet } from '../../components/Sheet';
import type { Category } from '../../core/types';

const COLORS = ['#D183A9', '#8E4A79', '#5468B8', '#758AD1', '#A3683E', '#C0350F', '#F3904B', '#707318', '#044529', '#781727', '#B89DBB', '#F10393'];

/** Catégories personnalisables (Pro, Perso…). */
export default function CategoriesPage() {
  const cats = useCategories();
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<Category | null>(null);

  async function move(i: number, dir: -1 | 1) {
    const a = cats[i];
    const b = cats[i + dir];
    if (!a || !b) return;
    await db.categories.bulkPut([
      { ...a, order: b.order },
      { ...b, order: a.order },
    ]);
  }
  async function remove(c: Category) {
    await db.transaction('rw', db.categories, db.tasks, db.events, async () => {
      await db.tasks.where('categoryId').equals(c.id).modify({ categoryId: null });
      await db.events.where('categoryId').equals(c.id).modify({ categoryId: null });
      await db.categories.delete(c.id);
    });
    setConfirm(null);
  }

  return (
    <>
      <BackLink to="/reglages" label="Réglages" />
      <h1 className="page-title">Catégories</h1>
      <p className="page-subtitle">Renomme, recolore, réordonne : tout s’adapte à toi.</p>
      <div className="list">
        {cats.map((c, i) => (
          <div key={c.id} className="list-item cat-row">
            <label className="color-dot" style={{ background: c.color }}>
              <select
                aria-label="Couleur"
                value={c.color}
                onChange={(e) => db.categories.update(c.id, { color: e.target.value })}
              >
                {[...new Set([c.color, ...COLORS])].map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </label>
            <input
              className="input input-plain grow"
              defaultValue={c.name}
              onBlur={(e) => e.target.value.trim() && db.categories.update(c.id, { name: e.target.value.trim() })}
            />
            <button className="icon-btn" aria-label="Monter" onClick={() => move(i, -1)} disabled={i === 0}>
              <ArrowUp size={17} />
            </button>
            <button className="icon-btn" aria-label="Descendre" onClick={() => move(i, 1)} disabled={i === cats.length - 1}>
              <ArrowDown size={17} />
            </button>
            <button className="icon-btn" aria-label="Supprimer" onClick={() => setConfirm(c)}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        <form
          className="list-item"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await db.categories.add({
              id: newId(),
              name: name.trim(),
              color: COLORS[cats.length % COLORS.length],
              order: (cats.at(-1)?.order ?? -1) + 1,
            });
            setName('');
          }}
        >
          <Plus size={20} color="var(--primary)" />
          <input className="input input-plain grow" placeholder="Nouvelle catégorie" value={name} onChange={(e) => setName(e.target.value)} />
          {name.trim() && (
            <button className="btn btn-small" type="submit">
              Ajouter
            </button>
          )}
        </form>
      </div>
      {confirm && (
        <Sheet title={`Supprimer « ${confirm.name} » ?`} onClose={() => setConfirm(null)}>
          <p className="muted" style={{ marginTop: 0 }}>
            Les tâches et rendez-vous de cette catégorie sont conservés, simplement sans catégorie.
          </p>
          <button className="btn btn-danger btn-block" onClick={() => remove(confirm)}>
            Supprimer la catégorie
          </button>
        </Sheet>
      )}
    </>
  );
}
