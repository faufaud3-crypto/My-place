import { useRef, useState } from 'react';
import { CalendarPlus, FileText, Paperclip, Plus, Trash2, X } from 'lucide-react';
import { db, newId, type StoredFile } from '../../core/db';
import { jourCourt, today } from '../../core/dates';
import { deleteFilesIfUnused, useFileUrl } from '../../core/files';
import { saveFile } from '../../core/images';
import { normalize } from '../../core/modules';
import type { AdDoc, AdProcedure } from '../../core/types';
import { Attachments } from '../../components/Attachments';
import { Chip, Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { blankTask } from '../taches/logic';
import { AD_CATEGORIES, AD_STATUS, AD_STATUS_ORDER, COMMON_DOCS, DOC_STATE, blankDoc, saveProcedure } from './logic';

/** Tous les fichiers d'une démarche (pièces jointes et documents). */
const filesOf = (a: AdProcedure) => [...a.fileIds, ...a.docs.map((d) => d.fileId).filter((x): x is string => !!x)];

function DocFile({ id }: { id: string }) {
  const { url, type, name } = useFileUrl(id);
  return (
    <a className="ad-docfile" href={url ?? undefined} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${name ?? 'le fichier'}`}>
      {url && type.startsWith('image/') ? <img src={url} alt="" /> : <FileText size={18} />}
    </a>
  );
}

export function ProcedureSheet({ procedure, isNew, onClose }: { procedure: AdProcedure; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(procedure);
  const [docName, setDocName] = useState('');
  const [logText, setLogText] = useState('');
  const [logDate, setLogDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const initial = useRef(filesOf(procedure));
  const pickFor = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const set = (p: Partial<AdProcedure>) => setD((x) => ({ ...x, ...p }));
  const setDoc = (id: string, p: Partial<AdDoc>) => set({ docs: d.docs.map((x) => (x.id === id ? { ...x, ...p } : x)) });

  async function cancel() {
    await deleteFilesIfUnused(filesOf(d).filter((f) => !initial.current.includes(f)));
    onClose();
  }
  async function save() {
    await saveProcedure(d);
    await deleteFilesIfUnused(initial.current.filter((f) => !filesOf(d).includes(f)));
    onClose();
  }
  async function remove() {
    // Les fichiers sont gardés de côté pour pouvoir annuler.
    const ids = filesOf(procedure);
    const files = (await db.files.bulkGet(ids)).filter((f): f is StoredFile => !!f);
    await db.adProcedures.delete(procedure.id);
    await db.files.bulkDelete(ids);
    await deleteFilesIfUnused(filesOf(d).filter((f) => !initial.current.includes(f)));
    toast('Démarche supprimée', {
      label: 'Annuler',
      run: () => void db.transaction('rw', db.adProcedures, db.files, async () => {
        await db.files.bulkPut(files);
        await db.adProcedures.put(procedure);
      }),
    });
    onClose();
  }
  function addDoc(name: string) {
    const n = name.trim();
    if (!n || d.docs.some((x) => normalize(x.name) === normalize(n))) return;
    set({ docs: [...d.docs, blankDoc(n)] });
    setDocName('');
  }
  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    const docId = pickFor.current;
    if (!f || !docId) return;
    setBusy(true);
    try {
      const id = await saveFile(f);
      setD((x) => ({ ...x, docs: x.docs.map((doc) => (doc.id === docId ? { ...doc, fileId: id, state: doc.state === 'manquant' ? 'pret' : doc.state } : doc)) }));
    } catch {
      toast('Ce fichier n’a pas pu être ajouté');
    } finally {
      setBusy(false);
    }
  }
  async function toTask() {
    if (!d.nextAction?.trim()) return;
    await db.tasks.add(blankTask({ title: `${d.nextAction.trim()} (${d.name.trim() || 'démarche'})`, date: d.nextActionDate ?? today(), notes: d.organisme ? `Démarche : ${d.name} · ${d.organisme}` : undefined }));
    toast('Ajoutée à tes tâches');
  }

  const suggestions = COMMON_DOCS.filter((c) => !d.docs.some((x) => normalize(x.name) === normalize(c)));
  return (
    <Sheet
      title={isNew ? 'Nouvelle démarche' : 'Démarche'}
      onClose={cancel}
      footer={
        <>
          <button className="btn btn-ghost" onClick={cancel}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.name.trim() || busy}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Déclaration d’impôts 2026" value={d.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />
      <Field label="Organisme">
        <input className="input" placeholder="Ex. Administration fiscale, caisse maladie…" value={d.organisme ?? ''} onChange={(e) => set({ organisme: e.target.value })} />
      </Field>
      <Field label="Statut">
        <Segmented label="Statut" value={d.status} onChange={(status) => set({ status })} options={AD_STATUS_ORDER.map((s) => ({ id: s, label: AD_STATUS[s].label }))} />
      </Field>
      <Field label="Catégorie">
        <div className="chips">{AD_CATEGORIES.map((c) => <Chip key={c.id} active={d.category === c.id} onClick={() => set({ category: c.id })}>{c.emoji} {c.label}</Chip>)}</div>
      </Field>
      <div className="grid-2">
        <Field label="Date limite">
          <input type="date" className="input" aria-label="Date limite" value={d.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || null })} />
        </Field>
        <Field label="Créée le">
          <input type="date" className="input" aria-label="Créée le" value={d.createdOn} onChange={(e) => e.target.value && set({ createdOn: e.target.value })} />
        </Field>
      </div>

      <Field label="Prochaine action">
        <input className="input" placeholder="Ex. Appeler pour savoir où en est le dossier" value={d.nextAction ?? ''} onChange={(e) => set({ nextAction: e.target.value })} />
      </Field>
      <div className="row-inline" style={{ gap: 8, marginTop: -4, marginBottom: 12 }}>
        <input type="date" className="input grow" aria-label="Date de la prochaine action" value={d.nextActionDate ?? ''} onChange={(e) => set({ nextActionDate: e.target.value || null })} />
        <button type="button" className="btn btn-soft btn-small" onClick={toTask} disabled={!d.nextAction?.trim()}><CalendarPlus size={16} /> En tâche</button>
      </div>

      <Field label={`Documents${d.docs.length ? ` · ${d.docs.filter((x) => x.state !== 'manquant').length}/${d.docs.length} prêts` : ''}`}>
        {d.docs.length > 0 && (
          <div className="ad-docs">
            {d.docs.map((doc) => (
              <div key={doc.id} className={`ad-doc ad-doc-${doc.state}`}>
                <button
                  type="button"
                  className="ad-doc-state"
                  aria-label={`${doc.name} : ${DOC_STATE[doc.state].label}, changer`}
                  onClick={() => {
                    const next = DOC_STATE[doc.state].next;
                    setDoc(doc.id, { state: next, sentOn: next === 'envoye' ? today() : null });
                  }}
                >
                  {DOC_STATE[doc.state].label}
                </button>
                <span className="grow ad-doc-name">
                  {doc.name}
                  {doc.state === 'envoye' && doc.sentOn && <small className="hint"> · le {jourCourt(doc.sentOn)}</small>}
                </span>
                {doc.fileId ? (
                  <>
                    <DocFile id={doc.fileId} />
                    <button type="button" className="icon-btn" aria-label={`Retirer le fichier de ${doc.name}`} onClick={() => setDoc(doc.id, { fileId: null })}><X size={15} /></button>
                  </>
                ) : (
                  <button type="button" className="icon-btn" aria-label={`Joindre un fichier à ${doc.name}`} onClick={() => { pickFor.current = doc.id; fileInput.current?.click(); }}><Paperclip size={16} /></button>
                )}
                <button type="button" className="icon-btn" aria-label={`Retirer ${doc.name}`} onClick={() => set({ docs: d.docs.filter((x) => x.id !== doc.id) })}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        )}
        <form className="row-inline" style={{ gap: 8, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); addDoc(docName); }}>
          <input className="input grow" placeholder="Ajouter un document" value={docName} onChange={(e) => setDocName(e.target.value)} />
          <button className="icon-btn icon-btn-primary" aria-label="Ajouter le document" disabled={!docName.trim()}><Plus size={18} /></button>
        </form>
        <div className="chips chips-scroll" style={{ marginTop: 8 }}>
          {suggestions.map((s) => <Chip key={s} onClick={() => addDoc(s)}>+ {s}</Chip>)}
        </div>
        <input ref={fileInput} type="file" accept="image/*,application/pdf" hidden onChange={onPickFile} />
        <span className="field-hint">Touche l’état d’un document pour le faire passer de « À rassembler » à « Prêt », puis « Envoyé ».</span>
      </Field>

      <div className="grid-2">
        <Field label="Référence / n° de dossier">
          <input className="input" value={d.reference ?? ''} onChange={(e) => set({ reference: e.target.value })} />
        </Field>
        <Field label="Contact">
          <input className="input" placeholder="Tél., e-mail, site…" value={d.contact ?? ''} onChange={(e) => set({ contact: e.target.value })} />
        </Field>
      </div>
      <Field label="Notes">
        <textarea className="input" rows={3} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <Field label="Fichiers (photos, PDF)">
        <Attachments ids={d.fileIds} onChange={(fileIds) => set({ fileIds })} />
      </Field>

      <Field label="Journal">
        <form
          className="ad-log-add"
          onSubmit={(e) => {
            e.preventDefault();
            if (!logText.trim()) return;
            set({ log: [{ id: newId(), date: logDate, text: logText.trim() }, ...d.log].sort((a, b) => b.date.localeCompare(a.date)) });
            setLogText('');
          }}
        >
          <input type="date" className="input" aria-label="Date de l’entrée" value={logDate} onChange={(e) => e.target.value && setLogDate(e.target.value)} />
          <input className="input grow" placeholder="Ex. Appelé, dossier reçu, réponse sous 3 semaines" value={logText} onChange={(e) => setLogText(e.target.value)} />
          <button className="icon-btn icon-btn-primary" aria-label="Ajouter au journal" disabled={!logText.trim()}><Plus size={18} /></button>
        </form>
        {d.log.map((l) => (
          <div key={l.id} className="ad-log">
            <strong>{jourCourt(l.date)}</strong>
            <span className="grow">{l.text}</span>
            <button type="button" className="icon-btn" aria-label="Retirer cette entrée" onClick={() => set({ log: d.log.filter((x) => x.id !== l.id) })}><X size={14} /></button>
          </div>
        ))}
      </Field>

      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer la démarche
        </button>
      )}
    </Sheet>
  );
}
