import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getISODay, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, ChevronsRight, Plus, Search, Settings2, Trash2 } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { jourCourt, jourLong, shift, today } from '../../core/dates';
import type { TkAccount, TkContent, TkStatus } from '../../core/types';
import { Chip, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { monthBounds, monthLabel, shiftMonth, thisMonth } from '../budget/logic';
import { ACCOUNT_COLORS, STATUS_ORDER, TK_CATEGORIES, TK_STATUS, advance, blankContent, catInfo, hashtagHint, latest, fmtNum, useAccounts, useContents, yearMissing } from './logic';
import { ContentSheet } from './ContentSheet';
import { StatsTab } from './StatsTab';

type Tab = 'idees' | 'calendrier' | 'statuts' | 'stats';

export default function TikTokPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tiktok.tab') as Tab) || 'idees');
  const [open, setOpen] = useState<{ c: TkContent; isNew?: boolean } | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const contents = useContents();
  const accounts = useAccounts();
  const changeTab = (t: Tab) => {
    sessionStorage.setItem('tiktok.tab', t);
    setTab(t);
  };

  useEffect(() => {
    const id = params.get('contenu');
    const t = params.get('onglet') as Tab | null;
    if (!id && !t) return;
    if (id) db.tkContents.get(id).then((c) => c && setOpen({ c }));
    if (t) changeTab(t);
    setParams({}, { replace: true });
  }, [params, setParams]);

  if (!contents) return null;
  const newContent = (partial: Partial<TkContent> = {}) =>
    setOpen({ c: blankContent({ accountIds: accounts.length === 1 ? [accounts[0].id] : [], ...partial }), isNew: true });

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">TikTok</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={20} />
          </Link>
          <button className="icon-btn" aria-label="Mes comptes" onClick={() => setAccountsOpen(true)}>
            <Settings2 size={20} />
          </button>
          <button className="icon-btn icon-btn-primary" aria-label="Nouveau contenu" onClick={() => newContent(tab === 'calendrier' ? { status: 'a_preparer', date: today() } : {})}>
            <Plus size={22} />
          </button>
        </div>
      </div>
      <div className="tabs-scroll">
        <Segmented
          label="Onglets"
          value={tab}
          onChange={changeTab}
          options={[
            { id: 'idees', label: 'Idées' },
            { id: 'calendrier', label: 'Calendrier' },
            { id: 'statuts', label: 'Par statut' },
            { id: 'stats', label: 'Stats' },
          ]}
        />
      </div>

      {tab === 'idees' && <IdeasTab contents={contents} onOpen={(c) => setOpen({ c })} onNew={newContent} />}
      {tab === 'calendrier' && <CalendarTab contents={contents} accounts={accounts} onOpen={(c) => setOpen({ c })} onNew={newContent} />}
      {tab === 'statuts' && <StatusTab contents={contents} accounts={accounts} onOpen={(c) => setOpen({ c })} />}
      {tab === 'stats' && <StatsTab contents={contents} accounts={accounts} onOpen={(c) => setOpen({ c })} />}

      {open && <ContentSheet key={open.c.id} content={open.c} isNew={open.isNew} onClose={() => setOpen(null)} />}
      {accountsOpen && <AccountsSheet onClose={() => setAccountsOpen(false)} />}
    </>
  );
}

/* ---------------- Une ligne de contenu ---------------- */

export function ContentRow({ c, accounts, onOpen, showDate = true, showStatus = true }: { c: TkContent; accounts: TkAccount[]; onOpen: (c: TkContent) => void; showDate?: boolean; showStatus?: boolean }) {
  const toast = useToast();
  const cat = catInfo(c.category);
  const st = TK_STATUS[c.status];
  const hint = hashtagHint(c.description);
  const acc = accounts.length > 1 ? accounts.filter((a) => c.accountIds.includes(a.id)) : [];
  const last = latest(c);
  return (
    <div className="task tk-row">
      <button className="grow meal-open" onClick={() => onOpen(c)}>
        <div className="task-title">
          <span className="tk-emoji">{cat.emoji}</span> {c.title}
          {c.yearFr ? <span className="hint"> · {c.yearFr}</span> : null}
        </div>
        <div className="task-meta">
          {showStatus && <span className="tk-status" style={{ background: st.color }}>{st.label}</span>}
          {showDate && c.date && c.status !== 'publie' && <span>{jourCourt(c.date)}</span>}
          {c.status === 'publie' && c.publishedAt && <span>publié {jourCourt(c.publishedAt)}</span>}
          {c.format && <span>{c.format}</span>}
          {acc.map((a) => <span key={a.id}><span className="dot" style={{ background: a.color }} />{a.name}</span>)}
          {c.description && !hint.ok && c.status !== 'idee' && <span className="tk-warn">{hint.label.split(' · ')[0]}</span>}
          {yearMissing(c) && <span className="tk-warn">année en France ?</span>}
          {last?.views != null && <span>👁 {fmtNum(last.views)}</span>}
        </div>
      </button>
      {st.next && (
        <button
          className="icon-btn"
          aria-label={`Passer à « ${TK_STATUS[st.next].label} »`}
          title={TK_STATUS[st.next].label}
          onClick={async () => {
            const undo = await advance(c);
            toast(`→ ${TK_STATUS[st.next!].label}`, { label: 'Annuler', run: () => void undo() });
          }}
        >
          <ChevronsRight size={18} />
        </button>
      )}
    </div>
  );
}

/* ---------------- Idées ---------------- */

function IdeasTab({ contents, onOpen, onNew }: { contents: TkContent[]; onOpen: (c: TkContent) => void; onNew: (p?: Partial<TkContent>) => void }) {
  const accounts = useAccounts();
  const [cat, setCat] = useState<string>('toutes');
  const [title, setTitle] = useState('');
  const ideas = contents.filter((c) => c.status === 'idee').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shown = ideas.filter((c) => cat === 'toutes' || c.category === cat);
  const count = (id: string) => ideas.filter((c) => c.category === id).length;

  return (
    <>
      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) onNew({ title: title.trim(), category: cat === 'toutes' ? 'dessins_animes' : cat });
          setTitle('');
        }}
      >
        <Plus size={20} />
        <input className="input input-plain grow" placeholder="Une idée de vidéo…" value={title} onChange={(e) => setTitle(e.target.value)} />
      </form>
      <div className="chips chips-scroll" style={{ marginBottom: 12 }}>
        <Chip active={cat === 'toutes'} onClick={() => setCat('toutes')}>Toutes ({ideas.length})</Chip>
        {TK_CATEGORIES.map((c) => (
          <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>
            {c.emoji} {c.label}{count(c.id) ? ` (${count(c.id)})` : ''}
          </Chip>
        ))}
      </div>
      {ideas.length === 0 && (
        <div className="empty">
          <div className="big">📼</div>
          <p>Ta banque d’idées est vide pour l’instant.</p>
          <p className="hint small">Note une idée dès qu’elle te vient : Polly Pocket, Tamagotchi, le goûter devant les dessins animés…</p>
        </div>
      )}
      {ideas.length > 0 && shown.length === 0 && <p className="empty">Pas encore d’idée dans cette catégorie.</p>}
      {shown.length > 0 && (
        <div className="list">
          {shown.map((c) => <ContentRow key={c.id} c={c} accounts={accounts} onOpen={onOpen} showStatus={false} />)}
        </div>
      )}
      {ideas.length > 0 && <p className="hint small" style={{ margin: '10px 4px' }}>La flèche » fait passer une idée à « À préparer ».</p>}
    </>
  );
}

/* ---------------- Calendrier ---------------- */

function CalendarTab({ contents, accounts, onOpen, onNew }: { contents: TkContent[]; accounts: TkAccount[]; onOpen: (c: TkContent) => void; onNew: (p?: Partial<TkContent>) => void }) {
  const t0 = today();
  const [month, setMonth] = useState(thisMonth());
  const [day, setDay] = useState<string>(t0);
  const [from, to] = monthBounds(month);
  const lead = getISODay(parseISO(from)) - 1;
  const days: string[] = [];
  for (let d: string = from; d <= to; d = shift(d, 1)) days.push(d);
  const dayOf = (c: TkContent) => (c.status === 'publie' ? (c.publishedAt ?? c.date) : c.date) ?? null;
  const onDay = (d: string) => contents.filter((c) => c.status !== 'idee' && dayOf(c) === d);
  const undated = contents.filter((c) => c.status !== 'idee' && c.status !== 'publie' && !c.date);
  const list = onDay(day);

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
          const items = onDay(d);
          return (
            <button key={d} className={`month-cell ${d === t0 ? 'today' : ''} ${d === day ? 'sel' : ''}`} onClick={() => setDay(d)} aria-label={`${jourLong(d)}, ${items.length} contenu(s)`}>
              <span className="num">{Number(d.slice(8))}</span>
              <span className="dots">{items.slice(0, 4).map((c) => <i key={c.id} style={{ background: TK_STATUS[c.status].color }} />)}</span>
            </button>
          );
        })}
      </div>
      <div className="legend tk-legend">
        {STATUS_ORDER.filter((s) => s !== 'idee').map((s) => <span key={s}><i style={{ background: TK_STATUS[s].color }} />{TK_STATUS[s].label}</span>)}
      </div>

      <div className="row-inline" style={{ justifyContent: 'space-between', margin: '18px 4px 8px' }}>
        <h2 style={{ fontSize: 16, margin: 0 }}>{day === t0 ? 'Aujourd’hui' : jourLong(day)}</h2>
        <button className="link-btn" onClick={() => onNew({ status: 'a_preparer', date: day })}>+ Prévoir</button>
      </div>
      {list.length === 0 ? (
        <p className="hint" style={{ margin: '0 4px 12px' }}>Rien de prévu ce jour-là.</p>
      ) : (
        <div className="list">{list.map((c) => <ContentRow key={c.id} c={c} accounts={accounts} onOpen={onOpen} showDate={false} />)}</div>
      )}
      {undated.length > 0 && (
        <>
          <h2 className="section-title">Sans date ({undated.length})</h2>
          <div className="list">{undated.map((c) => <ContentRow key={c.id} c={c} accounts={accounts} onOpen={onOpen} />)}</div>
        </>
      )}
    </>
  );
}

/* ---------------- Par statut ---------------- */

function StatusTab({ contents, accounts, onOpen }: { contents: TkContent[]; accounts: TkAccount[]; onOpen: (c: TkContent) => void }) {
  const [acc, setAcc] = useState<string | null>(null);
  const [showAllPublished, setShowAllPublished] = useState(false);
  const mine = contents.filter((c) => !acc || c.accountIds.includes(acc));
  const sortKey = (c: TkContent) => (c.status === 'publie' ? `~${c.publishedAt ?? ''}` : c.date ?? '9999');
  return (
    <>
      {accounts.length > 1 && (
        <div className="chips chips-scroll" style={{ marginBottom: 10 }}>
          <Chip active={!acc} onClick={() => setAcc(null)}>Tous les comptes</Chip>
          {accounts.map((a) => <Chip key={a.id} color={a.color} active={acc === a.id} onClick={() => setAcc(a.id)}>{a.name}</Chip>)}
        </div>
      )}
      {STATUS_ORDER.filter((s) => s !== 'idee').map((s: TkStatus) => {
        let list = mine.filter((c) => c.status === s).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
        if (s === 'publie') list = list.reverse();
        const total = list.length;
        if (s === 'publie' && !showAllPublished) list = list.slice(0, 5);
        return (
          <section key={s}>
            <h2 className="section-title tk-col-title">
              <i style={{ background: TK_STATUS[s].color }} /> {TK_STATUS[s].label} ({total})
            </h2>
            {total === 0 ? (
              <p className="hint small" style={{ margin: '0 4px 8px' }}>{s === 'publie' ? 'Rien de publié pour l’instant.' : 'Rien ici pour l’instant.'}</p>
            ) : (
              <div className="list">{list.map((c) => <ContentRow key={c.id} c={c} accounts={accounts} onOpen={onOpen} showStatus={false} />)}</div>
            )}
            {s === 'publie' && total > 5 && (
              <button className="link-btn" style={{ margin: '6px 4px' }} onClick={() => setShowAllPublished(!showAllPublished)}>
                {showAllPublished ? 'Voir moins' : `Voir les ${total} vidéos publiées`}
              </button>
            )}
          </section>
        );
      })}
      <p className="hint small" style={{ margin: '12px 4px' }}>
        {contents.filter((c) => c.status === 'idee').length} idée(s) dans la banque d’idées. La flèche » fait avancer un contenu d’une étape.
      </p>
    </>
  );
}

/* ---------------- Comptes ---------------- */

function AccountsSheet({ onClose }: { onClose: () => void }) {
  const accounts = useAccounts();
  const [name, setName] = useState('');
  const toast = useToast();
  return (
    <Sheet title="Mes comptes TikTok" onClose={onClose}>
      <p className="hint small" style={{ marginTop: 0 }}>Un contenu peut concerner un ou plusieurs comptes. Avec un seul compte, rien à choisir.</p>
      <div className="list">
        {accounts.map((a) => (
          <div key={a.id} className="list-item">
            <input
              type="color"
              className="color-dot"
              aria-label={`Couleur de ${a.name}`}
              value={a.color}
              onChange={(e) => db.tkAccounts.update(a.id, { color: e.target.value })}
            />
            <input className="input input-plain grow" aria-label="Nom du compte" defaultValue={a.name} onBlur={(e) => e.target.value.trim() && db.tkAccounts.update(a.id, { name: e.target.value.trim() })} />
            {accounts.length > 1 && (
              <button
                className="icon-btn"
                aria-label={`Supprimer ${a.name}`}
                onClick={async () => {
                  await db.tkAccounts.delete(a.id);
                  toast('Compte retiré (les contenus restent)', { label: 'Annuler', run: () => void db.tkAccounts.put(a) });
                }}
              >
                <Trash2 size={17} />
              </button>
            )}
          </div>
        ))}
      </div>
      <form
        className="row-inline"
        style={{ gap: 8, marginTop: 12 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await db.tkAccounts.add({ id: newId(), name: name.trim(), color: ACCOUNT_COLORS[accounts.length % ACCOUNT_COLORS.length], order: accounts.length, createdAt: nowIso() });
          setName('');
        }}
      >
        <input className="input grow" placeholder="Ex. @nostalgie.2000" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-soft btn-small">Ajouter</button>
      </form>
    </Sheet>
  );
}
