import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Clapperboard } from 'lucide-react';
import { db } from '../../core/db';
import { relatif, shift, today } from '../../core/dates';
import type { WidgetDef } from '../../core/modules';
import { TK_STATUS, catInfo, hashtagHint } from './logic';

function TikTokWidget() {
  const t0 = today();
  const data = useLiveQuery(async () => {
    const all = await db.tkContents.toArray();
    const coming = all
      .filter((c) => c.status !== 'idee' && c.status !== 'publie' && c.date && c.date <= shift(t0, 7))
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
    return { coming, ready: all.filter((c) => c.status === 'pret').length, ideas: all.filter((c) => c.status === 'idee').length };
  }, [t0]);
  if (!data) return null;
  return (
    <section className="widget card">
      <div className="widget-head">
        <Clapperboard size={18} />
        <h2>TikTok cette semaine</h2>
        <Link className="link-btn" to="/tiktok?onglet=calendrier">Calendrier</Link>
      </div>
      {data.coming.length === 0 ? (
        <p className="muted small widget-empty">
          Rien de prévu cette semaine. {data.ideas ? <Link to="/tiktok?onglet=idees">{data.ideas} idée{data.ideas > 1 ? 's' : ''} en réserve</Link> : null}
        </p>
      ) : (
        <div className="list list-flat">
          {data.coming.slice(0, 4).map((c) => (
            <Link key={c.id} className="task meal-open" to={`/tiktok?contenu=${c.id}`} style={{ display: 'flex' }}>
              <div className="grow">
                <div className="task-title">{catInfo(c.category).emoji} {c.title}</div>
                <div className="task-meta">
                  <span>{c.date! < t0 ? 'Prévu le ' + relatif(c.date!).toLowerCase() : relatif(c.date!)}</span>
                  <span className="tk-status" style={{ background: TK_STATUS[c.status].color }}>{TK_STATUS[c.status].label}</span>
                  {c.description && !hashtagHint(c.description).ok && <span className="tk-warn">hashtags</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      {data.ready > 0 && <p className="hint small" style={{ margin: '6px 2px 0' }}>{data.ready} vidéo{data.ready > 1 ? 's' : ''} prête{data.ready > 1 ? 's' : ''} à publier 🎬</p>}
    </section>
  );
}

export const TIKTOK_WIDGETS: WidgetDef[] = [
  {
    id: 'tiktok-semaine',
    title: 'TikTok cette semaine',
    description: 'Les contenus prévus dans les 7 prochains jours et les vidéos prêtes à publier.',
    component: TikTokWidget,
    defaultVisible: true,
  },
];
