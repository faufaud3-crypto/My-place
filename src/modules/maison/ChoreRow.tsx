import { ListChecks } from 'lucide-react';
import { daysBetween, relatif, suisse, today } from '../../core/dates';
import type { Chore, Person, Room } from '../../core/types';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { formatMinutes } from '../taches/logic';
import { assigneeInfo, dueInfo, freqLabel, markChoreDone, undoToday } from './logic';

export function lastDoneLabel(c: Chore, t0 = today()): string {
  if (!c.lastDone) return 'Pas encore faite';
  const n = daysBetween(c.lastDone, t0);
  if (n <= 0) return "Faite aujourd'hui";
  if (n === 1) return 'Faite hier';
  return `Faite il y a ${n} jours`;
}

/** Une ligne de tâche ménagère, avec la case « c'est fait ». */
export function ChoreRow({
  chore, rooms, people, onOpen, showRoom,
}: { chore: Chore; rooms: Room[]; people: Person[]; onOpen: (c: Chore) => void; showRoom?: boolean }) {
  const toast = useToast();
  const t0 = today();
  const who = assigneeInfo(chore.assignee, people);
  const room = showRoom && chore.roomId ? rooms.find((r) => r.id === chore.roomId) : undefined;
  const due = dueInfo(chore, t0);
  const doneToday = chore.lastDone === t0;
  const subDone = chore.subtasks.filter((s) => s.done).length;
  return (
    <div className={`task ${doneToday && !due.ready ? 'is-done-soft' : ''}`} onClick={() => onOpen(chore)}>
      <CheckCircle
        done={doneToday && !due.ready}
        label="C’est fait"
        onClick={async () => {
          if (doneToday && !due.ready) {
            const undo = await undoToday(chore);
            if (undo) toast('Décochée', { label: 'Annuler', run: undo });
            return;
          }
          const r = await markChoreDone(chore);
          toast(r.next ? `C’est fait ✓ Prochaine fois : ${relatif(r.next)}` : 'C’est fait ✓', { label: 'Annuler', run: r.undo });
        }}
      />
      <div className="grow">
        <div className="task-title">{chore.name}</div>
        <div className="task-meta">
          {room && <span>{room.name}</span>}
          <span>{freqLabel(chore.freq)}</span>
          {who && (
            <span className="meta-cat">
              <span className="dot" style={{ background: who.color }} />
              {who.name}
            </span>
          )}
          {chore.estimatedMin ? <span>{formatMinutes(chore.estimatedMin)}</span> : null}
          {chore.subtasks.length > 0 && (
            <span>
              <ListChecks size={13} /> {subDone}/{chore.subtasks.length}
            </span>
          )}
        </div>
        <div className="task-meta">
          <span>{lastDoneLabel(chore, t0)}</span>
          {due.ready ? (
            <span className="tag tag-soft">{due.label}</span>
          ) : chore.nextDue ? (
            <span>Prochaine : {daysBetween(t0, chore.nextDue) < 7 ? relatif(chore.nextDue) : suisse(chore.nextDue)}</span>
          ) : (
            <span>{due.label}</span>
          )}
        </div>
      </div>
    </div>
  );
}
