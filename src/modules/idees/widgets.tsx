import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb } from 'lucide-react';
import { db } from '../../core/db';
import type { WidgetDef } from '../../core/modules';
import type { Idea } from '../../core/types';
import { IdeaCaptureSheet } from './IdeaCaptureSheet';
import { IdeaSheet } from './IdeaSheet';
import { ideaTitle } from './logic';

function IdeesWidget() {
  const inbox = useLiveQuery(() => db.ideas.where('status').equals('inbox').reverse().sortBy('createdAt'), []);
  const [capture, setCapture] = useState(false);
  const [open, setOpen] = useState<Idea | null>(null);
  if (!inbox) return null;
  return (
    <section className="widget card">
      <div className="widget-head">
        <Lightbulb size={18} />
        <h2>Boîte à idées</h2>
        <Link className="link-btn" to="/idees">
          {inbox.length ? `${inbox.length} à trier` : 'Ouvrir'}
        </Link>
      </div>
      {inbox.length > 0 && (
        <div className="list list-flat">
          {inbox.slice(0, 2).map((i) => (
            <button key={i.id} className="list-item" onClick={() => setOpen(i)}>
              <span className="grow">{ideaTitle(i)}</span>
            </button>
          ))}
        </div>
      )}
      <button className="slot" onClick={() => setCapture(true)}>
        <Lightbulb size={16} /> Noter une idée
      </button>
      {capture && <IdeaCaptureSheet onClose={() => setCapture(false)} />}
      {open && <IdeaSheet idea={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

export const IDEA_WIDGETS: WidgetDef[] = [
  { id: 'idees', title: 'Boîte à idées', description: 'Accès rapide et idées à trier.', component: IdeesWidget, defaultVisible: true },
];
