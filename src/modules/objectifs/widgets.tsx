import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Target } from 'lucide-react';
import { db } from '../../core/db';
import type { WidgetDef } from '../../core/modules';
import { HabitRow } from './ObjectifsPage';
import { deadlineText, isActive, progress } from './logic';

function GoalsWidget() {
  const data = useLiveQuery(async () => ({ goals: await db.goals.toArray(), tasks: await db.tasks.toArray() }), []);
  if (!data) return null;
  const habits = data.goals.filter((g) => g.kind === 'habitude' && isActive(g));
  const next = data.goals.filter((g) => g.kind === 'projet' && isActive(g)).sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))[0];
  if (!habits.length && !next) return null;
  return (
    <section className="widget card">
      <div className="widget-head">
        <Target size={18} />
        <h2>Mes habitudes</h2>
        <Link className="link-btn" to="/objectifs">Objectifs</Link>
      </div>
      {habits.map((g) => <HabitRow key={g.id} g={g} compact />)}
      {next && (
        <Link to={`/objectifs?objectif=${next.id}`} className="gl-widget-goal">
          <span className="grow">{next.emoji} {next.title}{deadlineText(next) ? <span className="hint small"> · {deadlineText(next)}</span> : null}</span>
          <span className="hint small">{progress(next, data.tasks).pct} %</span>
        </Link>
      )}
    </section>
  );
}

export const GOAL_WIDGETS: WidgetDef[] = [
  { id: 'objectifs-habitudes', title: 'Mes habitudes', description: 'Coche tes habitudes du jour et vois ton objectif le plus proche.', component: GoalsWidget, defaultVisible: true },
];
