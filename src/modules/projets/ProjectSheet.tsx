import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Field, Segmented } from '../../components/Form';
import { saveFile } from '../../core/images';
import { deleteFilesIfUnused } from '../../core/files';
import { db } from '../../core/db';
import type { Project, ProjectStatus } from '../../core/types';
import { CategoryPicker } from '../taches/CategoryPicker';
import { CREATION_STATUSES, GRADIENTS, STATUS, saveProject } from './logic';
import { ProjectCover } from './ProjectCover';

/** Création ou modification d'un projet (nom, couverture, statut, catégorie…). */
export function ProjectSheet({
  project, isNew, onClose, onSaved,
}: { project: Project; isNew?: boolean; onClose: () => void; onSaved?: (p: Project) => void }) {
  const [d, setD] = useState<Project>(() => structuredClone(project));
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Project>) => setD((x) => ({ ...x, ...p }));
  const statuses: ProjectStatus[] = d.kind === 'publie' ? ['publie', 'archive'] : [...CREATION_STATUSES, 'archive'];

  async function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const id = await saveFile(f);
      set({ cover: { kind: 'image', value: id } });
    } finally {
      setBusy(false);
    }
  }

  async function cleanupCover(keep: Project) {
    const ids = [d.cover, project.cover].filter((c) => c.kind === 'image' && c.value !== (keep.cover.kind === 'image' ? keep.cover.value : '')).map((c) => c.value);
    const stillUsed = new Set((await db.projects.toArray()).filter((p) => p.cover.kind === 'image').map((p) => p.cover.value));
    const orphan = ids.filter((i) => !stillUsed.has(i));
    if (orphan.length) await deleteFilesIfUnused(orphan);
  }

  async function save() {
    if (!d.name.trim()) return;
    const final = { ...d, name: d.name.trim() };
    await saveProject(final, isNew ? undefined : project);
    await cleanupCover(final);
    onSaved?.(final);
    onClose();
  }
  async function cancel() {
    await cleanupCover(project);
    onClose();
  }

  return (
    <Sheet
      title={isNew ? (d.parentId ? 'Nouveau sous-projet' : 'Nouveau projet') : 'Modifier le projet'}
      onClose={cancel}
      footer={
        <>
          <button className="btn btn-ghost" onClick={cancel}>
            Annuler
          </button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>
            Enregistrer
          </button>
        </>
      }
    >
      <ProjectCover project={d} className="cover-edit" />
      <div className="cover-choices">
        {GRADIENTS.map((g) => (
          <button
            key={g}
            className={`cover-choice ${d.cover.kind === 'gradient' && d.cover.value === g ? 'on' : ''}`}
            style={{ backgroundImage: `linear-gradient(135deg, ${g.split(',')[0]}, ${g.split(',')[1]})` }}
            onClick={() => set({ cover: { kind: 'gradient', value: g } })}
            aria-label="Choisir ce dégradé"
          />
        ))}
        <button className="cover-choice cover-photo" onClick={() => input.current?.click()} disabled={busy} aria-label="Choisir une photo">
          <ImagePlus size={18} />
        </button>
        <input ref={input} type="file" accept="image/*" hidden onChange={pickImage} />
      </div>

      <input
        className="input input-title"
        placeholder="Nom du projet"
        value={d.name}
        autoFocus={isNew}
        onChange={(e) => set({ name: e.target.value })}
      />
      <Field label="Description">
        <textarea className="input" rows={3} value={d.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      {!d.parentId && (
        <Field label="Type">
          <Segmented
            label="Type"
            value={d.kind}
            options={[
              { id: 'creation', label: 'En création' },
              { id: 'publie', label: 'Produit publié' },
            ]}
            onChange={(k) => set({ kind: k, status: k === 'publie' ? 'publie' : d.status === 'publie' ? 'en_cours' : d.status })}
          />
        </Field>
      )}
      <Field label="Statut">
        <div className="chips">
          {statuses.map((s) => (
            <button key={s} className={`chip ${d.status === s ? 'on' : ''}`} onClick={() => set({ status: s })}>
              {STATUS[s].label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Catégorie">
        <CategoryPicker value={d.categoryId} onChange={(id) => set({ categoryId: id })} />
      </Field>
      <Field label="Prochaine action">
        <input className="input" placeholder="La toute prochaine petite étape" value={d.nextAction ?? ''} onChange={(e) => set({ nextAction: e.target.value })} />
      </Field>
    </Sheet>
  );
}
