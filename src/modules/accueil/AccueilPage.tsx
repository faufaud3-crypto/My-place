import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CloudUpload, Sparkles } from 'lucide-react';
import { db } from '../../core/db';
import { META_FIRST_LAUNCH, useLastBackup } from '../../core/settings';
import { dateLongue, joursDepuis } from '../../core/format';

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
          {last
            ? `Ta dernière sauvegarde date d'il y a ${joursDepuis(last)} jours.`
            : "Tu n'as pas encore exporté de sauvegarde."}{' '}
          Ça ne prend qu'une seconde.
        </p>
      </div>
    </Link>
  );
}

export default function AccueilPage() {
  const now = new Date();
  return (
    <>
      <h1 className="today-date">{dateLongue(now)}</h1>
      <p className="greeting">{salutation(now.getHours())} 🌸</p>

      <BackupBanner />

      <div className="card">
        <div className="empty">
          <div className="big">
            <Sparkles size={36} color="var(--accent)" />
          </div>
          <strong style={{ color: 'var(--text)' }}>Ton tableau de bord arrive bientôt</strong>
          <p className="small" style={{ margin: '6px 0 0' }}>
            Tâches du jour, priorités, rendez-vous, idées… tout apparaîtra ici à la prochaine étape.
          </p>
        </div>
      </div>
    </>
  );
}
