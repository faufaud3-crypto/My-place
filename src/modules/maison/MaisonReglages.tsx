import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { db, newId } from '../../core/db';
import type { Person, Room } from '../../core/types';
import { BackLink } from '../../components/BackLink';
import { Chip } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { formatMinutes } from '../taches/logic';
import { JOURS_COURTS, savePeople, savePlanPrefs, usePeople, usePlanPrefs, useRooms } from './logic';

const PERSON_COLORS = ['#D183A9', '#5468B8', '#A3683E', '#3E9C7A', '#E39B3B', '#8A5BB8'];

export default function MaisonReglages() {
  return (
    <>
      <BackLink to="/maison" label="Maison" />
      <h1 className="page-title">Réglages de la maison</h1>
      <p className="page-subtitle">Ton logement, ton foyer, ton rythme.</p>
      <RoomsEditor />
      <PeopleEditor />
      <PrefsEditor />
    </>
  );
}

function RoomsEditor() {
  const rooms = useRooms();
  const toast = useToast();
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<{ room: Room; n: number } | null>(null);
  if (!rooms) return null;

  const rename = (r: Room, v: string) => db.rooms.update(r.id, { name: v });
  const move = async (i: number, dir: -1 | 1) => {
    const a = rooms[i];
    const b = rooms[i + dir];
    await db.transaction('rw', db.rooms, async () => {
      await db.rooms.update(a.id, { order: b.order });
      await db.rooms.update(b.id, { order: a.order });
    });
  };
  const askDelete = async (r: Room) => {
    const n = await db.chores.where('roomId').equals(r.id).count();
    if (n) setConfirm({ room: r, n });
    else remove(r);
  };
  const remove = async (r: Room) => {
    const chores = await db.chores.where('roomId').equals(r.id).toArray();
    await db.transaction('rw', db.rooms, db.chores, async () => {
      await db.rooms.delete(r.id);
      for (const c of chores) await db.chores.update(c.id, { roomId: null });
    });
    setConfirm(null);
    toast(`« ${r.name} » supprimée`, {
      label: 'Annuler',
      run: () => {
        void db.transaction('rw', db.rooms, db.chores, async () => {
          await db.rooms.put(r);
          for (const c of chores) await db.chores.update(c.id, { roomId: r.id });
        });
      },
    });
  };

  return (
    <>
      <h2 className="section-title">Pièces et zones</h2>
      <div className="list">
        {rooms.map((r, i) => (
          <div key={r.id} className="list-item">
            <input className="input input-plain grow" aria-label="Nom de la pièce" value={r.name} onChange={(e) => rename(r, e.target.value)} />
            <button className="icon-btn" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp size={17} />
            </button>
            <button className="icon-btn" aria-label="Descendre" disabled={i === rooms.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown size={17} />
            </button>
            <button className="icon-btn" aria-label={`Supprimer ${r.name}`} onClick={() => askDelete(r)}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        <form
          className="list-item"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await db.rooms.add({ id: newId(), name: name.trim(), order: (rooms.at(-1)?.order ?? 0) + 1 });
            setName('');
          }}
        >
          <Plus size={20} color="var(--primary)" />
          <input className="input input-plain grow" placeholder="Ajouter (dressing, buanderie, placards…)" value={name} onChange={(e) => setName(e.target.value)} />
        </form>
      </div>
      {confirm && (
        <Sheet title={`Supprimer « ${confirm.room.name} » ?`} onClose={() => setConfirm(null)}>
          <p>
            {confirm.n} tâche{confirm.n > 1 ? 's' : ''} ménagère{confirm.n > 1 ? 's sont' : ' est'} rangée{confirm.n > 1 ? 's' : ''} dans cette pièce.
            Elle{confirm.n > 1 ? 's' : ''} ne ser{confirm.n > 1 ? 'ont' : 'a'} pas supprimée{confirm.n > 1 ? 's' : ''} : elle{confirm.n > 1 ? 's' : ''} passer{confirm.n > 1 ? 'ont' : 'a'} dans « Toute la maison ».
          </p>
          <div className="btn-row">
            <button className="btn btn-soft" onClick={() => setConfirm(null)}>
              Garder
            </button>
            <button className="btn btn-danger" onClick={() => remove(confirm.room)}>
              Supprimer
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

function PeopleEditor() {
  const people = usePeople();
  const toast = useToast();
  const [name, setName] = useState('');
  const update = (list: Person[]) => savePeople(list);

  const remove = async (p: Person) => {
    const chores = await db.chores.where('assignee').equals(p.id).toArray();
    await db.transaction('rw', db.chores, async () => {
      for (const c of chores) await db.chores.update(c.id, { assignee: null });
    });
    await update(people.filter((x) => x.id !== p.id));
    toast(`${p.name} retiré·e du foyer`, {
      label: 'Annuler',
      run: () => {
        void savePeople(people);
        void db.transaction('rw', db.chores, async () => {
          for (const c of chores) await db.chores.update(c.id, { assignee: p.id });
        });
      },
    });
  };

  return (
    <>
      <h2 className="section-title">Le foyer</h2>
      <p className="hint small" style={{ margin: '-4px 4px 8px' }}>
        Pour répartir les tâches. Personne d’autre n’a besoin de l’app. La première personne, c’est toi.
      </p>
      <div className="list">
        {people.map((p, i) => (
          <div key={p.id} className="list-item">
            <label className="color-dot" style={{ background: p.color }} aria-label="Couleur">
              <select value={p.color} onChange={(e) => update(people.map((x) => (x.id === p.id ? { ...x, color: e.target.value } : x)))}>
                {PERSON_COLORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <input
              className="input input-plain grow"
              aria-label="Prénom"
              value={p.name}
              onChange={(e) => update(people.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)))}
            />
            {i > 0 && (
              <button className="icon-btn" aria-label={`Retirer ${p.name}`} onClick={() => remove(p)}>
                <Trash2 size={17} />
              </button>
            )}
          </div>
        ))}
        <form
          className="list-item"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await update([...people, { id: newId(), name: name.trim(), color: PERSON_COLORS[people.length % PERSON_COLORS.length] }]);
            setName('');
          }}
        >
          <Plus size={20} color="var(--primary)" />
          <input className="input input-plain grow" placeholder="Ajouter une personne" value={name} onChange={(e) => setName(e.target.value)} />
        </form>
      </div>
    </>
  );
}

function PrefsEditor() {
  const prefs = usePlanPrefs();
  const toggle = (key: 'preferredDays' | 'restDays', d: number) => {
    const list = prefs[key].includes(d) ? prefs[key].filter((x) => x !== d) : [...prefs[key], d];
    const other = key === 'restDays' ? 'preferredDays' : 'restDays';
    savePlanPrefs({ ...prefs, [key]: list, [other]: prefs[other].filter((x) => x !== d) });
  };
  const options = Array.from({ length: 20 }, (_, i) => (i + 1) * 30);
  return (
    <>
      <h2 className="section-title">Mon rythme de ménage</h2>
      <section className="card">
        <span className="field-label">Jours préférés</span>
        <div className="chips days" style={{ margin: '8px 0 4px' }}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <Chip key={d} active={prefs.preferredDays.includes(d)} onClick={() => toggle('preferredDays', d)}>
              {JOURS_COURTS[d]}
            </Chip>
          ))}
        </div>
        <p className="hint small" style={{ margin: '0 0 14px' }}>Ces jours-là reçoivent un peu plus de tâches.</p>
        <span className="field-label">Jours de repos</span>
        <div className="chips days" style={{ margin: '8px 0 4px' }}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <Chip key={d} active={prefs.restDays.includes(d)} onClick={() => toggle('restDays', d)}>
              {JOURS_COURTS[d]}
            </Chip>
          ))}
        </div>
        <p className="hint small" style={{ margin: '0 0 14px' }}>Aucune tâche n’y est proposée (tu peux toujours en ajouter à la main).</p>
        <label className="field" style={{ marginBottom: 0 }}>
          <span className="field-label">Temps de ménage souhaité par semaine</span>
          <select className="input" value={prefs.weeklyMinutes} onChange={(e) => savePlanPrefs({ ...prefs, weeklyMinutes: Number(e.target.value) })}>
            {[...new Set([...options, prefs.weeklyMinutes])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {formatMinutes(m)}
              </option>
            ))}
          </select>
          <span className="field-hint">Compte tes tâches et les tâches faites ensemble. Au-delà, l’app propose de garder le reste pour plus tard.</span>
        </label>
      </section>
    </>
  );
}
