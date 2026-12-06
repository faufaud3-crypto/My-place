import { MapPin, Repeat } from 'lucide-react';
import type { Category } from '../../core/types';
import type { EventOccurrence } from './logic';

export function EventItem({
  occ, cats, onOpen,
}: { occ: EventOccurrence; cats: Map<string, Category>; onOpen: (o: EventOccurrence) => void }) {
  const e = occ.event;
  const cat = e.categoryId ? cats.get(e.categoryId) : undefined;
  return (
    <div className="event" onClick={() => onOpen(occ)} style={{ borderLeftColor: cat?.color ?? 'var(--accent)' }}>
      <div className="event-time">{e.allDay ? 'Journée' : e.start}{!e.allDay && e.end ? <small>{e.end}</small> : null}</div>
      <div className="grow">
        <div className="task-title">{e.title}</div>
        {(e.location || e.recurrence) && (
          <div className="task-meta">
            {e.location && (
              <span>
                <MapPin size={13} /> {e.location}
              </span>
            )}
            {e.recurrence && (
              <span>
                <Repeat size={13} />
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
