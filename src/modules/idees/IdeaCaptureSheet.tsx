import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Attachments } from '../../components/Attachments';
import { useToast } from '../../components/Toast';
import { deleteFilesIfUnused } from '../../core/files';
import { addIdea } from './logic';

/** Capture rapide d'une idée, depuis n'importe quel écran. */
export function IdeaCaptureSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const toast = useToast();
  const canSave = text.trim().length > 0 || files.length > 0;

  async function cancel() {
    await deleteFilesIfUnused(files);
    onClose();
  }
  async function save() {
    if (!canSave) return;
    await addIdea(text, files);
    toast('Idée rangée dans ta boîte à idées 💡');
    onClose();
  }
  return (
    <Sheet
      title="Une idée ?"
      onClose={cancel}
      footer={
        <>
          <button className="btn btn-ghost" onClick={cancel}>
            Annuler
          </button>
          <button className="btn" onClick={save} disabled={!canSave}>
            Garder l’idée
          </button>
        </>
      }
    >
      <textarea
        className="input"
        rows={4}
        autoFocus
        placeholder="Note-la vite, tu la classeras plus tard…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div style={{ marginTop: 12 }}>
        <Attachments ids={files} onChange={setFiles} />
      </div>
    </Sheet>
  );
}
