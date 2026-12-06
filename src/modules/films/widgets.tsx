import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';
import type { WidgetDef } from '../../core/modules';
import { useToast } from '../../components/Toast';
import { nextEpisode, progressLabel, useMedia } from './logic';

function FilmsWidget() {
  const list = useMedia();
  const toast = useToast();
  if (!list) return null;
  const current = list.filter((m) => m.status === 'en_cours').slice(0, 3);
  const toSee = list.filter((m) => m.status === 'a_voir');
  if (!current.length && !toSee.length) return null;
  return (
    <section className="widget card">
      <div className="widget-head">
        <Film size={18} />
        <h2>En ce moment</h2>
        <Link className="link-btn" to="/films">Ouvrir</Link>
      </div>
      {current.map((m) => (
        <div key={m.id} className="row-inline fm-w-row">
          <Link to={`/films?titre=${m.id}`} className="grow task-title">{m.kind === 'film' ? '🎬' : '📺'} {m.title} {progressLabel(m) && <span className="hint small">· {progressLabel(m)}</span>}</Link>
          {m.kind === 'serie' && <button className="btn btn-soft btn-small" onClick={async () => { await nextEpisode(m); toast(`Épisode ${(m.episode || 0) + 1} 👍`); }}>+1 ép.</button>}
        </div>
      ))}
      {toSee.length > 0 && <p className="hint small" style={{ margin: '6px 2px 0' }}>🍿 {toSee.length} titre{toSee.length > 1 ? 's' : ''} dans ta liste à voir{!current.length ? ` · par ex. « ${toSee[Math.floor(Date.now() / 86400000) % toSee.length].title} »` : ''}</p>}
    </section>
  );
}

export const FILM_WIDGETS: WidgetDef[] = [
  { id: 'films-en-cours', title: 'Films & séries', description: 'Ce que tu regardes en ce moment, avec +1 épisode.', component: FilmsWidget, defaultVisible: true },
];
