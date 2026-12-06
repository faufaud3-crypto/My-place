import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRightLeft, ChevronLeft, ChevronRight, Moon, Plus, Settings2, Sparkles, Trash2 } from 'lucide-react';
import { getISODay, parseISO } from 'date-fns';
import { db } from '../../core/db';
import { dayLabel, jourCourt, jourLong, relatif, shift, today, weekStart } from '../../core/dates';
import type { Chore, ChoreSlot, Person, Room } from '../../core/types';
import { Sheet } from '../../components/Sheet';
import { Chip } from '../../components/Form';
import { useToast } from '../../components/Toast';
import { CheckCircle } from '../taches/TaskItem';
import { formatMinutes } from '../taches/logic';
import {
  DEFAULT_CHORE_MIN, ENSEMBLE_COLOR, addSlot, applyPlan, assigneeInfo, countsForMe, dueInfo, inBudget, markChoreDone, proposePlan, removeLog,
  usePlanPrefs, type PlanProposal,
} from './logic';

type Who = 'tous' | 'ensemble' | string;

export function WhoFilter({ value, onChange, people }: { value: Who; onChange: (w: Who) => void; people: Person[] }) {
  return (
    <div className="chips chips-scroll" style={{ margin: '0 -16px 12px' }}>
      <Chip active={value === 'tous'} onClick={() => onChange('tous')}>
        Tout le monde
      </Chip>
      {people.map((p) => (
        <Chip key={p.id} color={p.color} active={value === p.id} onClick={() => onChange(p.id)}>
          {p.name}
        </Chip>
      ))}
      <Chip color={ENSEMBLE_COLOR} active={value === 'ensemble'} onClick={() => onChange('ensemble')}>
        Ensemble
      </Chip>
    </div>
  );
}

export const matchesWho = (c: Chore, who: Who) => who === 'tous' || c.assignee === who || (who !== 'ensemble' && c.assignee === 'ensemble');

export function PlanningTab({ chores, rooms, people, onOpen }: { chores: Chore[]; rooms: Room[]; people: Person[]; onOpen: (c: Chore) => void }) {
  const t0 = today();
  const toast = useToast();
  const prefs = usePlanPrefs();
  const [week, setWeek] = useState(weekStart(t0));
  const [who, setWho] = useState<Who>(() => sessionStorage.getItem('maison.who') ?? 'tous');
  const [proposal, setProposal] = useState<PlanProposal | null>(null);
  const [slotSheet, setSlotSheet] = useState<ChoreSlot | null>(null);
  const [addDay, setAddDay] = useState<string | null>(null);
  const [planChore, setPlanChore] = useState<Chore | null>(null);
  const weekEnd = shift(week, 6);
  const slots = useLiveQuery(() => db.choreSlots.where('date').between(week, weekEnd, true, true).toArray(), [week]);
  const byId = useMemo(() => new Map(chores.map((c) => [c.id, c])), [chores]);
  const meId = people[0]?.id ?? 'moi';
  if (!slots) return null;

  const days = Array.from({ length: 7 }, (_, i) => shift(week, i));
  const visible = slots.filter((s) => byId.has(s.choreId) && matchesWho(byId.get(s.choreId)!, who));
  const mins = (s: ChoreSlot) => byId.get(s.choreId)?.estimatedMin ?? DEFAULT_CHORE_MIN;
  const mineSlots = slots.filter((s) => byId.has(s.choreId) && countsForMe(byId.get(s.choreId)!.assignee, meId));
  const myMinutes = mineSlots.filter((s) => inBudget(byId.get(s.choreId)!, meId)).reduce((n, s) => n + mins(s), 0);
  const routineMinutes = mineSlots.filter((s) => !inBudget(byId.get(s.choreId)!, meId)).reduce((n, s) => n + mins(s), 0);
  const plannedIds = new Set(slots.filter((s) => !s.doneAt).map((s) => s.choreId));
  const waiting = chores.filter((c) => dueInfo(c, t0).ready && !plannedIds.has(c.id) && matchesWho(c, who) && week === weekStart(t0));
  const isRest = (d: string) => prefs.restDays.includes(getISODay(parseISO(d)));
  const isCurrent = week === weekStart(t0);

  async function propose() {
    const logs = await db.choreLogs.where('date').between(week, weekEnd, true, true).toArray();
    setProposal(proposePlan({ week, t0: week > t0 ? week : t0, chores, logs, weekSlots: slots!, prefs, meId }));
  }

  async function toggleSlot(s: ChoreSlot) {
    const c = byId.get(s.choreId);
    if (!c) return;
    if (s.doneAt) {
      const log = s.logId ? await db.choreLogs.get(s.logId) : undefined;
      if (log) await removeLog(log);
      else await db.choreSlots.update(s.id, { doneAt: null });
      return;
    }
    const r = await markChoreDone(c, { slotId: s.id });
    toast('C’est fait ✓', { label: 'Annuler', run: r.undo });
  }

  return (
    <>
      <div className="nav-row">
        <button className="icon-btn" aria-label="Semaine précédente" onClick={() => setWeek(shift(week, -7))}>
          <ChevronLeft size={20} />
        </button>
        <strong className="nav-label">{isCurrent ? 'Cette semaine' : `Semaine du ${jourCourt(week)}`}</strong>
        <button className="icon-btn" aria-label="Semaine suivante" onClick={() => setWeek(shift(week, 7))}>
          <ChevronRight size={20} />
        </button>
      </div>
      {!isCurrent && (
        <button className="link-btn" style={{ display: 'block', margin: '-6px auto 8px' }} onClick={() => setWeek(weekStart(t0))}>
          Revenir à cette semaine
        </button>
      )}

      <section className="card plan-summary">
        <div className="row-inline">
          <div className="grow">
            <strong>{formatMinutes(myMinutes)}</strong> prévues pour toi
            <div className="hint">
              Souhaité : {formatMinutes(prefs.weeklyMinutes)} par semaine
              {routineMinutes ? ` · + ${formatMinutes(routineMinutes)} de petite routine quotidienne` : ''}
            </div>
          </div>
          <Link to="/maison/reglages" className="icon-btn" aria-label="Préférences du planning">
            <Settings2 size={19} />
          </Link>
        </div>
        <div className="progress" style={{ margin: '10px 0 12px' }}>
          <span style={{ width: `${Math.min(100, (myMinutes / Math.max(1, prefs.weeklyMinutes)) * 100)}%` }} />
        </div>
        <button className="btn btn-soft btn-block" onClick={propose} disabled={!chores.length || weekEnd < t0}>
          <Sparkles size={18} /> {slots.length ? 'Proposer une nouvelle répartition' : 'Proposer une répartition'}
        </button>
        {!chores.length && <p className="hint small" style={{ margin: '8px 0 0' }}>Ajoute d’abord quelques tâches dans l’onglet « Tâches ».</p>}
      </section>

      <WhoFilter value={who} onChange={(w) => { sessionStorage.setItem('maison.who', w); setWho(w); }} people={people} />

      {days.map((d) => {
        const list = visible.filter((s) => s.date === d).sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt));
        const total = list.reduce((n, s) => n + mins(s), 0);
        return (
          <div key={d} className={`week-day ${d === t0 ? 'is-today' : ''}`}>
            <div className="week-day-head">
              <span>{d === t0 ? `Aujourd'hui · ${jourLong(d)}` : jourLong(d)}</span>
              <span className="hint">
                {isRest(d) && <><Moon size={13} /> repos </>}
                {total ? formatMinutes(total) : ''}
              </span>
            </div>
            {list.length > 0 && (
              <div className="list">
                {list.map((s) => {
                  const c = byId.get(s.choreId)!;
                  const w = assigneeInfo(c.assignee, people);
                  const room = rooms.find((r) => r.id === c.roomId);
                  return (
                    <div key={s.id} className={`task ${s.doneAt ? 'is-done' : ''}`} onClick={() => setSlotSheet(s)}>
                      <CheckCircle done={!!s.doneAt} label={s.doneAt ? 'Pas encore faite' : 'C’est fait'} onClick={() => toggleSlot(s)} />
                      <div className="grow">
                        <div className="task-title">{c.name}</div>
                        <div className="task-meta">
                          {room && <span>{room.name}</span>}
                          {w && (
                            <span className="meta-cat">
                              <span className="dot" style={{ background: w.color }} />
                              {w.name}
                            </span>
                          )}
                          {c.estimatedMin ? <span>{formatMinutes(c.estimatedMin)}</span> : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button className="add-line" onClick={() => setAddDay(d)}>
              <Plus size={16} /> Ajouter
            </button>
          </div>
        );
      })}

      {waiting.length > 0 && (
        <>
          <h2 className="section-title">À faire quand tu peux</h2>
          <p className="hint small" style={{ margin: '-4px 4px 8px' }}>Pas encore dans le planning. Aucune urgence.</p>
          <div className="list">
            {waiting.map((c) => (
              <button key={c.id} className="list-item" onClick={() => setPlanChore(c)}>
                <span className="grow">
                  {c.name}
                  <div className="hint">{rooms.find((r) => r.id === c.roomId)?.name ?? 'Toute la maison'}</div>
                </span>
                <span className="link-btn">Placer</span>
              </button>
            ))}
          </div>
        </>
      )}

      {proposal && (
        <ProposalSheet
          proposal={proposal}
          byId={byId}
          onClose={() => setProposal(null)}
          onApply={async () => {
            await applyPlan(proposal);
            setProposal(null);
            toast('Planning de la semaine prêt 🌿');
          }}
        />
      )}
      {slotSheet && byId.get(slotSheet.choreId) && (
        <SlotSheet
          slot={slotSheet}
          chore={byId.get(slotSheet.choreId)!}
          days={days}
          onOpen={() => {
            onOpen(byId.get(slotSheet.choreId)!);
            setSlotSheet(null);
          }}
          onClose={() => setSlotSheet(null)}
        />
      )}
      {addDay && (
        <AddToDaySheet
          day={addDay}
          chores={chores.filter((c) => matchesWho(c, who))}
          rooms={rooms}
          onClose={() => setAddDay(null)}
        />
      )}
      {planChore && (
        <DayPickerSheet
          title={`Placer « ${planChore.name} »`}
          days={days.filter((d) => d >= t0)}
          onPick={async (d) => {
            await addSlot(planChore.id, d);
            setPlanChore(null);
            toast(`Placée ${relatif(d).toLowerCase()}`);
          }}
          onClose={() => setPlanChore(null)}
        />
      )}
    </>
  );
}

function ProposalSheet({
  proposal, byId, onClose, onApply,
}: { proposal: PlanProposal; byId: Map<string, Chore>; onClose: () => void; onApply: () => void }) {
  const p = proposal;
  return (
    <Sheet
      title="Proposition de planning"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn" onClick={onApply} disabled={!p.days.length}>
            Appliquer
          </button>
        </>
      }
    >
      {!p.days.length ? (
        <p className="muted">Il ne reste pas de jour disponible cette semaine (jours de repos ou jours passés). Essaie la semaine suivante.</p>
      ) : (
        <>
          <p className="muted small" style={{ marginTop: 0 }}>
            Calculée selon tes jours préférés, tes jours de repos et ton temps souhaité ({formatMinutes(p.budget)}
            {p.partial ? ' pour les jours restants' : ''}, sans compter la petite routine quotidienne). Tu pourras tout déplacer ensuite.
            Ce qui est déjà coché reste en place.
          </p>
          {p.days.map((d) => {
            const list = p.slots.filter((s) => s.date === d);
            const total = list.reduce((n, s) => n + (byId.get(s.choreId)?.estimatedMin ?? DEFAULT_CHORE_MIN), 0);
            return (
              <div key={d} className="proposal-day">
                <div className="row-inline">
                  <strong className="grow cap">{jourLong(d)}</strong>
                  <span className="hint">{total ? formatMinutes(total) : 'Libre 🌿'}</span>
                </div>
                {list.length > 0 && <div className="hint">{list.map((s) => byId.get(s.choreId)?.name).join(' · ')}</div>}
              </div>
            );
          })}
          {p.later.length > 0 && (
            <div className="banner" style={{ marginTop: 12 }}>
              <div className="grow">
                <strong>Ça peut attendre</strong>
                <p>
                  Ton temps souhaité est atteint, alors ces tâches restent pour plus tard : {p.later.map((id) => byId.get(id)?.name).join(', ')}.
                </p>
              </div>
            </div>
          )}
          <Link to="/maison/reglages" className="link-btn" onClick={onClose}>
            Régler mes jours et mon temps de ménage
          </Link>
        </>
      )}
    </Sheet>
  );
}

function SlotSheet({
  slot, chore, days, onOpen, onClose,
}: { slot: ChoreSlot; chore: Chore; days: string[]; onOpen: () => void; onClose: () => void }) {
  const toast = useToast();
  const t0 = today();
  const move = async (d: string) => {
    await db.choreSlots.update(slot.id, { date: d });
    toast(`Déplacée à ${relatif(d).toLowerCase()}`, { label: 'Annuler', run: () => void db.choreSlots.update(slot.id, { date: slot.date }) });
    onClose();
  };
  return (
    <Sheet title={chore.name} onClose={onClose}>
      <span className="field-label">
        <ArrowRightLeft size={14} /> Déplacer à un autre jour
      </span>
      <div className="chips" style={{ margin: '8px 0 16px' }}>
        {days.filter((d) => d !== slot.date && d >= t0).map((d) => (
          <Chip key={d} onClick={() => move(d)}>
            <span className="cap">{relatif(d)}</span>
          </Chip>
        ))}
        <Chip onClick={() => move(shift(weekStart(slot.date), 7 + Math.max(0, getISODay(parseISO(slot.date)) - 1)))}>Semaine prochaine</Chip>
      </div>
      <div className="list">
        <button className="list-item" onClick={onOpen}>
          <span className="grow">Voir la tâche</span>
          <ChevronRight size={18} className="chev" />
        </button>
        <button
          className="list-item"
          onClick={async () => {
            await db.choreSlots.delete(slot.id);
            toast('Retirée du planning', { label: 'Annuler', run: () => void db.choreSlots.put(slot) });
            onClose();
          }}
        >
          <Trash2 size={18} color="var(--danger)" />
          <span className="grow">Retirer du planning</span>
        </button>
      </div>
    </Sheet>
  );
}

function AddToDaySheet({ day, chores, rooms, onClose }: { day: string; chores: Chore[]; rooms: Room[]; onClose: () => void }) {
  const toast = useToast();
  const t0 = today();
  const sorted = [...chores].sort((a, b) => Number(dueInfo(b, t0).ready) - Number(dueInfo(a, t0).ready) || a.name.localeCompare(b.name));
  return (
    <Sheet title={`Ajouter · ${relatif(day)}`} onClose={onClose}>
      {sorted.length === 0 && <p className="empty">Aucune tâche ménagère pour l’instant.</p>}
      <div className="list">
        {sorted.map((c) => (
          <button
            key={c.id}
            className="list-item"
            onClick={async () => {
              await addSlot(c.id, day);
              toast(`« ${c.name} » ajoutée`);
              onClose();
            }}
          >
            <span className="grow">
              {c.name}
              <div className="hint">
                {rooms.find((r) => r.id === c.roomId)?.name ?? 'Toute la maison'}
                {dueInfo(c, t0).ready ? ' · à faire quand tu peux' : ''}
              </div>
            </span>
            <Plus size={18} color="var(--primary)" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function DayPickerSheet({ title, days, onPick, onClose }: { title: string; days: string[]; onPick: (d: string) => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="list">
        {days.map((d) => (
          <button key={d} className="list-item" onClick={() => onPick(d)}>
            <span className="grow cap">{dayLabel(d)}</span>
          </button>
        ))}
      </div>
      {days.length === 0 && <p className="muted">Plus de jour disponible cette semaine.</p>}
    </Sheet>
  );
}
