import { useMemo, useRef, useState } from 'react';
import { CalendarClock, Plus, Star, Trash2, X } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Field, Segmented, Toggle } from '../../components/Form';
import { Attachments } from '../../components/Attachments';
import { deleteFilesIfUnused } from '../../core/files';
import { newId } from '../../core/db';
import { today } from '../../core/dates';
import type { Priority, Task, TaskStatus } from '../../core/types';
import { MAX_FOCUS, saveTask } from './logic';
import { CheckCircle } from './TaskItem';
import { RecurrenceField } from './RecurrenceField';
import { CategoryPicker } from './CategoryPicker';
import { PostponeSheet } from './PostponeSheet';
import { useTaskActions } from './useTaskActions';
import { db } from '../../core/db';
import { useToast } from '../../components/Toast';
import { isActive, logProject, useProjectList } from '../projets/logic';

const DUREES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];
const PRIOS: { id: Priority; label: string }[] = [
  { id: 'basse', label: 'Basse' },
  { id: 'normale', label: 'Normale' },
  { id: 'haute', label: 'Importante' },
];
const STATUTS: { id: TaskStatus; label: string }[] = [
  { id: 'a_faire', label: 'À faire' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'en_attente', label: 'En attente' },
  { id: 'fait', label: 'Fait' },
];

/** Création ou modification complète d'une tâche. */
export function TaskSheet({
  task, isNew, onClose, onSaved,
}: { task: Task; isNew?: boolean; onClose: () => void; onSaved?: (t: Task) => void }) {
  const [draft, setDraft] = useState<Task>(() => structuredClone(task));
  const [newSub, setNewSub] = useState('');
  const [postpone, setPostpone] = useState(false);
  const initialFiles = useRef(task.fileIds ?? []);
  const actions = useTaskActions();
  const toast = useToast();
  const projects = useProjectList().filter((p) => isActive(p.status) || p.id === task.projectId);
  const set = (patch: Partial<Task>) => setDraft((d) => ({ ...d, ...patch }));
  const t0 = today();
  const isFocus = draft.focusDate === t0;
  const canSave = draft.title.trim().length > 0;
  const extraDuree = useMemo(
    () => (draft.estimatedMin && !DUREES.includes(draft.estimatedMin) ? [draft.estimatedMin] : []),
    [draft.estimatedMin],
  );

  async function cancel() {
    const added = (draft.fileIds ?? []).filter((f) => !initialFiles.current.includes(f));
    await deleteFilesIfUnused(added);
    onClose();
  }

  async function save() {
    if (!canSave) return;
    let final: Task = { ...draft, title: draft.title.trim() };
    if (final.status === 'fait' && !final.doneAt) final.doneAt = new Date().toISOString();
    if (final.status !== 'fait') final.doneAt = null;
    if (final.focusDate === t0 && task.focusDate !== t0) {
      const n = await db.tasks.where('focusDate').equals(t0).filter((x) => x.id !== final.id).count();
      if (n >= MAX_FOCUS) {
        toast('Tu as déjà 3 priorités aujourd’hui : celle-ci reste une tâche normale.');
        final = { ...final, focusDate: null };
      } else final.focusOrder = n;
    }
    await saveTask(final);
    if (final.projectId && (isNew || final.projectId !== task.projectId)) await logProject(final.projectId, `Nouvelle tâche : ${final.title}`);
    const removed = initialFiles.current.filter((f) => !(final.fileIds ?? []).includes(f));
    await deleteFilesIfUnused(removed);
    onSaved?.(final);
    onClose();
  }

  if (postpone) return <PostponeSheet task={task} onClose={onClose} />;

  return (
    <Sheet
      title={isNew ? 'Nouvelle tâche' : 'Tâche'}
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
      <div className="row-inline">
        <CheckCircle
          done={draft.status === 'fait'}
          onClick={() => set({ status: draft.status === 'fait' ? 'a_faire' : 'fait' })}
          label="Faite"
        />
        <input
          className="input input-title"
          placeholder="Que veux-tu faire ?"
          value={draft.title}
          autoFocus={isNew}
          onChange={(e) => set({ title: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </div>

      <Field label="Notes">
        <textarea className="input" rows={2} value={draft.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>

      <div className="grid-2">
        <Field label="Date prévue">
          <input type="date" className="input" value={draft.date ?? ''} onChange={(e) => set({ date: e.target.value || null })} />
        </Field>
        <Field label="Échéance (facultatif)">
          <input type="date" className="input" value={draft.dueDate ?? ''} onChange={(e) => set({ dueDate: e.target.value || null })} />
        </Field>
      </div>

      {!isNew && draft.status !== 'fait' && (
        <button className="btn btn-soft btn-small" onClick={() => setPostpone(true)} style={{ marginBottom: 12 }}>
          <CalendarClock size={16} /> Reporter
        </button>
      )}

      <Toggle
        checked={isFocus}
        onChange={(v) => set({ focusDate: v ? t0 : null, date: v ? t0 : draft.date })}
        label={
          <span className="row-inline" style={{ gap: 6 }}>
            <Star size={16} color="var(--primary)" /> Une de mes 3 priorités du jour
          </span>
        }
      />

      <Field label="Priorité">
        <Segmented label="Priorité" value={draft.priority} options={PRIOS} onChange={(v) => set({ priority: v })} />
      </Field>

      <Field label="Catégorie">
        <CategoryPicker value={draft.categoryId} onChange={(id) => set({ categoryId: id })} />
      </Field>

      <Field label="Projet">
        <select className="input" value={draft.projectId ?? ''} onChange={(e) => set({ projectId: e.target.value || null })}>
          <option value="">Aucun projet</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid-2">
        <Field label="Durée estimée">
          <select
            className="input"
            value={draft.estimatedMin ?? ''}
            onChange={(e) => set({ estimatedMin: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">—</option>
            {[...DUREES, ...extraDuree].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} h`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="À revoir le">
          <input type="date" className="input" value={draft.reviewDate ?? ''} onChange={(e) => set({ reviewDate: e.target.value || null })} />
        </Field>
      </div>

      <Field label="Statut">
        <Segmented label="Statut" value={draft.status} options={STATUTS} onChange={(v) => set({ status: v })} />
      </Field>

      <RecurrenceField value={draft.recurrence} anchor={draft.date} onChange={(r) => set({ recurrence: r, date: r && !draft.date ? t0 : draft.date })} />

      <div className="field">
        <span className="field-label">Sous-tâches</span>
        <div className="subtasks">
          {draft.subtasks.map((s, i) => (
            <div key={s.id} className="row-inline">
              <CheckCircle
                done={s.done}
                label="Sous-tâche faite"
                onClick={() => set({ subtasks: draft.subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}
              />
              <input
                className="input input-plain"
                value={s.title}
                onChange={(e) => set({ subtasks: draft.subtasks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
              />
              <button className="icon-btn" aria-label="Retirer" onClick={() => set({ subtasks: draft.subtasks.filter((_, j) => j !== i) })}>
                <X size={16} />
              </button>
            </div>
          ))}
          <form
            className="row-inline"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSub.trim()) return;
              set({ subtasks: [...draft.subtasks, { id: newId(), title: newSub.trim(), done: false }] });
              setNewSub('');
            }}
          >
            <span className="check ghost">
              <Plus size={14} />
            </span>
            <input className="input input-plain" placeholder="Ajouter une étape" value={newSub} onChange={(e) => setNewSub(e.target.value)} />
          </form>
        </div>
      </div>

      <div className="field">
        <span className="field-label">Pièces jointes</span>
        <Attachments ids={draft.fileIds ?? []} onChange={(ids) => set({ fileIds: ids })} />
      </div>

      {!isNew && (
        <button
          className="btn btn-ghost btn-block danger-text"
          onClick={async () => {
            await actions.remove(task);
            onClose();
          }}
        >
          <Trash2 size={16} /> Supprimer la tâche
        </button>
      )}
    </Sheet>
  );
}
