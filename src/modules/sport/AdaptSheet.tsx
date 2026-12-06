import { useState } from 'react';
import { Play, Save } from 'lucide-react';
import { db } from '../../core/db';
import type { SpWorkout } from '../../core/types';
import { Chip, Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { NumInput } from './WorkoutSheet';
import { EQUIPMENT, adaptWorkout, blankWorkout, equipmentOf, itemLabel, minutesLabel, startSession, useExercises, useSportPrefs, workoutSeconds } from './logic';

const TIMES = [10, 15, 20, 30, 45, 60];

/** Adapter une séance au matériel disponible et au temps dont je dispose. */
export function AdaptSheet({ workout, programId, onClose, onStarted }: { workout: SpWorkout; programId?: string | null; onClose: () => void; onStarted: () => void }) {
  const exercises = useExercises() ?? [];
  const prefs = useSportPrefs();
  const toast = useToast();
  const needed = equipmentOf(workout.items, exercises);
  const [equipment, setEquipment] = useState<string[] | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const have = equipment ?? prefs.equipment;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const res = adaptWorkout(workout.items, exercises, { equipment: have, minutes });
  const before = workoutSeconds(workout.items, exercises);
  const summary = [minutes ? `${minutes} min` : null, needed.some((x) => !have.includes(x)) ? 'matériel adapté' : null].filter(Boolean).join(', ');

  async function start() {
    await startSession({ name: workout.name, items: res.items, workoutId: workout.id, programId, adapted: res.changes.join(' · ') || undefined });
    onStarted();
  }
  async function saveCopy() {
    await db.spWorkouts.add(blankWorkout({ name: `${workout.name} (${summary || 'adaptée'})`, emoji: workout.emoji, items: res.items.map((i) => ({ ...i, id: crypto.randomUUID() })) }));
    toast('Nouvelle séance enregistrée');
    onClose();
  }

  // Tout le matériel de la liste, celui de la séance en premier.
  const list = [...EQUIPMENT].sort((a, b) => Number(needed.includes(b.id)) - Number(needed.includes(a.id)));
  return (
    <Sheet
      title={`Adapter « ${workout.name} »`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={saveCopy} disabled={!res.items.length}><Save size={17} /> Garder</button>
          <button className="btn" onClick={start} disabled={!res.items.length}><Play size={17} /> Commencer</button>
        </>
      }
    >
      <Field label="Le temps que j’ai">
        <div className="chips">
          <Chip active={minutes == null} onClick={() => setMinutes(null)}>Tout ({minutesLabel(before).replace('≈ ', '')})</Chip>
          {TIMES.map((t) => <Chip key={t} active={minutes === t} onClick={() => setMinutes(t)}>{t} min</Chip>)}
          <span className="row-inline" style={{ gap: 4 }}>
            <NumInput label="Autre durée en minutes" placeholder="autre" value={minutes != null && !TIMES.includes(minutes) ? minutes : null} onChange={(v) => setMinutes(v && v > 0 ? Math.round(v) : null)} />
            <span className="hint small">min</span>
          </span>
        </div>
      </Field>
      <Field label="Le matériel que j’ai sous la main" hint={needed.length ? `Cette séance utilise : ${needed.map((x) => EQUIPMENT.find((e) => e.id === x)?.label ?? x).join(', ').toLowerCase()}.` : 'Cette séance se fait au poids du corps.'}>
        <div className="chips">
          {list.map((e) => (
            <Chip key={e.id} active={have.includes(e.id)} onClick={() => setEquipment(have.includes(e.id) ? have.filter((x) => x !== e.id) : [...have, e.id])}>
              {e.label}
            </Chip>
          ))}
        </div>
      </Field>

      <div className="card card-soft">
        <p style={{ margin: '0 0 6px' }}>
          <strong>{minutesLabel(res.seconds)}</strong> <span className="hint small">· {res.items.length} exercice{res.items.length > 1 ? 's' : ''}</span>
        </p>
        {res.changes.length === 0 ? (
          <p className="hint small" style={{ margin: 0 }}>Rien à changer : la séance te va telle quelle. ✨</p>
        ) : (
          <ul className="sp-changes">{res.changes.map((c) => <li key={c}>{c}</li>)}</ul>
        )}
      </div>
      <div className="list" style={{ marginTop: 10 }}>
        {res.items.map((i) => {
          const ex = byId.get(i.exerciseId);
          const swapped = !workout.items.some((w) => w.exerciseId === i.exerciseId);
          return (
            <div key={i.id} className="list-item">
              <span className="grow">
                <span className="task-title">{ex?.name}{swapped ? <span className="tag tag-soft" style={{ marginLeft: 6 }}>remplacé</span> : null}</span>
                <span className="hint small" style={{ display: 'block' }}>{itemLabel(i, ex?.mode ?? 'reps')}</span>
              </span>
            </div>
          );
        })}
      </div>
      <p className="hint small">« Garder » enregistre cette version comme une nouvelle séance ; l’originale ne change pas.</p>
    </Sheet>
  );
}
