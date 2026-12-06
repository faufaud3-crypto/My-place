import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, Check, Link2, Plus, Search, Trash2, X } from 'lucide-react';
import { db, newId } from '../../core/db';
import { jourCourt, shift, today, weekStart } from '../../core/dates';
import { normalize } from '../../core/modules';
import type { Objective, GoalStatus } from '../../core/types';
import { Chip, Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { Stepper } from '../repas/PlanningTab';
import { GOAL_EMOJIS, STATUS_LABEL, freqLabel, progress, saveGoal } from './logic';

const WD = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function GoalSheet({ goal, isNew, onClose }: { goal: Objective; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(goal);
  const [step, setStep] = useState('');
  const [pickTask, setPickTask] = useState(false);
  const toast = useToast();
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) ?? [];
  const set = (p: Partial<Objective>) => setD((x) => ({ ...x, ...p }));
  const linked = tasks.filter((t) => d.taskIds.includes(t.id));
  const pr = progress(d, tasks);
  const statuses = Object.keys(STATUS_LABEL[d.kind]) as GoalStatus[];
  const activeProjects = projects.filter((p) => !p.parentId && (p.status !== 'archive' || p.id === d.projectId));

  async function save() {
    await saveGoal(d, isNew ? undefined : goal);
    onClose();
  }
  async function remove() {
    await db.goals.delete(goal.id);
    toast('Objectif supprimé', { label: 'Annuler', run: () => void db.goals.put(goal) });
    onClose();
  }
  const moveStep = (i: number, dir: -1 | 1) => {
    const steps = [...d.steps];
    const [s] = steps.splice(i, 1);
    steps.splice(i + dir, 0, s);
    set({ steps });
  };

  if (pickTask) return <TaskPicker exclude={d.taskIds} onClose={() => setPickTask(false)} onPick={(id) => { set({ taskIds: [...d.taskIds, id] }); setPickTask(false); }} />;

  // 4 dernières semaines pour une habitude.
  const t0 = today();
  const weeks = Array.from({ length: 4 }, (_, i) => shift(weekStart(t0), (i - 3) * 7));
  return (
    <Sheet
      title={isNew ? (d.kind === 'habitude' ? 'Nouvelle habitude' : 'Nouvel objectif') : d.kind === 'habitude' ? 'Habitude' : 'Objectif'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.title.trim()}>Enregistrer</button>
        </>
      }
    >
      {isNew && (
        <div style={{ marginBottom: 12 }}>
          <Segmented label="Type" value={d.kind} onChange={(kind) => set({ kind })} options={[{ id: 'projet', label: 'Projet à terminer' }, { id: 'habitude', label: 'Habitude' }]} />
        </div>
      )}
      <input className="input input-title" placeholder={d.kind === 'habitude' ? 'Ex. Lire 20 minutes' : 'Ex. Finir mon roman'} value={d.title} autoFocus={isNew} onChange={(e) => set({ title: e.target.value })} />
      <div className="chips chips-scroll" style={{ marginBottom: 10 }}>
        {GOAL_EMOJIS.map((e) => <button key={e} type="button" className={`emoji-choice ${d.emoji === e ? 'on' : ''}`} aria-label={`Icône ${e}`} onClick={() => set({ emoji: e })}>{e}</button>)}
      </div>
      <Field label="C’est plutôt">
        <Segmented label="Domaine" value={d.area} onChange={(area) => set({ area })} options={[{ id: 'perso', label: 'Perso' }, { id: 'pro', label: 'Pro' }]} />
      </Field>
      {!isNew && (
        <Field label="Statut">
          <div className="chips">{statuses.map((s) => <Chip key={s} active={d.status === s} onClick={() => set({ status: s })}>{STATUS_LABEL[d.kind][s]}</Chip>)}</div>
        </Field>
      )}

      {d.kind === 'habitude' ? (
        <>
          <Field label="Fréquence">
            <div className="row-inline" style={{ gap: 10 }}>
              <Stepper value={d.perWeek ?? 3} min={1} max={7} onChange={(perWeek) => set({ perWeek })} />
              <span>{freqLabel(d.perWeek)}</span>
            </div>
          </Field>
          <Field label="Les 4 dernières semaines" hint="Touche un jour pour le cocher ou le décocher.">
            <div className="gl-grid">
              {WD.map((l, i) => <span key={i} className="gl-head">{l}</span>)}
              {weeks.flatMap((w) =>
                Array.from({ length: 7 }, (_, i) => {
                  const day = shift(w, i);
                  const on = d.days.includes(day);
                  const future = day > t0;
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={future}
                      className={`gl-day ${on ? 'on' : ''} ${day === t0 ? 'today' : ''}`}
                      aria-label={`${jourCourt(day)}${on ? ', fait' : ''}`}
                      aria-pressed={on}
                      onClick={() => set({ days: on ? d.days.filter((x) => x !== day) : [...d.days, day].sort() })}
                    >
                      {Number(day.slice(8))}
                    </button>
                  );
                }),
              )}
            </div>
          </Field>
        </>
      ) : (
        <>
          <Field label="Date limite (facultatif)">
            <input type="date" className="input" aria-label="Date limite" value={d.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || null })} />
          </Field>
          <Field label={`Étapes${pr.total ? ` · ${pr.done}/${pr.total} (${pr.pct} %)` : ''}`}>
            {pr.total > 0 && <div className="progress" style={{ marginBottom: 8 }}><span style={{ width: `${pr.pct}%` }} /></div>}
            {d.steps.map((s, i) => (
              <div key={s.id} className="gl-step">
                <button type="button" className={`check ${s.done ? 'done' : ''}`} aria-label={`${s.text} : ${s.done ? 'faite' : 'à faire'}`} aria-pressed={s.done} onClick={() => set({ steps: d.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done, doneOn: !x.done ? today() : null } : x)) })}>
                  {s.done && <Check size={14} />}
                </button>
                <input className={`input input-plain grow ${s.done ? 'striked' : ''}`} aria-label="Étape" value={s.text} onChange={(e) => set({ steps: d.steps.map((x) => (x.id === s.id ? { ...x, text: e.target.value } : x)) })} />
                <button type="button" className="icon-btn" aria-label="Monter" disabled={i === 0} onClick={() => moveStep(i, -1)}><ArrowUp size={14} /></button>
                <button type="button" className="icon-btn" aria-label="Descendre" disabled={i === d.steps.length - 1} onClick={() => moveStep(i, 1)}><ArrowDown size={14} /></button>
                <button type="button" className="icon-btn" aria-label={`Retirer ${s.text}`} onClick={() => set({ steps: d.steps.filter((x) => x.id !== s.id) })}><X size={14} /></button>
              </div>
            ))}
            <form className="row-inline" style={{ gap: 8, marginTop: 6 }} onSubmit={(e) => { e.preventDefault(); if (step.trim()) { set({ steps: [...d.steps, { id: newId(), text: step.trim(), done: false }] }); setStep(''); } }}>
              <input className="input grow" placeholder="Ajouter une étape" value={step} onChange={(e) => setStep(e.target.value)} />
              <button className="icon-btn icon-btn-primary" aria-label="Ajouter l’étape" disabled={!step.trim()}><Plus size={18} /></button>
            </form>
          </Field>
        </>
      )}

      <Field label="Lié à un projet (facultatif)">
        <div className="chips chips-scroll">
          <Chip active={!d.projectId} onClick={() => set({ projectId: null })}>Aucun</Chip>
          {activeProjects.map((p) => <Chip key={p.id} active={d.projectId === p.id} onClick={() => set({ projectId: p.id })}>{p.name}</Chip>)}
        </div>
      </Field>
      <Field label="Tâches liées">
        {linked.map((t) => (
          <div key={t.id} className="gl-task">
            <span className={`grow ${t.status === 'fait' ? 'striked' : ''}`}>{t.status === 'fait' ? '✓ ' : ''}{t.title}</span>
            <button type="button" className="icon-btn" aria-label={`Délier ${t.title}`} onClick={() => set({ taskIds: d.taskIds.filter((x) => x !== t.id) })}><X size={14} /></button>
          </div>
        ))}
        <button type="button" className="btn btn-soft btn-small" onClick={() => setPickTask(true)}><Link2 size={15} /> Lier une tâche</button>
        {d.kind === 'projet' && linked.length > 0 && <span className="field-hint">Les tâches liées comptent dans l’avancement.</span>}
      </Field>
      <Field label="Note">
        <textarea className="input" rows={2} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {d.history.length > 0 && (
        <details className="gl-history">
          <summary className="hint small">Historique ({d.history.length})</summary>
          {d.history.map((h, i) => <div key={i} className="ad-log"><strong>{jourCourt(h.date)}</strong><span className="grow">{h.text}</span></div>)}
        </details>
      )}
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer
        </button>
      )}
    </Sheet>
  );
}

function TaskPicker({ exclude, onPick, onClose }: { exclude: string[]; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) ?? [];
  const n = normalize(q.trim());
  const list = tasks
    .filter((t) => !exclude.includes(t.id) && (t.status !== 'fait' || n) && (!n || normalize(t.title).includes(n)))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
    .slice(0, 50);
  return (
    <Sheet title="Lier une tâche" onClose={onClose}>
      <div className="search-box" style={{ marginBottom: 8 }}>
        <Search size={18} />
        <input className="input input-plain" placeholder="Chercher une tâche" value={q} autoFocus onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.length === 0 ? (
        <p className="hint small">Aucune tâche trouvée. Crée-la d’abord dans Tâches & calendrier.</p>
      ) : (
        <div className="list">
          {list.map((t) => (
            <button key={t.id} className="list-item" style={{ width: '100%', textAlign: 'left', font: 'inherit', background: 'none', border: 0 }} onClick={() => onPick(t.id)}>
              <span className="grow">{t.title}{t.date ? <span className="hint small"> · {jourCourt(t.date)}</span> : null}</span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
