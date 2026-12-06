import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Dumbbell, Play } from 'lucide-react';
import { db } from '../../core/db';
import { today, weekStart } from '../../core/dates';
import type { WidgetDef } from '../../core/modules';
import { doneSets, minutesLabel, plannedOn, workoutSeconds } from './logic';

function SportWidget() {
  const t0 = today();
  const data = useLiveQuery(async () => {
    const [programs, workouts, exercises, sessions] = await Promise.all([db.spPrograms.toArray(), db.spWorkouts.toArray(), db.spExercises.toArray(), db.spSessions.where('date').aboveOrEqual(weekStart(t0)).toArray()]);
    return { plan: plannedOn(t0, programs, workouts), exercises, sessions, hasProgram: programs.some((p) => p.active && p.days.length) };
  }, [t0]);
  if (!data) return null;
  const running = data.sessions.find((s) => s.status === 'en_cours');
  const doneToday = data.sessions.filter((s) => s.status === 'faite' && s.date === t0);
  const week = data.sessions.filter((s) => s.status === 'faite').length;
  const todo = data.plan.filter(({ workout }) => !doneToday.some((s) => s.workoutId === workout.id));
  return (
    <section className="widget card">
      <div className="widget-head">
        <Dumbbell size={18} />
        <h2>Sport</h2>
        <Link className="link-btn" to="/sport">Ouvrir</Link>
      </div>
      {running ? (
        <Link className="sp-widget-row" to="/sport?encours=1">
          <span className="grow"><strong>Séance en cours : {running.name}</strong><span className="hint small" style={{ display: 'block' }}>{doneSets(running)} séries faites · reprendre</span></span>
          <Play size={18} />
        </Link>
      ) : todo.length ? (
        todo.map(({ program, workout }) => (
          <Link key={workout.id + program.id} className="sp-widget-row" to={`/sport?commencer=${workout.id}&programme=${program.id}`}>
            <span className="grow"><strong>{workout.emoji} {workout.name}</strong><span className="hint small" style={{ display: 'block' }}>Prévu aujourd’hui · {minutesLabel(workoutSeconds(workout.items, data.exercises))}</span></span>
            <Play size={18} />
          </Link>
        ))
      ) : (
        <p className="muted small widget-empty">
          {doneToday.length ? 'Séance faite aujourd’hui, bravo 💪' : data.hasProgram ? 'Jour de repos 🌿' : 'Aucune séance prévue aujourd’hui.'}
        </p>
      )}
      <p className="hint small" style={{ margin: '6px 2px 0' }}>{week ? `${week} séance${week > 1 ? 's' : ''} cette semaine` : 'Pas encore de séance cette semaine, rien ne presse.'}</p>
    </section>
  );
}

export const SPORT_WIDGETS: WidgetDef[] = [
  {
    id: 'sport-jour',
    title: 'Sport',
    description: 'La séance prévue aujourd’hui par ton programme, ou la séance en cours.',
    component: SportWidget,
    defaultVisible: true,
  },
];
