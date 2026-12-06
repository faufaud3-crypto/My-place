import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Plus, Search } from 'lucide-react';
import { db } from '../../core/db';
import { jourCourt, shift, today, weekStart } from '../../core/dates';
import type { Objective, Task } from '../../core/types';
import { Chip, Segmented } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { GoalSheet } from './GoalSheet';
import { blankGoal, deadlineText, freqLabel, isActive, progress, statusLabel, streakLabel, toggleDay, useGoals, weekCount } from './logic';

type Tab = 'habitudes' | 'projets' | 'termines';
const WD = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function HabitRow({ g, compact }: { g: Objective; compact?: boolean }) {
  const t0 = today();
  const toast = useToast();
  const done = g.days.includes(t0);
  const week = Array.from({ length: 7 }, (_, i) => shift(weekStart(t0), i));
  const target = Math.min(7, g.perWeek ?? 7);
  const count = weekCount(g, t0);
  const st = streakLabel(g, t0);
  return (
    <div className="gl-habit">
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="task-title">{g.emoji} {g.title}</div>
        <div className="task-meta">
          <span>{target >= 7 ? 'Tous les jours' : `Cette semaine : ${count}/${target}`}{count >= target && target < 7 ? ' ✨' : ''}</span>
          {st && <span className="gl-streak">{st}</span>}
        </div>
        {!compact && (
          <div className="gl-week">
            {week.map((d, i) => (
              <button
                key={d}
                className={`gl-dot ${g.days.includes(d) ? 'on' : ''} ${d === t0 ? 'today' : ''}`}
                disabled={d > t0}
                aria-label={`${jourCourt(d)} : ${g.title}${g.days.includes(d) ? ', fait' : ''}`}
                aria-pressed={g.days.includes(d)}
                onClick={() => toggleDay(g, d)}
              >
                {WD[i]}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        className={`gl-today ${done ? 'on' : ''}`}
        aria-label={`${g.title} aujourd’hui${done ? ' : fait' : ''}`}
        aria-pressed={done}
        onClick={async () => {
          const on = await toggleDay(g, t0);
          if (on) toast(`${g.emoji} ${g.title} : noté pour aujourd’hui`);
        }}
      >
        <Check size={20} />
      </button>
    </div>
  );
}

function GoalCard({ g, tasks, projectName, onOpen }: { g: Objective; tasks: Task[]; projectName?: string; onOpen: () => void }) {
  const pr = progress(g, tasks);
  const dl = deadlineText(g);
  return (
    <button className="card gl-card" onClick={onOpen}>
      <div className="row-inline" style={{ gap: 8 }}>
        <span className="gl-emoji">{g.emoji}</span>
        <strong className="grow" style={{ textAlign: 'left' }}>{g.title}</strong>
        <span className="hint small">{pr.pct} %</span>
      </div>
      <div className="progress" style={{ margin: '8px 0 6px' }}><span style={{ width: `${pr.pct}%` }} /></div>
      <div className="task-meta">
        {g.status !== 'en_cours' && <span>{statusLabel(g)}</span>}
        {pr.total > 0 && <span>{pr.done}/{pr.total} étapes</span>}
        {dl && <span>{dl}</span>}
        {projectName && <span>projet {projectName}</span>}
        <span>{g.area === 'pro' ? 'Pro' : 'Perso'}</span>
      </div>
      {g.status === 'en_cours' && g.steps.find((s) => !s.done) && <div className="ad-next" style={{ textAlign: 'left' }}>→ {g.steps.find((s) => !s.done)!.text}</div>}
    </button>
  );
}

export default function ObjectifsPage() {
  const [params, setParams] = useSearchParams();
  const goals = useGoals();
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) ?? [];
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('objectifs.tab') as Tab) || 'habitudes');
  const [area, setArea] = useState<'tout' | 'perso' | 'pro'>('tout');
  const [open, setOpen] = useState<{ g: Objective; isNew?: boolean } | null>(null);
  const changeTab = (t: Tab) => {
    sessionStorage.setItem('objectifs.tab', t);
    setTab(t);
  };
  useEffect(() => {
    const id = params.get('objectif');
    if (!id) return;
    db.goals.get(id).then((g) => g && setOpen({ g }));
    setParams({}, { replace: true });
  }, [params, setParams]);
  if (!goals) return null;
  const inArea = (g: Objective) => area === 'tout' || g.area === area;
  const habits = goals.filter((g) => g.kind === 'habitude' && isActive(g) && inArea(g));
  const projs = goals
    .filter((g) => g.kind === 'projet' && isActive(g) && inArea(g))
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'));
  const ended = goals.filter((g) => !isActive(g) && inArea(g)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const pname = (id?: string | null) => projects.find((p) => p.id === id)?.name;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Objectifs</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher"><Search size={20} /></Link>
          <button className="icon-btn icon-btn-primary" aria-label="Nouvel objectif" onClick={() => setOpen({ g: blankGoal({ kind: tab === 'habitudes' ? 'habitude' : 'projet', area: area === 'pro' ? 'pro' : 'perso' }), isNew: true })}>
            <Plus size={22} />
          </button>
        </div>
      </div>
      <div className="tabs-scroll">
        <Segmented label="Onglets" value={tab} onChange={changeTab} options={[{ id: 'habitudes', label: 'Habitudes' }, { id: 'projets', label: 'Projets' }, { id: 'termines', label: 'Terminés' }]} />
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        {(['tout', 'perso', 'pro'] as const).map((a) => <Chip key={a} active={area === a} onClick={() => setArea(a)}>{a === 'tout' ? 'Tout' : a === 'perso' ? 'Perso' : 'Pro'}</Chip>)}
      </div>

      {tab === 'habitudes' &&
        (habits.length === 0 ? (
          <div className="empty">
            <div className="big">🌱</div>
            <p>Pas encore d’habitude suivie.</p>
            <p className="hint small">Par exemple : boire de l’eau tous les jours, lire 3 fois par semaine, marcher 2 fois par semaine. Coche quand c’est fait, sans pression.</p>
          </div>
        ) : (
          <div className="list">
            {habits.map((g) => (
              <div key={g.id} className="list-item gl-habit-wrap" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) setOpen({ g }); }}>
                <HabitRow g={g} />
              </div>
            ))}
            <p className="hint small" style={{ margin: '8px 4px' }}>Touche une habitude pour la modifier. {habits.some((g) => (g.perWeek ?? 7) < 7) ? 'Les jours de la semaine se cochent aussi après coup.' : ''}</p>
          </div>
        ))}

      {tab === 'projets' &&
        (projs.length === 0 ? (
          <div className="empty">
            <div className="big">🎯</div>
            <p>Pas encore d’objectif en cours.</p>
            <p className="hint small">Un objectif à terminer, avec ses étapes à cocher et, si tu veux, une date limite.</p>
          </div>
        ) : (
          projs.map((g) => <GoalCard key={g.id} g={g} tasks={tasks} projectName={pname(g.projectId)} onOpen={() => setOpen({ g })} />)
        ))}

      {tab === 'termines' &&
        (ended.length === 0 ? (
          <p className="empty">Les objectifs atteints, abandonnés ou en pause apparaîtront ici.</p>
        ) : (
          <div className="list">
            {ended.map((g) => (
              <button key={g.id} className="list-item ad-row" onClick={() => setOpen({ g })}>
                <span className="ad-emoji">{g.emoji}</span>
                <span className="grow">
                  <span className="task-title">{g.title}</span>
                  <span className="task-meta">
                    <span>{statusLabel(g)}{g.status === 'atteint' ? ' 🎉' : ''}</span>
                    <span>{g.kind === 'habitude' ? freqLabel(g.perWeek) : `${progress(g, tasks).pct} %`}</span>
                    {g.history[0] && <span>{jourCourt(g.history[0].date)}</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}

      {open && <GoalSheet key={open.g.id} goal={open.g} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  );
}
