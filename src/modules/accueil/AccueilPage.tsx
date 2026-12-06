import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CloudUpload, Leaf, Search, SlidersHorizontal } from 'lucide-react';
import { MODULES } from '..';
import { db } from '../../core/db';
import { META_FIRST_LAUNCH, useLastBackup, useSettings } from '../../core/settings';
import { StickerLayer } from '../../components/Decor';
import { dateLongue, joursDepuis } from '../../core/format';
import { resolveLayout, updateDashboard, useDashboard } from '../../core/dashboard';
import { DashboardEditSheet } from './DashboardEditSheet';

function salutation(h: number) {
  if (h < 5) return 'Douce nuit';
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bel après-midi';
  return 'Bonsoir';
}

function BackupBanner() {
  const last = useLastBackup();
  const first = useLiveQuery(() => db.kv.get(META_FIRST_LAUNCH), []);
  if (last === undefined) return null;
  const firstIso = first?.value as string | undefined;
  const ancienne = last ? joursDepuis(last) > 30 : firstIso ? joursDepuis(firstIso) > 30 : false;
  if (!ancienne) return null;
  return (
    <Link to="/reglages#sauvegarde" className="banner" style={{ textDecoration: 'none' }}>
      <CloudUpload size={22} color="var(--primary)" />
      <div className="grow">
        <strong>Un petit moment pour une sauvegarde ?</strong>
        <p>
          {last ? `Ta dernière sauvegarde date d'il y a ${joursDepuis(last)} jours.` : "Tu n'as pas encore exporté de sauvegarde."} Ça ne
          prend qu'une seconde.
        </p>
      </div>
    </Link>
  );
}

const ALL_WIDGETS = MODULES.flatMap((m) => m.widgets ?? []);

export default function AccueilPage() {
  const now = new Date();
  const layout = useDashboard();
  const [editing, setEditing] = useState(false);
  const [placing, setPlacing] = useState(false);
  const { style } = useSettings();
  const [params, setParams] = useSearchParams();
  // Liens depuis « Personnalisation » : ?stickers=1 (placer) ou ?widgets=1 (organiser).
  useEffect(() => {
    if (params.get('stickers')) setPlacing(true);
    if (params.get('widgets')) setEditing(true);
    if ([...params.keys()].length) setParams({}, { replace: true });
  }, [params, setParams]);
  if (!layout) return null;
  const { ordered, isVisible, options } = resolveLayout(ALL_WIDGETS, layout);
  const shown = ordered.filter((w) => isVisible(w) && (!layout.simplified || w.essential));

  return (
    <div className="home">
      <StickerLayer editing={placing} onDone={() => setPlacing(false)} />
      <div className="page-head home-head">
        <div>
          <h1 className="today-date">{dateLongue(now)}</h1>
          <p className="greeting">
            {salutation(now.getHours())}
            {style === 'decoratif' ? ' 🌸' : ''}
          </p>
        </div>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={21} />
          </Link>
          <button className="icon-btn" aria-label="Personnaliser l’accueil" onClick={() => setEditing(true)}>
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </div>

      <button
        className={`simple-pill ${layout.simplified ? 'on' : ''}`}
        onClick={() => updateDashboard({ simplified: !layout.simplified })}
        aria-pressed={layout.simplified}
      >
        <Leaf size={15} /> {layout.simplified ? 'Journée simplifiée · revenir à tout' : 'Journée simplifiée'}
      </button>

      <BackupBanner />

      {shown.map((w) => (
        <w.component key={w.id} options={options(w)} simplified={layout.simplified} />
      ))}

      {shown.length === 0 && (
        <div className="empty card">
          <p>Ton accueil est tout léger. Touche ⚙︎ en haut pour choisir tes widgets.</p>
        </div>
      )}

      {editing && <DashboardEditSheet all={ALL_WIDGETS} layout={layout} onClose={() => setEditing(false)} />}
    </div>
  );
}
