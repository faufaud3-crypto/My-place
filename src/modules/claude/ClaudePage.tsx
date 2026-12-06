import { useEffect, useState } from 'react';
import { AlertCircle, ClipboardCopy, ClipboardPaste, Download, Share2, Sparkles, Upload } from 'lucide-react';
import { db } from '../../core/db';
import { BackLink } from '../../components/BackLink';
import { Chip, Toggle } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { KIND_LABEL, applyImport, buildInstructions, buildSummary, parseImport, type ImportItem, type SummaryOptions } from './format';

/** Copie un texte (avec une solution de secours pour les anciens Safari). */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export default function ClaudePage() {
  return (
    <>
      <BackLink to="/menu" label="Menu" />
      <h1 className="page-title">Échanger avec Claude</h1>
      <p className="page-subtitle">
        Par simple copier-coller : rien ne quitte ton téléphone tout seul. Tu choisis ce que tu partages, et ce que tu ajoutes.
      </p>
      <ExportCard />
      <ImportCard />
      <InstructionsCard />
    </>
  );
}

function ExportCard() {
  const toast = useToast();
  const [o, setO] = useState<SummaryOptions>({ days: 7, taches: true, rdv: true, projets: true, menage: false, idees: false, repas: false, tiktok: false, sport: false, admin: false, objectifs: false, films: false });
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);
  useEffect(() => {
    buildSummary(o).then(setText);
  }, [o]);
  const set = (patch: Partial<SummaryOptions>) => setO((x) => ({ ...x, ...patch }));
  return (
    <section className="card claude-card">
      <h2 className="claude-h">
        <Upload size={18} /> Copier pour Claude
      </h2>
      <p className="hint small">Un résumé de tes prochains jours, à coller dans Claude pour lui demander de l’aide (« aide-moi à alléger ma semaine »…).</p>
      <div className="chips" style={{ margin: '4px 0 8px' }}>
        {[1, 7, 14].map((d) => (
          <Chip key={d} active={o.days === d} onClick={() => set({ days: d })}>
            {d === 1 ? 'Aujourd’hui' : `${d} jours`}
          </Chip>
        ))}
      </div>
      <Toggle checked={o.taches} onChange={(taches) => set({ taches })} label="Tâches" />
      <Toggle checked={o.rdv} onChange={(rdv) => set({ rdv })} label="Rendez-vous" />
      <Toggle checked={o.projets} onChange={(projets) => set({ projets })} label="Projets" />
      <Toggle checked={o.menage} onChange={(menage) => set({ menage })} label="Ménage prévu" />
      <Toggle checked={o.idees} onChange={(idees) => set({ idees })} label="Idées en attente" />
      <Toggle checked={!!o.repas} onChange={(repas) => set({ repas })} label="Repas, placards et recettes" />
      <Toggle checked={!!o.tiktok} onChange={(tiktok) => set({ tiktok })} label="TikTok Nostalgie" />
      <Toggle checked={!!o.sport} onChange={(sport) => set({ sport })} label="Sport (séances et progrès)" />
      <Toggle checked={!!o.admin} onChange={(admin) => set({ admin })} label="Démarches administratives (sans les fichiers)" />
      <Toggle checked={!!o.objectifs} onChange={(objectifs) => set({ objectifs })} label="Objectifs et habitudes" />
      <Toggle checked={!!o.films} onChange={(films) => set({ films })} label="Films & séries" />
      <button className="link-btn" onClick={() => setShow(!show)}>
        {show ? 'Masquer l’aperçu' : 'Voir ce qui sera copié'}
      </button>
      {show && <pre className="claude-pre">{text}</pre>}
      <div className="btn-row">
        <button
          className="btn"
          onClick={async () => toast((await copy(text)) ? 'Copié ✓ Colle-le dans Claude' : 'La copie n’a pas fonctionné, utilise « Partager ».')}
        >
          <ClipboardCopy size={18} /> Copier
        </button>
        {'share' in navigator && (
          <button
            className="btn btn-soft"
            onClick={() => navigator.share({ text }).catch(() => undefined)}
          >
            <Share2 size={18} /> Partager
          </button>
        )}
      </div>
    </section>
  );
}

function ImportCard() {
  const toast = useToast();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<{ items: ImportItem[]; ignored: string[] } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  async function read(t = text) {
    const [categories, projects, rooms, recipes, receipts, exercises] = await Promise.all([
      db.categories.toArray(), db.projects.toArray(), db.rooms.toArray(), db.recipes.toArray(), db.receipts.toArray(), db.spExercises.toArray(),
    ]);
    const r = parseImport(t, { categories, projects, rooms, recipes, receipts, exercises });
    setParsed(r);
    setPicked(new Set(r.items.filter((i) => !i.skip && !(i.kind === 'categorie' && i.warnings.length) && !(i.kind === 'ticket' && i.warnings.some((w) => w.includes('ne sera pas'))) ).map((i) => i.key)));
  }
  const toggle = (k: string) =>
    setPicked((p) => {
      const x = new Set(p);
      if (x.has(k)) x.delete(k);
      else x.add(k);
      return x;
    });

  return (
    <section className="card claude-card">
      <h2 className="claude-h">
        <Download size={18} /> Importer depuis Claude
      </h2>
      <p className="hint small">Colle la réponse de Claude (le bloc qui commence par #MYPLACE). Tu verras tout avant d’ajouter quoi que ce soit.</p>
      <textarea
        className="input claude-input"
        rows={6}
        placeholder={'#MYPLACE\nTACHE | Appeler la banque | date=2026-12-08 | categorie=Pro\n…'}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setParsed(null);
        }}
      />
      <div className="btn-row">
        {navigator.clipboard?.readText && (
          <button
            className="btn btn-soft"
            onClick={async () => {
              try {
                const t = await navigator.clipboard.readText();
                setText(t);
                await read(t);
              } catch {
                toast('Touche longuement la zone de texte puis « Coller ».');
              }
            }}
          >
            <ClipboardPaste size={18} /> Coller
          </button>
        )}
        <button className="btn" disabled={!text.trim()} onClick={() => read()}>
          <Sparkles size={18} /> Lire
        </button>
      </div>

      {parsed && (
        <div style={{ marginTop: 14 }}>
          {parsed.items.length === 0 ? (
            <p className="muted small">
              <AlertCircle size={14} /> Je n’ai rien reconnu. Vérifie que Claude a bien utilisé le format (le texte à garder dans Claude, plus bas, le lui explique).
            </p>
          ) : (
            <>
              <span className="field-label">À ajouter ({picked.size} sur {parsed.items.length})</span>
              <div className="list">
                {parsed.items.map((it) => (
                  <div key={it.key} className="import-wrap">
                  <label className="list-item import-item">
                    <input type="checkbox" className="checkbox" checked={picked.has(it.key)} onChange={() => toggle(it.key)} />
                    <span className="grow">
                      <span className="tag">{KIND_LABEL[it.kind]}</span> {it.title}
                      {it.details.length > 0 && <div className="hint">{it.details.join(' · ')}</div>}
                      {it.warnings.map((w) => (
                        <div key={w} className="hint warn">
                          {w}
                        </div>
                      ))}
                    </span>
                  </label>
                  {it.children && it.kind === 'ticket' && it.children.length > 0 && (
                    <details className="import-children">
                      <summary className="hint small">Voir les {it.children.length} articles</summary>
                      {it.children.map((c, i) => (
                        <div key={i} className="hint small">
                          {c.title}
                          {c.fields.prix ? ` · ${c.fields.prix}` : ''}
                          {/^(oui|yes)$/i.test(c.fields.promo ?? '') ? ' 🏷️' : ''}
                        </div>
                      ))}
                    </details>
                  )}
                  </div>
                ))}
              </div>
              <button
                className="btn btn-block"
                style={{ marginTop: 12 }}
                disabled={!picked.size}
                onClick={async () => {
                  const n = await applyImport(parsed.items.filter((i) => picked.has(i.key)));
                  toast(`${n} élément${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} 🌿`);
                  setText('');
                  setParsed(null);
                }}
              >
                Ajouter ({picked.size})
              </button>
            </>
          )}
          {parsed.ignored.length > 0 && (
            <p className="hint small" style={{ marginTop: 10 }}>
              {parsed.ignored.length} ligne{parsed.ignored.length > 1 ? 's' : ''} non comprise{parsed.ignored.length > 1 ? 's' : ''} : « {parsed.ignored.slice(0, 2).join(' » , « ')} »
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function InstructionsCard() {
  const toast = useToast();
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);
  useEffect(() => {
    buildInstructions().then(setText);
  }, []);
  return (
    <section className="card claude-card">
      <h2 className="claude-h">
        <Sparkles size={18} /> Le texte à garder dans Claude
      </h2>
      <p className="hint small">
        Il explique à Claude comment te répondre pour que l’app comprenne. Le plus simple : crée un projet « My Place » dans l’app Claude et colle ce texte dans ses
        instructions. Sinon, colle-le au début d’une conversation. Il contient le nom de tes catégories, projets, pièces et recettes. Pour un ticket de caisse : envoie la capture à Claude, il te répond avec un bloc à coller ici.
      </p>
      <button className="link-btn" onClick={() => setShow(!show)}>
        {show ? 'Masquer le texte' : 'Voir le texte'}
      </button>
      {show && <pre className="claude-pre">{text}</pre>}
      <div className="btn-row">
        <button className="btn btn-soft" onClick={async () => toast((await copy(text)) ? 'Copié ✓' : 'La copie n’a pas fonctionné.')}>
          <ClipboardCopy size={18} /> Copier le texte
        </button>
      </div>
    </section>
  );
}
