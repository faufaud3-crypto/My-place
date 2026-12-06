import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Heart, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { db } from '../../core/db';
import { today } from '../../core/dates';
import { useFileUrl } from '../../core/files';
import { saveFile } from '../../core/images';
import { normalize } from '../../core/modules';
import type { Media, MediaKind, MediaStatus } from '../../core/types';
import { Chip, Field, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { Stepper } from '../repas/PlanningTab';
import {
  GENRES, MEDIA_STATUS, STATUS_ORDER, blankMedia, deleteMedia, matchesMedia, mediaStats, nextEpisode, progressLabel, saveMedia, stars, useMedia,
} from './logic';

type Tab = MediaStatus | 'stats';
type KindFilter = 'tous' | MediaKind;

export function Poster({ id, title, kind }: { id?: string | null; title: string; kind: MediaKind }) {
  const { url } = useFileUrl(id ?? undefined);
  return (
    <div className="fm-poster">
      {url ? <img src={url} alt="" /> : <span className="fm-poster-empty"><span>{kind === 'film' ? '🎬' : '📺'}</span><small>{title}</small></span>}
    </div>
  );
}

export default function FilmsPage() {
  const [params, setParams] = useSearchParams();
  const list = useMedia();
  const [tab, setTab] = useState<Tab>('a_voir');
  const [kind, setKind] = useState<KindFilter>('tous');
  const [favOnly, setFavOnly] = useState(false);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<{ m: Media; isNew?: boolean } | null>(null);
  const toast = useToast();

  useEffect(() => {
    const id = params.get('titre');
    if (!id) return;
    db.media.get(id).then((m) => {
      if (!m) return;
      setTab(m.status);
      setOpen({ m });
    });
    setParams({}, { replace: true });
  }, [params, setParams]);

  if (!list) return null;
  const count = (s: MediaStatus) => list.filter((m) => m.status === s && (kind === 'tous' || m.kind === kind)).length;
  let shown = list.filter((m) => (kind === 'tous' || m.kind === kind) && (!favOnly || m.favorite) && (!q.trim() || matchesMedia(m, normalize(q.trim()))));
  if (tab !== 'stats') shown = shown.filter((m) => m.status === tab);
  if (tab === 'vu') shown.sort((a, b) => (b.watchedOn ?? '').localeCompare(a.watchedOn ?? ''));
  const newOne = () => setOpen({ m: blankMedia({ kind: kind === 'serie' ? 'serie' : 'film', status: tab === 'stats' ? 'a_voir' : tab }), isNew: true });

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Films & séries</h1>
        <div className="head-actions">
          <button className="icon-btn icon-btn-primary" aria-label="Ajouter un film ou une série" onClick={newOne}><Plus size={22} /></button>
        </div>
      </div>

      <div className="tabs-scroll">
        <Segmented
          label="Listes"
          value={tab}
          onChange={setTab}
          options={[...STATUS_ORDER.map((s) => ({ id: s as Tab, label: `${MEDIA_STATUS[s].label} ${count(s) || ''}`.trim() })), { id: 'stats' as Tab, label: 'Stats' }]}
        />
      </div>

      {tab === 'stats' ? (
        <StatsView list={list} />
      ) : (
        <>
          <div className="chips chips-scroll" style={{ marginBottom: 10 }}>
            {(['tous', 'film', 'serie'] as KindFilter[]).map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{k === 'tous' ? 'Tout' : k === 'film' ? 'Films' : 'Séries'}</Chip>)}
            <Chip active={favOnly} onClick={() => setFavOnly(!favOnly)}>♥ Favoris</Chip>
          </div>
          {list.length > 6 && <input className="input search-box" type="search" placeholder="Chercher un titre, un genre…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }} />}
          {shown.length === 0 ? (
            <p className="empty">
              {list.length === 0 ? 'Ta liste est vide pour l’instant. Ajoute un film ou une série avec le bouton +.' : tab === 'a_voir' ? 'Rien à voir ici pour le moment.' : tab === 'en_cours' ? 'Rien en cours.' : 'Aucun titre vu avec ces filtres.'}
            </p>
          ) : (
            <div className="fm-grid">
              {shown.map((m) => (
                <div key={m.id} className="fm-card">
                  <button className="fm-open" onClick={() => setOpen({ m })} aria-label={`Ouvrir ${m.title}`}>
                    <Poster id={m.posterId} title={m.title} kind={m.kind} />
                    {m.favorite && <span className="fm-fav">♥</span>}
                    <span className="fm-title">{m.title}</span>
                    <span className="fm-meta">
                      {[m.kind === 'serie' ? progressLabel(m) || 'Série' : m.year ? String(m.year) : 'Film', m.status === 'vu' ? stars(m.rating) : ''].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                  {m.kind === 'serie' && m.status === 'en_cours' && (
                    <button className="btn btn-soft btn-small fm-next" onClick={async () => { await nextEpisode(m); toast(`Épisode ${(m.episode || 0) + 1} 👍`); }}>+1 épisode</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {open && <MediaSheet key={open.m.id} media={open.m} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  );
}

function MediaSheet({ media, isNew, onClose }: { media: Media; isNew?: boolean; onClose: () => void }) {
  const [m, setM] = useState<Media>(media);
  const [year, setYear] = useState(media.year ? String(media.year) : '');
  const [newGenre, setNewGenre] = useState('');
  const set = (p: Partial<Media>) => setM((x) => ({ ...x, ...p }));
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const allGenres = [...GENRES, ...m.genres.filter((g) => !GENRES.includes(g))];
  const toggleGenre = (g: string) => set({ genres: m.genres.includes(g) ? m.genres.filter((x) => x !== g) : [...m.genres, g] });

  async function pickPoster(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const id = await saveFile(f);
    // Une affiche choisie puis remplacée avant d’enregistrer n’est jamais référencée : on la supprime.
    if (m.posterId && m.posterId !== media.posterId) await db.files.delete(m.posterId);
    set({ posterId: id });
  }
  async function cancel() {
    if (m.posterId && m.posterId !== media.posterId) await db.files.delete(m.posterId);
    onClose();
  }
  async function save() {
    const y = parseInt(year, 10);
    await saveMedia({ ...m, year: y >= 1888 && y <= 2100 ? y : null }, isNew ? undefined : media);
    toast(isNew ? 'Ajouté 🍿' : 'Enregistré');
    onClose();
  }

  return (
    <Sheet
      title={isNew ? 'Nouveau titre' : m.title || 'Titre'}
      onClose={cancel}
      footer={
        <>
          <button className="btn btn-ghost" onClick={cancel}>Annuler</button>
          <button className="btn" disabled={!m.title.trim()} onClick={save}>Enregistrer</button>
        </>
      }
    >
      <Segmented label="Type" value={m.kind} onChange={(kind) => set({ kind })} options={[{ id: 'film', label: '🎬 Film' }, { id: 'serie', label: '📺 Série' }]} />
      <input className="input input-title" placeholder="Titre" aria-label="Titre" value={m.title} onChange={(e) => set({ title: e.target.value })} autoFocus={isNew} />

      <div className="fm-sheet-top">
        <div className="fm-sheet-poster">
          <button type="button" className="fm-open" onClick={() => input.current?.click()} aria-label="Choisir une affiche">
            <Poster id={m.posterId} title={m.title} kind={m.kind} />
          </button>
          <div className="row-inline" style={{ gap: 4, justifyContent: 'center' }}>
            <button type="button" className="link-btn" onClick={() => input.current?.click()}><ImagePlus size={15} /> {m.posterId ? 'Changer' : 'Affiche'}</button>
            {m.posterId && <button type="button" className="icon-btn" aria-label="Retirer l’affiche" onClick={async () => { if (m.posterId !== media.posterId) await db.files.delete(m.posterId!); set({ posterId: null }); }}><X size={16} /></button>}
          </div>
          <input ref={input} type="file" accept="image/*" hidden onChange={pickPoster} />
        </div>
        <div className="grow">
          <Field label="Liste">
            <div className="chips">{STATUS_ORDER.map((s) => <Chip key={s} active={m.status === s} onClick={() => set({ status: s })}>{MEDIA_STATUS[s].emoji} {MEDIA_STATUS[s].label}</Chip>)}</div>
          </Field>
          <button type="button" className={`btn ${m.favorite ? 'btn-soft' : 'btn-ghost'} btn-small`} onClick={() => set({ favorite: !m.favorite })}>
            <Heart size={16} fill={m.favorite ? 'currentColor' : 'none'} /> {m.favorite ? 'Favori' : 'Ajouter aux favoris'}
          </button>
        </div>
      </div>

      {m.kind === 'serie' && m.status !== 'a_voir' && (
        <Field label={m.status === 'vu' ? 'Dernier épisode vu' : 'Où j’en suis'}>
          <div className="grid-2">
            <div><div className="hint small">Saison</div><Stepper value={m.season || 1} min={1} max={60} onChange={(season) => set({ season })} /></div>
            <div><div className="hint small">Épisode</div><Stepper value={m.episode || 1} min={1} max={500} onChange={(episode) => set({ episode })} /></div>
          </div>
        </Field>
      )}

      {m.status === 'vu' && (
        <>
          <Field label="Ma note">
            <div className="fm-stars" role="group" aria-label="Note">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={(m.rating ?? 0) >= n ? 'on' : ''} aria-label={`${n} étoile${n > 1 ? 's' : ''}`} onClick={() => set({ rating: m.rating === n ? null : n })}>★</button>
              ))}
            </div>
          </Field>
          <Field label="Vu le"><input type="date" className="input" aria-label="Vu le" value={m.watchedOn ?? today()} onChange={(e) => set({ watchedOn: e.target.value || null })} /></Field>
          <Field label="Mon avis"><textarea className="input" rows={3} placeholder="Ce que j’en ai pensé…" value={m.review ?? ''} onChange={(e) => set({ review: e.target.value })} /></Field>
        </>
      )}

      <Field label="Genres">
        <div className="chips">{allGenres.map((g) => <Chip key={g} active={m.genres.includes(g)} onClick={() => toggleGenre(g)}>{g}</Chip>)}</div>
        <form
          className="row-inline"
          style={{ gap: 8, marginTop: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            const g = newGenre.trim();
            if (g && !m.genres.some((x) => x.toLowerCase() === g.toLowerCase())) set({ genres: [...m.genres, g] });
            setNewGenre('');
          }}
        >
          <input className="input grow" placeholder="Autre genre" value={newGenre} onChange={(e) => setNewGenre(e.target.value)} />
          <button className="btn btn-soft btn-small" disabled={!newGenre.trim()}>Ajouter</button>
        </form>
      </Field>
      <div className="grid-2">
        <Field label="Année"><input className="input" inputMode="numeric" placeholder="ex. 1994" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} /></Field>
        <Field label="Où le voir"><input className="input" placeholder="Netflix, RTS…" value={m.platform ?? ''} onChange={(e) => set({ platform: e.target.value })} /></Field>
      </div>

      {!isNew && (
        <button
          className="btn btn-ghost danger-text"
          onClick={async () => {
            const undo = await deleteMedia(media);
            toast('Supprimé', { label: 'Annuler', run: () => void undo() });
            if (m.posterId && m.posterId !== media.posterId) await db.files.delete(m.posterId);
            onClose();
          }}
        >
          <Trash2 size={18} /> Supprimer
        </button>
      )}
    </Sheet>
  );
}

function StatsView({ list }: { list: Media[] }) {
  const years = [...new Set([today().slice(0, 4), ...list.filter((m) => m.watchedOn).map((m) => m.watchedOn!.slice(0, 4))])].sort().reverse();
  const [year, setYear] = useState(years[0]);
  const st = mediaStats(list, year);
  const max = Math.max(1, ...st.perMonth);
  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const total = st.films + st.series;
  const maxG = st.genres[0]?.[1] ?? 1;
  return (
    <>
      {years.length > 1 && (
        <div className="chips chips-scroll" style={{ marginBottom: 10 }}>{years.map((y) => <Chip key={y} active={y === year} onClick={() => setYear(y)}>{y}</Chip>)}</div>
      )}
      <div className="stats-grid">
        <div className="stat card"><span className="stat-num">{st.films}</span><span className="hint">film{st.films > 1 ? 's' : ''} vu{st.films > 1 ? 's' : ''} en {year}</span></div>
        <div className="stat card"><span className="stat-num">{st.series}</span><span className="hint">série{st.series > 1 ? 's' : ''} terminée{st.series > 1 ? 's' : ''}</span></div>
        <div className="stat card"><span className="stat-num">{st.avgRating != null ? String(st.avgRating).replace('.', ',') : '—'}</span><span className="hint">note moyenne /5</span></div>
        <div className="stat card"><span className="stat-num">{list.filter((m) => m.status === 'a_voir').length}</span><span className="hint">dans ma liste à voir</span></div>
      </div>
      {total === 0 ? (
        <p className="empty">Quand tu marqueras des titres comme « Vu », tes stats de {year} apparaîtront ici.</p>
      ) : (
        <>
          <section className="card">
            <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>Par mois</h2>
            <div className="bars">
              {st.perMonth.map((n, i) => (
                <div key={i} className="bar-col">
                  <span className="bar-val">{n || ''}</span>
                  <div className="bar" style={{ height: `${(n / max) * 100}%` }} />
                  <span className="bar-label">{months[i]}</span>
                </div>
              ))}
            </div>
          </section>
          {st.genres.length > 0 && (
            <section className="card">
              <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>Genres</h2>
              {st.genres.slice(0, 8).map(([g, n]) => (
                <div key={g} className="fm-genre">
                  <span>{g}</span>
                  <span className="progress"><span style={{ width: `${(n / maxG) * 100}%` }} /></span>
                  <strong>{n}</strong>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </>
  );
}
