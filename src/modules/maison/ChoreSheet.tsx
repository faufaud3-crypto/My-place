import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2, X } from 'lucide-react';
import { db, newId } from '../../core/db';
import { suisse, today } from '../../core/dates';
import type { Chore, ChoreFreqKind, Priority } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Chip, Field } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { formatMinutes } from '../taches/logic';
import { DUREES, ENSEMBLE_COLOR, FREQ_KINDS, deleteChore, markChoreDone, nextAfter, saveChore, usePeople, useRooms } from './logic';

/** Créer ou modifier une tâche ménagère. */
export function ChoreSheet({ chore, isNew, onClose }: { chore: Chore; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState<Chore>(chore);
  const [sub, setSub] = useState('');
  const rooms = useRooms() ?? [];
  const people = usePeople();
  const toast = useToast();
  const logs = useLiveQuery(() => db.choreLogs.where('choreId').equals(chore.id).reverse().sortBy('date'), [chore.id]) ?? [];
  const set = (patch: Partial<Chore>) => setD((x) => ({ ...x, ...patch }));
  const extraDuree = d.estimatedMin && !DUREES.includes(d.estimatedMin) ? [d.estimatedMin] : [];

  async function save() {
    await saveChore(d);
    onClose();
  }
  async function done() {
    await saveChore(d);
    const r = await markChoreDone(d);
    toast(r.next ? `C’est fait ✓ Prochaine fois : ${suisse(r.next)}` : 'C’est fait ✓', { label: 'Annuler', run: r.undo });
    onClose();
  }
  async function remove() {
    const undo = await deleteChore(chore);
    toast('Tâche ménagère supprimée', { label: 'Annuler', run: undo });
    onClose();
  }

  return (
    <Sheet
      title={isNew ? 'Nouvelle tâche ménagère' : 'Tâche ménagère'}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button className="btn btn-ghost" onClick={done}>
              C’est fait
            </button>
          )}
          <button className="btn" onClick={save} disabled={!d.name.trim()}>
            Enregistrer
          </button>
        </>
      }
    >
      <input
        className="input input-title"
        placeholder="Ex. Aspirateur, changer les draps…"
        value={d.name}
        autoFocus={isNew}
        onChange={(e) => set({ name: e.target.value })}
      />

      <Field label="Pièce ou zone">
        <div className="chips">
          <Chip active={!d.roomId} onClick={() => set({ roomId: null })}>
            Toute la maison
          </Chip>
          {rooms.map((r) => (
            <Chip key={r.id} active={d.roomId === r.id} onClick={() => set({ roomId: r.id })}>
              {r.name}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Fréquence">
        <select
          className="input"
          value={d.freq.kind}
          onChange={(e) => {
            const kind = e.target.value as ChoreFreqKind;
            const freq = { kind, times: kind === 'xsemaine' ? d.freq.times ?? 2 : undefined, n: kind === 'perso' ? d.freq.n ?? 10 : undefined, unit: kind === 'perso' ? d.freq.unit ?? 'jour' : undefined };
            set({ freq, nextDue: d.lastDone ? nextAfter(freq, d.lastDone) : kind === 'besoin' ? null : d.nextDue ?? today() });
          }}
        >
          {FREQ_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      {d.freq.kind === 'xsemaine' && (
        <Field label="Combien de fois par semaine ?">
          <div className="chips">
            {[2, 3, 4, 5, 6].map((n) => (
              <Chip key={n} active={(d.freq.times ?? 2) === n} onClick={() => set({ freq: { ...d.freq, times: n } })}>
                {n} fois
              </Chip>
            ))}
          </div>
        </Field>
      )}
      {d.freq.kind === 'perso' && (
        <div className="row-inline" style={{ marginBottom: 14 }}>
          <span>Tous les</span>
          <input
            className="input input-num"
            type="number"
            inputMode="numeric"
            min={1}
            value={d.freq.n ?? 1}
            onChange={(e) => set({ freq: { ...d.freq, n: Math.max(1, Number(e.target.value) || 1) } })}
          />
          <select className="input" value={d.freq.unit ?? 'jour'} onChange={(e) => set({ freq: { ...d.freq, unit: e.target.value as 'jour' } })}>
            <option value="jour">jours</option>
            <option value="semaine">semaines</option>
            <option value="mois">mois</option>
          </select>
        </div>
      )}

      <Field label="Qui s’en occupe ?">
        <div className="chips">
          {people.map((p) => (
            <Chip key={p.id} color={p.color} active={d.assignee === p.id} onClick={() => set({ assignee: p.id })}>
              {p.name}
            </Chip>
          ))}
          <Chip color={ENSEMBLE_COLOR} active={d.assignee === 'ensemble'} onClick={() => set({ assignee: 'ensemble' })}>
            Ensemble
          </Chip>
          <Chip active={!d.assignee} onClick={() => set({ assignee: null })}>
            Pas défini
          </Chip>
        </div>
      </Field>

      <div className="grid-2">
        <Field label="Durée estimée">
          <select className="input" value={d.estimatedMin ?? ''} onChange={(e) => set({ estimatedMin: e.target.value ? Number(e.target.value) : null })}>
            <option value="">—</option>
            {[...DUREES, ...extraDuree].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {formatMinutes(m)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priorité (facultatif)">
          <select className="input" value={d.priority ?? ''} onChange={(e) => set({ priority: (e.target.value || null) as Priority | null })}>
            <option value="">Aucune</option>
            <option value="basse">Basse</option>
            <option value="normale">Normale</option>
            <option value="haute">Haute</option>
          </select>
        </Field>
        <Field label="Dernière fois">
          <input
            type="date"
            className="input"
            value={d.lastDone ?? ''}
            max={today()}
            onChange={(e) => {
              const v = e.target.value || null;
              set({ lastDone: v, nextDue: v ? nextAfter(d.freq, v) : d.nextDue });
            }}
          />
        </Field>
        <Field label="Prochaine fois">
          <input type="date" className="input" value={d.nextDue ?? ''} onChange={(e) => set({ nextDue: e.target.value || null })} />
        </Field>
      </div>

      <div className="field">
        <span className="field-label">Étapes (facultatif)</span>
        <div className="subtasks">
          {d.subtasks.map((s, i) => (
            <div key={s.id} className="row-inline">
              <CheckCircle done={s.done} label="Étape faite" onClick={() => set({ subtasks: d.subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} />
              <input
                className="input input-plain grow"
                value={s.title}
                onChange={(e) => set({ subtasks: d.subtasks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
              />
              <button className="icon-btn" aria-label="Retirer l’étape" onClick={() => set({ subtasks: d.subtasks.filter((_, j) => j !== i) })}>
                <X size={17} />
              </button>
            </div>
          ))}
          <form
            className="row-inline"
            onSubmit={(e) => {
              e.preventDefault();
              if (!sub.trim()) return;
              set({ subtasks: [...d.subtasks, { id: newId(), title: sub.trim(), done: false }] });
              setSub('');
            }}
          >
            <Plus size={20} color="var(--primary)" style={{ margin: '0 3px' }} />
            <input className="input input-plain grow" placeholder="Ajouter une étape" value={sub} onChange={(e) => setSub(e.target.value)} />
          </form>
        </div>
      </div>

      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Produit à utiliser, astuce…" />
      </Field>

      {!isNew && logs.length > 0 && (
        <div className="field">
          <span className="field-label">Déjà faite</span>
          <p className="muted small" style={{ margin: 0 }}>
            {logs.slice(0, 6).map((l) => suisse(l.date)).join(' · ')}
            {logs.length > 6 ? ` … (${logs.length} fois en tout)` : ''}
          </p>
        </div>
      )}

      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove} style={{ marginTop: 8 }}>
          <Trash2 size={18} /> Supprimer cette tâche
        </button>
      )}
    </Sheet>
  );
}
