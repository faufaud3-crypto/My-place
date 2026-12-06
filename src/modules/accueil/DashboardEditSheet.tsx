import { ArrowDown, ArrowUp } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Toggle } from '../../components/Form';
import { resolveLayout, updateDashboard, type DashboardLayout } from '../../core/dashboard';
import type { WidgetDef } from '../../core/modules';

/** Ajouter, masquer, déplacer les widgets et choisir ce qu'ils affichent. */
export function DashboardEditSheet({ all, layout, onClose }: { all: WidgetDef[]; layout: DashboardLayout; onClose: () => void }) {
  const { ordered, isVisible, options } = resolveLayout(all, layout);
  const ids = ordered.map((w) => w.id);
  const hidden = ordered.filter((w) => !isVisible(w)).map((w) => w.id);

  const move = (i: number, dir: -1 | 1) => {
    const next = [...ids];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    updateDashboard({ order: next, hidden });
  };
  const setVisible = (id: string, v: boolean) =>
    updateDashboard({ order: ids, hidden: v ? hidden.filter((x) => x !== id) : [...hidden, id] });
  const setOption = (w: WidgetDef, opt: string, v: boolean) =>
    updateDashboard({ order: ids, hidden, options: { ...layout.options, [w.id]: { ...options(w), [opt]: v } } });

  return (
    <Sheet title="Personnaliser l’accueil" onClose={onClose}>
      <Toggle
        checked={layout.simplified}
        onChange={(v) => updateDashboard({ simplified: v })}
        label={
          <>
            <strong>Journée simplifiée</strong>
            <div className="hint">Seulement l’essentiel : priorités, rendez-vous, tâches importantes.</div>
          </>
        }
      />
      <h3 className="section-title">Widgets</h3>
      <div className="list">
        {ordered.map((w, i) => {
          const vis = isVisible(w);
          return (
            <div key={w.id} className={`widget-edit ${vis ? '' : 'is-off'}`}>
              <div className="row-inline">
                <div className="grow">
                  <strong>{w.title}</strong>
                  <div className="hint">{w.description}</div>
                </div>
                <button className="icon-btn" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp size={17} />
                </button>
                <button className="icon-btn" aria-label="Descendre" disabled={i === ordered.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown size={17} />
                </button>
                <input
                  type="checkbox"
                  className="switch"
                  aria-label={`Afficher ${w.title}`}
                  checked={vis}
                  onChange={(e) => setVisible(w.id, e.target.checked)}
                />
              </div>
              {vis &&
                w.options?.map((o) => (
                  <label key={o.id} className="widget-opt">
                    <input type="checkbox" checked={options(w)[o.id]} onChange={(e) => setOption(w, o.id, e.target.checked)} />
                    {o.label}
                  </label>
                ))}
            </div>
          );
        })}
      </div>
      <p className="muted small">D’autres widgets (budget, ménage, projets…) apparaîtront ici au fil des étapes.</p>
      <button className="btn btn-block" onClick={onClose}>
        Terminé
      </button>
    </Sheet>
  );
}
