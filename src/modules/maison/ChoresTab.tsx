import { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { shift, today } from '../../core/dates';
import type { Chore, Person, Room } from '../../core/types';
import { Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { ChoreRow } from './ChoreRow';
import { WhoFilter, matchesWho } from './PlanningTab';
import { blankChore, freqLabel, intervalDays } from './logic';
import { CHORE_SUGGESTIONS } from './seed';
import { formatMinutes } from '../taches/logic';

type View = 'pieces' | 'echeance';

export function ChoresTab({
  chores, rooms, people, onOpen, onNew,
}: { chores: Chore[]; rooms: Room[]; people: Person[]; onOpen: (c: Chore) => void; onNew: (c: Chore) => void }) {
  const [view, setView] = useState<View>(() => (sessionStorage.getItem('maison.vue') as View) || 'pieces');
  const [who, setWho] = useState(() => sessionStorage.getItem('maison.who') ?? 'tous');
  const [suggest, setSuggest] = useState(false);
  const list = chores.filter((c) => matchesWho(c, who));

  if (chores.length === 0)
    return (
      <>
        <div className="empty card">
          <div className="big">🧺</div>
          <p>Aucune tâche ménagère pour l’instant. Ajoute les tiennes, ou pars de quelques idées courantes.</p>
          <div className="btn-row">
            <button className="btn" onClick={() => setSuggest(true)}>
              <Sparkles size={18} /> Idées de tâches
            </button>
            <button className="btn btn-soft" onClick={() => onNew(blankChore())}>
              <Plus size={18} /> Créer
            </button>
          </div>
        </div>
        {suggest && <SuggestionsSheet rooms={rooms} onClose={() => setSuggest(false)} />}
      </>
    );

  const groups: { key: string; title: string; items: Chore[]; roomId: string | null }[] =
    view === 'pieces'
      ? [
          ...rooms.map((r) => ({ key: r.id, title: r.name, roomId: r.id as string | null, items: list.filter((c) => c.roomId === r.id) })),
          { key: 'all', title: 'Toute la maison', roomId: null, items: list.filter((c) => !c.roomId || !rooms.some((r) => r.id === c.roomId)) },
        ].filter((g) => g.items.length)
      : (() => {
          const t0 = today();
          const by = (c: Chore) => c.nextDue ?? '9999';
          const s = [...list].sort((a, b) => by(a).localeCompare(by(b)));
          return [
            { key: 'now', title: 'Quand tu peux', roomId: null, items: s.filter((c) => c.nextDue && c.nextDue <= t0) },
            { key: 'next', title: 'À venir', roomId: null, items: s.filter((c) => c.nextDue && c.nextDue > t0) },
            { key: 'besoin', title: 'Selon besoin', roomId: null, items: s.filter((c) => !c.nextDue) },
          ].filter((g) => g.items.length);
        })();

  return (
    <>
      <Segmented
        label="Affichage"
        value={view}
        onChange={(v) => {
          sessionStorage.setItem('maison.vue', v);
          setView(v);
        }}
        options={[
          { id: 'pieces', label: 'Par pièce' },
          { id: 'echeance', label: 'Par date' },
        ]}
      />
      <div style={{ height: 12 }} />
      <WhoFilter value={who} onChange={(w) => { sessionStorage.setItem('maison.who', w); setWho(w); }} people={people} />
      {groups.length === 0 && <p className="empty">Aucune tâche pour cette personne.</p>}
      {groups.map((g) => (
        <section key={g.key}>
          <div className="row-inline section-row">
            <h2 className="section-title grow">
              {g.title} <span className="count">{g.items.length}</span>
            </h2>
            {view === 'pieces' && (
              <button className="link-btn" aria-label={`Ajouter dans ${g.title}`} onClick={() => onNew(blankChore({ roomId: g.roomId }))}>
                <Plus size={17} />
              </button>
            )}
          </div>
          <div className="list">
            {g.items.map((c) => (
              <ChoreRow key={c.id} chore={c} rooms={rooms} people={people} onOpen={onOpen} showRoom={view === 'echeance'} />
            ))}
          </div>
        </section>
      ))}
      <button className="btn btn-ghost btn-block" style={{ marginTop: 12 }} onClick={() => setSuggest(true)}>
        <Sparkles size={18} /> Idées de tâches courantes
      </button>
      {suggest && <SuggestionsSheet rooms={rooms} onClose={() => setSuggest(false)} existing={chores.map((c) => c.name)} />}
    </>
  );
}

/** Idées de tâches à cocher : rien n'est ajouté sans ton choix. */
function SuggestionsSheet({ rooms, onClose, existing = [] }: { rooms: Room[]; onClose: () => void; existing?: string[] }) {
  const toast = useToast();
  const list = CHORE_SUGGESTIONS.filter((s) => !existing.includes(s.name));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (n: string) => setPicked((p) => {
    const x = new Set(p);
    if (x.has(n)) x.delete(n);
    else x.add(n);
    return x;
  });
  async function add() {
    const now = nowIso();
    const t0 = today();
    // Les premières échéances sont étalées pour ne pas tout avoir le même jour.
    const items = list.filter((s) => picked.has(s.name)).map((s, i) => ({
      ...blankChore(),
      id: newId(),
      name: s.name,
      roomId: rooms.find((r) => r.name === s.room)?.id ?? null,
      freq: s.freq,
      estimatedMin: s.min,
      nextDue: shift(t0, i % Math.min(intervalDays(s.freq) ?? 1, 14)),
      createdAt: now,
      updatedAt: now,
    }));
    await db.chores.bulkAdd(items);
    toast(`${items.length} tâche${items.length > 1 ? 's' : ''} ajoutée${items.length > 1 ? 's' : ''}`);
    onClose();
  }
  return (
    <Sheet
      title="Idées de tâches"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => setPicked(picked.size === list.length ? new Set() : new Set(list.map((s) => s.name)))}>
            {picked.size === list.length ? 'Aucune' : 'Toutes'}
          </button>
          <button className="btn" disabled={!picked.size} onClick={add}>
            Ajouter ({picked.size})
          </button>
        </>
      }
    >
      <p className="muted small" style={{ marginTop: 0 }}>Coche celles qui te parlent. Tu pourras tout modifier ensuite (pièce, fréquence, durée, qui s’en occupe).</p>
      {list.length === 0 && <p className="empty">Tu as déjà toutes ces idées 🌿</p>}
      <div className="list">
        {list.map((s) => (
          <label key={s.name} className="list-item">
            <input type="checkbox" className="checkbox" checked={picked.has(s.name)} onChange={() => toggle(s.name)} />
            <span className="grow">
              {s.name}
              <div className="hint">
                {s.room ?? 'Toute la maison'} · {freqLabel(s.freq)} · {formatMinutes(s.min)}
              </div>
            </span>
          </label>
        ))}
      </div>
    </Sheet>
  );
}
