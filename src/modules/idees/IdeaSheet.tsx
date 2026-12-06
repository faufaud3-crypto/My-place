import { useState } from 'react';
import { Archive, FolderHeart, Inbox, ListPlus, Trash2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Attachments } from '../../components/Attachments';
import { useToast } from '../../components/Toast';
import { db } from '../../core/db';
import { deleteFilesIfUnused } from '../../core/files';
import { today } from '../../core/dates';
import type { Idea } from '../../core/types';
import { TaskSheet } from '../taches/TaskSheet';
import { blankTask } from '../taches/logic';
import { ideaTitle, saveIdea } from './logic';

/** Détail d'une idée : modifier, transformer en tâche, classer, supprimer. */
export function IdeaSheet({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const [d, setD] = useState<Idea>(() => structuredClone(idea));
  const [toTask, setToTask] = useState(false);
  const toast = useToast();

  async function persist(patch: Partial<Idea> = {}) {
    const final = { ...d, ...patch };
    await saveIdea(final);
    const removed = idea.fileIds.filter((f) => !final.fileIds.includes(f));
    await deleteFilesIfUnused(removed);
  }

  if (toTask) {
    const lines = d.text.split('\n');
    return (
      <TaskSheet
        isNew
        task={blankTask({ title: ideaTitle(d), notes: lines.slice(1).join('\n').trim() || undefined, fileIds: d.fileIds, ideaId: d.id, date: today() })}
        onClose={onClose}
        onSaved={async (t) => {
          await saveIdea({ ...d, status: 'classee', taskId: t.id });
          toast('L’idée est devenue une tâche ✨');
        }}
      />
    );
  }

  return (
    <Sheet
      title="Idée"
      onClose={async () => {
        await persist();
        onClose();
      }}
    >
      <textarea className="input" rows={4} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} />
      <div style={{ margin: '12px 0' }}>
        <Attachments ids={d.fileIds} onChange={(ids) => setD({ ...d, fileIds: ids })} />
      </div>
      <div className="list">
        <button className="list-item" onClick={() => setToTask(true)}>
          <span className="list-icon">
            <ListPlus size={20} />
          </span>
          <span className="grow">
            Transformer en tâche
            {d.taskId && <div className="hint">Déjà transformée une fois</div>}
          </span>
        </button>
        <div className="list-item is-disabled">
          <span className="list-icon alt">
            <FolderHeart size={20} />
          </span>
          <span className="grow">
            Transformer en projet ou l’associer à un projet
            <div className="hint">Arrive avec les projets (étape 2)</div>
          </span>
        </div>
        <button
          className="list-item"
          onClick={async () => {
            const status = d.status === 'inbox' ? 'classee' : 'inbox';
            await persist({ status });
            toast(status === 'classee' ? 'Idée classée' : 'Idée remise dans la boîte');
            onClose();
          }}
        >
          <span className="list-icon">{d.status === 'inbox' ? <Archive size={20} /> : <Inbox size={20} />}</span>
          <span className="grow">{d.status === 'inbox' ? 'Classer (sortir de la boîte de réception)' : 'Remettre dans la boîte de réception'}</span>
        </button>
        <button
          className="list-item danger-text"
          onClick={async () => {
            const snap = structuredClone(idea);
            await db.ideas.delete(idea.id);
            toast('Idée supprimée', { label: 'Annuler', run: () => db.ideas.put(snap).then(() => {}) });
            onClose();
          }}
        >
          <span className="list-icon" style={{ color: 'var(--danger)' }}>
            <Trash2 size={20} />
          </span>
          <span className="grow">Supprimer</span>
        </button>
      </div>
      <button
        className="btn btn-block"
        style={{ marginTop: 16 }}
        onClick={async () => {
          await persist();
          onClose();
        }}
      >
        Enregistrer
      </button>
    </Sheet>
  );
}
