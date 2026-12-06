import { useRef, useState } from 'react';
import { FileText, Paperclip, X } from 'lucide-react';
import { useFileUrl } from '../core/files';
import { saveFile } from '../core/images';

function Thumb({ id, onRemove }: { id: string; onRemove?: () => void }) {
  const { url, type, name } = useFileUrl(id);
  return (
    <div className="thumb">
      <a href={url ?? undefined} target="_blank" rel="noreferrer">
        {url && type.startsWith('image/') ? (
          <img src={url} alt={name ?? 'Image'} />
        ) : (
          <span className="thumb-file">
            <FileText size={22} />
            <small>{name ?? 'Fichier'}</small>
          </span>
        )}
      </a>
      {onRemove && (
        <button type="button" className="thumb-x" onClick={onRemove} aria-label="Retirer">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/** Liste de pièces jointes (photos, PDF…) avec ajout et retrait. */
export function Attachments({
  ids, onChange, editable = true,
}: { ids: string[]; onChange?: (ids: string[]) => void; editable?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setError(null);
    try {
      const added: string[] = [];
      for (const f of files) added.push(await saveFile(f));
      onChange?.([...ids, ...added]);
    } catch {
      setError("Ce fichier n'a pas pu être ajouté.");
    } finally {
      setBusy(false);
    }
  }

  if (!editable && !ids.length) return null;
  return (
    <div>
      {ids.length > 0 && (
        <div className="thumbs">
          {ids.map((id) => (
            <Thumb key={id} id={id} onRemove={editable ? () => onChange?.(ids.filter((x) => x !== id)) : undefined} />
          ))}
        </div>
      )}
      {editable && (
        <>
          <button type="button" className="btn btn-soft btn-small" onClick={() => input.current?.click()} disabled={busy}>
            <Paperclip size={16} /> {busy ? 'Ajout…' : 'Photo ou fichier'}
          </button>
          <input ref={input} type="file" multiple hidden onChange={onPick} />
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
