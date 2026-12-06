import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Play, Plus, Search, Settings2, SlidersHorizontal, Timer } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { jourCourt, relatif, today } from '../../core/dates';
import type { SpExercise, SpProgram, SpSession, SpWorkout } from '../../core/types';
import { Chip, Field, Segmented, Toggle } from '../../components/Form';
import { LineChart } from '../../components/LineChart';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { AdaptSheet } from './AdaptSheet';
import { ExerciseSheet, LibraryTab } from './ExerciseSheet';
import { SessionView } from './SessionView';
import { NumInput, ProgramSheet, WorkoutSheet } from './WorkoutSheet';
import {
  EQUIPMENT, FEELINGS, METRIC_LABEL, WEEKDAYS, WEEKDAY_NAMES, blankProgram, blankWorkout, doneSets, equipText, equipmentOf, feelingOf, fmtMetric, mainMetric, minutesLabel,
  muscleInfo, plannedOn, progressOf, sessionsPerWeek, setSportPrefs, startSession, useExercises, usePrograms, useSessions, useSportPrefs, useWorkouts, weekDays, workoutSeconds,
  type ProgressMetric,
} from './logic';

type Tab = 'seances' | 'exercices' | 'historique' | 'progres';

export default function SportPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('sport.tab') as Tab) || 'seances');
  const [view, setView] = useState<{ id: string; live: boolean } | null>(null);
  const [settings, setSettings] = useState(false);
  const [exercise, setExercise] = useState<SpExercise | null>(null);
  const sessions = useSessions();
  const changeTab = (t: Tab) => {
    sessionStorage.setItem('sport.tab', t);
    setTab(t);
  };
  const running = sessions?.find((s) => s.status === 'en_cours');

  useEffect(() => {
    if (![...params.keys()].length) return;
    const go = async () => {
      const t = params.get('onglet') as Tab | null;
      if (t) changeTab(t);
      const sid = params.get('seance');
      if (sid) {
        const s = await db.spSessions.get(sid);
        if (s) setView({ id: s.id, live: s.status === 'en_cours' });
      }
      if (params.get('encours')) {
        const r = await db.spSessions.where('status').equals('en_cours').first();
        if (r) setView({ id: r.id, live: true });
      }
      const wid = params.get('commencer');
      if (wid) {
        const w = await db.spWorkouts.get(wid);
        if (w) {
          const s = await startSession({ name: w.name, items: w.items, workoutId: w.id, programId: params.get('programme') });
          setView({ id: s.id, live: true });
        }
      }
      const eid = params.get('exercice');
      if (eid) {
        const e = await db.spExercises.get(eid);
        if (e) setExercise(e);
      }
    };
    void go();
    setParams({}, { replace: true });
  }, [params, setParams]);

  if (!sessions) return null;
  if (view) return <SessionView key={view.id} sessionId={view.id} live={view.live} onClose={() => setView(null)} />;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Sport</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher"><Search size={20} /></Link>
          <button className="icon-btn" aria-label="Réglages du sport" onClick={() => setSettings(true)}><Settings2 size={20} /></button>
        </div>
      </div>
      {running && (
        <button className="banner sp-running" onClick={() => setView({ id: running.id, live: true })}>
          <Timer size={20} />
          <span className="grow" style={{ textAlign: 'left' }}>
            <strong>Séance en cours : {running.name}</strong>
            <p>{doneSets(running)} série{doneSets(running) > 1 ? 's' : ''} faite{doneSets(running) > 1 ? 's' : ''} · reprendre</p>
          </span>
          <Play size={18} />
        </button>
      )}
      <div className="tabs-scroll">
        <Segmented
          label="Onglets"
          value={tab}
          onChange={changeTab}
          options={[
            { id: 'seances', label: 'Séances' },
            { id: 'exercices', label: 'Exercices' },
            { id: 'historique', label: 'Historique' },
            { id: 'progres', label: 'Progrès' },
          ]}
        />
      </div>
      {tab === 'seances' && <WorkoutsTab sessions={sessions} onStart={(id) => setView({ id, live: true })} onOpen={(id) => setView({ id, live: false })} />}
      {tab === 'exercices' && <LibraryTab />}
      {tab === 'historique' && <HistoryTab sessions={sessions} onOpen={(s) => setView({ id: s.id, live: s.status === 'en_cours' })} />}
      {tab === 'progres' && <ProgressTab sessions={sessions} />}
      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
      {exercise && <ExerciseSheet exercise={exercise} onClose={() => setExercise(null)} />}
    </>
  );
}

/* ---------------- Séances & programmes ---------------- */

function WorkoutsTab({ sessions, onStart, onOpen }: { sessions: SpSession[]; onStart: (sessionId: string) => void; onOpen: (sessionId: string) => void }) {
  const workouts = useWorkouts();
  const programs = usePrograms();
  const exercises = useExercises() ?? [];
  const [edit, setEdit] = useState<{ w: SpWorkout; isNew?: boolean } | null>(null);
  const [prog, setProg] = useState<{ p: SpProgram; isNew?: boolean } | null>(null);
  const [adapt, setAdapt] = useState<{ w: SpWorkout; programId?: string } | null>(null);
  const [logging, setLogging] = useState(false);
  const t0 = today();
  if (!workouts || !programs) return null;

  const start = async (w: SpWorkout, programId?: string) => onStart((await startSession({ name: w.name, items: w.items, workoutId: w.id, programId })).id);
  const startFree = async () => onStart((await startSession({ name: 'Séance libre', items: [] })).id);
  const days = weekDays(t0);
  const doneOn = (d: string) => sessions.filter((s) => s.status === 'faite' && s.date === d);
  const todayPlan = plannedOn(t0, programs, workouts).filter(({ workout }) => !doneOn(t0).some((s) => s.workoutId === workout.id));
  const hasProgram = programs.some((p) => p.active && p.days.length && p.workoutIds.length);

  return (
    <>
      {hasProgram && (
        <section className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>Ma semaine</h2>
          <div className="sp-week">
            {days.map((d, i) => {
              const plan = plannedOn(d, programs, workouts);
              const done = doneOn(d);
              return (
                <div key={d} className={`sp-day ${d === t0 ? 'today' : ''} ${done.length ? 'done' : ''}`}>
                  <span className="sp-day-l">{WEEKDAYS[i]}</span>
                  <span className="sp-day-dot" style={{ background: done.length ? 'var(--primary)' : plan[0] ? plan[0].program.color : 'transparent', borderColor: plan[0]?.program.color ?? 'var(--border)' }}>
                    {done.length ? '✓' : ''}
                  </span>
                  <span className="sp-day-name">{done[0]?.name ?? plan[0]?.workout.emoji ?? ''}</span>
                </div>
              );
            })}
          </div>
          {todayPlan.length > 0 ? (
            todayPlan.map(({ program, workout }) => (
              <div key={program.id + workout.id} className="sp-today">
                <div className="grow">
                  <div className="hint small">Aujourd’hui · {program.name}</div>
                  <strong>{workout.emoji} {workout.name}</strong> <span className="hint small">{minutesLabel(workoutSeconds(workout.items, exercises))}</span>
                </div>
                <button className="btn btn-soft btn-small" onClick={() => setAdapt({ w: workout, programId: program.id })}><SlidersHorizontal size={15} /> Adapter</button>
                <button className="btn btn-small" onClick={() => start(workout, program.id)}><Play size={15} /> Go</button>
              </div>
            ))
          ) : (
            <p className="hint small" style={{ margin: '8px 2px 0' }}>{doneOn(t0).length ? 'Séance faite aujourd’hui, bravo 💪' : 'Pas de séance prévue aujourd’hui : repos ou séance libre, comme tu le sens 🌿'}</p>
          )}
        </section>
      )}

      <div className="row-inline section-row" style={{ justifyContent: 'space-between' }}>
        <h2 className="section-title">Mes séances</h2>
        <button className="link-btn" onClick={() => setEdit({ w: blankWorkout(), isNew: true })}>+ Nouvelle</button>
      </div>
      {workouts.length === 0 && <p className="empty">Crée ta première séance : choisis des exercices, les séries, les charges et le repos.</p>}
      <div className="list">
        {workouts.map((w) => {
          const lastDone = [...sessions].reverse().find((s) => s.workoutId === w.id && s.status === 'faite');
          return (
            <div key={w.id} className="task sp-workout">
              <button className="grow meal-open" onClick={() => setEdit({ w })}>
                <div className="task-title">{w.emoji} {w.name}</div>
                <div className="task-meta">
                  <span>{minutesLabel(workoutSeconds(w.items, exercises))}</span>
                  <span>{w.items.length} exercice{w.items.length > 1 ? 's' : ''}</span>
                  <span>{equipText(equipmentOf(w.items, exercises))}</span>
                  {lastDone && <span>faite {relatif(lastDone.date).toLowerCase()}</span>}
                </div>
              </button>
              <button className="icon-btn" aria-label={`Adapter ${w.name}`} onClick={() => setAdapt({ w })}><SlidersHorizontal size={18} /></button>
              <button className="icon-btn icon-btn-primary" aria-label={`Commencer ${w.name}`} onClick={() => start(w)} disabled={!w.items.length}><Play size={18} /></button>
            </div>
          );
        })}
      </div>
      <div className="btn-row">
        <button className="btn btn-soft" onClick={startFree}><Play size={17} /> Séance libre</button>
        <button className="btn btn-soft" onClick={() => setLogging(true)}><Plus size={17} /> Noter</button>
      </div>

      <div className="row-inline section-row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
        <h2 className="section-title">Mes programmes</h2>
        <button className="link-btn" onClick={() => setProg({ p: blankProgram({ order: programs.length, color: ['#D183A9', '#8A5BB8', '#3E9C7A', '#5468B8'][programs.length % 4] }), isNew: true })}>+ Nouveau</button>
      </div>
      {programs.length === 0 ? (
        <p className="hint small" style={{ margin: '0 4px' }}>Un programme organise tes séances sur tes jours d’entraînement (ex. lundi : haut du corps, jeudi : bas du corps). Ta semaine s’affiche alors ici et sur l’accueil.</p>
      ) : (
        <div className="list">
          {programs.map((p) => (
            <button key={p.id} className={`list-item ${p.active ? '' : 'is-disabled'}`} onClick={() => setProg({ p })}>
              <span className="dot" style={{ background: p.color, width: 12, height: 12 }} />
              <span className="grow">
                <span className="task-title">{p.name}</span>
                <span className="hint small" style={{ display: 'block' }}>
                  {p.days.length ? [...p.days].sort().map((d) => WEEKDAY_NAMES[d - 1]).join(', ') : 'aucun jour choisi'} · {p.workoutIds.map((id) => workouts.find((w) => w.id === id)?.name).filter(Boolean).join(' → ') || 'aucune séance'}
                  {!p.active ? ' · en pause' : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {edit && <WorkoutSheet key={edit.w.id} workout={edit.w} isNew={edit.isNew} onClose={() => setEdit(null)} />}
      {prog && <ProgramSheet key={prog.p.id} program={prog.p} isNew={prog.isNew} onClose={() => setProg(null)} />}
      {adapt && <AdaptSheet workout={adapt.w} programId={adapt.programId} onClose={() => setAdapt(null)} onStarted={async () => {
        setAdapt(null);
        const r = await db.spSessions.where('status').equals('en_cours').first();
        if (r) onStart(r.id);
      }} />}
      {logging && <LogSheet onClose={() => setLogging(false)} onEditSets={onOpen} />}
    </>
  );
}

/** Noter une séance déjà faite (marche, yoga, cours…), avec ou sans exercices. */
function LogSheet({ onClose, onEditSets }: { onClose: () => void; onEditSets: (id: string) => void }) {
  const workouts = useWorkouts() ?? [];
  const exercises = useExercises() ?? [];
  const [name, setName] = useState('');
  const [date, setDate] = useState(today());
  const [duration, setDuration] = useState<number | null>(null);
  const [feeling, setFeeling] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [from, setFrom] = useState<SpWorkout | null>(null);
  const toast = useToast();
  async function save(thenEdit: boolean) {
    const byId = new Map(exercises.map((e) => [e.id, e]));
    const s: SpSession = {
      id: newId(), date, status: 'faite', name: name.trim() || from?.name || 'Séance', workoutId: from?.id ?? null,
      durationMin: duration ?? (from ? Math.round(workoutSeconds(from.items, exercises) / 60) : null), feeling, note: note.trim() || undefined,
      items: (from?.items ?? []).map((i) => {
        const ex = byId.get(i.exerciseId);
        return { id: newId(), exerciseId: i.exerciseId, name: ex?.name ?? 'Exercice', mode: ex?.mode ?? 'reps', rest: i.rest, sets: Array.from({ length: i.sets }, () => ({ reps: i.reps ?? null, duration: i.duration ?? null, weight: i.weight ?? null, done: true })) };
      }),
      createdAt: nowIso(), updatedAt: nowIso(),
    };
    await db.spSessions.add(s);
    toast('Séance notée 💪');
    onClose();
    if (thenEdit) onEditSets(s.id);
  }
  return (
    <Sheet
      title="Noter une séance"
      onClose={onClose}
      footer={
        <>
          {from && <button className="btn btn-ghost" onClick={() => save(true)}>Ajuster les séries</button>}
          <button className="btn" onClick={() => save(false)} disabled={!name.trim() && !from}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Marche rapide, Pilates, Yoga…" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      {workouts.length > 0 && (
        <Field label="Ou une de mes séances">
          <div className="chips">
            {workouts.map((w) => <Chip key={w.id} active={from?.id === w.id} onClick={() => setFrom(from?.id === w.id ? null : w)}>{w.emoji} {w.name}</Chip>)}
          </div>
        </Field>
      )}
      <div className="grid-2">
        <Field label="Date"><input type="date" className="input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
        <Field label="Durée (min)"><NumInput className="input" label="Durée en minutes" value={duration} onChange={(v) => setDuration(v == null ? null : Math.round(v))} /></Field>
      </div>
      <Field label="Ressenti (facultatif)">
        <div className="chips">{FEELINGS.map((f) => <Chip key={f.v} active={feeling === f.v} onClick={() => setFeeling(feeling === f.v ? null : f.v)}>{f.emoji} {f.label}</Chip>)}</div>
      </Field>
      <Field label="Note"><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </Sheet>
  );
}

/* ---------------- Historique ---------------- */

function HistoryTab({ sessions, onOpen }: { sessions: SpSession[]; onOpen: (s: SpSession) => void }) {
  const [all, setAll] = useState(false);
  const done = [...sessions].filter((s) => s.status === 'faite').reverse();
  const shown = all ? done : done.slice(0, 30);
  const months = new Map<string, SpSession[]>();
  for (const s of shown) months.set(s.date.slice(0, 7), [...(months.get(s.date.slice(0, 7)) ?? []), s]);
  if (!done.length)
    return (
      <div className="empty">
        <div className="big">🌱</div>
        <p>Ton historique se remplira au fil de tes séances.</p>
        <p className="hint small">Lance une séance depuis l’onglet « Séances », ou note une séance déjà faite.</p>
      </div>
    );
  return (
    <>
      {[...months.entries()].map(([m, list]) => (
        <section key={m}>
          <h2 className="section-title">
            {format(parseISO(m + '-01'), 'MMMM yyyy', { locale: fr })} · {list.length} séance{list.length > 1 ? 's' : ''}
          </h2>
          <div className="list">
            {list.map((s) => (
              <button key={s.id} className="list-item" onClick={() => onOpen(s)}>
                <span className="sp-feel" aria-label={feelingOf(s.feeling)?.label}>{feelingOf(s.feeling)?.emoji ?? '•'}</span>
                <span className="grow">
                  <span className="task-title">{s.name}</span>
                  <span className="hint small" style={{ display: 'block' }}>
                    {jourCourt(s.date)}{s.durationMin ? ` · ${s.durationMin} min` : ''}{s.items.length ? ` · ${s.items.length} exercice${s.items.length > 1 ? 's' : ''}, ${doneSets(s)} séries` : ''}{s.note ? ` · ${s.note}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {done.length > 30 && <button className="link-btn" style={{ margin: 8 }} onClick={() => setAll(!all)}>{all ? 'Voir moins' : `Voir les ${done.length} séances`}</button>}
    </>
  );
}

/* ---------------- Progrès ---------------- */

function ProgressTab({ sessions }: { sessions: SpSession[] }) {
  const exercises = useExercises() ?? [];
  const [exId, setExId] = useState<string | null>(null);
  const [metric, setMetric] = useState<ProgressMetric | null>(null);
  const done = sessions.filter((s) => s.status === 'faite');
  const t0 = today();
  const month = t0.slice(0, 7);
  const thisMonth = done.filter((s) => s.date.startsWith(month));
  const weeks = sessionsPerWeek(done, 8, t0);
  const maxW = Math.max(1, ...weeks.map((w) => w.count));
  const avg = Math.round((weeks.reduce((n, w) => n + w.count, 0) / weeks.length) * 10) / 10;

  // Exercices faits, du plus fréquent au moins fréquent.
  const freq = new Map<string, number>();
  for (const s of done) for (const it of s.items) if (it.sets.some((x) => x.done)) freq.set(it.exerciseId, (freq.get(it.exerciseId) ?? 0) + 1);
  const practiced = exercises.filter((e) => freq.has(e.id)).sort((a, b) => (freq.get(b.id) ?? 0) - (freq.get(a.id) ?? 0));
  const ex = practiced.find((e) => e.id === exId) ?? practiced[0];
  const points = ex ? progressOf(ex.id, done) : [];
  const avail: ProgressMetric[] = ex ? (['weight', 'reps', 'duration', 'volume'] as ProgressMetric[]).filter((m) => points.some((p) => p.best[m] != null)) : [];
  const m = metric && avail.includes(metric) ? metric : ex ? mainMetric(points, ex.mode) : 'reps';
  const chart = points.filter((p) => p.best[m] != null).map((p) => ({ d: p.d, v: p.best[m]! }));
  const first = chart[0]?.v;
  const best = chart.length ? Math.max(...chart.map((p) => p.v)) : null;

  return (
    <>
      <div className="stats-grid">
        <div className="stat card"><span className="stat-num">{weeks[weeks.length - 1].count}</span><span className="hint">séance{weeks[weeks.length - 1].count > 1 ? 's' : ''} cette semaine</span></div>
        <div className="stat card"><span className="stat-num">{thisMonth.length}</span><span className="hint">en {format(parseISO(t0), 'MMMM', { locale: fr })} · {thisMonth.reduce((n, s) => n + (s.durationMin ?? 0), 0)} min</span></div>
        <div className="stat card"><span className="stat-num">{avg.toString().replace('.', ',')}</span><span className="hint">séances / semaine (8 sem.)</span></div>
        <div className="stat card"><span className="stat-num">{done.length}</span><span className="hint">séances en tout</span></div>
      </div>

      <section className="card">
        <h2 style={{ fontSize: 16, margin: '0 0 4px' }}>Séances par semaine</h2>
        <div className="bars">
          {weeks.map((w) => (
            <div key={w.start} className="bar-col">
              <span className="bar-val">{w.count || ''}</span>
              <div className="bar" style={{ height: `${(w.count / maxW) * 100}%` }} />
              <span className="bar-label">{format(parseISO(w.start), 'd.M')}</span>
            </div>
          ))}
        </div>
      </section>

      <h2 className="section-title">Progression par exercice</h2>
      {practiced.length === 0 ? (
        <p className="hint small" style={{ margin: '0 4px' }}>Les courbes apparaissent dès qu’un exercice a été fait en séance (séries cochées).</p>
      ) : (
        <>
          <div className="chips chips-scroll" style={{ marginBottom: 8 }}>
            {practiced.map((e) => <Chip key={e.id} active={ex?.id === e.id} onClick={() => { setExId(e.id); setMetric(null); }}>{muscleInfo(e.muscle).emoji} {e.name}</Chip>)}
          </div>
          {ex && (
            <section className="card">
              {avail.length > 1 && (
                <div className="chips" style={{ marginBottom: 8 }}>
                  {avail.map((x) => <Chip key={x} active={m === x} onClick={() => setMetric(x)}>{METRIC_LABEL[x]}</Chip>)}
                </div>
              )}
              <p style={{ margin: '0 0 4px' }}>
                <strong>{METRIC_LABEL[m]} : {fmtMetric(best, m)}</strong>
                {first != null && best != null && best > first && <span className="hint small"> · +{fmtMetric(best - first, m)} depuis le début 🌱</span>}
              </p>
              {chart.length >= 2 ? <LineChart label={`Progression : ${ex.name}`} points={chart} /> : <p className="hint small">Encore une séance et la courbe apparaît.</p>}
              <div className="sp-points">
                {[...points].reverse().slice(0, 6).map((p, i) => (
                  <span key={i} className="stats-line">
                    <strong>{jourCourt(p.d)}</strong>
                    <span>{fmtMetric(p.best[m], m)}</span>
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}

/* ---------------- Réglages ---------------- */

function SettingsSheet({ onClose }: { onClose: () => void }) {
  const prefs = useSportPrefs();
  const [p, setP] = useState(prefs);
  const set = (x: Partial<typeof p>) => setP((y) => ({ ...y, ...x }));
  return (
    <Sheet
      title="Réglages du sport"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={async () => { await setSportPrefs(p); onClose(); }}>Enregistrer</button>
        </>
      }
    >
      <Field label="Mon matériel à la maison" hint="Proposé par défaut quand tu adaptes une séance, et pour filtrer les exercices.">
        <div className="chips">
          {EQUIPMENT.map((e) => <Chip key={e.id} active={p.equipment.includes(e.id)} onClick={() => set({ equipment: p.equipment.includes(e.id) ? p.equipment.filter((x) => x !== e.id) : [...p.equipment, e.id] })}>{e.label}</Chip>)}
        </div>
      </Field>
      <Field label="Repos par défaut (nouvel exercice)">
        <div className="chips">
          {[30, 45, 60, 90, 120].map((r) => <Chip key={r} active={p.restDefault === r} onClick={() => set({ restDefault: r })}>{r} s</Chip>)}
        </div>
      </Field>
      <Toggle checked={p.sound} onChange={(sound) => set({ sound })} label="Petit son à la fin du minuteur (si le téléphone n’est pas en silencieux)" />
    </Sheet>
  );
}
