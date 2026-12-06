import { useState } from 'react';
import { getISODay, parseISO } from 'date-fns';
import { Repeat } from 'lucide-react';
import { dayLabel, shift, today } from '../../core/dates';
import type { BudgetCategory, MoneyType } from '../../core/types';
import { Chip, Segmented } from '../../components/Form';
import { monthBounds, money, type MonthLine } from './logic';

type Filter = 'tout' | MoneyType;

export function LineRow({ l, cats, onOpen }: { l: MonthLine; cats: Map<string, BudgetCategory>; onOpen: (l: MonthLine) => void }) {
  const c = l.categoryId ? cats.get(l.categoryId) : undefined;
  const sign = l.type === 'revenu' ? '+' : '−';
  return (
    <button className="list-item money-row" onClick={() => onOpen(l)}>
      <span className="cat-icon" style={{ background: c?.color ?? 'var(--border)' }} />
      <span className="grow">
        {l.label || c?.name || 'Sans libellé'}
        <div className="hint">
          {c?.name ?? (l.type === 'epargne' ? 'Épargne' : 'Sans catégorie')}
          {l.rec && (
            <>
              {' · '}
              <Repeat size={11} /> régulier
            </>
          )}
          {l.share === 'commun' && l.type === 'depense' ? ' · commun' : ''}
        </div>
      </span>
      <span className={`amount ${l.type}`}>
        {sign} {money(l.chf)}
        {l.currency === 'EUR' && <small>{money(l.amount, 'EUR')}</small>}
      </span>
    </button>
  );
}

export function OperationsTab({ month, lines, cats, onOpen }: { month: string; lines: MonthLine[]; cats: BudgetCategory[]; onOpen: (l: MonthLine) => void }) {
  const [view, setView] = useState<'liste' | 'calendrier'>(() => (sessionStorage.getItem('budget.vue') as 'liste') || 'liste');
  const [filter, setFilter] = useState<Filter>('tout');
  const [day, setDay] = useState<string | null>(null);
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const list = lines.filter((l) => filter === 'tout' || l.type === filter);

  return (
    <>
      <Segmented
        label="Affichage"
        value={view}
        onChange={(v) => {
          sessionStorage.setItem('budget.vue', v);
          setView(v);
        }}
        options={[
          { id: 'liste', label: 'Liste' },
          { id: 'calendrier', label: 'Calendrier' },
        ]}
      />
      <div className="chips chips-scroll" style={{ margin: '12px -16px' }}>
        {(['tout', 'depense', 'revenu', 'epargne'] as Filter[]).map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {{ tout: 'Tout', depense: 'Dépenses', revenu: 'Revenus', epargne: 'Épargne' }[f]}
          </Chip>
        ))}
      </div>
      {view === 'calendrier' && <MonthGrid month={month} lines={list} day={day} onDay={(d) => setDay(d === day ? null : d)} />}
      {list.length === 0 && <p className="empty">Aucune opération ce mois-ci.</p>}
      {groupByDay(view === 'calendrier' && day ? list.filter((l) => l.date === day) : list).map(([d, items]) => (
        <section key={d}>
          <div className="row-inline day-head">
            <span className="grow cap">{dayLabel(d)}</span>
            <span className="hint">{money(items.filter((l) => l.type === 'depense').reduce((n, l) => n + l.chf, 0))}</span>
          </div>
          <div className={`list ${d > today() ? 'is-future' : ''}`}>
            {items.map((l) => (
              <LineRow key={l.key} l={l} cats={catMap} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function groupByDay(lines: MonthLine[]): [string, MonthLine[]][] {
  const map = new Map<string, MonthLine[]>();
  for (const l of lines) map.set(l.date, [...(map.get(l.date) ?? []), l]);
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

/** Calendrier des dépenses : total dépensé par jour. */
function MonthGrid({ month, lines, day, onDay }: { month: string; lines: MonthLine[]; day: string | null; onDay: (d: string) => void }) {
  const [from, to] = monthBounds(month);
  const t0 = today();
  const lead = getISODay(parseISO(from)) - 1;
  const days: string[] = [];
  for (let d: string = from; d <= to; d = shift(d, 1)) days.push(d);
  const spent = (d: string) => lines.filter((l) => l.date === d && l.type === 'depense').reduce((n, l) => n + l.chf, 0);
  const max = Math.max(...days.map(spent), 1);
  return (
    <div className="card month money-month">
      {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => (
        <div key={i} className="month-head">
          {j}
        </div>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <div key={'x' + i} />
      ))}
      {days.map((d) => {
        const v = spent(d);
        const inc = lines.some((l) => l.date === d && l.type === 'revenu');
        return (
          <button key={d} className={`month-cell ${d === t0 ? 'today' : ''} ${d === day ? 'sel' : ''}`} onClick={() => onDay(d)}>
            <span className="num">{Number(d.slice(8))}</span>
            {v > 0 ? (
              <span className="day-spent" style={{ opacity: 0.45 + 0.55 * (v / max) }}>
                {Math.round(v)}
              </span>
            ) : inc ? (
              <span className="day-in">+</span>
            ) : (
              <span className="day-spent empty-day">·</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
