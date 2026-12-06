import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Repeat, Trash2, X } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import type { SpExercise, SpProgram, SpWorkout, SpWorkoutItem } from '../../core/types';
import { Chip, Field, Toggle } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { Stepper } from '../repas/PlanningTab';
import { ExercisePicker, ExerciseThumb } from './ExerciseSheet';
import {
  PROGRAM_COLORS, WEEKDAYS, WEEKDAY_NAMES, blankItem, deleteWorkout, equipText, equipmentOf, minutesLabel, parseNumber, useExercises, useSportPrefs, useWorkouts, workoutSeconds,
} from './logic';

const EMOJIS = ['💪', '🏡', '🍑', '🔥', '🧘‍♀️', '🏃‍♀️', '⚡', '🌸', '🌿', '⭐', '🦵', '🤸‍♀️'];
const RESTS = [30, 45, 60, 90, 120];

/** Petit champ numérique qui garde le texte tapé (« 12, » pendant la saisie). */
export function NumInput({ value, onChange, label, placeholder, className = 'input input-num' }: { value: number | null | undefined; onChange: (v: number | null) => void; label: string; placeholder?: string; className?: string }) {
  const [text, setText] = useState(value != null ? String(value).replace('.', ',') : '');
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    const parsed = parseNumber(text);
    if (parsed !== (value ?? null)) setText(value != null ? String(value).replace('.', ',') : '');
  }
  return (
    <input
      className={className}
      inputMode="decimal"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseNumber(e.target.value);
        setLast(v);
        onChange(v);
      }}
    />
  );
}

export function WorkoutSheet({ workout, isNew, onClose }: { workout: SpWorkout; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(workout);
  const [picking, setPicking] = useState<{ replace?: string } | null>(null);
  const exercises = useExercises() ?? [];
  const prefs = useSportPrefs();
  const toast = useToast();
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const set = (p: Partial<SpWorkout>) => setD((x) => ({ ...x, ...p }));
  const setItem = (id: string, p: Partial<SpWorkoutItem>) => set({ items: d.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const move = (idx: number, dir: -1 | 1) => {
    const items = [...d.items];
    const [it] = items.splice(idx, 1);
    items.splice(idx + dir, 0, it);
    set({ items });
  };

  function pick(ex: SpExercise) {
    if (picking?.replace) {
      setItem(picking.replace, { exerciseId: ex.id, weight: null, reps: ex.mode === 'reps' ? 12 : null, duration: ex.mode === 'time' ? 30 : null });
    } else set({ items: [...d.items, blankItem(ex, prefs.restDefault)] });
    setPicking(null);
  }
  async function save() {
    await db.spWorkouts.put({ ...d, name: d.name.trim(), updatedAt: nowIso() });
    onClose();
  }
  async function remove() {
    const undo = await deleteWorkout(workout);
    toast('Séance supprimée', { label: 'Annuler', run: () => void undo() });
    onClose();
  }

  if (picking) return <ExercisePicker title={picking.replace ? 'Remplacer par…' : 'Ajouter un exercice'} onPick={pick} onClose={() => setPicking(null)} exclude={d.items.map((i) => i.exerciseId)} />;

  const equip = equipmentOf(d.items, exercises);
  return (
    <Sheet
      title={isNew ? 'Nouvelle séance' : 'Modifier la séance'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Fessiers & jambes" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      <div className="chips chips-scroll" style={{ marginBottom: 10 }}>
        {EMOJIS.map((e) => <button key={e} type="button" className={`emoji-choice ${d.emoji === e ? 'on' : ''}`} onClick={() => set({ emoji: e })} aria-label={`Icône ${e}`}>{e}</button>)}
      </div>
      <p className="sp-estimate">
        <strong>{minutesLabel(workoutSeconds(d.items, exercises))}</strong> · {d.items.length} exercice{d.items.length > 1 ? 's' : ''} · {equipText(equip)}
      </p>

      {d.items.map((it, idx) => {
        const ex = byId.get(it.exerciseId);
        const mode = ex?.mode ?? 'reps';
        return (
          <div key={it.id} className="card card-soft sp-item">
            <div className="row-inline" style={{ gap: 8 }}>
              <ExerciseThumb ex={ex} />
              <strong className="grow">{ex?.name ?? 'Exercice supprimé'}</strong>
              <button className="icon-btn" aria-label="Monter" disabled={idx === 0} onClick={() => move(idx, -1)}><ArrowUp size={16} /></button>
              <button className="icon-btn" aria-label="Descendre" disabled={idx === d.items.length - 1} onClick={() => move(idx, 1)}><ArrowDown size={16} /></button>
              <button className="icon-btn" aria-label={`Retirer ${ex?.name ?? ''}`} onClick={() => set({ items: d.items.filter((x) => x.id !== it.id) })}><X size={16} /></button>
            </div>
            <div className="sp-item-grid">
              <label>
                <span>Séries</span>
                <Stepper value={it.sets} min={1} max={10} onChange={(sets) => setItem(it.id, { sets })} />
              </label>
              {mode === 'reps' ? (
                <label>
                  <span>Répétitions</span>
                  <NumInput label="Répétitions" value={it.reps} onChange={(reps) => setItem(it.id, { reps: reps == null ? null : Math.round(reps) })} />
                </label>
              ) : (
                <label>
                  <span>Durée (s)</span>
                  <NumInput label="Durée en secondes" placeholder="30" value={it.duration} onChange={(duration) => setItem(it.id, { duration: duration == null ? null : Math.round(duration) })} />
                </label>
              )}
              <label>
                <span>Charge (kg)</span>
                <NumInput label="Charge en kg" placeholder="—" value={it.weight} onChange={(weight) => setItem(it.id, { weight })} />
              </label>
            </div>
            <div className="chips" style={{ marginTop: 8 }}>
              <span className="hint small" style={{ alignSelf: 'center' }}>Repos</span>
              {RESTS.map((r) => <Chip key={r} active={it.rest === r} onClick={() => setItem(it.id, { rest: r })}>{r < 60 ? `${r} s` : r % 60 ? `${Math.floor(r / 60)} min ${r % 60}` : `${r / 60} min`}</Chip>)}
            </div>
            <div className="row-inline" style={{ gap: 8, marginTop: 6 }}>
              <input className="input input-plain grow small" placeholder="Note (ex. tempo lent)" value={it.note ?? ''} onChange={(e) => setItem(it.id, { note: e.target.value })} />
              <button className="link-btn" onClick={() => setPicking({ replace: it.id })}><Repeat size={14} style={{ verticalAlign: -2 }} /> Remplacer</button>
            </div>
          </div>
        );
      })}
      <button className="btn btn-soft btn-block" onClick={() => setPicking({})}>
        <Plus size={18} /> Ajouter un exercice
      </button>
      <Field label="Note">
        <textarea className="input" rows={2} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer la séance
        </button>
      )}
    </Sheet>
  );
}

/* ---------------- Programme ---------------- */

export function ProgramSheet({ program, isNew, onClose }: { program: SpProgram; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(program);
  const workouts = useWorkouts() ?? [];
  const toast = useToast();
  const set = (p: Partial<SpProgram>) => setD((x) => ({ ...x, ...p }));
  const toggleW = (id: string) => set({ workoutIds: d.workoutIds.includes(id) ? d.workoutIds.filter((x) => x !== id) : [...d.workoutIds, id] });
  async function save() {
    await db.spPrograms.put({ ...d, name: d.name.trim(), days: [...d.days].sort(), updatedAt: nowIso() });
    onClose();
  }
  async function remove() {
    await db.spPrograms.delete(program.id);
    toast('Programme supprimé (les séances restent)', { label: 'Annuler', run: () => void db.spPrograms.put(program) });
    onClose();
  }
  const days = [...d.days].sort();
  return (
    <Sheet
      title={isNew ? 'Nouveau programme' : 'Modifier le programme'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim()}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Remise en forme" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      <Field label="Couleur">
        <div className="swatches">
          {PROGRAM_COLORS.map((c) => <button key={c} type="button" className={`swatch ${d.color === c ? 'on' : ''}`} style={{ background: c }} aria-label={`Couleur ${c}`} onClick={() => set({ color: c })} />)}
        </div>
      </Field>
      <Field label="Mes jours d’entraînement">
        <div className="sp-days">
          {WEEKDAYS.map((l, i) => (
            <button key={i} type="button" className={d.days.includes(i + 1) ? 'on' : ''} aria-pressed={d.days.includes(i + 1)} aria-label={WEEKDAY_NAMES[i]} onClick={() => set({ days: d.days.includes(i + 1) ? d.days.filter((x) => x !== i + 1) : [...d.days, i + 1] })}>
              {l}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Séances, dans l’ordre" hint="Les séances s’enchaînent à tour de rôle sur tes jours d’entraînement.">
        {workouts.length === 0 && <p className="hint small">Crée d’abord une séance.</p>}
        <div className="list">
          {workouts.map((w) => {
            const pos = d.workoutIds.indexOf(w.id);
            return (
              <button key={w.id} type="button" className="list-item" onClick={() => toggleW(w.id)} aria-pressed={pos >= 0}>
                <span className={`sp-order ${pos >= 0 ? 'on' : ''}`}>{pos >= 0 ? pos + 1 : ''}</span>
                <span className="grow">{w.emoji} {w.name}</span>
              </button>
            );
          })}
        </div>
      </Field>
      {days.length > 0 && d.workoutIds.length > 0 && (
        <p className="hint small">
          {days.map((x, i) => `${WEEKDAY_NAMES[x - 1]} : ${workouts.find((w) => w.id === d.workoutIds[i % d.workoutIds.length])?.name ?? ''}`).join(' · ')}
          {d.workoutIds.length > 1 && days.length % d.workoutIds.length !== 0 ? ' (puis la rotation continue la semaine suivante)' : ''}
        </p>
      )}
      <Toggle checked={d.active} onChange={(active) => set({ active })} label="Programme actif (affiché sur l’accueil)" />
      <Field label="Note">
        <textarea className="input" rows={2} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer le programme
        </button>
      )}
    </Sheet>
  );
}
