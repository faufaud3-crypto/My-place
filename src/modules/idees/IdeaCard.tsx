import { ListChecks, Paperclip } from 'lucide-react';
import { useFileUrl } from '../../core/files';
import { relatif } from '../../core/dates';
import type { Idea } from '../../core/types';

function FirstImage({ id }: { id: string }) {
  const { url, type } = useFileUrl(id);
  if (!url || !type.startsWith('image/')) return null;
  return <img className="idea-img" src={url} alt="" />;
}

export function IdeaCard({ idea, onOpen }: { idea: Idea; onOpen: (i: Idea) => void }) {
  return (
    <button className="idea card" onClick={() => onOpen(idea)}>
      {idea.fileIds[0] && <FirstImage id={idea.fileIds[0]} />}
      {idea.text && <p className="idea-text">{idea.text}</p>}
      <div className="task-meta">
        <span>{relatif(idea.createdAt.slice(0, 10))}</span>
        {idea.fileIds.length > 0 && (
          <span>
            <Paperclip size={13} /> {idea.fileIds.length}
          </span>
        )}
        {idea.taskId && (
          <span>
            <ListChecks size={13} /> devenue une tâche
          </span>
        )}
      </div>
    </button>
  );
}
