import { useState } from 'react';
import { Plus } from 'lucide-react';
import { db } from '../../core/db';
import { blankTask } from './logic';
import { logProject } from '../projets/logic';
import { useToast } from '../../components/Toast';

/** Ajout rapide : on tape, on valide, c'est enregistré. */
export function QuickAdd({ date, categoryId, projectId, placeholder }: { date: string | null; categoryId?: string | null; projectId?: string | null; placeholder?: string }) {
  const [text, setText] = useState('');
  const toast = useToast();
  return (
    <form
      className="quick-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const title = text.trim();
        if (!title) return;
        const important = title.endsWith('!');
        await db.tasks.add(
          blankTask({ title: important ? title.replace(/!+$/, '').trim() : title, date, categoryId: categoryId ?? null, projectId: projectId ?? null, priority: important ? 'haute' : 'normale' }),
        );
        if (projectId) await logProject(projectId, `Nouvelle tâche : ${title}`);
        setText('');
        toast('Tâche ajoutée');
      }}
    >
      <Plus size={20} />
      <input
        className="input input-plain"
        placeholder={placeholder ?? 'Ajouter une tâche…'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        enterKeyHint="done"
      />
      {text.trim() && (
        <button className="btn btn-small" type="submit">
          Ajouter
        </button>
      )}
    </form>
  );
}
