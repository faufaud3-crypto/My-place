import { CalendarClock, Check, ListChecks, Paperclip, Repeat, Star } from 'lucide-react';
import { relatif, suisse, today } from '../../core/dates';
import type { Category, Task } from '../../core/types';
import { formatMinutes } from './logic';
import { useTaskActions } from './useTaskActions';
import { useProjectList } from '../projets/logic';

export function CheckCircle({ done, onClick, label }: { done: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      className={`check ${done ? 'done' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      aria-pressed={done}
    >
      {done && <Check size={16} strokeWidth={3} />}
    </button>
  );
}

/** Une ligne de tâche : case à cocher, titre, petites infos. */
export function TaskItem({
  task, cats, onOpen, onPostpone, ghost, showDate,
}: {
  task: Task;
  cats: Map<string, Category>;
  onOpen: (t: Task) => void;
  onPostpone?: (t: Task) => void;
  ghost?: boolean;
  showDate?: boolean;
}) {
  const actions = useTaskActions();
  const project = useProjectList().find((p) => p.id === task.projectId);
  const cat = task.categoryId ? cats.get(task.categoryId) : undefined;
  const done = task.status === 'fait';
  const subDone = task.subtasks.filter((s) => s.done).length;
  const t0 = today();
  const meta: React.ReactNode[] = [];
  if (cat) meta.push(<span key="c" className="meta-cat"><span className="dot" style={{ background: cat.color }} />{cat.name}</span>);
  if (project) meta.push(<span key="p" className="meta-cat"><span className="dot dot-sq" style={{ background: project.color }} />{project.name}</span>);
  if (showDate && task.date) meta.push(<span key="d">{relatif(task.date)}</span>);
  if (task.estimatedMin) meta.push(<span key="m">{formatMinutes(task.estimatedMin)}</span>);
  if (task.subtasks.length) meta.push(<span key="s"><ListChecks size={13} /> {subDone}/{task.subtasks.length}</span>);
  if (task.recurrence) meta.push(<span key="r"><Repeat size={13} /></span>);
  if (task.fileIds?.length) meta.push(<span key="f"><Paperclip size={13} /></span>);
  if (task.dueDate) meta.push(<span key="e">Échéance {task.dueDate === t0 ? "aujourd'hui" : suisse(task.dueDate)}</span>);
  if (task.reviewDate) meta.push(<span key="v">À revoir le {suisse(task.reviewDate)}</span>);
  if (task.status === 'en_cours') meta.push(<span key="st" className="tag">En cours</span>);
  if (task.status === 'en_attente') meta.push(<span key="st" className="tag">En attente</span>);

  return (
    <div className={`task ${done ? 'is-done' : ''} ${ghost ? 'is-ghost' : ''}`} onClick={() => onOpen(task)}>
      {ghost ? (
        <span className="check ghost"><Repeat size={13} /></span>
      ) : (
        <CheckCircle done={done} onClick={() => actions.toggleDone(task)} label={done ? 'Marquer comme à faire' : 'Marquer comme faite'} />
      )}
      <div className="grow">
        <div className="task-title">
          {task.priority === 'haute' && <span className="prio" aria-label="Importante">!</span>}
          {task.title || 'Sans titre'}
        </div>
        {meta.length > 0 && <div className="task-meta">{meta}</div>}
      </div>
      {task.focusDate === t0 && !done && <Star size={16} className="focus-star" fill="currentColor" />}
      {onPostpone && !done && !ghost && (
        <button
          type="button"
          className="icon-btn"
          aria-label="Reporter"
          onClick={(e) => {
            e.stopPropagation();
            onPostpone(task);
          }}
        >
          <CalendarClock size={19} />
        </button>
      )}
    </div>
  );
}
