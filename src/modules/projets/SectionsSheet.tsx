import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { db } from '../../core/db';
import type { Project } from '../../core/types';
import { saveProject, section } from './logic';

/** Ajouter, renommer, réordonner, supprimer les sections d'un projet. */
export function SectionsSheet({ project, onClose }: { project: Project; onClose: () => void }) {
  const [sections, setSections] = useState(project.sections);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const counts = new Map<string, number>();

  async function save() {
    const clean = sections.map((s) => ({ ...s, name: s.name.trim() || 'Sans nom' }));
    const removed = project.sections.filter((s) => !clean.some((c) => c.id === s.id));
    for (const r of removed) {
      const n = await db.projectEntries.where('sectionId').equals(r.id).count();
      counts.set(r.id, n);
    }
    const blocked = removed.filter((r) => (counts.get(r.id) ?? 0) > 0);
    if (blocked.length) {
      setError(`« ${blocked[0].name} » contient encore des fiches. Déplace-les ou supprime-les d’abord.`);
      return;
    }
    if (!clean.length) {
      setError('Garde au moins une section.');
      return;
    }
    await saveProject({ ...project, sections: clean }, project);
    onClose();
  }
  const move = (i: number, dir: -1 | 1) => {
    const next = [...sections];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    setSections(next);
  };

  return (
    <Sheet
      title="Sections"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn" onClick={save}>
            Enregistrer
          </button>
        </>
      }
    >
      <div className="list">
        {sections.map((s, i) => (
          <div key={s.id} className="list-item">
            <input
              className="input input-plain grow"
              value={s.name}
              onChange={(e) => setSections(sections.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)))}
            />
            <button className="icon-btn" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp size={17} />
            </button>
            <button className="icon-btn" aria-label="Descendre" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown size={17} />
            </button>
            <button className="icon-btn" aria-label="Supprimer" onClick={() => setSections(sections.filter((x) => x.id !== s.id))}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        <form
          className="list-item"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            setSections([...sections, section(name.trim())]);
            setName('');
          }}
        >
          <Plus size={20} color="var(--primary)" />
          <input className="input input-plain grow" placeholder="Nouvelle section" value={name} onChange={(e) => setName(e.target.value)} />
        </form>
      </div>
      {error && <p className="error">{error}</p>}
    </Sheet>
  );
}
