import { useState } from 'react';
import { getISODay, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Info, Pencil, Settings2, Trash2 } from 'lucide-react';
import { db } from '../../core/db';
import { daysBetween, jourCourt, jourLong, shift, suisse, today } from '../../core/dates';
import type { CycleDay, Period } from '../../core/types';
import { Chip, Field, Segmented, Toggle } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { monthBounds, monthLabel, shiftMonth, thisMonth } from '../budget/logic';
import { Stepper } from '../repas/PlanningTab';
import {
  DISCLAIMER, FLOW, MOODS, PAIN, SYMPTOMS, blankDay, cycleStats, endPeriod, isOngoing, markOf, nextLabel, periodEnd, predict, setCyclePrefs, setPeriodDay, startPeriod, useCycle,
  type CycleData, type CyclePrefs,
} from './logic';

type Tab = 'calendrier' | 'stats';
const MARK_LABEL = { regles: 'Règles', prevu: 'Règles prévues', fertile: 'Fenêtre fertile estimée', ovulation: 'Ovulation estimée' } as const;

export default function CyclePage() {
  const data = useCycle();
  const [tab, setTab] = useState<Tab>('calendrier');
  const [day, setDay] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const toast = useToast();
  if (!data) return null;
  const t0 = today();
  const pr = predict(data, t0);
  const last = [...data.periods].sort((a, b) => a.start.localeCompare(b.start)).filter((p) => p.start <= t0).at(-1);
  const ongoing = isOngoing(last, t0);

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Cycle</h1>
        <div className="head-actions">
          <button className="icon-btn" aria-label="Réglages du cycle" onClick={() => setSettings(true)}><Settings2 size={20} /></button>
        </div>
      </div>

      <section className="card cy-today">
        {pr ? (
          <>
            <div className="hint small">Aujourd’hui · jour {pr.dayOfCycle} du cycle</div>
            <strong className="cy-big">{nextLabel(pr, ongoing)}</strong>
            {!ongoing && pr.inDays > 1 && <div className="hint small">vers le {jourLong(pr.nextStart)}</div>}
            {!ongoing && pr.inDays < 0 && <div className="hint small">Un peu de retard sur l’estimation : un cycle peut varier, rien d’inquiétant en soi.</div>}
            <div className="hint small" style={{ marginTop: 4 }}>Fenêtre fertile estimée : du {jourCourt(pr.fertileFrom)} au {jourCourt(pr.fertileTo)}</div>
            {pr.estimatedFromDefault && <div className="hint small" style={{ marginTop: 4 }}>Basé sur un cycle de {pr.cycleLen} jours par défaut : les prévisions s’affineront avec tes prochains cycles.</div>}
          </>
        ) : (
          <>
            <strong className="cy-big">Bienvenue 🌸</strong>
            <p className="hint small" style={{ margin: '4px 0 0' }}>Note le premier jour de tes règles (aujourd’hui ou en touchant un jour du calendrier) : les prévisions apparaîtront ensuite.</p>
          </>
        )}
        <div className="btn-row">
          {ongoing ? (
            <button className="btn btn-soft" onClick={async () => { await endPeriod(t0); toast('Fin des règles notée'); }}>Mes règles sont finies</button>
          ) : (
            <button className="btn btn-soft" onClick={async () => { await startPeriod(t0); toast('Début des règles noté 🌸'); }}>Mes règles commencent</button>
          )}
          <button className="btn" onClick={() => setDay(t0)}>Noter ma journée</button>
        </div>
      </section>
      <p className="cy-disclaimer"><Info size={14} /> {DISCLAIMER}</p>

      <div className="tabs-scroll">
        <Segmented label="Onglets" value={tab} onChange={setTab} options={[{ id: 'calendrier', label: 'Calendrier' }, { id: 'stats', label: 'Historique & stats' }]} />
      </div>
      {tab === 'calendrier' ? <CycleCalendar data={data} onDay={setDay} /> : <StatsTab data={data} />}
      {day && <DaySheet key={day} date={day} data={data} onClose={() => setDay(null)} />}
      {settings && <SettingsSheet prefs={data.prefs} onClose={() => setSettings(false)} />}
    </>
  );
}

export function CycleCalendar({ data, onDay }: { data: CycleData; onDay: (d: string) => void }) {
  const t0 = today();
  const [month, setMonth] = useState<string>(thisMonth());
  const [from, to] = monthBounds(month);
  const lead = getISODay(parseISO(from)) - 1;
  const days: string[] = [];
  for (let d: string = from; d <= to; d = shift(d, 1)) days.push(d);
  const logged = new Set(data.days.filter((x) => x.flow || x.pain || x.mood || x.symptoms.length || x.note).map((x) => x.date));
  return (
    <>
      <div className="nav-row">
        <button className="icon-btn" aria-label="Mois précédent" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={20} /></button>
        <strong className="nav-label">{monthLabel(month)}</strong>
        <button className="icon-btn" aria-label="Mois suivant" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={20} /></button>
      </div>
      <div className="card month">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => <div key={i} className="month-head">{j}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={'x' + i} />)}
        {days.map((d) => {
          const m = markOf(d, data, t0);
          return (
            <button key={d} className={`month-cell cy-cell ${m ? 'cy-' + m : ''} ${d === t0 ? 'today' : ''}`} onClick={() => onDay(d)} aria-label={`${jourLong(d)}${m ? ', ' + MARK_LABEL[m].toLowerCase() : ''}`}>
              <span className="num">{Number(d.slice(8))}</span>
              <span className="dots">{logged.has(d) && <i />}</span>
            </button>
          );
        })}
      </div>
      <div className="legend cy-legend">
        <span><i className="cy-regles" />Règles</span>
        <span><i className="cy-prevu" />Prévues</span>
        <span><i className="cy-fertile" />Fertile (estim.)</span>
        <span><i className="cy-ovulation" />Ovulation (estim.)</span>
      </div>
      <p className="hint small" style={{ margin: '6px 4px' }}>Touche un jour pour noter tes règles, ton flux, tes douleurs, ton humeur ou tes symptômes.</p>
    </>
  );
}

function DaySheet({ date, data, onClose }: { date: string; data: CycleData; onClose: () => void }) {
  const t0 = today();
  const existing = data.days.find((x) => x.date === date);
  const [d, setD] = useState<CycleDay>(existing ?? blankDay(date));
  const isPeriod = data.periods.some((p) => date >= p.start && date <= periodEnd(p, t0));
  const [period, setPeriod] = useState(isPeriod);
  const [custom, setCustom] = useState('');
  const set = (p: Partial<CycleDay>) => setD((x) => ({ ...x, ...p }));
  const all = [...SYMPTOMS, ...data.prefs.customSymptoms];
  const toggleSym = (s: string) => set({ symptoms: d.symptoms.includes(s) ? d.symptoms.filter((x) => x !== s) : [...d.symptoms, s] });
  const future = date > t0;
  async function save() {
    if (period !== isPeriod) await setPeriodDay(date, period, t0);
    const empty = !d.flow && !d.pain && !d.mood && !d.symptoms.length && !d.note?.trim();
    if (empty) await db.cycleDays.delete(date);
    else await db.cycleDays.put({ ...d, note: d.note?.trim() || undefined });
    onClose();
  }
  return (
    <Sheet
      title={jourLong(date)}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save}>Enregistrer</button>
        </>
      }
    >
      <Toggle checked={period} onChange={setPeriod} label="🌸 Règles ce jour-là" />
      {future && <p className="hint small">C’est un jour à venir : tu pourras le noter le moment venu.</p>}
      <Field label="Flux">
        <div className="chips">{FLOW.map((l, i) => <Chip key={l} active={(d.flow ?? -1) === i} onClick={() => set({ flow: d.flow === i ? null : i })}>{l}</Chip>)}</div>
      </Field>
      <Field label="Douleurs">
        <div className="chips">{PAIN.map((l, i) => <Chip key={l} active={(d.pain ?? -1) === i} onClick={() => set({ pain: d.pain === i ? null : i })}>{l}</Chip>)}</div>
      </Field>
      <Field label="Humeur">
        <div className="chips">{MOODS.map((m) => <button key={m} type="button" className={`emoji-choice ${d.mood === m ? 'on' : ''}`} aria-label={`Humeur ${m}`} onClick={() => set({ mood: d.mood === m ? null : m })}>{m}</button>)}</div>
      </Field>
      <Field label="Symptômes">
        <div className="chips">{all.map((s) => <Chip key={s} active={d.symptoms.includes(s)} onClick={() => toggleSym(s)}>{s}</Chip>)}</div>
        <form
          className="row-inline"
          style={{ gap: 8, marginTop: 8 }}
          onSubmit={async (e) => {
            e.preventDefault();
            const s = custom.trim();
            if (!s) return;
            if (!all.some((x) => x.toLowerCase() === s.toLowerCase())) await setCyclePrefs({ ...data.prefs, customSymptoms: [...data.prefs.customSymptoms, s] });
            if (!d.symptoms.includes(s)) set({ symptoms: [...d.symptoms, s] });
            setCustom('');
          }}
        >
          <input className="input grow" placeholder="Autre symptôme" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button className="btn btn-soft btn-small" disabled={!custom.trim()}>Ajouter</button>
        </form>
      </Field>
      <Field label="Notes">
        <textarea className="input" rows={2} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
    </Sheet>
  );
}

function StatsTab({ data }: { data: CycleData }) {
  const st = cycleStats(data.periods);
  const [edit, setEdit] = useState<Period | null>(null);
  const sorted = [...data.periods].sort((a, b) => b.start.localeCompare(a.start));
  const t0 = today();
  // Symptômes les plus fréquents sur les 90 derniers jours.
  const since = shift(t0, -90);
  const counts = new Map<string, number>();
  for (const d of data.days) if (d.date >= since) for (const s of d.symptoms) counts.set(s, (counts.get(s) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const painDays = data.days.filter((d) => d.date >= since && (d.pain ?? 0) >= 2).length;
  if (!data.periods.length) return <p className="empty">L’historique apparaîtra dès que tu auras noté tes premières règles.</p>;
  return (
    <>
      <div className="stats-grid">
        <div className="stat card"><span className="stat-num">{st.avgCycle ?? '—'}</span><span className="hint">jours : cycle moyen</span></div>
        <div className="stat card"><span className="stat-num">{st.avgPeriod ?? '—'}</span><span className="hint">jours de règles en moyenne</span></div>
        <div className="stat card"><span className="stat-num cy-reg">{st.regularity ?? '—'}</span><span className="hint">{st.spread != null ? `écart ± ${String(st.spread).replace('.', ',')} j` : 'régularité (dès 3 cycles)'}</span></div>
        <div className="stat card"><span className="stat-num">{data.periods.length}</span><span className="hint">règles notées</span></div>
      </div>
      {top.length > 0 && (
        <section className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 6px' }}>Ces 3 derniers mois</h2>
          <div className="chips">{top.map(([s, n]) => <span key={s} className="tag tag-soft">{s} · {n} j</span>)}</div>
          {painDays > 0 && <p className="hint small" style={{ margin: '8px 0 0' }}>{painDays} jour{painDays > 1 ? 's' : ''} avec des douleurs moyennes ou fortes.</p>}
        </section>
      )}
      <h2 className="section-title">Mes cycles</h2>
      <div className="list">
        {sorted.map((p, i) => {
          const prev = sorted[i + 1];
          const len = prev ? daysBetween(prev.start, p.start) : null;
          const dur = daysBetween(p.start, periodEnd(p, t0)) + 1;
          return (
            <button key={p.id} className="list-item ad-row" onClick={() => setEdit(p)}>
              <span className="ad-emoji">🌸</span>
              <span className="grow">
                <span className="task-title">{jourCourt(p.start)} {p.start.slice(0, 4)}</span>
                <span className="task-meta">
                  <span>{dur} jour{dur > 1 ? 's' : ''} de règles{!p.end ? ' (en cours)' : ''}</span>
                  {len != null && <span>cycle précédent : {len} jours</span>}
                </span>
              </span>
              <Pencil size={15} className="muted" />
            </button>
          );
        })}
      </div>
      {edit && <PeriodSheet period={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function PeriodSheet({ period, onClose }: { period: Period; onClose: () => void }) {
  const [start, setStart] = useState(period.start);
  const [end, setEnd] = useState(period.end ?? '');
  const toast = useToast();
  return (
    <Sheet
      title="Règles"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" disabled={!start || (!!end && end < start)} onClick={async () => { await db.periods.update(period.id, { start, end: end || null }); onClose(); }}>Enregistrer</button>
        </>
      }
    >
      <div className="grid-2">
        <Field label="Début"><input type="date" className="input" aria-label="Début" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Fin"><input type="date" className="input" aria-label="Fin" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      {end && end < start && <p className="error">La fin doit être après le début.</p>}
      <p className="hint small">Du {suisse(start)}{end ? ` au ${suisse(end)}` : ', pas encore finies'}.</p>
      <button
        className="btn btn-ghost danger-text"
        onClick={async () => {
          await db.periods.delete(period.id);
          toast('Supprimé', { label: 'Annuler', run: () => void db.periods.put(period) });
          onClose();
        }}
      >
        <Trash2 size={18} /> Supprimer
      </button>
    </Sheet>
  );
}

function SettingsSheet({ prefs, onClose }: { prefs: CyclePrefs; onClose: () => void }) {
  const [p, setP] = useState(prefs);
  return (
    <Sheet
      title="Réglages du cycle"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={async () => { await setCyclePrefs(p); onClose(); }}>Enregistrer</button>
        </>
      }
    >
      <Toggle checked={p.showInCalendar} onChange={(showInCalendar) => setP({ ...p, showInCalendar })} label="Afficher les règles et prévisions dans le calendrier des tâches" />
      <Field label="Durée de cycle par défaut" hint="Utilisée tant qu’il n’y a pas assez de cycles notés.">
        <div className="row-inline" style={{ gap: 10 }}><Stepper value={p.defaultCycle} min={20} max={45} onChange={(defaultCycle) => setP({ ...p, defaultCycle })} /><span>jours</span></div>
      </Field>
      <Field label="Durée des règles par défaut">
        <div className="row-inline" style={{ gap: 10 }}><Stepper value={p.defaultPeriod} min={2} max={10} onChange={(defaultPeriod) => setP({ ...p, defaultPeriod })} /><span>jours</span></div>
      </Field>
      {p.customSymptoms.length > 0 && (
        <Field label="Mes symptômes ajoutés">
          <div className="chips">{p.customSymptoms.map((s) => <Chip key={s} onClick={() => setP({ ...p, customSymptoms: p.customSymptoms.filter((x) => x !== s) })}>{s} ✕</Chip>)}</div>
        </Field>
      )}
      <p className="hint small">{DISCLAIMER}</p>
    </Sheet>
  );
}
