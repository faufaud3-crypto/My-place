import { useRef, useState } from 'react';
import { Camera, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { db, nowIso } from '../../core/db';
import { jourCourt } from '../../core/dates';
import { useFileUrl } from '../../core/files';
import { deleteFile, saveFile } from '../../core/images';
import { normalize } from '../../core/modules';
import type { SpExercise } from '../../core/types';
import { Chip, Field, Segmented, Toggle } from '../../components/Form';
import { LineChart } from '../../components/LineChart';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import {
  EQUIPMENT, METRIC_LABEL, MUSCLES, blankExercise, deleteExercise, equipText, fmtMetric, mainMetric, muscleInfo, progressOf, useExercises, useSessions, useSportPrefs, useWorkouts,
} from './logic';

/* ---------------- Photos ---------------- */

export function Photo({ id, className, alt }: { id: string; className?: string; alt?: string }) {
  const { url } = useFileUrl(id);
  return url ? <img src={url} alt={alt ?? ''} className={className} /> : <span className={className} />;
}

export function ExerciseThumb({ ex }: { ex?: SpExercise }) {
  if (ex?.fileIds[0]) return <Photo id={ex.fileIds[0]} className="sp-thumb" />;
  return <span className="sp-thumb sp-thumb-emoji" aria-hidden>{muscleInfo(ex?.muscle ?? '').emoji}</span>;
}

/* ---------------- Fiche d'un exercice ---------------- */

export function ExerciseSheet({ exercise, isNew, onClose, onCreated }: { exercise: SpExercise; isNew?: boolean; onClose: () => void; onCreated?: (ex: SpExercise) => void }) {
  const [editing, setEditing] = useState(!!isNew);
  const [d, setD] = useState(exercise);
  const [busy, setBusy] = useState(false);
  const added = useRef<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const sessions = useSessions() ?? [];
  const workouts = useWorkouts() ?? [];
  const toast = useToast();
  const ex = useLiveExercise(exercise);
  const set = (p: Partial<SpExercise>) => setD((x) => ({ ...x, ...p }));

  const points = progressOf(exercise.id, sessions);
  const metric = mainMetric(points, exercise.mode);
  const chart = points.filter((p) => p.best[metric] != null).map((p) => ({ d: p.d, v: p.best[metric]! }));
  const best = chart.length ? Math.max(...chart.map((p) => p.v)) : null;
  const usedIn = workouts.filter((w) => w.items.some((i) => i.exerciseId === exercise.id));

  async function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      const ids: string[] = [];
      for (const f of files) ids.push(await saveFile(f));
      added.current.push(...ids);
      set({ fileIds: [...d.fileIds, ...ids] });
    } catch {
      toast('Cette photo n’a pas pu être ajoutée');
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    for (const id of added.current) await deleteFile(id);
    added.current = [];
    if (isNew) onClose();
    else {
      setD(ex);
      setEditing(false);
    }
  }
  async function save() {
    const clean = { ...d, name: d.name.trim(), updatedAt: nowIso() };
    for (const id of ex.fileIds) if (!clean.fileIds.includes(id)) await deleteFile(id);
    for (const id of added.current) if (!clean.fileIds.includes(id)) await deleteFile(id);
    added.current = [];
    await db.spExercises.put(clean);
    if (isNew) {
      onCreated?.(clean);
      onClose();
    } else setEditing(false);
  }
  async function remove() {
    const undo = await deleteExercise(ex);
    toast('Exercice supprimé', { label: 'Annuler', run: () => void undo() });
    onClose();
  }

  if (!editing) {
    return (
      <Sheet
        title={ex.name}
        onClose={onClose}
        footer={
          <>
            <button className="btn btn-ghost" onClick={onClose}>Fermer</button>
            <button className="btn" onClick={() => { setD(ex); setEditing(true); }}><Pencil size={17} /> Modifier</button>
          </>
        }
      >
        {ex.fileIds.length > 0 ? (
          <div className="sp-gallery">{ex.fileIds.map((id) => <Photo key={id} id={id} alt={ex.name} />)}</div>
        ) : (
          <button className="sp-nophoto" onClick={() => { setD(ex); setEditing(true); }}>
            <Camera size={20} /> Ajoute tes photos pour illustrer la fiche
          </button>
        )}
        <div className="task-meta" style={{ margin: '4px 2px 10px' }}>
          <span>{muscleInfo(ex.muscle).emoji} {muscleInfo(ex.muscle).label}</span>
          <span>{equipText(ex.equipment)}</span>
          <span>{ex.mode === 'time' ? 'En durée' : 'En répétitions'}</span>
          {ex.favorite && <span>★ favori</span>}
        </div>
        {ex.tips && <p className="sp-tips">{ex.tips}</p>}

        <h3 className="mini-title">Ma progression</h3>
        {points.length === 0 ? (
          <p className="hint small">Pas encore fait en séance. Les chiffres apparaîtront ici.</p>
        ) : (
          <>
            <p style={{ margin: '0 0 4px' }}>
              <strong>{METRIC_LABEL[metric]} : {fmtMetric(best, metric)}</strong>
              <span className="hint small"> · {points.length} séance{points.length > 1 ? 's' : ''}, la dernière {jourCourt(points[points.length - 1].d)}</span>
            </p>
            {chart.length >= 2 && <LineChart label={`Progression : ${ex.name}`} points={chart} />}
          </>
        )}
        {usedIn.length > 0 && <p className="hint small">Dans : {usedIn.map((w) => w.name).join(', ')}</p>}
      </Sheet>
    );
  }

  return (
    <Sheet
      title={isNew ? 'Nouvel exercice' : 'Modifier l’exercice'}
      onClose={cancel}
      footer={
        <>
          <button className="btn btn-ghost" onClick={cancel}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim() || busy}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Hip thrust" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      <Field label="Photos">
        <div className="thumbs">
          {d.fileIds.map((id) => (
            <div key={id} className="thumb">
              <Photo id={id} />
              <button type="button" className="thumb-x" aria-label="Retirer la photo" onClick={() => set({ fileIds: d.fileIds.filter((x) => x !== id) })}><X size={14} /></button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-soft btn-small" onClick={() => input.current?.click()} disabled={busy}>
          <Camera size={16} /> {busy ? 'Ajout…' : 'Ajouter des photos'}
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={addPhotos} />
      </Field>
      <Field label="Zone travaillée">
        <div className="chips">{MUSCLES.map((m) => <Chip key={m.id} active={d.muscle === m.id} onClick={() => set({ muscle: m.id })}>{m.emoji} {m.label}</Chip>)}</div>
      </Field>
      <Field label="Se compte en">
        <Segmented label="Se compte en" value={d.mode} onChange={(mode) => set({ mode })} options={[{ id: 'reps', label: 'Répétitions' }, { id: 'time', label: 'Durée' }]} />
      </Field>
      <Field label="Matériel nécessaire" hint="Rien de coché = poids du corps.">
        <div className="chips">
          {EQUIPMENT.map((e) => (
            <Chip key={e.id} active={d.equipment.includes(e.id)} onClick={() => set({ equipment: d.equipment.includes(e.id) ? d.equipment.filter((x) => x !== e.id) : [...d.equipment, e.id] })}>{e.label}</Chip>
          ))}
        </div>
      </Field>
      <Field label="Consignes">
        <textarea className="input" rows={4} placeholder="Position, respiration, points d’attention…" value={d.tips ?? ''} onChange={(e) => set({ tips: e.target.value })} />
      </Field>
      <Toggle checked={!!d.favorite} onChange={(favorite) => set({ favorite })} label="Exercice favori (proposé en premier pour remplacer)" />
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer l’exercice
        </button>
      )}
    </Sheet>
  );
}

/** La version à jour d'un exercice (après modification). */
function useLiveExercise(ex: SpExercise): SpExercise {
  const list = useExercises();
  return list?.find((x) => x.id === ex.id) ?? ex;
}

/* ---------------- Bibliothèque ---------------- */

function filterExercises(exercises: SpExercise[], q: string, muscle: string | null, mineOnly: boolean, have: string[]) {
  const n = normalize(q.trim());
  return exercises.filter(
    (e) => (!n || normalize(e.name).includes(n) || normalize(e.tips ?? '').includes(n)) && (!muscle || e.muscle === muscle) && (!mineOnly || e.equipment.every((x) => have.includes(x))),
  );
}

export function LibraryTab() {
  const exercises = useExercises();
  const prefs = useSportPrefs();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState<{ ex: SpExercise; isNew?: boolean } | null>(null);
  if (!exercises) return null;
  const shown = filterExercises(exercises, q, muscle, mine, prefs.equipment);
  const favs = shown.filter((e) => e.favorite);
  const rest = shown.filter((e) => !e.favorite);
  return (
    <>
      <div className="row-inline" style={{ gap: 8, marginBottom: 10 }}>
        <div className="search-box grow">
          <Search size={18} />
          <input className="input input-plain" placeholder="Chercher un exercice" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="icon-btn icon-btn-primary" aria-label="Nouvel exercice" onClick={() => setOpen({ ex: blankExercise({ muscle: muscle ?? 'jambes' }), isNew: true })}>
          <Plus size={22} />
        </button>
      </div>
      <div className="chips chips-scroll" style={{ marginBottom: 8 }}>
        <Chip active={!muscle} onClick={() => setMuscle(null)}>Tout ({exercises.length})</Chip>
        {MUSCLES.map((m) => <Chip key={m.id} active={muscle === m.id} onClick={() => setMuscle(muscle === m.id ? null : m.id)}>{m.emoji} {m.label}</Chip>)}
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        <Chip active={mine} onClick={() => setMine(!mine)}>Avec mon matériel seulement</Chip>
      </div>
      {shown.length === 0 && <p className="empty">Aucun exercice ne correspond.</p>}
      {favs.length > 0 && <ExerciseList list={favs} onOpen={(ex) => setOpen({ ex })} title="Favoris" />}
      {rest.length > 0 && <ExerciseList list={rest} onOpen={(ex) => setOpen({ ex })} title={favs.length ? 'Les autres' : undefined} />}
      {open && <ExerciseSheet key={open.ex.id} exercise={open.ex} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  );
}

function ExerciseList({ list, onOpen, title }: { list: SpExercise[]; onOpen: (e: SpExercise) => void; title?: string }) {
  return (
    <>
      {title && <h2 className="section-title">{title}</h2>}
      <div className="list">
        {list.map((e) => (
          <button key={e.id} className="list-item sp-ex-row" onClick={() => onOpen(e)}>
            <ExerciseThumb ex={e} />
            <span className="grow">
              <span className="task-title">{e.name}{e.favorite ? <Star size={13} className="sp-star" /> : null}</span>
              <span className="hint small" style={{ display: 'block' }}>{muscleInfo(e.muscle).label} · {equipText(e.equipment)}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

/* ---------------- Choisir un exercice ---------------- */

export function ExercisePicker({ title = 'Ajouter un exercice', onPick, onClose, exclude = [] }: { title?: string; onPick: (e: SpExercise) => void; onClose: () => void; exclude?: string[] }) {
  const exercises = useExercises() ?? [];
  const prefs = useSportPrefs();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [creating, setCreating] = useState<SpExercise | null>(null);
  const shown = filterExercises(exercises, q, muscle, false, prefs.equipment).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  if (creating) return <ExerciseSheet exercise={creating} isNew onClose={() => setCreating(null)} onCreated={onPick} />;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="search-box" style={{ marginBottom: 8 }}>
        <Search size={18} />
        <input className="input input-plain" placeholder="Chercher" value={q} autoFocus onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips chips-scroll" style={{ marginBottom: 8 }}>
        <Chip active={!muscle} onClick={() => setMuscle(null)}>Tout</Chip>
        {MUSCLES.map((m) => <Chip key={m.id} active={muscle === m.id} onClick={() => setMuscle(muscle === m.id ? null : m.id)}>{m.emoji} {m.label}</Chip>)}
      </div>
      <div className="list">
        {shown.map((e) => (
          <button key={e.id} className={`list-item sp-ex-row ${exclude.includes(e.id) ? 'is-disabled' : ''}`} onClick={() => onPick(e)}>
            <ExerciseThumb ex={e} />
            <span className="grow">
              <span className="task-title">{e.name}</span>
              <span className="hint small" style={{ display: 'block' }}>{muscleInfo(e.muscle).label} · {equipText(e.equipment)}</span>
            </span>
          </button>
        ))}
      </div>
      <button className="btn btn-soft btn-block" style={{ marginTop: 12 }} onClick={() => setCreating(blankExercise({ name: q.trim(), muscle: muscle ?? 'jambes' }))}>
        <Plus size={18} /> Créer {q.trim() ? `« ${q.trim()} »` : 'un nouvel exercice'}
      </button>
    </Sheet>
  );
}
