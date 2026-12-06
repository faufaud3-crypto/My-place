import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Paperclip, Plus, Search } from 'lucide-react';
import { db } from '../../core/db';
import { today } from '../../core/dates';
import type { AdProcedure, AdStatus } from '../../core/types';
import { Chip } from '../../components/Form';
import { ProcedureSheet } from './ProcedureSheet';
import { AD_CATEGORIES, AD_STATUS, adCat, blankProcedure, deadlineLabel, docsProgress, isOpen, nextActionLabel, sortOpen, toWatch, urgency, useProcedures } from './logic';

type Filter = 'ouvertes' | AdStatus;

export function ProcedureRow({ a, onOpen }: { a: AdProcedure; onOpen: (a: AdProcedure) => void }) {
  const t0 = today();
  const dl = isOpen(a) ? deadlineLabel(a, t0) : null;
  const u = urgency(a, t0);
  const docs = docsProgress(a);
  const next = isOpen(a) ? nextActionLabel(a, t0) : null;
  const files = a.fileIds.length + a.docs.filter((d) => d.fileId).length;
  return (
    <button className="list-item ad-row" onClick={() => onOpen(a)}>
      <span className="ad-emoji" aria-hidden>{adCat(a.category).emoji}</span>
      <span className="grow">
        <span className="task-title">{a.name}</span>
        <span className="task-meta">
          <span className="tk-status" style={{ background: AD_STATUS[a.status].color }}>{AD_STATUS[a.status].label}</span>
          {a.organisme && <span>{a.organisme}</span>}
          {dl && <span className={`ad-dl ad-dl-${u}`}>{dl}</span>}
          {docs.total > 0 && <span>{docs.ready}/{docs.total} documents prêts</span>}
          {files > 0 && <span><Paperclip size={12} style={{ verticalAlign: -1 }} /> {files}</span>}
        </span>
        {next && <span className="ad-next">→ {next}</span>}
      </span>
    </button>
  );
}

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const list = useProcedures();
  const [filter, setFilter] = useState<Filter>('ouvertes');
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<{ a: AdProcedure; isNew?: boolean } | null>(null);

  useEffect(() => {
    const id = params.get('demarche');
    if (!id && !params.get('nouvelle')) return;
    if (id) db.adProcedures.get(id).then((a) => a && setOpen({ a }));
    else setOpen({ a: blankProcedure(), isNew: true });
    setParams({}, { replace: true });
  }, [params, setParams]);

  if (!list) return null;
  const t0 = today();
  const watch = toWatch(list, t0);
  const count = (f: Filter) => list.filter((a) => (f === 'ouvertes' ? isOpen(a) : a.status === f)).length;
  let shown = list.filter((a) => (filter === 'ouvertes' ? isOpen(a) : a.status === filter) && (!cat || a.category === cat));
  shown = filter === 'termine' ? shown.sort((a, b) => (b.closedOn ?? '').localeCompare(a.closedOn ?? '')) : sortOpen(shown);
  // Celles déjà « à surveiller » ne sont pas répétées dans la liste principale.
  const hideWatched = filter === 'ouvertes' && !cat && watch.length > 0;
  if (hideWatched) shown = shown.filter((a) => !watch.includes(a));
  const cats = AD_CATEGORIES.filter((c) => list.some((a) => a.category === c.id));

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Administratif</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher"><Search size={20} /></Link>
          <button className="icon-btn icon-btn-primary" aria-label="Nouvelle démarche" onClick={() => setOpen({ a: blankProcedure({ category: cat ?? 'autre' }), isNew: true })}>
            <Plus size={22} />
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <div className="big">📂</div>
          <p>Aucune démarche pour l’instant.</p>
          <p className="hint small">Une démarche, c’est par exemple une déclaration d’impôts, un remboursement, un changement d’adresse ou un renouvellement de permis. Note où tu en es, les documents à envoyer et la prochaine action.</p>
          <button className="btn" onClick={() => setOpen({ a: blankProcedure(), isNew: true })}><Plus size={18} /> Nouvelle démarche</button>
        </div>
      ) : (
        <>
          {watch.length > 0 && (
            <section className="card ad-watch">
              <h2 style={{ fontSize: 16, margin: '0 0 4px' }}>À surveiller</h2>
              <div className="list list-flat">{watch.map((a) => <ProcedureRow key={a.id} a={a} onOpen={(x) => setOpen({ a: x })} />)}</div>
            </section>
          )}
          <div className="chips chips-scroll" style={{ marginBottom: 8 }}>
            {(['ouvertes', 'a_faire', 'en_cours', 'en_attente', 'termine'] as Filter[]).map((f) => (
              <Chip key={f} active={filter === f} onClick={() => setFilter(f)} color={f === 'ouvertes' ? undefined : AD_STATUS[f].color}>
                {f === 'ouvertes' ? 'Pas terminées' : AD_STATUS[f].label} ({count(f)})
              </Chip>
            ))}
          </div>
          {cats.length > 1 && (
            <div className="chips chips-scroll" style={{ marginBottom: 12 }}>
              <Chip active={!cat} onClick={() => setCat(null)}>Toutes catégories</Chip>
              {cats.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.emoji} {c.label}</Chip>)}
            </div>
          )}
          {hideWatched && shown.length > 0 && <h2 className="section-title">Les autres</h2>}
          {shown.length === 0 ? (
            hideWatched ? null : <p className="empty">{filter === 'termine' ? 'Aucune démarche terminée pour l’instant.' : 'Rien ici pour l’instant 🌿'}</p>
          ) : (
            <div className="list">{shown.map((a) => <ProcedureRow key={a.id} a={a} onOpen={(x) => setOpen({ a: x })} />)}</div>
          )}
          <p className="hint small" style={{ margin: '12px 4px' }}>Tes documents restent sur ton téléphone. Pense à faire une sauvegarde de temps en temps (Réglages).</p>
        </>
      )}
      {open && <ProcedureSheet key={open.a.id} procedure={open.a} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  );
}
