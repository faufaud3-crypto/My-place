import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb } from 'lucide-react';
import { db } from '../../core/db';
import type { Idea } from '../../core/types';
import { Segmented } from '../../components/Form';
import { BackLink } from '../../components/BackLink';
import { IdeaCard } from './IdeaCard';
import { IdeaSheet } from './IdeaSheet';
import { IdeaCaptureSheet } from './IdeaCaptureSheet';

export default function IdeesPage() {
  const [tab, setTab] = useState<'inbox' | 'classee'>('inbox');
  const [open, setOpen] = useState<Idea | null>(null);
  const [capture, setCapture] = useState(false);
  const ideas = useLiveQuery(() => db.ideas.where('status').equals(tab).reverse().sortBy('createdAt'), [tab]);
  const [params, setParams] = useSearchParams();
  const ideaId = params.get('idee');
  useEffect(() => {
    if (!ideaId) return;
    db.ideas.get(ideaId).then((i) => {
      if (i) {
        setTab(i.status);
        setOpen(i);
      }
      setParams({}, { replace: true });
    });
  }, [ideaId, setParams]);
  const inboxCount = useLiveQuery(() => db.ideas.where('status').equals('inbox').count(), []) ?? 0;
  return (
    <>
      <BackLink />
      <h1 className="page-title">Boîte à idées</h1>
      <p className="page-subtitle">Tout ce qui te passe par la tête, sans pression.</p>
      <Segmented
        label="Dossier"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'inbox', label: `À trier${inboxCount ? ` (${inboxCount})` : ''}` },
          { id: 'classee', label: 'Classées' },
        ]}
      />
      <div style={{ marginTop: 14 }}>
        {ideas && ideas.length === 0 && (
          <div className="empty card">
            <div className="big">
              <Lightbulb size={34} color="var(--accent)" />
            </div>
            <p>{tab === 'inbox' ? 'Ta boîte est vide. Touche l’ampoule pour noter une idée.' : 'Aucune idée classée pour l’instant.'}</p>
            {tab === 'inbox' && (
              <button className="btn btn-soft" onClick={() => setCapture(true)}>
                Noter une idée
              </button>
            )}
          </div>
        )}
        <div className="ideas">
          {ideas?.map((i) => (
            <IdeaCard key={i.id} idea={i} onOpen={setOpen} />
          ))}
        </div>
      </div>
      {open && <IdeaSheet idea={open} onClose={() => setOpen(null)} />}
      {capture && <IdeaCaptureSheet onClose={() => setCapture(false)} />}
    </>
  );
}
