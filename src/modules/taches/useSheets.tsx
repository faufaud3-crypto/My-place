import { useState } from 'react';
import type { CalEvent, Task } from '../../core/types';
import { TaskSheet } from './TaskSheet';
import { EventSheet } from './EventSheet';
import { PostponeSheet } from './PostponeSheet';
import { blankEvent, blankTask } from './logic';

type Open =
  | { kind: 'task'; task: Task; isNew?: boolean }
  | { kind: 'event'; event: CalEvent; isNew?: boolean }
  | { kind: 'postpone'; task: Task }
  | null;

/** Gère l'ouverture des fenêtres tâche / rendez-vous / report depuis n'importe quel écran. */
export function useSheets() {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return {
    openTask: (task: Task) => setOpen({ kind: 'task', task }),
    newTask: (partial?: Partial<Task>) => setOpen({ kind: 'task', task: blankTask(partial), isNew: true }),
    openEvent: (event: CalEvent) => setOpen({ kind: 'event', event }),
    newEvent: (partial?: Partial<CalEvent>) => setOpen({ kind: 'event', event: blankEvent(partial), isNew: true }),
    postpone: (task: Task) => setOpen({ kind: 'postpone', task }),
    node:
      open?.kind === 'task' ? (
        <TaskSheet task={open.task} isNew={open.isNew} onClose={close} />
      ) : open?.kind === 'event' ? (
        <EventSheet event={open.event} isNew={open.isNew} onClose={close} />
      ) : open?.kind === 'postpone' ? (
        <PostponeSheet task={open.task} onClose={close} />
      ) : null,
  };
}
