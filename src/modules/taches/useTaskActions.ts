import { useToast } from '../../components/Toast';
import { relatif } from '../../core/dates';
import type { Task } from '../../core/types';
import { completeTask, deleteTask, postponeTask, reopenTask, toggleFocus } from './logic';

/** Actions sur les tâches, avec un petit message et « Annuler ». */
export function useTaskActions() {
  const toast = useToast();
  return {
    async toggleDone(t: Task) {
      if (t.status === 'fait') {
        await reopenTask(t);
        return;
      }
      const { undo, next } = await completeTask(t);
      toast(next ? `Bravo ✓ Prochaine fois : ${relatif(next).toLowerCase()}` : 'Bravo, c’est fait ✓', {
        label: 'Annuler',
        run: undo,
      });
    },
    async postpone(t: Task, date: string | null) {
      const undo = await postponeTask(t, date);
      toast(date ? `Déplacée à ${relatif(date).toLowerCase()}` : 'Gardée sans date, pour plus tard', {
        label: 'Annuler',
        run: undo,
      });
    },
    async remove(t: Task) {
      const undo = await deleteTask(t);
      toast('Tâche supprimée', { label: 'Annuler', run: undo });
    },
    async focus(t: Task) {
      const ok = await toggleFocus(t);
      if (!ok) toast('Tu as déjà 3 priorités aujourd’hui. Retire-en une pour en choisir une autre.');
    },
  };
}
