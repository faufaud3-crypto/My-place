import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, Upload, ShieldCheck, Trash2, Tags, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/Toast';
import { THEMES } from '../../core/theme/themes';
import { updateSettings, useSettings, useLastBackup, type ColorMode } from '../../core/settings';
import {
  createBackup, markBackupDone, readBackup, restoreBackup, type BackupSummary,
} from '../../core/backup';
import { db, ensureDefaults } from '../../core/db';
import { storageStatus } from '../../core/storage';
import { dateHeure, dateLongue } from '../../core/format';
import { Sheet } from '../../components/Sheet';
import { BackLink } from '../../components/BackLink';

const MODES: { id: ColorMode; label: string }[] = [
  { id: 'clair', label: 'Clair' },
  { id: 'sombre', label: 'Sombre' },
  { id: 'auto', label: 'Auto' },
];

function ApparenceSection() {
  const s = useSettings();
  return (
    <section>
      <h2 className="section-title">Apparence</h2>
      <div className="theme-grid">
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={`theme-swatch ${s.theme === t.id ? 'selected' : ''}`}
            style={{ background: t.light.bg, color: t.light.text }}
            onClick={() => updateSettings({ theme: t.id })}
            aria-pressed={s.theme === t.id}
          >
            <div className="theme-strip">
              {t.swatches.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </div>
            <strong style={{ fontSize: 15, color: t.light.text }}>{t.name}</strong>
          </button>
        ))}
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <div style={{ marginBottom: 8 }}>Mode</div>
        <div className="segmented" role="radiogroup" aria-label="Mode clair ou sombre">
          {MODES.map((m) => (
            <button
              key={m.id}
              role="radio"
              aria-checked={s.mode === m.id}
              className={s.mode === m.id ? 'on' : ''}
              onClick={() => updateSettings({ mode: m.id })}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="muted small" style={{ margin: '8px 0 0' }}>
          « Auto » suit le réglage de ton iPhone. Tu pourras aussi créer tes propres couleurs, fonds,
          polices et stickers à l'étape 5.
        </p>
      </div>
    </section>
  );
}

function SauvegardeSection({ toast }: { toast: (m: string) => void }) {
  const last = useLastBackup();
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<File | null>(null);
  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function prepare() {
    setError(null);
    setBusy(true);
    try {
      setPrepared(await createBackup());
    } catch {
      setError("La sauvegarde n'a pas pu être préparée. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  function download(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  // Doit être appelé directement par un geste (exigence d'iOS pour le partage).
  async function save() {
    if (!prepared) return;
    const file = prepared;
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Sauvegarde My Place' });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // annulé : on ne marque rien
        download(file);
      }
    } else {
      download(file);
    }
    await markBackupDone();
    setPrepared(null);
    toast('Sauvegarde enregistrée 💾');
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      setSummary(await readBackup(file));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function confirmRestore() {
    if (!summary) return;
    setBusy(true);
    try {
      await restoreBackup(summary);
      setSummary(null);
      toast('Tes données ont été restaurées 🌷');
    } catch {
      setError("La restauration n'a pas abouti. Tes données actuelles n'ont pas été modifiées.");
      setSummary(null);
    } finally {
      setBusy(false);
    }
  }

  const total = summary ? Object.values(summary.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <section id="sauvegarde">
      <h2 className="section-title">Sauvegarde</h2>
      <div className="card">
        <p style={{ margin: 0 }}>
          Dernière sauvegarde :{' '}
          <strong>{last ? dateHeure(new Date(last)) : last === null ? 'jamais' : '…'}</strong>
        </p>
        <p className="muted small" style={{ margin: '6px 0 0' }}>
          Tes données restent uniquement sur ce téléphone. Exporte de temps en temps une sauvegarde et range-la
          dans Fichiers ou iCloud Drive.
        </p>
        <div className="btn-row">
          <button className="btn" onClick={prepare} disabled={busy}>
            <Download size={18} /> Exporter
          </button>
          <button className="btn btn-soft" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Upload size={18} /> Importer
          </button>
        </div>
        <input ref={inputRef} type="file" accept=".json,application/json" hidden onChange={onPick} />
        {error && <p className="error">{error}</p>}
      </div>

      {prepared && (
        <Sheet title="Ta sauvegarde est prête" onClose={() => setPrepared(null)}>
          <p className="muted" style={{ marginTop: 0 }}>
            Touche « Enregistrer », puis choisis <strong>Enregistrer dans Fichiers</strong> et un dossier
            (par exemple iCloud Drive).
          </p>
          <p className="small muted">
            {prepared.name} · {Math.max(1, Math.round(prepared.size / 1024))} Ko
          </p>
          <button className="btn btn-block" onClick={save}>
            Enregistrer
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setPrepared(null)}>
            Annuler
          </button>
        </Sheet>
      )}

      {summary && (
        <Sheet title="Restaurer cette sauvegarde ?" onClose={() => setSummary(null)}>
          <p style={{ marginTop: 0 }}>
            Sauvegarde du <strong>{dateLongue(new Date(summary.exportedAt))}</strong> ({total} élément
            {total > 1 ? 's' : ''}).
          </p>
          <p className="muted small">
            Elle va <strong>remplacer toutes les données actuelles</strong> de l'app. Si tu as ajouté des choses
            depuis, exporte d'abord une sauvegarde par précaution.
          </p>
          <button className="btn btn-block" onClick={confirmRestore} disabled={busy}>
            Restaurer
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setSummary(null)}>
            Annuler
          </button>
        </Sheet>
      )}
    </section>
  );
}

function StockageSection({ toast }: { toast: (m: string) => void }) {
  const [status, setStatus] = useState<{ persisted: boolean | null; usageMB: number | null } | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    storageStatus().then(setStatus);
  }, []);

  async function wipe() {
    await db.transaction('rw', db.tables, async () => {
      for (const t of db.tables) await t.clear();
    });
    await ensureDefaults();
    setConfirm(false);
    toast('Toutes les données ont été effacées.');
  }

  return (
    <section>
      <h2 className="section-title">Stockage</h2>
      <div className="list">
        <div className="list-item">
          <span className="list-icon">
            <ShieldCheck size={20} />
          </span>
          <span className="grow">
            Stockage protégé
            <div className="hint">
              {status?.persisted === true
                ? 'Oui : iOS ne doit pas effacer tes données.'
                : status?.persisted === false
                  ? "Pas encore : installe l'app sur l'écran d'accueil, puis rouvre-la."
                  : 'Information non disponible sur cet appareil.'}
            </div>
          </span>
        </div>
        {status?.usageMB != null && (
          <div className="list-item">
            <span className="grow">Espace utilisé</span>
            <span className="hint">{status.usageMB.toLocaleString('fr-CH')} Mo</span>
          </div>
        )}
        <button className="list-item" onClick={() => setConfirm(true)} style={{ color: 'var(--danger)' }}>
          <span className="list-icon" style={{ color: 'var(--danger)' }}>
            <Trash2 size={20} />
          </span>
          <span className="grow">Effacer toutes les données</span>
        </button>
      </div>
      {confirm && (
        <Sheet title="Tout effacer ?" onClose={() => setConfirm(false)}>
          <p className="muted" style={{ marginTop: 0 }}>
            Toutes tes données seront supprimées de ce téléphone. Seule une sauvegarde exportée permettra de les
            retrouver.
          </p>
          <button className="btn btn-danger btn-block" onClick={wipe}>
            Oui, tout effacer
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setConfirm(false)}>
            Annuler
          </button>
        </Sheet>
      )}
    </section>
  );
}

export default function ReglagesPage() {
  const toast = useToast();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash]);

  return (
    <>
      <BackLink />
      <h1 className="page-title">Réglages</h1>
      <ApparenceSection />
      <section>
        <h2 className="section-title">Organisation</h2>
        <div className="list">
          <Link to="/reglages/categories" className="list-item">
            <span className="list-icon">
              <Tags size={20} />
            </span>
            <span className="grow">Catégories</span>
            <ChevronRight size={18} className="chev" />
          </Link>
        </div>
      </section>
      <SauvegardeSection toast={toast} />
      <StockageSection toast={toast} />
      <p className="muted small" style={{ textAlign: 'center', marginTop: 28 }}>
        My Place · version {__APP_VERSION__}
      </p>
    </>
  );
}
