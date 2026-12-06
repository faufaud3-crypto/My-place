import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../../core/db';
import { jourCourt, relatif, shift, today, weekStart } from '../../core/dates';
import type { Person, Room } from '../../core/types';
import { useToast } from '../../components/Toast';
import { formatMinutes } from '../taches/logic';
import { DEFAULT_CHORE_MIN, assigneeInfo, removeLog } from './logic';

/** Historique des tâches faites, semaine par semaine, avec qui a fait quoi. */
export function HistoryTab({ rooms, people }: { rooms: Room[]; people: Person[] }) {
  const toast = useToast();
  const logs = useLiveQuery(() => db.choreLogs.orderBy('date').reverse().limit(400).toArray(), []);
  if (!logs) return null;
  if (!logs.length)
    return (
      <div className="empty card">
        <div className="big">🌿</div>
        <p>Ce que tu coches apparaîtra ici, pour garder une trace de tout ce qui a été fait.</p>
      </div>
    );
  const w0 = weekStart(today());
  const weeks = [...new Set(logs.map((l) => weekStart(l.date)))];
  const thisWeek = logs.filter((l) => l.date >= w0);
  const who = [...people.map((p) => p.id), 'ensemble', null].map((id) => {
    const items = thisWeek.filter((l) => l.by === id);
    return { id, info: assigneeInfo(id, people) ?? { name: 'Pas défini', color: 'var(--border)' }, n: items.length, min: items.reduce((s, l) => s + (l.minutes ?? DEFAULT_CHORE_MIN), 0) };
  }).filter((x) => x.n);

  return (
    <>
      <section className="card">
        <strong>Qui a fait quoi cette semaine</strong>
        {who.length === 0 ? (
          <p className="muted small" style={{ margin: '4px 0 0' }}>Rien de coché pour l’instant, et c’est très bien aussi.</p>
        ) : (
          <div className="who-stats">
            {who.map((w) => (
              <div key={String(w.id)} className="who-stat">
                <span className="dot" style={{ background: w.info.color }} />
                <span className="grow">{w.info.name}</span>
                <span className="hint">
                  {w.n} tâche{w.n > 1 ? 's' : ''} · {formatMinutes(w.min)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      {weeks.map((w) => (
        <section key={w}>
          <h2 className="section-title">{w === w0 ? 'Cette semaine' : w === shift(w0, -7) ? 'La semaine dernière' : `Semaine du ${jourCourt(w)}`}</h2>
          <div className="list">
            {logs
              .filter((l) => weekStart(l.date) === w)
              .map((l) => {
                const info = assigneeInfo(l.by, people);
                return (
                  <div key={l.id} className="list-item log">
                    <span className="grow">
                      {l.name}
                      <div className="hint cap">
                        {relatif(l.date)}
                        {l.roomId && rooms.find((r) => r.id === l.roomId) ? ` · ${rooms.find((r) => r.id === l.roomId)!.name}` : ''}
                        {info ? ` · ${info.name}` : ''}
                      </div>
                    </span>
                    <button
                      className="icon-btn"
                      aria-label="Retirer de l’historique"
                      onClick={async () => {
                        const undo = await removeLog(l);
                        toast('Retiré de l’historique', { label: 'Annuler', run: undo });
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
      ))}
    </>
  );
}
