import { Chip, Field } from '../../components/Form';
import { getISODay, parseISO } from 'date-fns';
import { recurrenceLabel } from '../../core/dates';
import type { Recurrence } from '../../core/types';

const FREQS: { id: Recurrence['freq'] | 'non'; label: string }[] = [
  { id: 'non', label: 'Jamais' },
  { id: 'jour', label: 'Jours' },
  { id: 'semaine', label: 'Semaines' },
  { id: 'mois', label: 'Mois' },
  { id: 'an', label: 'Années' },
];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Réglage de la répétition : tous les N jours / semaines (jours choisis) / mois / ans. */
export function RecurrenceField({
  value, onChange, anchor,
}: { value: Recurrence | null | undefined; onChange: (r: Recurrence | null) => void; anchor: string | null }) {
  const freq = value?.freq ?? 'non';
  const setFreq = (f: Recurrence['freq'] | 'non') => {
    if (f === 'non') return onChange(null);
    const weekdays = f === 'semaine' ? [anchor ? getISODay(parseISO(anchor)) : 1] : undefined;
    onChange({ freq: f, interval: value?.interval ?? 1, weekdays });
  };
  return (
    <Field label="Répéter" hint={value ? recurrenceLabel(value) : undefined}>
      <div className="chips">
        {FREQS.map((f) => (
          <Chip key={f.id} active={freq === f.id} onClick={() => setFreq(f.id)}>
            {f.label}
          </Chip>
        ))}
      </div>
      {value && (
        <div className="row-inline" style={{ marginTop: 8 }}>
          <span className="muted">Tous les</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={99}
            className="input input-num"
            value={value.interval}
            onChange={(e) => onChange({ ...value, interval: Math.max(1, Number(e.target.value) || 1) })}
          />
          <span className="muted">{FREQS.find((f) => f.id === value.freq)?.label.toLowerCase()}</span>
        </div>
      )}
      {value?.freq === 'semaine' && (
        <div className="chips" style={{ marginTop: 8 }}>
          {JOURS.map((j, i) => {
            const d = i + 1;
            const on = value.weekdays?.includes(d);
            return (
              <Chip
                key={d}
                active={on}
                onClick={() => {
                  const set = new Set(value.weekdays ?? []);
                  if (on) set.delete(d);
                  else set.add(d);
                  onChange({ ...value, weekdays: [...set].sort() });
                }}
              >
                {j}
              </Chip>
            );
          })}
        </div>
      )}
    </Field>
  );
}
