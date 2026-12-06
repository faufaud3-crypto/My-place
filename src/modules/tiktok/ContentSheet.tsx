import { useRef, useState } from 'react';
import { BarChart3, ClipboardCopy, Trash2 } from 'lucide-react';
import { db } from '../../core/db';
import { jourCourt } from '../../core/dates';
import type { TkContent, TkStatus, TkVideoStats } from '../../core/types';
import { Chip, Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import {
  STATUS_ORDER, TK_CATEGORIES, TK_FORMATS, TK_STATUS, blankStats, engagement, fmtNum, fmtPct, fmtWatch, hashtagHint, hashtags, needsYear, parseNum,
  saveContent, useAccounts, useContents, usedHashtags, yearMissing,
} from './logic';

export function ContentSheet({ content, isNew, onClose }: { content: TkContent; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(content);
  const [stats, setStats] = useState<TkVideoStats | null>(null);
  const [more, setMore] = useState(!isNew || !!content.script);
  const [yearText, setYearText] = useState(content.yearFr ? String(content.yearFr) : '');
  const accounts = useAccounts();
  const all = useContents() ?? [];
  const toast = useToast();
  const descRef = useRef<HTMLTextAreaElement>(null);
  const set = (patch: Partial<TkContent>) => setD((x) => ({ ...x, ...patch }));
  const hint = hashtagHint(d.description);
  const tags = hashtags(d.description).map((h) => h.toLowerCase());
  const missingYear = yearMissing(d);
  const thisYear = new Date().getFullYear();

  async function save() {
    await saveContent({ ...d, accountIds: d.accountIds.length ? d.accountIds : accounts.length === 1 ? [accounts[0].id] : [] });
    onClose();
  }
  async function remove() {
    await db.tkContents.delete(content.id);
    toast('Contenu supprimé', { label: 'Annuler', run: () => void db.tkContents.put(content) });
    onClose();
  }
  function addTag(h: string) {
    const cur = d.description ?? '';
    if (tags.includes(h.toLowerCase())) {
      set({ description: cur.replace(new RegExp(`\\s?${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'iu'), '').trim() });
      return;
    }
    set({ description: `${cur.trimEnd()}${cur.trim() ? ' ' : ''}${h}` });
  }

  return (
    <Sheet
      title={isNew ? 'Nouveau contenu' : 'Contenu TikTok'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save} disabled={!d.title.trim() || missingYear}>Enregistrer</button>
        </>
      }
    >
      <input className="input input-title" placeholder="Ex. Les goûters de notre enfance" value={d.title} autoFocus={isNew} onChange={(e) => set({ title: e.target.value })} />

      <Field label="Catégorie">
        <div className="chips">
          {TK_CATEGORIES.map((c) => (
            <Chip key={c.id} active={d.category === c.id} onClick={() => set({ category: c.id })}>
              {c.emoji} {c.label}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="grid-2">
        <Field label="Sujet">
          <input className="input" value={d.subject ?? ''} onChange={(e) => set({ subject: e.target.value })} placeholder="Ex. Totally Spies" />
        </Field>
        <div className={`field ${missingYear ? 'field-need' : ''}`}>
          <span className="field-label">Année en France{needsYear(d) ? ' *' : ''}</span>
          <input
            className="input"
            inputMode="numeric"
            placeholder="Ex. 2002"
            aria-label="Année de diffusion en France"
            value={yearText}
            onChange={(e) => {
              setYearText(e.target.value);
              const y = parseInt(e.target.value, 10);
              set({ yearFr: Number.isFinite(y) && y >= 1950 && y <= thisYear + 1 ? y : null });
            }}
          />
        </div>
      </div>
      {missingYear && <p className="hint small need-hint">Pour un dessin animé ou une série, indique l’année de diffusion en France 📺</p>}

      <Field label="Statut">
        <div className="chips">
          {STATUS_ORDER.map((s) => (
            <Chip key={s} active={d.status === s} color={TK_STATUS[s].color} onClick={() => set({ status: s as TkStatus })}>
              {TK_STATUS[s].label}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="grid-2">
        <Field label={d.status === 'publie' ? 'Prévu le' : 'Date prévue'}>
          <input type="date" className="input" value={d.date ?? ''} onChange={(e) => set({ date: e.target.value || null })} />
        </Field>
        {d.status === 'publie' && (
          <Field label="Publié le">
            <input type="date" className="input" value={d.publishedAt ?? ''} onChange={(e) => set({ publishedAt: e.target.value || null })} />
          </Field>
        )}
      </div>

      {accounts.length > 1 && (
        <Field label="Compte(s)">
          <div className="chips">
            {accounts.map((a) => (
              <Chip
                key={a.id}
                color={a.color}
                active={d.accountIds.includes(a.id)}
                onClick={() => set({ accountIds: d.accountIds.includes(a.id) ? d.accountIds.filter((x) => x !== a.id) : [...d.accountIds, a.id] })}
              >
                {a.name}
              </Chip>
            ))}
          </div>
        </Field>
      )}

      <Field label="Format">
        <div className="chips">
          {[...new Set([...TK_FORMATS, ...(d.format ? [d.format] : [])])].map((f) => (
            <Chip key={f} active={d.format === f} onClick={() => set({ format: d.format === f ? undefined : f })}>{f}</Chip>
          ))}
        </div>
      </Field>
      <Field label="Concept">
        <textarea className="input" rows={2} value={d.concept ?? ''} onChange={(e) => set({ concept: e.target.value })} placeholder="L’idée en une ou deux phrases" />
      </Field>

      {!more ? (
        <button className="link-btn" onClick={() => setMore(true)}>+ Script et description</button>
      ) : (
        <>
          <Field label="Script">
            <textarea className="input" rows={6} value={d.script ?? ''} onChange={(e) => set({ script: e.target.value })} placeholder={'Accroche : « Qui se souvient de… ? »\n…'} />
          </Field>
          <div className="field">
            <span className="field-label">Description</span>
            <textarea ref={descRef} className="input" rows={3} value={d.description ?? ''} onChange={(e) => set({ description: e.target.value })} placeholder="Texte de la publication + 5 hashtags" />
            <span className={`hashtag-count ${hint.ok ? 'ok' : ''}`} aria-live="polite">{hint.label}</span>
            <div className="chips chips-scroll" style={{ marginTop: 6 }}>
              {usedHashtags(all).slice(0, 16).map((h) => (
                <Chip key={h} active={tags.includes(h.toLowerCase())} onClick={() => addTag(h)}>{h}</Chip>
              ))}
            </div>
            {d.description?.trim() && (
              <button
                type="button"
                className="link-btn"
                style={{ alignSelf: 'flex-start' }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(d.description!);
                    toast('Description copiée ✓');
                  } catch {
                    descRef.current?.select();
                  }
                }}
              >
                <ClipboardCopy size={15} style={{ verticalAlign: -2 }} /> Copier la description
              </button>
            )}
          </div>
        </>
      )}

      {d.status === 'publie' && (
        <div className="field">
          <span className="field-label">Suivi de la vidéo</span>
          {d.stats.length === 0 && <p className="hint small" style={{ margin: 0 }}>Ajoute les chiffres quand tu veux, tous les champs sont facultatifs.</p>}
          {[...d.stats].sort((a, b) => b.date.localeCompare(a.date)).map((s) => (
            <button key={s.id} type="button" className="stats-line" onClick={() => setStats(s)}>
              <strong>{jourCourt(s.date)}</strong>
              <span>👁 {fmtNum(s.views)}</span>
              <span>♥ {fmtNum(s.likes)}</span>
              <span>💬 {fmtNum(s.comments)}</span>
              {engagement(s) != null && <span>{fmtPct(engagement(s))} d’engagement</span>}
            </button>
          ))}
          <button type="button" className="btn btn-soft btn-small" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => setStats(blankStats())}>
            <BarChart3 size={16} /> Ajouter les chiffres
          </button>
        </div>
      )}

      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Sons, extraits à retrouver, idées de miniature…" />
      </Field>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={remove}>
          <Trash2 size={18} /> Supprimer ce contenu
        </button>
      )}

      {stats && (
        <StatsSheet
          stats={stats}
          isNew={!d.stats.some((s) => s.id === stats.id)}
          onClose={() => setStats(null)}
          onSave={(s) => {
            set({ stats: [...d.stats.filter((x) => x.id !== s.id), s] });
            setStats(null);
          }}
          onDelete={() => {
            set({ stats: d.stats.filter((x) => x.id !== stats.id) });
            setStats(null);
          }}
        />
      )}
    </Sheet>
  );
}

const STAT_FIELDS: { k: keyof TkVideoStats; label: string; ph: string }[] = [
  { k: 'views', label: 'Vues', ph: 'Ex. 12,5k' },
  { k: 'likes', label: 'Likes', ph: '' },
  { k: 'comments', label: 'Commentaires', ph: '' },
  { k: 'shares', label: 'Partages', ph: '' },
  { k: 'saves', label: 'Favoris / enregistrements', ph: '' },
  { k: 'avgWatch', label: 'Visionnage moyen (s)', ph: 'Ex. 8 ou 0:12' },
  { k: 'completion', label: 'Vu en entier (%)', ph: 'Ex. 34' },
];

function StatsSheet({ stats, isNew, onClose, onSave, onDelete }: { stats: TkVideoStats; isNew: boolean; onClose: () => void; onSave: (s: TkVideoStats) => void; onDelete: () => void }) {
  const [date, setDate] = useState(stats.date);
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(STAT_FIELDS.map((f) => [f.k, stats[f.k] == null ? '' : String(stats[f.k])])),
  );
  function save() {
    const s: TkVideoStats = { id: stats.id, date };
    for (const f of STAT_FIELDS) (s as unknown as Record<string, number | null>)[f.k] = parseNum(vals[f.k] ?? '');
    onSave(s);
  }
  return (
    <Sheet
      title="Chiffres de la vidéo"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={save}>OK</button>
        </>
      }
    >
      <p className="hint small" style={{ marginTop: 0 }}>Tout est facultatif. Tu peux écrire 12,5k ou 1,2M. N’oublie pas d’enregistrer le contenu ensuite.</p>
      <Field label="Relevé le">
        <input type="date" className="input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Field>
      <div className="grid-2">
        {STAT_FIELDS.map((f) => (
          <Field key={f.k} label={f.label}>
            <input className="input" inputMode="decimal" placeholder={f.ph} aria-label={f.label} value={vals[f.k]} onChange={(e) => setVals((v) => ({ ...v, [f.k]: e.target.value }))} />
          </Field>
        ))}
      </div>
      {!isNew && (
        <button className="btn btn-ghost danger-text" onClick={onDelete}>
          <Trash2 size={18} /> Supprimer ce relevé
        </button>
      )}
      {parseNum(vals.avgWatch ?? '') != null && <p className="hint small">Visionnage moyen : {fmtWatch(parseNum(vals.avgWatch ?? ''))}</p>}
    </Sheet>
  );
}
