import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarHeart, Feather, Leaf, Plus, Star, Sun } from 'lucide-react';
import { db } from '../../core/db';
import { relatif, shift, today } from '../../core/dates';
import type { WidgetDef, WidgetProps } from '../../core/modules';
import type { Task } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import {
  MAX_FOCUS, categoryMap, dayLoad, eventsBetween, formatMinutes, isOpen, postponeTask, sortTasks, toggleFocus, useCategories,
} from './logic';
import { TaskItem, CheckCircle } from './TaskItem';
import { EventItem } from './EventItem';
import { QuickAdd } from './QuickAdd';
import { useSheets } from './useSheets';
import { useTaskActions } from './useTaskActions';

function useToday() {
  const t0 = today();
  const tasks = useLiveQuery(
    () => db.tasks.filter((t) => t.date === t0 || t.dueDate === t0 || t.reviewDate === t0 || t.focusDate === t0).toArray(),
    [t0],
  );
  const events = useLiveQuery(() => eventsBetween(t0, t0), [t0]);
  return { t0, tasks, events };
}

function Widget({ title, icon, children, action }: { title: string; icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="widget card">
      <div className="widget-head">
        {icon}
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ---------------- Ma journée (charge) ---------------- */

function JourneeWidget() {
  const { t0, tasks, events } = useToday();
  if (!tasks || !events) return null;
  const dayTasks = tasks.filter((t) => t.date === t0);
  const { minutes, level } = dayLoad(dayTasks, events.map((o) => o.event));
  const open = dayTasks.filter(isOpen).length;
  const done = dayTasks.length - open;
  const label = { legere: 'Journée légère', equilibree: 'Journée équilibrée', chargee: 'Journée bien remplie' }[level];
  const Icon = { legere: Feather, equilibree: Leaf, chargee: Sun }[level];
  const mot = {
    legere: 'De la place pour respirer 🌿',
    equilibree: 'Un bon rythme, à ton allure.',
    chargee: 'Garde l’essentiel, le reste peut attendre 🌸',
  }[level];
  return (
    <section className={`widget card load load-${level}`}>
      <div className="load-icon">
        <Icon size={22} />
      </div>
      <div className="grow">
        <strong>{label}</strong>
        <div className="muted small">
          {open} tâche{open > 1 ? 's' : ''} · {events.length} rendez-vous{minutes ? ` · env. ${formatMinutes(minutes)}` : ''}
          {done > 0 ? ` · ${done} faite${done > 1 ? 's' : ''} ✓` : ''}
        </div>
        <div className="small" style={{ marginTop: 2 }}>{mot}</div>
      </div>
    </section>
  );
}

/* ---------------- 3 priorités ---------------- */

function FocusPicker({ onClose }: { onClose: () => void }) {
  const t0 = today();
  const toast = useToast();
  const cats = categoryMap(useCategories());
  const candidates = useLiveQuery(
    () => db.tasks.filter((t) => isOpen(t) && (t.date === null || t.date <= t0 || t.focusDate === t0)).toArray(),
    [t0],
  );
  const sorted = (candidates ?? []).sort((a, b) => {
    const r = (t: Task) => (t.date === t0 ? 0 : t.date && t.date < t0 ? 1 : 2);
    return r(a) - r(b) || sortTasks(a, b);
  });
  const count = sorted.filter((t) => t.focusDate === t0).length;
  return (
    <Sheet title="Mes 3 priorités du jour" onClose={onClose}>
      <p className="muted small" style={{ marginTop: 0 }}>
        Choisis jusqu’à 3 tâches qui comptent vraiment aujourd’hui ({count}/{MAX_FOCUS}).
      </p>
      {candidates && sorted.length === 0 && <p className="empty">Aucune tâche à choisir. Ajoute-en une juste en dessous.</p>}
      <div className="list">
        {sorted.map((t) => {
          const on = t.focusDate === t0;
          return (
            <button
              key={t.id}
              className="list-item"
              onClick={async () => {
                const ok = await toggleFocus(t, t0);
                if (!ok) toast('Tu as déjà 3 priorités. Retire-en une d’abord.');
              }}
            >
              <Star size={20} color="var(--primary)" fill={on ? 'var(--primary)' : 'none'} />
              <span className="grow">
                {t.title}
                <div className="hint">
                  {t.date ? relatif(t.date) : 'Sans date'}
                  {t.categoryId && cats.get(t.categoryId) ? ` · ${cats.get(t.categoryId)!.name}` : ''}
                </div>
              </span>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 12 }}>
        <QuickAdd date={t0} placeholder="Nouvelle tâche pour aujourd’hui…" />
      </div>
      <button className="btn btn-block" onClick={onClose} style={{ marginTop: 8 }}>
        C’est bon
      </button>
    </Sheet>
  );
}

function PrioritesWidget() {
  const { t0, tasks } = useToday();
  const [pick, setPick] = useState(false);
  const sheets = useSheets();
  const cats = categoryMap(useCategories());
  if (!tasks) return null;
  const focus = tasks.filter((t) => t.focusDate === t0).sort((a, b) => (a.focusOrder ?? 0) - (b.focusOrder ?? 0));
  const allDone = focus.length > 0 && focus.every((t) => !isOpen(t));
  return (
    <Widget
      title="Mes 3 priorités"
      icon={<Star size={18} />}
      action={
        <button className="link-btn" onClick={() => setPick(true)}>
          {focus.length ? 'Modifier' : 'Choisir'}
        </button>
      }
    >
      {focus.length === 0 ? (
        <button className="slot" onClick={() => setPick(true)}>
          <Plus size={18} /> Qu’est-ce qui compte le plus aujourd’hui ?
        </button>
      ) : (
        <div className="list list-flat">
          {focus.map((t) => (
            <TaskItem key={t.id} task={t} cats={cats} onOpen={sheets.openTask} />
          ))}
          {focus.length < MAX_FOCUS && (
            <button className="slot" onClick={() => setPick(true)}>
              <Plus size={16} /> Ajouter une priorité
            </button>
          )}
        </div>
      )}
      {allDone && <p className="small cheer">Tes priorités sont faites. Bravo ✨</p>}
      {pick && <FocusPicker onClose={() => setPick(false)} />}
      {sheets.node}
    </Widget>
  );
}

/* ---------------- Tâches du jour ---------------- */

function TachesWidget({ options, simplified }: WidgetProps) {
  const { t0, tasks } = useToday();
  const sheets = useSheets();
  const cats = categoryMap(useCategories());
  if (!tasks) return null;
  let list = tasks.filter((t) => t.focusDate !== t0 && (options.faites || isOpen(t)));
  const hiddenCount = simplified ? list.filter((t) => t.priority !== 'haute' && isOpen(t)).length : 0;
  if (simplified) list = list.filter((t) => t.priority === 'haute');
  list.sort(sortTasks);
  return (
    <Widget
      title={simplified ? 'L’essentiel du jour' : 'Tâches du jour'}
      icon={<CalendarHeart size={18} />}
      action={
        <Link className="link-btn" to="/calendrier?vue=jour">
          Calendrier
        </Link>
      }
    >
      {list.length === 0 && (
        <p className="muted small widget-empty">
          {simplified ? 'Aucune tâche importante aujourd’hui.' : 'Aucune autre tâche prévue aujourd’hui.'}
        </p>
      )}
      {list.length > 0 && (
        <div className="list list-flat">
          {list.map((t) => (
            <TaskItem key={t.id} task={t} cats={cats} onOpen={sheets.openTask} onPostpone={sheets.postpone} />
          ))}
        </div>
      )}
      {simplified && hiddenCount > 0 && (
        <p className="muted small" style={{ margin: '8px 4px 0' }}>
          {hiddenCount} autre{hiddenCount > 1 ? 's' : ''} tâche{hiddenCount > 1 ? 's' : ''} en pause pour aujourd’hui.
        </p>
      )}
      {options.ajout && !simplified && (
        <div style={{ marginTop: 8 }}>
          <QuickAdd date={t0} />
        </div>
      )}
      {sheets.node}
    </Widget>
  );
}

/* ---------------- Rendez-vous ---------------- */

function AgendaWidget({ options }: WidgetProps) {
  const t0 = today();
  const end = options.demain ? shift(t0, 1) : t0;
  const occs = useLiveQuery(() => eventsBetween(t0, end), [t0, end]);
  const sheets = useSheets();
  const cats = categoryMap(useCategories());
  if (!occs) return null;
  const groups = options.demain ? [t0, shift(t0, 1)] : [t0];
  return (
    <Widget
      title="Rendez-vous"
      icon={<CalendarHeart size={18} />}
      action={
        <button className="link-btn" onClick={() => sheets.newEvent({ date: t0 })}>
          Ajouter
        </button>
      }
    >
      {groups.map((d) => {
        const list = occs.filter((o) => o.date === d);
        return (
          <div key={d}>
            {options.demain && <div className="mini-title">{relatif(d)}</div>}
            {list.length === 0 ? (
              <p className="muted small widget-empty">Aucun rendez-vous{d === t0 ? " aujourd'hui" : ''}.</p>
            ) : (
              <div className="list list-flat">
                {list.map((o) => (
                  <EventItem key={o.event.id + o.date} occ={o} cats={cats} onOpen={(x) => sheets.openEvent(x.event)} />
                ))}
              </div>
            )}
          </div>
        );
      })}
      {sheets.node}
    </Widget>
  );
}

function AvenirWidget() {
  const t0 = today();
  const occs = useLiveQuery(() => eventsBetween(shift(t0, 1), shift(t0, 7)), [t0]);
  const sheets = useSheets();
  const cats = categoryMap(useCategories());
  if (!occs) return null;
  return (
    <Widget title="Les 7 prochains jours" icon={<CalendarHeart size={18} />}>
      {occs.length === 0 ? (
        <p className="muted small widget-empty">Aucun rendez-vous cette semaine.</p>
      ) : (
        <div className="list list-flat">
          {occs.slice(0, 8).map((o) => (
            <div key={o.event.id + o.date}>
              <div className="mini-title">{relatif(o.date)}</div>
              <EventItem occ={o} cats={cats} onOpen={(x) => sheets.openEvent(x.event)} />
            </div>
          ))}
        </div>
      )}
      {sheets.node}
    </Widget>
  );
}

/* ---------------- À replanifier ---------------- */

function ReplanifierWidget() {
  const t0 = today();
  const tasks = useLiveQuery(() => db.tasks.where('date').below(t0).filter(isOpen).toArray(), [t0]);
  const [expanded, setExpanded] = useState(false);
  const sheets = useSheets();
  const toast = useToast();
  const catList = categoryMap(useCategories());
  const actions = useTaskActions();
  if (!tasks || tasks.length === 0) return null;
  const shown = expanded ? tasks : tasks.slice(0, 3);
  return (
    <Widget title="À replanifier" icon={<Leaf size={18} />}>
      <p className="muted small" style={{ margin: '0 4px 8px' }}>
        {tasks.length} tâche{tasks.length > 1 ? 's' : ''} d’avant attend{tasks.length > 1 ? 'ent' : ''} tranquillement une nouvelle date.
      </p>
      <div className="list list-flat">
        {shown.map((t) => (
          <div key={t.id} className="row-inline replan">
            <CheckCircle done={false} label="Marquer comme faite" onClick={() => actions.toggleDone(t)} />
            <button className="grow replan-title" onClick={() => sheets.openTask(t)}>
              {t.title}
              <span className="hint">
                prévue {relatif(t.date!).toLowerCase()}
                {t.categoryId && catList.get(t.categoryId) ? ` · ${catList.get(t.categoryId)!.name}` : ''}
              </span>
            </button>
            <button className="chip" onClick={() => postponeTask(t, t0)}>
              Aujourd’hui
            </button>
            <button className="chip" onClick={() => sheets.postpone(t)}>
              Autre…
            </button>
          </div>
        ))}
      </div>
      <div className="btn-row">
        {tasks.length > 3 && (
          <button className="btn btn-ghost btn-small" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Voir moins' : `Voir les ${tasks.length}`}
          </button>
        )}
        <button
          className="btn btn-soft btn-small"
          onClick={async () => {
            const snaps = structuredClone(tasks);
            for (const t of tasks) await postponeTask(t, t0);
            toast('Tout est sur aujourd’hui', { label: 'Annuler', run: () => db.tasks.bulkPut(snaps).then(() => {}) });
          }}
        >
          Tout sur aujourd’hui
        </button>
        <button
          className="btn btn-ghost btn-small"
          onClick={async () => {
            const snaps = structuredClone(tasks);
            for (const t of tasks) await postponeTask(t, null);
            toast('Gardées sans date, pour plus tard', { label: 'Annuler', run: () => db.tasks.bulkPut(snaps).then(() => {}) });
          }}
        >
          Plus tard
        </button>
      </div>
      {sheets.node}
    </Widget>
  );
}

export const TASK_WIDGETS: WidgetDef[] = [
  { id: 'journee', title: 'Ma journée', description: 'Journée légère ou chargée, en un coup d’œil.', component: JourneeWidget, defaultVisible: true, essential: true },
  { id: 'priorites', title: 'Mes 3 priorités', description: 'Les trois choses qui comptent aujourd’hui.', component: PrioritesWidget, defaultVisible: true, essential: true },
  {
    id: 'agenda', title: 'Rendez-vous du jour', description: 'Tes rendez-vous et événements.', component: AgendaWidget, defaultVisible: true, essential: true,
    options: [{ id: 'demain', label: 'Afficher aussi demain', default: false }],
  },
  {
    id: 'taches', title: 'Tâches du jour', description: 'Les tâches prévues aujourd’hui.', component: TachesWidget, defaultVisible: true, essential: true,
    options: [
      { id: 'faites', label: 'Afficher les tâches faites', default: true },
      { id: 'ajout', label: 'Champ d’ajout rapide', default: true },
    ],
  },
  { id: 'replanifier', title: 'À replanifier', description: 'Les tâches d’avant, à reprendre quand tu veux.', component: ReplanifierWidget, defaultVisible: true },
  { id: 'avenir', title: 'Les 7 prochains jours', description: 'Tes prochains rendez-vous.', component: AvenirWidget, defaultVisible: false },
];

