import { useRef, useState } from 'react';
import { BadgeCheck, Trash2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Field, Toggle } from '../../components/Form';
import { Attachments } from '../../components/Attachments';
import { useToast } from '../../components/Toast';
import { db } from '../../core/db';
import { deleteFilesIfUnused } from '../../core/files';
import type { Project, ProjectEntry } from '../../core/types';
import { logProject, saveEntry } from './logic';

/** Une fiche libre : personnage, lieu, script, idée de livre… */
export function EntrySheet({ entry, project, isNew, onClose }: { entry: ProjectEntry; project: Project; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState<ProjectEntry>(() => structuredClone(entry));
  const initial = useRef(entry.fileIds);
  const toast = useToast();
  const set = (p: Partial<ProjectEntry>) => setD((x) => ({ ...x, ...p }));
  const canSave = d.title.trim() || d.content.trim() || d.fileIds.length;

  async function cancel() {
    await deleteFilesIfUnused(d.fileIds.filter((f) => !initial.current.includes(f)));
    onClose();
  }
  async function save() {
    if (!canSave) return;
    await saveEntry({ ...d, title: d.title.trim() }, !!isNew);
    await deleteFilesIfUnused(initial.current.filter((f) => !d.fileIds.includes(f)));
    onClose();
  }
  async function remove() {
    const snap = structuredClone(entry);
    await db.projectEntries.delete(entry.id);
    await logProject(entry.projectId, `Fiche supprimée : ${entry.title || 'sans titre'}`);
    toast('Fiche supprimée', { label: 'Annuler', run: () => db.projectEntries.put(snap).then(() => {}) });
    onClose();
  }

  return (
    <Sheet
      title={isNew ? 'Nouvelle fiche' : 'Fiche'}
      onClose={cancel}
      footer={
        <>
          <button className="btn btn-ghost" onClick={cancel}>
            Annuler
          </button>
          <button className="btn" onClick={save} disabled={!canSave}>
            Enregistrer
          </button>
        </>
      }
    >
      <input className="input input-title" placeholder="Titre" value={d.title} autoFocus={isNew} onChange={(e) => set({ title: e.target.value })} />
      <Field label="Section">
        <select className="input" value={d.sectionId} onChange={(e) => set({ sectionId: e.target.value })}>
          {project.sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Contenu">
        <textarea className="input input-long" rows={10} value={d.content} onChange={(e) => set({ content: e.target.value })} />
      </Field>
      <Toggle
        checked={d.validated}
        onChange={(v) => set({ validated: v })}
        label={
          <span className="row-inline" style={{ gap: 6 }}>
            <BadgeCheck size={17} color="var(--primary)" /> Élément validé, à conserver
          </span>
        }
      />
      <div className="field">
        <span className="field-label">Images et fichiers</span>
        <Attachments ids={d.fileIds} onChange={(ids) => set({ fileIds: ids })} />
      </div>
      {!isNew && (
        <button className="btn btn-ghost btn-block danger-text" onClick={remove}>
          <Trash2 size={16} /> Supprimer la fiche
        </button>
      )}
    </Sheet>
  );
}
