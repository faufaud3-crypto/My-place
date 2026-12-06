import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EyeOff, Heart, Pencil, Plus, Search, Shuffle, Trash2 } from 'lucide-react';
import { db, newId, nowIso } from '../../core/db';
import { normalize } from '../../core/modules';
import type { Quote } from '../../core/types';
import { Chip, Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { BUILTIN_QUOTES } from './data';
import { drawAnother, quoteOfDay, quoteSource, updateQuotePrefs, useQuotes, type AnyQuote } from './logic';

type Filter = 'toutes' | 'favorites' | 'miennes' | 'masquees';

export default function CitationsPage() {
  const data = useQuotes();
  const [filter, setFilter] = useState<Filter>('toutes');
  const [params] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const [edit, setEdit] = useState<{ quote: Quote; isNew?: boolean } | null>(null);
  const toast = useToast();
  if (!data) return null;
  const { list, prefs, custom } = data;
  const today = quoteOfDay(list, prefs);
  const toggleFav = (id: string) => updateQuotePrefs((p) => ({ favs: p.favs.includes(id) ? p.favs.filter((x) => x !== id) : [...p.favs, id] }));
  const n = normalize(q.trim());
  const base: AnyQuote[] =
    filter === 'masquees'
      ? BUILTIN_QUOTES.filter((x) => prefs.hidden.includes(x.id)).map((x) => ({ ...x, custom: false }))
      : list.filter((x) => (filter === 'favorites' ? prefs.favs.includes(x.id) : filter === 'miennes' ? x.custom : true));
  const shown = base.filter((x) => !n || normalize(`${x.text} ${x.film} ${x.who ?? ''} ${x.year ?? ''}`).includes(n));

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Citations</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher"><Search size={20} /></Link>
          <button className="icon-btn icon-btn-primary" aria-label="Ajouter une citation" onClick={() => setEdit({ quote: { id: newId(), text: '', film: '', createdAt: nowIso() }, isNew: true })}>
            <Plus size={22} />
          </button>
        </div>
      </div>
      {today && (
        <section className="card qt-today">
          <div className="hint small">Aujourd’hui</div>
          <blockquote className="qt-text qt-big">« {today.text} »</blockquote>
          <div className="row-inline" style={{ gap: 4 }}>
            <span className="hint grow">{quoteSource(today)}</span>
            <button className="icon-btn" aria-label={prefs.favs.includes(today.id) ? 'Retirer des favorites' : 'Ajouter aux favorites'} aria-pressed={prefs.favs.includes(today.id)} onClick={() => toggleFav(today.id)}>
              <Heart size={19} fill={prefs.favs.includes(today.id) ? 'currentColor' : 'none'} />
            </button>
            <button className="btn btn-soft btn-small" onClick={() => drawAnother(list, today)}><Shuffle size={15} /> Une autre</button>
          </div>
        </section>
      )}
      <div className="search-box" style={{ marginBottom: 8 }}>
        <Search size={18} />
        <input className="input input-plain" placeholder="Chercher un film, une réplique…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips chips-scroll" style={{ marginBottom: 12 }}>
        <Chip active={filter === 'toutes'} onClick={() => setFilter('toutes')}>Toutes ({list.length})</Chip>
        <Chip active={filter === 'favorites'} onClick={() => setFilter('favorites')}>♥ Favorites ({prefs.favs.filter((id) => list.some((x) => x.id === id)).length})</Chip>
        <Chip active={filter === 'miennes'} onClick={() => setFilter('miennes')}>Les miennes ({custom.length})</Chip>
        {prefs.hidden.length > 0 && <Chip active={filter === 'masquees'} onClick={() => setFilter('masquees')}>Masquées ({prefs.hidden.length})</Chip>}
      </div>
      {shown.length === 0 ? (
        <p className="empty">
          {filter === 'favorites' ? 'Touche le cœur d’une citation pour la mettre de côté.' : filter === 'miennes' ? 'Ajoute tes répliques préférées avec le bouton +.' : 'Aucune citation ne correspond.'}
        </p>
      ) : (
        <div className="list">
          {shown.map((x) => {
            const fav = prefs.favs.includes(x.id);
            return (
              <div key={x.id} className="list-item qt-row">
                <div className="grow">
                  <div className="qt-text">« {x.text} »</div>
                  <div className="hint small">{quoteSource(x)}{x.custom ? ' · ajoutée par moi' : ''}</div>
                </div>
                {filter === 'masquees' ? (
                  <button className="btn btn-soft btn-small" onClick={() => updateQuotePrefs((p) => ({ hidden: p.hidden.filter((h) => h !== x.id) }))}>Réafficher</button>
                ) : (
                  <div className="qt-actions">
                    <button className="icon-btn" aria-label={fav ? `Retirer des favorites : ${x.text}` : `Favorite : ${x.text}`} aria-pressed={fav} onClick={() => toggleFav(x.id)}>
                      <Heart size={17} fill={fav ? 'currentColor' : 'none'} />
                    </button>
                    {x.custom ? (
                      <button className="icon-btn" aria-label={`Modifier : ${x.text}`} onClick={() => setEdit({ quote: custom.find((c) => c.id === x.id)! })}><Pencil size={16} /></button>
                    ) : (
                      <button
                        className="icon-btn"
                        aria-label={`Masquer : ${x.text}`}
                        onClick={async () => {
                          await updateQuotePrefs((p) => ({ hidden: [...p.hidden, x.id] }));
                          toast('Citation masquée', { label: 'Annuler', run: () => void updateQuotePrefs((p) => ({ hidden: p.hidden.filter((h) => h !== x.id) })) });
                        }}
                      >
                        <EyeOff size={16} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {edit && <QuoteSheet quote={edit.quote} isNew={edit.isNew} onClose={() => setEdit(null)} />}
    </>
  );
}

function QuoteSheet({ quote, isNew, onClose }: { quote: Quote; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(quote);
  const [year, setYear] = useState(quote.year ? String(quote.year) : '');
  const toast = useToast();
  const set = (p: Partial<Quote>) => setD((x) => ({ ...x, ...p }));
  return (
    <Sheet
      title={isNew ? 'Nouvelle citation' : 'Modifier la citation'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button
            className="btn"
            disabled={!d.text.trim() || !d.film.trim()}
            onClick={async () => {
              const y = parseInt(year, 10);
              await db.quotes.put({ ...d, text: d.text.trim().replace(/^[«"“]\s*|\s*[»"”]$/g, ''), film: d.film.trim(), who: d.who?.trim() || undefined, year: Number.isFinite(y) ? y : null });
              onClose();
            }}
          >
            Enregistrer
          </button>
        </>
      }
    >
      <Field label="Réplique">
        <textarea className="input" rows={3} autoFocus={isNew} value={d.text} onChange={(e) => set({ text: e.target.value })} />
      </Field>
      <Field label="Film">
        <input className="input" value={d.film} onChange={(e) => set({ film: e.target.value })} />
      </Field>
      <div className="grid-2">
        <Field label="Année">
          <input className="input" inputMode="numeric" aria-label="Année" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        </Field>
        <Field label="Qui la dit (facultatif)">
          <input className="input" value={d.who ?? ''} onChange={(e) => set({ who: e.target.value })} />
        </Field>
      </div>
      {!isNew && (
        <button
          className="btn btn-ghost danger-text"
          onClick={async () => {
            await db.quotes.delete(quote.id);
            toast('Citation supprimée', { label: 'Annuler', run: () => void db.quotes.put(quote) });
            onClose();
          }}
        >
          <Trash2 size={18} /> Supprimer
        </button>
      )}
    </Sheet>
  );
}
