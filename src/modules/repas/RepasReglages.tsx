import { useState } from 'react';
import { X } from 'lucide-react';
import type { MealSlot } from '../../core/types';
import { Chip, Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { SLOT_LABEL, STORES, STORE_IDS, saveRepasPrefs, useRepasPrefs } from './logic';
import { Stepper } from './PlanningTab';

export function RepasReglagesSheet({ onClose }: { onClose: () => void }) {
  const prefs = useRepasPrefs();
  const [staple, setStaple] = useState('');
  return (
    <Sheet title="Réglages des repas" onClose={onClose}>
      <div className="field">
        <span className="field-label">Nombre de personnes par défaut</span>
        <Stepper value={prefs.people} min={1} onChange={(people) => saveRepasPrefs({ people })} />
      </div>
      <Field label="Repas affichés dans le planning">
        <div className="chips">
          {(Object.keys(SLOT_LABEL) as MealSlot[]).map((s) => (
            <Chip
              key={s}
              active={prefs.slots.includes(s)}
              onClick={() => {
                const next = prefs.slots.includes(s) ? prefs.slots.filter((x) => x !== s) : [...prefs.slots, s];
                if (next.length) saveRepasPrefs({ slots: next });
              }}
            >
              {SLOT_LABEL[s]}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="Magasin habituel">
        <Segmented label="Magasin" value={prefs.store} onChange={(store) => saveRepasPrefs({ store })} options={STORE_IDS.map((s) => ({ id: s, label: `${STORES[s].name} (${STORES[s].currency})` }))} />
      </Field>
      <Field label="Toujours à la maison" hint="Pas ajouté aux courses, et compté comme présent pour « Que puis-je cuisiner ? ».">
        <div className="chips">
          {prefs.staples.map((s) => (
            <Chip key={s} active onClick={() => saveRepasPrefs({ staples: prefs.staples.filter((x) => x !== s) })}>
              {s} <X size={13} />
            </Chip>
          ))}
        </div>
        <form
          className="row-inline"
          style={{ gap: 8, marginTop: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (staple.trim() && !prefs.staples.includes(staple.trim())) saveRepasPrefs({ staples: [...prefs.staples, staple.trim()] });
            setStaple('');
          }}
        >
          <input className="input grow" placeholder="Ex. Sucre, farine…" value={staple} onChange={(e) => setStaple(e.target.value)} />
          <button className="btn btn-soft btn-small">Ajouter</button>
        </form>
      </Field>
    </Sheet>
  );
}
