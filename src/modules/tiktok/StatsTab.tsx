import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Trash2, UserPlus } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { jourCourt, suisse, today } from '../../core/dates';
import type { TkAccount, TkAccountStats, TkContent, TkVideoStats } from '../../core/types';
import { Chip, Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { shiftMonth, thisMonth } from '../budget/logic';
import { PERIODS, TK_CATEGORIES, catInfo, engagement, fmtNum, fmtPct, fmtWatch, latest, parseNum, periodStart, published, summarize, type Period } from './logic';

type Metric = 'views' | 'likes' | 'engagement' | 'completion' | 'saves';
const METRICS: { id: Metric; label: string }[] = [
  { id: 'views', label: 'Vues' },
  { id: 'likes', label: 'Likes' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'completion', label: 'Vu en entier' },
  { id: 'saves', label: 'Favoris' },
];
const metricOf = (c: TkContent, m: Metric): number | null => {
  const s = latest(c);
  if (m === 'engagement') return engagement(s);
  return (s?.[m as keyof TkVideoStats] as number | null | undefined) ?? null;
};
const metricLabel = (v: number | null, m: Metric) => (v == null ? '—' : m === 'engagement' || m === 'completion' ? fmtPct(v) : fmtNum(v));

export function StatsTab({ contents, accounts, onOpen }: { contents: TkContent[]; accounts: TkAccount[]; onOpen: (c: TkContent) => void }) {
  const [period, setPeriod] = useState<Period>('3m');
  const [acc, setAcc] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('views');
  const [compare, setCompare] = useState<string[]>([]);
  const [follow, setFollow] = useState<TkAccountStats | null>(null);
  const accStats = useLiveQuery(() => db.tkAccountStats.orderBy('date').toArray(), []) ?? [];
  const list = published(contents, period, acc);
  const s = summarize(list);
  const from = periodStart(period);

  // Abonnés : relevés du compte choisi (ou du premier compte).
  const accountId = acc ?? accounts[0]?.id;
  const follows = accStats.filter((x) => x.accountId === accountId && x.date >= from);
  const lastFollow = accStats.filter((x) => x.accountId === accountId).at(-1);
  const firstInPeriod = follows.find((x) => x.followers != null);
  const gained = lastFollow?.followers != null && firstInPeriod?.followers != null && firstInPeriod !== lastFollow ? lastFollow.followers - firstInPeriod.followers : null;

  // Vues par mois (selon la date de publication).
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonth(), i - 5));
  const perMonth = months.map((m) => {
    const vids = published(contents, 'tout', acc).filter((c) => (c.publishedAt ?? '').startsWith(m));
    return { m, views: vids.reduce((n, c) => n + (latest(c)?.views ?? 0), 0), count: vids.length };
  });
  const maxViews = Math.max(...perMonth.map((x) => x.views), 1);

  // Par type de contenu.
  const byCat = TK_CATEGORIES.map((c) => {
    const vids = list.filter((v) => v.category === c.id);
    const sum = summarize(vids);
    return { c, n: vids.length, avg: vids.length ? Math.round(sum.views / vids.length) : 0, eng: avg(vids.map((v) => engagement(latest(v)))) };
  }).filter((x) => x.n > 0);
  const maxCat = Math.max(...byCat.map((x) => x.avg), 1);

  const ranked = list
    .map((c) => ({ c, v: metricOf(c, metric) }))
    .filter((x) => x.v != null)
    .sort((a, b) => b.v! - a.v!)
    .slice(0, 10);
  const compared = contents.filter((c) => compare.includes(c.id));

  return (
    <>
      <div className="chips chips-scroll" style={{ marginBottom: 8 }}>
        {PERIODS.map((p) => <Chip key={p.id} active={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</Chip>)}
      </div>
      {accounts.length > 1 && (
        <div className="chips chips-scroll" style={{ marginBottom: 10 }}>
          <Chip active={!acc} onClick={() => setAcc(null)}>Tous les comptes</Chip>
          {accounts.map((a) => <Chip key={a.id} color={a.color} active={acc === a.id} onClick={() => setAcc(a.id)}>{a.name}</Chip>)}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat card"><span className="stat-num">{s.videos}</span><span className="hint">vidéo{s.videos > 1 ? 's' : ''} publiée{s.videos > 1 ? 's' : ''}</span></div>
        <div className="stat card"><span className="stat-num">{fmtNum(s.views)}</span><span className="hint">vues</span></div>
        <div className="stat card"><span className="stat-num">{fmtNum(s.likes)}</span><span className="hint">likes · {fmtNum(s.comments)} commentaires</span></div>
        <div className="stat card">
          <span className="stat-num">{fmtPct(s.completion)}</span>
          <span className="hint">vu en entier (moy.){s.avgWatch != null ? ` · ${fmtWatch(s.avgWatch)}` : ''}</span>
        </div>
      </div>
      {s.videos === 0 && <p className="hint small" style={{ margin: '-4px 4px 12px' }}>Les statistiques se remplissent avec les vidéos au statut « Publié » et leurs chiffres.</p>}

      <section className="card">
        <div className="widget-head" style={{ marginBottom: 4 }}>
          <h2 style={{ fontSize: 16, margin: 0 }} className="grow">Abonnés{accounts.length > 1 ? ` · ${accounts.find((a) => a.id === accountId)?.name ?? ''}` : ''}</h2>
          <button className="link-btn" onClick={() => setFollow({ id: newId(), accountId: accountId ?? '', date: today(), createdAt: nowIso() })}>
            <UserPlus size={15} style={{ verticalAlign: -2 }} /> Noter
          </button>
        </div>
        {lastFollow ? (
          <p style={{ margin: '0 0 6px' }}>
            <strong className="stat-num" style={{ fontSize: 22 }}>{fmtNum(lastFollow.followers)}</strong>{' '}
            <span className="hint">le {suisse(lastFollow.date)}{gained != null ? ` · ${gained >= 0 ? '+' : ''}${fmtNum(gained)} sur la période` : ''}{lastFollow.profileViews != null ? ` · ${fmtNum(lastFollow.profileViews)} vues du profil` : ''}</span>
          </p>
        ) : (
          <p className="hint small">Note de temps en temps ton nombre d’abonnés et les vues du profil pour voir la courbe.</p>
        )}
        {follows.filter((x) => x.followers != null).length >= 2 && <LineChart points={follows.filter((x) => x.followers != null).map((x) => ({ d: x.date, v: x.followers! }))} />}
        {follows.length > 0 && (
          <details className="tk-follows">
            <summary className="hint small">Tous les relevés ({follows.length})</summary>
            {[...follows].reverse().map((f) => (
              <button key={f.id} className="stats-line" onClick={() => setFollow(f)}>
                <strong>{jourCourt(f.date)}</strong>
                <span>{fmtNum(f.followers)} abonnés</span>
                {f.profileViews != null && <span>{fmtNum(f.profileViews)} vues du profil</span>}
              </button>
            ))}
          </details>
        )}
      </section>

      <section className="card">
        <h2 style={{ fontSize: 16, margin: '0 0 4px' }}>Vues par mois de publication</h2>
        <div className="bars">
          {perMonth.map((x) => (
            <div key={x.m} className="bar-col">
              <span className="bar-val">{x.views ? fmtNum(x.views) : ''}</span>
              <div className="bar" style={{ height: `${(x.views / maxViews) * 100}%` }} />
              <span className="bar-label">{format(parseISO(x.m + '-01'), 'MMM', { locale: fr }).replace('.', '')}</span>
            </div>
          ))}
        </div>
      </section>

      {byCat.length > 0 && (
        <section className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>Par type de contenu</h2>
          {byCat.map((x) => (
            <div key={x.c.id} className="tk-cat">
              <div className="row-inline" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span>{x.c.emoji} {x.c.label}</span>
                <span className="hint small">{x.n} vidéo{x.n > 1 ? 's' : ''}</span>
              </div>
              <div className="tk-bar"><i style={{ width: `${(x.avg / maxCat) * 100}%` }} /></div>
              <span className="hint small">{fmtNum(x.avg)} vues par vidéo{x.eng != null ? ` · ${fmtPct(x.eng)} d’engagement` : ''}</span>
            </div>
          ))}
        </section>
      )}

      <h2 className="section-title">Meilleures vidéos</h2>
      <div className="chips chips-scroll" style={{ marginBottom: 8 }}>
        {METRICS.map((m) => <Chip key={m.id} active={metric === m.id} onClick={() => setMetric(m.id)}>{m.label}</Chip>)}
      </div>
      {ranked.length === 0 ? (
        <p className="hint small" style={{ margin: '0 4px' }}>Pas encore de chiffres sur cette période.</p>
      ) : (
        <div className="list">
          {ranked.map(({ c, v }, i) => (
            <div key={c.id} className="task tk-rank">
              <span className="tk-pos">{i + 1}</span>
              <button className="grow meal-open" onClick={() => onOpen(c)}>
                <div className="task-title">{catInfo(c.category).emoji} {c.title}</div>
                <div className="task-meta"><span>{c.publishedAt ? jourCourt(c.publishedAt) : ''}</span><strong>{metricLabel(v, metric)}</strong></div>
              </button>
              <label className="tk-compare" aria-label={`Comparer ${c.title}`}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={compare.includes(c.id)}
                  onChange={() => setCompare((x) => (x.includes(c.id) ? x.filter((y) => y !== c.id) : [...x, c.id].slice(-3)))}
                />
              </label>
            </div>
          ))}
        </div>
      )}
      {ranked.length > 1 && compared.length < 2 && <p className="hint small" style={{ margin: '6px 4px' }}>Coche 2 ou 3 vidéos pour les comparer.</p>}

      {compared.length >= 2 && (
        <section className="card" style={{ marginTop: 12, overflowX: 'auto' }}>
          <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>Comparaison</h2>
          <table className="tk-table">
            <thead>
              <tr><th />{compared.map((c) => <th key={c.id}>{c.title}</th>)}</tr>
            </thead>
            <tbody>
              {[
                ['Vues', (c: TkContent) => fmtNum(latest(c)?.views)],
                ['Likes', (c: TkContent) => fmtNum(latest(c)?.likes)],
                ['Commentaires', (c: TkContent) => fmtNum(latest(c)?.comments)],
                ['Partages', (c: TkContent) => fmtNum(latest(c)?.shares)],
                ['Favoris', (c: TkContent) => fmtNum(latest(c)?.saves)],
                ['Visionnage moyen', (c: TkContent) => fmtWatch(latest(c)?.avgWatch)],
                ['Vu en entier', (c: TkContent) => fmtPct(latest(c)?.completion)],
                ['Engagement', (c: TkContent) => fmtPct(engagement(latest(c)))],
                ['Format', (c: TkContent) => c.format ?? '—'],
                ['Type', (c: TkContent) => catInfo(c.category).label],
              ].map(([label, f]) => (
                <tr key={label as string}>
                  <th>{label as string}</th>
                  {compared.map((c) => <td key={c.id}>{(f as (c: TkContent) => string)(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <button className="link-btn" onClick={() => setCompare([])}>Effacer la comparaison</button>
        </section>
      )}

      {follow && <FollowSheet stats={follow} accounts={accounts} onClose={() => setFollow(null)} />}
    </>
  );
}

function avg(xs: (number | null)[]): number | null {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}

function LineChart({ points }: { points: { d: string; v: number }[] }) {
  const W = 300, H = 90, P = 6;
  const min = Math.min(...points.map((p) => p.v));
  const max = Math.max(...points.map((p) => p.v));
  const span = max - min || 1;
  const t0 = parseISO(points[0].d).getTime();
  const t1 = parseISO(points[points.length - 1].d).getTime();
  const x = (d: string) => P + ((parseISO(d).getTime() - t0) / (t1 - t0 || 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - min) / span) * (H - 2 * P);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  return (
    <svg className="tk-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Évolution des abonnés">
      <path d={`${path} L${x(points[points.length - 1].d)},${H} L${x(points[0].d)},${H} Z`} className="tk-area" />
      <path d={path} className="tk-path" />
      {points.map((p) => <circle key={p.d} cx={x(p.d)} cy={y(p.v)} r={3} className="tk-pt" />)}
    </svg>
  );
}

function FollowSheet({ stats, accounts, onClose }: { stats: TkAccountStats; accounts: TkAccount[]; onClose: () => void }) {
  const [d, setD] = useState(stats);
  const [followers, setFollowers] = useState(stats.followers != null ? String(stats.followers) : '');
  const [views, setViews] = useState(stats.profileViews != null ? String(stats.profileViews) : '');
  const toast = useToast();
  const exists = useLiveQuery(() => db.tkAccountStats.get(stats.id), [stats.id]);
  return (
    <Sheet
      title="Suivi du compte"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button
            className="btn"
            onClick={async () => {
              await db.tkAccountStats.put({ ...d, followers: parseNum(followers), profileViews: parseNum(views) });
              onClose();
            }}
          >
            Enregistrer
          </button>
        </>
      }
    >
      {accounts.length > 1 && (
        <Field label="Compte">
          <div className="chips">
            {accounts.map((a) => <Chip key={a.id} color={a.color} active={d.accountId === a.id} onClick={() => setD({ ...d, accountId: a.id })}>{a.name}</Chip>)}
          </div>
        </Field>
      )}
      <Field label="Date">
        <input type="date" className="input" value={d.date} onChange={(e) => e.target.value && setD({ ...d, date: e.target.value })} />
      </Field>
      <div className="grid-2">
        <Field label="Abonnés">
          <input className="input" inputMode="decimal" placeholder="Ex. 1,2k" aria-label="Abonnés" value={followers} onChange={(e) => setFollowers(e.target.value)} />
        </Field>
        <Field label="Vues du profil">
          <input className="input" inputMode="decimal" aria-label="Vues du profil" value={views} onChange={(e) => setViews(e.target.value)} />
        </Field>
      </div>
      {exists && (
        <button
          className="btn btn-ghost danger-text"
          onClick={async () => {
            await db.tkAccountStats.delete(stats.id);
            toast('Relevé supprimé', { label: 'Annuler', run: () => void db.tkAccountStats.put(stats) });
            onClose();
          }}
        >
          <Trash2 size={18} /> Supprimer ce relevé
        </button>
      )}
    </Sheet>
  );
}
