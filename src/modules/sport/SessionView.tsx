import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronLeft, Info, Minus, Play, Plus, Timer, Trash2, X } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import type { SpExercise, SpSession, SpSessionItem, SpSet } from '../../core/types';
import { Chip, Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { ExercisePicker, ExerciseSheet, ExerciseThumb } from './ExerciseSheet';
import { NumInput } from './WorkoutSheet';
import { FEELINGS, beep, clock, doneSets, elapsedMin, finishSession, fmtSec, lastSetsOf, sessionItemFrom, setLabel, unlockAudio, useExercises, useSessions, useSportPrefs } from './logic';

interface TimerState {
  label: string;
  end: number;
  total: number;
  /** Ce qu'il faut faire à la fin (ex. cocher la série en durée). */
  then?: () => void;
}

/** Une séance : en direct (avec minuteur) ou en modification depuis l'historique. */
export function SessionView({ sessionId, live, onClose }: { sessionId: string; live: boolean; onClose: () => void }) {
  const s = useLiveQuery(() => db.spSessions.get(sessionId), [sessionId]);
  const exercises = useExercises() ?? [];
  const history = (useSessions() ?? []).filter((x) => x.id !== sessionId);
  const prefs = useSportPrefs();
  const toast = useToast();
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [fiche, setFiche] = useState<SpExercise | null>(null);
  const [adding, setAdding] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const sound = useRef(prefs.sound);
  sound.current = prefs.sound;

  // Pendant une séance, le bouton « idée » laisse la place au minuteur.
  useEffect(() => {
    if (!live) return;
    document.body.classList.add('sp-live');
    return () => document.body.classList.remove('sp-live');
  }, [live]);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [live]);
  useEffect(() => {
    if (timer && now >= timer.end) {
      if (sound.current) beep();
      timer.then?.();
      setTimer(null);
    }
  }, [now, timer]);

  if (s === undefined) return null;
  if (s === null || !s) {
    return (
      <div className="empty">
        <p>Cette séance n’existe plus.</p>
        <button className="btn btn-soft" onClick={onClose}>Retour</button>
      </div>
    );
  }
  const session = s;
  const byId = new Map(exercises.map((e) => [e.id, e]));

  // Chaque modification relit la séance enregistrée (pas de saisie perdue si on tape vite).
  const mutate = (fn: (f: SpSession) => Partial<SpSession>) =>
    db.transaction('rw', db.spSessions, async () => {
      const f = await db.spSessions.get(session.id);
      if (f) await db.spSessions.put({ ...f, ...fn(f), updatedAt: nowIso() });
    });
  const save = (patch: Partial<SpSession>) => mutate(() => patch);
  const setItem = (id: string, fn: (i: SpSessionItem) => Partial<SpSessionItem>) => mutate((f) => ({ items: f.items.map((i) => (i.id === id ? { ...i, ...fn(i) } : i)) }));
  const setSet = (it: SpSessionItem, idx: number, p: Partial<SpSet>) => setItem(it.id, (i) => ({ sets: i.sets.map((x, k) => (k === idx ? { ...x, ...p } : x)) }));

  function startRest(it: SpSessionItem, idx: number) {
    if (!live || !it.rest) return;
    const lastOfAll = session.items[session.items.length - 1]?.id === it.id && idx === it.sets.length - 1;
    if (lastOfAll) return;
    setTimer({ label: 'Repos', end: Date.now() + it.rest * 1000, total: it.rest });
  }
  async function toggleDone(it: SpSessionItem, idx: number) {
    unlockAudio();
    const done = !it.sets[idx].done;
    await setSet(it, idx, { done });
    if (done) startRest(it, idx);
    else if (timer?.label === 'Repos') setTimer(null);
  }
  function startWork(it: SpSessionItem, idx: number) {
    unlockAudio();
    const dur = it.sets[idx].duration ?? 30;
    setTimer({
      label: it.name,
      end: Date.now() + dur * 1000,
      total: dur,
      then: async () => {
        const fresh = await db.spSessions.get(session.id);
        const item = fresh?.items.find((x) => x.id === it.id);
        if (!fresh || !item) return;
        await db.spSessions.put({ ...fresh, items: fresh.items.map((x) => (x.id === it.id ? { ...x, sets: x.sets.map((y, i) => (i === idx ? { ...y, done: true } : y)) } : x)), updatedAt: nowIso() });
        startRest(item, idx);
      },
    });
  }
  async function abandon() {
    await db.spSessions.delete(session.id);
    toast(live ? 'Séance abandonnée' : 'Séance supprimée', { label: 'Annuler', run: () => void db.spSessions.put(session) });
    onClose();
  }

  const total = session.items.reduce((n, i) => n + i.sets.length, 0);
  const done = doneSets(session);
  const elapsed = session.startedAt ? Math.floor((now - new Date(session.startedAt).getTime()) / 1000) : 0;

  return (
    <div className="sp-session">
      <div className="page-head">
        <button className="back" onClick={onClose}><ChevronLeft size={22} /> {live ? 'Réduire' : 'Retour'}</button>
        {live && <span className="sp-elapsed"><Timer size={16} /> {clock(elapsed)}</span>}
      </div>
      {live ? (
        <h1 className="page-title" style={{ marginBottom: 4 }}>{session.name}</h1>
      ) : (
        <div className="grid-2" style={{ marginBottom: 8 }}>
          <input className="input" aria-label="Nom de la séance" value={session.name} onChange={(e) => save({ name: e.target.value })} />
          <input type="date" className="input" aria-label="Date" value={session.date} onChange={(e) => e.target.value && save({ date: e.target.value })} />
        </div>
      )}
      <div className="progress" style={{ margin: '4px 2px 4px' }}><span style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <p className="hint small" style={{ margin: '0 2px 12px' }}>{done} / {total} séries{session.adapted ? ` · adaptée : ${session.adapted}` : ''}</p>

      {session.items.map((it) => {
        const ex = byId.get(it.exerciseId);
        const last = lastSetsOf(it.exerciseId, history.filter((h) => h.date <= session.date));
        const allDone = it.sets.every((x) => x.done);
        return (
          <section key={it.id} className={`card sp-live-item ${allDone ? 'is-done' : ''}`}>
            <div className="row-inline" style={{ gap: 10, marginBottom: 6 }}>
              <button className="sp-thumb-btn" onClick={() => ex && setFiche(ex)} aria-label={`Fiche de ${it.name}`}><ExerciseThumb ex={ex} /></button>
              <div className="grow">
                <strong>{it.name}</strong>
                <div className="hint small">
                  {last ? `La dernière fois : ${last.map((x) => setLabel(x, it.mode)).join(' · ')}` : 'Première fois 🌱'}
                  {it.rest ? ` · repos ${fmtSec(it.rest)}` : ''}
                </div>
              </div>
              {ex && <button className="icon-btn" aria-label={`Consignes de ${it.name}`} onClick={() => setFiche(ex)}><Info size={17} /></button>}
            </div>
            {it.note && <p className="hint small" style={{ margin: '0 0 6px' }}>{it.note}</p>}
            <div className="sp-sets">
              {it.sets.map((x, idx) => (
                <div key={idx} className={`sp-set ${x.done ? 'done' : ''}`}>
                  <span className="sp-set-n">{idx + 1}</span>
                  {it.mode === 'time' ? (
                    <>
                      <NumInput label={`Durée série ${idx + 1} (s)`} value={x.duration} onChange={(v) => setSet(it, idx, { duration: v == null ? null : Math.round(v) })} />
                      <span className="hint small">s</span>
                    </>
                  ) : (
                    <>
                      <NumInput label={`Répétitions série ${idx + 1}`} value={x.reps} onChange={(v) => setSet(it, idx, { reps: v == null ? null : Math.round(v) })} />
                      <span className="hint small">rép.</span>
                    </>
                  )}
                  <NumInput label={`Charge série ${idx + 1} (kg)`} placeholder="—" value={x.weight} onChange={(v) => setSet(it, idx, { weight: v })} />
                  <span className="hint small">kg</span>
                  <span className="grow" />
                  {live && it.mode === 'time' && !x.done && (
                    <button className="icon-btn" aria-label={`Lancer le minuteur série ${idx + 1}`} onClick={() => startWork(it, idx)}><Play size={17} /></button>
                  )}
                  <button className={`sp-check ${x.done ? 'on' : ''}`} aria-label={`Série ${idx + 1} ${x.done ? 'faite' : 'à faire'}`} aria-pressed={x.done} onClick={() => toggleDone(it, idx)}>
                    <Check size={18} />
                  </button>
                </div>
              ))}
            </div>
            <div className="row-inline" style={{ gap: 6, marginTop: 6 }}>
              <button className="link-btn" onClick={() => setItem(it.id, (i) => ({ sets: [...i.sets, { ...(i.sets[i.sets.length - 1] ?? { reps: 10 }), done: false }] }))}><Plus size={14} style={{ verticalAlign: -2 }} /> Série</button>
              {it.sets.length > 1 && <button className="link-btn" onClick={() => setItem(it.id, (i) => ({ sets: i.sets.slice(0, -1) }))}><Minus size={14} style={{ verticalAlign: -2 }} /> Série</button>}
              <span className="grow" />
              <button className="link-btn muted" onClick={() => mutate((f) => ({ items: f.items.filter((x) => x.id !== it.id) }))}><X size={14} style={{ verticalAlign: -2 }} /> Retirer</button>
            </div>
          </section>
        );
      })}

      <button className="btn btn-soft btn-block" onClick={() => setAdding(true)}><Plus size={18} /> Ajouter un exercice</button>

      {live ? (
        <div className="btn-row" style={{ marginTop: 16 }}>
          <button className="btn btn-ghost" onClick={abandon}><Trash2 size={17} /> Abandonner</button>
          <button className="btn" onClick={() => setFinishing(true)}><Check size={18} /> Terminer</button>
        </div>
      ) : (
        <div className="btn-row" style={{ marginTop: 16 }}>
          <button className="btn btn-ghost danger-text" onClick={abandon}><Trash2 size={17} /> Supprimer</button>
          <button className="btn" onClick={onClose}>C’est tout bon</button>
        </div>
      )}
      <div style={{ height: timer ? 90 : 0 }} />

      {timer && (
        <div className="sp-timer" role="timer" aria-live="polite">
          <div className="sp-timer-bar"><span style={{ width: `${Math.max(0, Math.min(100, ((timer.end - now) / (timer.total * 1000)) * 100))}%` }} /></div>
          <div className="row-inline" style={{ gap: 10 }}>
            <div className="grow">
              <div className="hint small">{timer.label}</div>
              <strong className="sp-timer-num">{clock(Math.ceil((timer.end - now) / 1000))}</strong>
            </div>
            <button className="btn btn-soft btn-small" onClick={() => setTimer({ ...timer, end: timer.end + 15000, total: timer.total + 15 })}>+15 s</button>
            <button className="btn btn-small" onClick={() => { timer.then?.(); setTimer(null); }}>{timer.then ? 'Fini' : 'Passer'}</button>
          </div>
        </div>
      )}

      {fiche && <ExerciseSheet exercise={fiche} onClose={() => setFiche(null)} />}
      {adding && (
        <ExercisePicker
          exclude={session.items.map((i) => i.exerciseId)}
          onClose={() => setAdding(false)}
          onPick={(ex) => {
            const item = sessionItemFrom({ id: newId(), exerciseId: ex.id, sets: 3, reps: ex.mode === 'reps' ? 10 : null, duration: ex.mode === 'time' ? 30 : null, rest: prefs.restDefault }, ex, history);
            mutate((f) => ({ items: [...f.items, item] }));
            setAdding(false);
          }}
        />
      )}
      {finishing && <FinishSheet session={session} onClose={() => setFinishing(false)} onDone={onClose} />}
    </div>
  );
}

function FinishSheet({ session, onClose, onDone }: { session: SpSession; onClose: () => void; onDone: () => void }) {
  const [duration, setDuration] = useState<number | null>(Math.min(elapsedMin(session), 240));
  const [feeling, setFeeling] = useState<number | null>(null);
  const [note, setNote] = useState(session.note ?? '');
  const toast = useToast();
  const left = session.items.reduce((n, i) => n + i.sets.filter((x) => !x.done).length, 0);
  return (
    <Sheet
      title="Terminer la séance"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Continuer</button>
          <button
            className="btn"
            onClick={async () => {
              const records = await finishSession(session, { durationMin: duration, feeling, note: note.trim() || undefined });
              toast(records.length ? `Nouveau record 🎉 ${records.join(' · ')}` : 'Séance enregistrée 💪');
              onDone();
            }}
          >
            Enregistrer
          </button>
        </>
      }
    >
      {left > 0 && <p className="hint small" style={{ marginTop: 0 }}>{left} série{left > 1 ? 's' : ''} non cochée{left > 1 ? 's' : ''} : ce n’est pas grave, seules les séries cochées comptent dans tes progrès.</p>}
      <Field label="Durée (minutes)">
        <NumInput label="Durée en minutes" value={duration} onChange={(v) => setDuration(v == null ? null : Math.round(v))} />
      </Field>
      <Field label="Mon ressenti (facultatif)">
        <div className="chips">
          {FEELINGS.map((f) => <Chip key={f.v} active={feeling === f.v} onClick={() => setFeeling(feeling === f.v ? null : f.v)}>{f.emoji} {f.label}</Chip>)}
        </div>
      </Field>
      <Field label="Note">
        <textarea className="input" rows={2} placeholder="Énergie, douleurs, envie de la refaire…" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Sheet>
  );
}
