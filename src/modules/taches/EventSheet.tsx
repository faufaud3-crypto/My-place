import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Field, Toggle } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { db, nowIso } from '../../core/db';
import type { CalEvent } from '../../core/types';
import { RecurrenceField } from './RecurrenceField';
import { CategoryPicker } from './CategoryPicker';

/** Création ou modification d'un rendez-vous / événement. */
export function EventSheet({ event, isNew, onClose }: { event: CalEvent; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState<CalEvent>(() => structuredClone(event));
  const toast = useToast();
  const set = (p: Partial<CalEvent>) => setD((x) => ({ ...x, ...p }));
  const timeError = !d.allDay && d.start && d.end && d.end < d.start;
  const canSave = d.title.trim() && d.date && !timeError;

  async function save() {
    if (!canSave) return;
    await db.events.put({ ...d, title: d.title.trim(), updatedAt: nowIso() });
    onClose();
  }
  async function remove() {
    const snap = structuredClone(event);
    await db.events.delete(event.id);
    toast('Rendez-vous supprimé', { label: 'Annuler', run: () => db.events.put(snap).then(() => {}) });
    onClose();
  }

  return (
    <Sheet
      title={isNew ? 'Nouveau rendez-vous' : 'Rendez-vous'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn" onClick={save} disabled={!canSave}>
            Enregistrer
          </button>
        </>
      }
    >
      <input
        className="input input-title"
        placeholder="Titre (ex. dentiste, anniversaire…)"
        value={d.title}
        autoFocus={isNew}
        onChange={(e) => set({ title: e.target.value })}
      />
      <Field label="Date">
        <input type="date" className="input" value={d.date} onChange={(e) => set({ date: e.target.value })} />
      </Field>
      <Toggle checked={d.allDay} onChange={(v) => set({ allDay: v })} label="Toute la journée" />
      {!d.allDay && (
        <div className="grid-2">
          <Field label="Début">
            <input type="time" className="input" value={d.start ?? ''} onChange={(e) => set({ start: e.target.value })} />
          </Field>
          <Field label="Fin">
            <input type="time" className="input" value={d.end ?? ''} onChange={(e) => set({ end: e.target.value })} />
          </Field>
        </div>
      )}
      {timeError && <p className="error">L’heure de fin est avant l’heure de début.</p>}
      <Field label="Lieu">
        <input className="input" value={d.location ?? ''} onChange={(e) => set({ location: e.target.value })} />
      </Field>
      <Field label="Catégorie">
        <CategoryPicker value={d.categoryId} onChange={(id) => set({ categoryId: id })} />
      </Field>
      <RecurrenceField value={d.recurrence} anchor={d.date} onChange={(r) => set({ recurrence: r })} />
      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost btn-block danger-text" onClick={remove}>
          <Trash2 size={16} /> Supprimer le rendez-vous
        </button>
      )}
    </Sheet>
  );
}
