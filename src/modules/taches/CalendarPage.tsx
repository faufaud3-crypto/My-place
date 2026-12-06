import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import { addMonths, endOfMonth, endOfWeek, format, parseISO, startOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Search, Star, CalendarPlus, ListPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { db } from '../../core/db';
import { dayLabel, iso, jourLong, shift, today, weekStart } from '../../core/dates';
import type { Task } from '../../core/types';
import { Chip, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { categoryMap, eventsBetween, isOpen, sortTasks, tasksForDay, useCategories, type EventOccurrence } from './logic';
import { TaskItem } from './TaskItem';
import { EventItem } from './EventItem';
import { QuickAdd } from './QuickAdd';
import { useSheets } from './useSheets';
import { isActive, useProjectList } from '../projets/logic';
import { markOf, useCycle } from '../cycle/logic';

type View = 'jour' | 'semaine' | 'mois' | 'liste';
const VIEWS: { id: View; label: string }[] = [
  { id: 'jour', label: 'Jour' },
  { id: 'semaine', label: 'Semaine' },
  { id: 'mois', label: 'Mois' },
  { id: 'liste', label: 'Liste' },
];

export default function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const view = (params.get('vue') as View) || (sessionStorage.getItem('cal.vue') as View) || 'jour';
  const day = params.get('jour') || today();
  const setView = (v: View) => {
    sessionStorage.setItem('cal.vue', v);
    setParams({ vue: v, jour: day }, { replace: true });
  };
  const setDay = (d: string, v: View = view) => setParams({ vue: v, jour: d }, { replace: true });

  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [importantOnly, setImportantOnly] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const projects = useProjectList().filter((p) => isActive(p.status));
  const [adding, setAdding] = useState(false);
  const cats = useCategories();
  const catMap = useMemo(() => categoryMap(cats), [cats]);
  const sheets = useSheets();

  const openTaskId = params.get('tache');
  const openEventId = params.get('rdv');
  useEffect(() => {
    if (!openTaskId && !openEventId) return;
    (async () => {
      if (openTaskId) {
        const t = await db.tasks.get(openTaskId);
        if (t) sheets.openTask(t);
      }
      if (openEventId) {
        const e = await db.events.get(openEventId);
        if (e) sheets.openEvent(e);
      }
      setParams({ vue: view, jour: day }, { replace: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openTaskId, openEventId]);

  const allTasks = useLiveQuery(() => db.tasks.toArray(), []) ?? [];
  const keep = (t: Task) =>
    (!catFilter || t.categoryId === catFilter) && (!importantOnly || t.priority === 'haute') && (!projectFilter || t.projectId === projectFilter);
  const tasks = allTasks.filter(keep);

  const [from, to] = useMemo(() => {
    if (view === 'semaine') return [weekStart(day), shift(weekStart(day), 6)];
    if (view === 'mois') {
      const s = parseISO(day);
      return [weekStart(iso(startOfMonth(s))), iso(endOfWeek(endOfMonth(s), { weekStartsOn: 1 }))];
    }
    return [day, day];
  }, [view, day]);
  const occs =
    useLiveQuery(() => (view === 'liste' ? Promise.resolve([]) : eventsBetween(from, to)), [view, from, to]) ?? [];
  const events = occs.filter((o) => (!catFilter || o.event.categoryId === catFilter) && !projectFilter);

  const dayContent = (d: string) => ({
    tasks: tasksForDay(tasks, d).sort((a, b) => sortTasks(a.task, b.task)),
    events: events.filter((o) => o.date === d),
  });

  const rowProps = { cats: catMap, onOpen: sheets.openTask, onPostpone: sheets.postpone };
  const openOcc = (o: EventOccurrence) => sheets.openEvent(o.event);

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Calendrier</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={21} />
          </Link>
          <button className="icon-btn icon-btn-primary" aria-label="Ajouter" onClick={() => setAdding(true)}>
            <Plus size={22} />
          </button>
        </div>
      </div>

      <Segmented label="Vue" value={view} options={VIEWS} onChange={setView} />

      <div className="chips chips-scroll" style={{ margin: '12px 0' }}>
        <Chip active={!catFilter} onClick={() => setCatFilter(null)}>
          Toutes
        </Chip>
        {cats.map((c) => (
          <Chip key={c.id} color={c.color} active={catFilter === c.id} onClick={() => setCatFilter(catFilter === c.id ? null : c.id)}>
            {c.name}
          </Chip>
        ))}
        <Chip active={importantOnly} onClick={() => setImportantOnly(!importantOnly)}>
          <Star size={13} /> Importantes
        </Chip>
        {projects.length > 0 && (
          <label className={`chip chip-select ${projectFilter ? 'on' : ''}`}>
            {projectFilter ? projects.find((p) => p.id === projectFilter)?.name ?? 'Projet' : 'Projet ▾'}
            <select aria-label="Filtrer par projet" value={projectFilter ?? ''} onChange={(e) => setProjectFilter(e.target.value || null)}>
              <option value="">Tous les projets</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {view === 'jour' && (
        <DayPanel day={day} setDay={setDay} content={dayContent(day)} rowProps={rowProps} openOcc={openOcc} catFilter={catFilter} projectFilter={projectFilter} withNav />
      )}

      {view === 'semaine' && (
        <>
          <NavRow
            label={`Semaine du ${format(parseISO(from), 'd MMM', { locale: fr })}`}
            onPrev={() => setDay(shift(day, -7))}
            onNext={() => setDay(shift(day, 7))}
            onToday={from <= today() && today() <= to ? undefined : () => setDay(today())}
          />
          {Array.from({ length: 7 }, (_, i) => shift(from, i)).map((d) => {
            const c = dayContent(d);
            return (
              <section key={d} className={`week-day ${d === today() ? 'is-today' : ''}`}>
                <button className="week-day-head" onClick={() => setDay(d, 'jour')}>
                  <span>{dayLabel(d)}</span>
                  <ChevronRight size={16} />
                </button>
                {c.events.length + c.tasks.length === 0 ? (
                  <p className="muted small week-empty">Rien de prévu</p>
                ) : (
                  <div className="list">
                    {c.events.map((o) => (
                      <EventItem key={o.event.id + o.date} occ={o} cats={catMap} onOpen={openOcc} />
                    ))}
                    {c.tasks.map(({ task, ghost }) => (
                      <TaskItem key={task.id + d} task={task} ghost={ghost} {...rowProps} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}

      {view === 'mois' && (
        <MonthView
          day={day}
          from={from}
          to={to}
          setDay={setDay}
          dots={(d) => {
            const c = dayContent(d);
            return [
              ...c.events.map((o) => (o.event.categoryId && catMap.get(o.event.categoryId)?.color) || 'var(--accent)'),
              ...c.tasks.filter((x) => isOpen(x.task)).map((x) => (x.task.categoryId && catMap.get(x.task.categoryId)?.color) || 'var(--primary)'),
            ];
          }}
        >
          <DayPanel day={day} setDay={setDay} content={dayContent(day)} rowProps={rowProps} openOcc={openOcc} catFilter={catFilter} projectFilter={projectFilter} />
        </MonthView>
      )}

      {view === 'liste' && <ListView tasks={tasks} rowProps={rowProps} catFilter={catFilter} projectFilter={projectFilter} />}

      {adding && (
        <Sheet title="Ajouter" onClose={() => setAdding(false)}>
          <div className="list">
            <button
              className="list-item"
              onClick={() => {
                setAdding(false);
                sheets.newTask({ date: view === 'liste' ? today() : day, categoryId: catFilter, projectId: projectFilter });
              }}
            >
              <span className="list-icon">
                <ListPlus size={20} />
              </span>
              <span className="grow">Une tâche</span>
            </button>
            <button
              className="list-item"
              onClick={() => {
                setAdding(false);
                sheets.newEvent({ date: view === 'liste' ? today() : day, categoryId: catFilter });
              }}
            >
              <span className="list-icon alt">
                <CalendarPlus size={20} />
              </span>
              <span className="grow">Un rendez-vous ou un événement</span>
            </button>
          </div>
        </Sheet>
      )}
      {sheets.node}
    </>
  );
}

function NavRow({ label, onPrev, onNext, onToday }: { label: string; onPrev: () => void; onNext: () => void; onToday?: () => void }) {
  return (
    <div className="nav-row">
      <button className="icon-btn" onClick={onPrev} aria-label="Précédent">
        <ChevronLeft size={22} />
      </button>
      <strong className="nav-label">{label}</strong>
      {onToday && (
        <button className="chip" onClick={onToday}>
          Aujourd'hui
        </button>
      )}
      <button className="icon-btn" onClick={onNext} aria-label="Suivant">
        <ChevronRight size={22} />
      </button>
    </div>
  );
}

type RowProps = { cats: ReturnType<typeof categoryMap>; onOpen: (t: Task) => void; onPostpone: (t: Task) => void };

function DayPanel({
  day, setDay, content, rowProps, openOcc, catFilter, projectFilter, withNav,
}: {
  projectFilter: string | null;
  day: string;
  setDay: (d: string) => void;
  content: { tasks: { task: Task; ghost: boolean }[]; events: EventOccurrence[] };
  rowProps: RowProps;
  openOcc: (o: EventOccurrence) => void;
  catFilter: string | null;
  withNav?: boolean;
}) {
  const [showDone, setShowDone] = useState(false);
  const open = content.tasks.filter((x) => isOpen(x.task));
  const done = content.tasks.filter((x) => !isOpen(x.task));
  const label = dayLabel(day);
  return (
    <>
      {withNav ? (
        <NavRow label={label} onPrev={() => setDay(shift(day, -1))} onNext={() => setDay(shift(day, 1))} onToday={day === today() ? undefined : () => setDay(today())} />
      ) : (
        <h2 className="section-title">{label}</h2>
      )}
      <QuickAdd date={day} categoryId={catFilter} projectId={projectFilter} />
      {content.events.length > 0 && (
        <div className="list" style={{ marginBottom: 12 }}>
          {content.events.map((o) => (
            <EventItem key={o.event.id + o.date} occ={o} cats={rowProps.cats} onOpen={openOcc} />
          ))}
        </div>
      )}
      {open.length > 0 ? (
        <div className="list">
          {open.map(({ task, ghost }) => (
            <TaskItem key={task.id} task={task} ghost={ghost} {...rowProps} />
          ))}
        </div>
      ) : (
        content.events.length === 0 && (
          <div className="empty small">
            <p>Rien de prévu{day === today() ? " aujourd'hui" : ''}. Profite 🌿</p>
          </div>
        )
      )}
      {done.length > 0 && (
        <>
          <button className="link-btn" onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Masquer' : 'Voir'} les tâches terminées ({done.length})
          </button>
          {showDone && (
            <div className="list">
              {done.map(({ task }) => (
                <TaskItem key={task.id} task={task} {...rowProps} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function MonthView({
  day, from, to, setDay, dots, children,
}: { day: string; from: string; to: string; setDay: (d: string) => void; dots: (d: string) => string[]; children: React.ReactNode }) {
  const month = parseISO(day);
  const cells = [];
  for (let d = from; d <= to; d = shift(d, 1)) cells.push(d);
  const t0 = today();
  const cycle = useCycle();
  const showCycle = !!cycle?.prefs.showInCalendar;
  return (
    <>
      <NavRow
        label={format(month, 'MMMM yyyy', { locale: fr })}
        onPrev={() => setDay(iso(startOfMonth(addMonths(month, -1))))}
        onNext={() => setDay(iso(startOfMonth(addMonths(month, 1))))}
        onToday={day.slice(0, 7) === t0.slice(0, 7) ? undefined : () => setDay(t0)}
      />
      <div className="month card">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => (
          <div key={i} className="month-head">
            {j}
          </div>
        ))}
        {cells.map((d) => {
          const ds = dots(d);
          const out = parseISO(d).getMonth() !== month.getMonth();
          const cm = showCycle && cycle ? markOf(d, cycle, t0) : null;
          return (
            <button
              key={d}
              className={`month-cell ${out ? 'out' : ''} ${d === t0 ? 'today' : ''} ${d === day ? 'sel' : ''} ${cm ? 'cyc-' + cm : ''}`}
              onClick={() => setDay(d)}
              aria-label={jourLong(d)}
            >
              <span className="num">{parseISO(d).getDate()}</span>
              <span className="dots">
                {ds.slice(0, 4).map((c, i) => (
                  <i key={i} style={{ background: c }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {children}
    </>
  );
}

function ListView({ tasks, rowProps, catFilter, projectFilter }: { tasks: Task[]; rowProps: RowProps; catFilter: string | null; projectFilter: string | null }) {
  const [showDone, setShowDone] = useState(false);
  const t0 = today();
  const endWeek = shift(weekStart(t0), 6);
  const open = tasks.filter(isOpen).sort(sortTasks);
  const groups: { title: string; items: Task[]; hint?: string }[] = [
    { title: 'À replanifier', items: open.filter((t) => t.date && t.date < t0), hint: 'Elles attendent tranquillement une nouvelle date.' },
    { title: "Aujourd'hui", items: open.filter((t) => t.date === t0) },
    { title: 'Demain', items: open.filter((t) => t.date === shift(t0, 1)) },
    { title: 'Cette semaine', items: open.filter((t) => t.date && t.date > shift(t0, 1) && t.date <= endWeek) },
    { title: 'Plus tard', items: open.filter((t) => t.date && t.date > endWeek).sort((a, b) => a.date!.localeCompare(b.date!)) },
    { title: 'Sans date', items: open.filter((t) => !t.date) },
  ];
  const done = tasks
    .filter((t) => !isOpen(t))
    .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''))
    .slice(0, 50);
  const empty = groups.every((g) => !g.items.length);
  return (
    <>
      <QuickAdd date={null} categoryId={catFilter} projectId={projectFilter} placeholder="Ajouter une tâche sans date…" />
      {empty && (
        <div className="empty">
          <p>Aucune tâche en cours. Tout est calme ✨</p>
        </div>
      )}
      {groups
        .filter((g) => g.items.length)
        .map((g) => (
          <section key={g.title}>
            <h2 className="section-title">
              {g.title} <span className="count">{g.items.length}</span>
            </h2>
            {g.hint && <p className="muted small group-hint">{g.hint}</p>}
            <div className="list">
              {g.items.map((t) => (
                <TaskItem key={t.id} task={t} showDate={g.title !== "Aujourd'hui" && g.title !== 'Demain'} {...rowProps} />
              ))}
            </div>
          </section>
        ))}
      {done.length > 0 && (
        <>
          <button className="link-btn" onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Masquer' : 'Voir'} les tâches terminées
          </button>
          {showDone && (
            <div className="list">
              {done.map((t) => (
                <TaskItem key={t.id} task={t} {...rowProps} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
