import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { IdeaCaptureSheet } from './IdeaCaptureSheet';

/** Bouton flottant présent sur tous les écrans. */
export function IdeaFab() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="fab" onClick={() => setOpen(true)} aria-label="Noter une idée">
        <Lightbulb size={24} />
      </button>
      {open && <IdeaCaptureSheet onClose={() => setOpen(false)} />}
    </>
  );
}
