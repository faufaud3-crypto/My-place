import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, LayoutDashboard, MousePointerClick, RotateCcw, Sticker as StickerIcon, X } from 'lucide-react';
import { MODULES } from '..';
import { db } from '../../core/db';
import { saveFile } from '../../core/images';
import { resizeImage } from '../../core/images';
import { newId } from '../../core/db';
import { useFileUrl } from '../../core/files';
import { THEMES } from '../../core/theme/themes';
import { BODY_FONTS, TITLE_FONTS, loadFont } from '../../core/theme/fonts';
import { GRADIENTS, PATTERNS } from '../../core/theme/wallpapers';
import { updateSettings, useSettingsLoaded, type AppSettings, type ColorMode, type Wallpaper } from '../../core/settings';
import { BackLink } from '../../components/BackLink';
import { Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { ModuleIcon } from '../../components/ModuleIcon';
import { newSticker } from '../../components/Decor';

const COLORS = ['#8E4A79', '#C2577E', '#D183A9', '#E0607E', '#B5476B', '#781727', '#8A5BB8', '#B48CC8', '#5468B8', '#4F9DB8', '#3E9C7A', '#A3683E', '#E39B3B', '#F10393'];
const STICKERS = ['🌸', '🌷', '🎀', '✨', '💖', '🦋', '🍓', '🌙', '⭐', '🍒', '🧸', '☕', '📚', '🌿', '🕯️', '💐', '🫧', '🐚', '💌', '🌈', '🍰', '🎧', '👑', '🪴'];
const ICONS = ['☀️', '🌸', '📅', '🗓️', '💡', '✨', '📁', '💖', '🏠', '🧺', '🧹', '💰', '👛', '🍝', '🛒', '🎬', '📼', '🏋️‍♀️', '🧘‍♀️', '📄', '🗂️', '🎯', '🌙', '🍿', '💬', '⚙️', '🎨', '🤖', '📖', '🦋', '🌷', '🎀', '⭐', '🍓', '🌿'];
const MODES: { id: ColorMode; label: string }[] = [
  { id: 'clair', label: 'Clair' },
  { id: 'sombre', label: 'Sombre' },
  { id: 'auto', label: 'Auto' },
];

export default function PersonnalisationPage() {
  const s = useSettingsLoaded();
  useEffect(() => {
    // Charge toutes les polices pour les aperçus.
    [...TITLE_FONTS, ...BODY_FONTS].forEach((f) => void loadFont(f));
  }, []);
  if (!s) return null;
  const set = (patch: Partial<AppSettings>) => updateSettings(patch);

  return (
    <>
      <BackLink to="/menu" label="Menu" />
      <h1 className="page-title">Personnalisation</h1>
      <p className="page-subtitle">L’app s’habille comme tu veux. Tout change en direct.</p>

      <h2 className="section-title">Style</h2>
      <Segmented
        label="Style"
        value={s.style}
        onChange={(style) => set({ style })}
        options={[
          { id: 'decoratif', label: 'Décoratif' },
          { id: 'minimaliste', label: 'Minimaliste' },
        ]}
      />
      <p className="hint small" style={{ margin: '8px 4px 0' }}>
        {s.style === 'decoratif' ? 'Fond d’écran, stickers et petits détails doux.' : 'Épuré et à plat : ni fond d’écran ni stickers (ils sont gardés pour plus tard).'}
      </p>

      <h2 className="section-title">Thème</h2>
      <div className="theme-grid">
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={`theme-swatch ${s.theme === t.id ? 'selected' : ''}`}
            style={{ background: t.light.bg, color: t.light.text }}
            onClick={() => set({ theme: t.id, primary: null, accent: null })}
            aria-pressed={s.theme === t.id}
          >
            <div className="theme-strip">
              {t.swatches.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </div>
            <strong style={{ fontSize: 15, color: t.light.text }}>{t.name}</strong>
          </button>
        ))}
      </div>
      <div style={{ marginTop: 12 }}>
        <Segmented label="Mode clair ou sombre" value={s.mode} onChange={(mode) => set({ mode })} options={MODES} />
        <p className="hint small" style={{ margin: '6px 4px 0' }}>« Auto » suit le réglage de ton iPhone.</p>
      </div>

      <h2 className="section-title">Mes couleurs</h2>
      <section className="card">
        <ColorPicker label="Couleur principale" hint="Boutons, liens, cases à cocher." value={s.primary} onChange={(primary) => set({ primary })} />
        <div style={{ height: 16 }} />
        <ColorPicker label="Couleur secondaire" hint="Détails, dégradés, fonds légers." value={s.accent} onChange={(accent) => set({ accent })} />
        {(s.primary || s.accent) && (
          <button className="btn btn-ghost btn-small" style={{ marginTop: 12 }} onClick={() => set({ primary: null, accent: null })}>
            <RotateCcw size={15} /> Revenir aux couleurs du thème
          </button>
        )}
      </section>

      <h2 className="section-title">Polices</h2>
      <span className="field-label">Titres</span>
      <div className="font-list">
        {TITLE_FONTS.map((f) => (
          <button key={f.id} className={`font-choice ${s.fontTitle === f.id ? 'on' : ''}`} onClick={() => set({ fontTitle: f.id })}>
            <span className="fc-sample" style={{ fontFamily: f.css, fontWeight: f.weight }}>
              Bonjour
            </span>
            <span className="fc-name">{f.name}</span>
          </button>
        ))}
      </div>
      <span className="field-label" style={{ marginTop: 14 }}>Texte</span>
      <div className="font-list">
        {BODY_FONTS.map((f) => (
          <button key={f.id} className={`font-choice ${s.fontBody === f.id ? 'on' : ''}`} onClick={() => set({ fontBody: f.id })}>
            <span className="fc-sample" style={{ fontFamily: f.css, fontSize: 16 }}>
              Ma journée douce
            </span>
            <span className="fc-name">{f.name}</span>
          </button>
        ))}
      </div>

      <WallpaperSection w={s.wallpaper} disabled={s.style === 'minimaliste'} />
      <StickersSection s={s} />
      <IconsSection icons={s.icons} />
      <NavSection nav={s.nav} />

      <h2 className="section-title">Accueil</h2>
      <Link to="/?widgets=1" className="list-item list" style={{ textDecoration: 'none' }}>
        <LayoutDashboard size={20} color="var(--primary)" />
        <span className="grow">
          Organiser mes widgets
          <div className="hint">Ajouter, masquer, déplacer, choisir les infos affichées.</div>
        </span>
      </Link>
    </>
  );
}

function ColorPicker({ label, hint, value, onChange }: { label: string; hint: string; value: string | null; onChange: (c: string | null) => void }) {
  const custom = value && !COLORS.includes(value);
  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="swatches">
        {COLORS.map((c) => (
          <button key={c} className={`swatch ${value === c ? 'on' : ''}`} style={{ background: c }} aria-label={c} aria-pressed={value === c} onClick={() => onChange(c)} />
        ))}
        <label className={`swatch swatch-custom ${custom ? 'on' : ''}`} style={custom ? { background: value! } : undefined} aria-label="Autre couleur">
          <input type="color" value={value ?? '#D183A9'} onChange={(e) => onChange(e.target.value)} />
        </label>
      </div>
      <span className="field-hint">{value ? hint : `${hint} Actuellement : celle du thème.`}</span>
    </div>
  );
}

function WallpaperSection({ w, disabled }: { w: Wallpaper; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const photo = useFileUrl(w.kind === 'photo' ? w.value : undefined);
  const toast = useToast();
  const set = (patch: Partial<Wallpaper>) => updateSettings({ wallpaper: { ...w, ...patch } });
  const pick = (kind: Wallpaper['kind'], value = '') => set({ kind, value });
  return (
    <>
      <h2 className="section-title">Fond d’écran</h2>
      {disabled && <p className="hint small" style={{ margin: '-4px 4px 8px' }}>Visible en style « Décoratif ».</p>}
      <div className="wp-grid">
        <button className={`wp-choice wp-none ${w.kind === 'aucun' ? 'on' : ''}`} onClick={() => pick('aucun')}>
          <X size={20} />
          <span>Aucun</span>
        </button>
        {GRADIENTS.map((g) => (
          <button key={g.id} className={`wp-choice ${w.kind === 'degrade' && w.value === g.id ? 'on' : ''}`} style={{ background: g.css }} onClick={() => pick('degrade', g.id)}>
            <span>{g.name}</span>
          </button>
        ))}
        {PATTERNS.map((p) => (
          <button key={p.id} className={`wp-choice ${w.kind === 'motif' && w.value === p.id ? 'on' : ''}`} style={{ background: p.css('#D183A9') }} onClick={() => pick('motif', p.id)}>
            <span>{p.name}</span>
          </button>
        ))}
        <button
          className={`wp-choice wp-none ${w.kind === 'photo' ? 'on' : ''}`}
          style={photo.url ? { background: `center / cover url("${photo.url}")` } : undefined}
          onClick={() => input.current?.click()}
        >
          {!photo.url && <ImagePlus size={20} />}
          <span>Ma photo</span>
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const old = w.kind === 'photo' ? w.value : null;
            const id = await saveFile(f, 'fond-ecran');
            await updateSettings({ wallpaper: { ...w, kind: 'photo', value: id, intensity: Math.min(w.intensity, 0.5) } });
            if (old) await db.files.delete(old);
          } catch {
            toast('Cette image n’a pas pu être ouverte.');
          }
        }}
      />
      {w.kind !== 'aucun' && (
        <label className="field" style={{ marginTop: 12 }}>
          <span className="field-label">Intensité : {Math.round(w.intensity * 100)} %</span>
          <input type="range" className="range" min={15} max={100} step={5} value={Math.round(w.intensity * 100)} onChange={(e) => set({ intensity: Number(e.target.value) / 100 })} />
          <span className="field-hint">Plus bas = plus discret, le texte reste bien lisible.</span>
        </label>
      )}
    </>
  );
}

function MyStickerThumb({ id }: { id: string }) {
  const f = useFileUrl(id);
  return f.url ? <img src={f.url} alt="" /> : null;
}

function StickersSection({ s }: { s: AppSettings }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [mine, setMine] = useState<string[]>([]);
  useEffect(() => {
    db.kv.get('stickers.mine').then((r) => setMine((r?.value as string[]) ?? []));
  }, []);
  const add = async (kind: 'emoji' | 'image', value: string) => {
    await updateSettings({ stickers: [...s.stickers, newSticker(kind, value, s.stickers.length)] });
    toast('Sticker ajouté sur l’accueil ✨', { label: 'Placer', run: () => (location.hash = '#/?stickers=1') });
  };
  const count = (v: string) => s.stickers.filter((x) => x.value === v).length;
  return (
    <>
      <h2 className="section-title">Stickers</h2>
      <p className="hint small" style={{ margin: '-4px 4px 8px' }}>
        Touche un sticker pour le poser sur l’accueil{s.style === 'minimaliste' ? ' (visible en style « Décoratif »)' : ''}.
      </p>
      <div className="sticker-grid">
        {STICKERS.map((e) => (
          <button key={e} className="sticker-pick" onClick={() => add('emoji', e)} aria-label={`Ajouter ${e}`}>
            {e}
            {count(e) > 0 && <span className="badge">{count(e)}</span>}
          </button>
        ))}
        {mine.map((id) => (
          <button key={id} className="sticker-pick" onClick={() => add('image', id)} aria-label="Ajouter mon sticker">
            <MyStickerThumb id={id} />
            {count(id) > 0 && <span className="badge">{count(id)}</span>}
          </button>
        ))}
        <button className="sticker-pick" onClick={() => input.current?.click()} aria-label="Ajouter une image comme sticker">
          <ImagePlus size={22} color="var(--primary)" />
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            // Les stickers restent petits (512 px) ; un PNG garde sa transparence.
            const blob = await resizeImage(f, 512);
            const id = newId();
            await db.files.add({ id, blob, type: blob.type, name: 'sticker', createdAt: new Date().toISOString() });
            const next = [...mine, id];
            await db.kv.put({ key: 'stickers.mine', value: next });
            setMine(next);
            await add('image', id);
          } catch {
            toast('Cette image n’a pas pu être ouverte.');
          }
        }}
      />
      <div className="btn-row">
        <Link to="/?stickers=1" className="btn btn-soft">
          <MousePointerClick size={18} /> Placer sur l’accueil ({s.stickers.length})
        </Link>
        {s.stickers.length > 0 && (
          <button
            className="btn btn-ghost"
            onClick={async () => {
              const old = s.stickers;
              await updateSettings({ stickers: [] });
              toast('Stickers retirés', { label: 'Annuler', run: () => void updateSettings({ stickers: old }) });
            }}
          >
            <StickerIcon size={17} /> Tout retirer
          </button>
        )}
      </div>
    </>
  );
}

function IconsSection({ icons }: { icons: Record<string, string> }) {
  const [edit, setEdit] = useState<string | null>(null);
  const mod = MODULES.find((m) => m.id === edit);
  return (
    <>
      <h2 className="section-title">Icônes</h2>
      <div className="list">
        {MODULES.filter((m) => m.page).map((m) => (
          <button key={m.id} className="list-item" onClick={() => setEdit(m.id)}>
            <span className="list-icon">
              <ModuleIcon module={m} size={20} />
            </span>
            <span className="grow">{m.title}</span>
            <span className="hint">{icons[m.id] ? 'Personnalisée' : 'D’origine'}</span>
          </button>
        ))}
      </div>
      {mod && (
        <Sheet title={`Icône : ${mod.title}`} onClose={() => setEdit(null)}>
          <div className="emoji-grid">
            {ICONS.map((e) => (
              <button
                key={e}
                className={icons[mod.id] === e ? 'on' : ''}
                onClick={async () => {
                  await updateSettings({ icons: { ...icons, [mod.id]: e } });
                  setEdit(null);
                }}
              >
                {e}
              </button>
            ))}
          </div>
          <button
            className="btn btn-soft btn-block"
            style={{ marginTop: 14 }}
            onClick={async () => {
              const next = { ...icons };
              delete next[mod.id];
              await updateSettings({ icons: next });
              setEdit(null);
            }}
          >
            <mod.icon size={18} /> Icône d’origine
          </button>
        </Sheet>
      )}
    </>
  );
}

function NavSection({ nav }: { nav: string[] }) {
  const toast = useToast();
  const candidates = MODULES.filter((m) => m.page && m.id !== 'accueil');
  const toggle = (id: string) => {
    if (nav.includes(id)) return updateSettings({ nav: nav.filter((x) => x !== id) });
    if (nav.length >= 3) {
      toast('3 raccourcis au maximum. Retires-en un d’abord.');
      return;
    }
    return updateSettings({ nav: [...nav, id] });
  };
  const shown = nav.map((id) => MODULES.find((m) => m.id === id)).filter((m) => !!m);
  return (
    <>
      <h2 className="section-title">Barre du bas</h2>
      <div className="nav-preview">
        <span>
          <ModuleIcon module={MODULES[0]} size={20} />
          Aujourd’hui
        </span>
        {shown.map((m) => (
          <span key={m!.id}>
            <ModuleIcon module={m!} size={20} />
            {m!.title.split(' ')[0]}
          </span>
        ))}
        <span>☰ Menu</span>
      </div>
      <p className="hint small" style={{ margin: '8px 4px' }}>Choisis jusqu’à 3 raccourcis, dans l’ordre où tu les touches.</p>
      <div className="list">
        {candidates.map((m) => (
          <label key={m.id} className="list-item">
            <input type="checkbox" className="checkbox" checked={nav.includes(m.id)} onChange={() => toggle(m.id)} />
            <span className="list-icon">
              <ModuleIcon module={m} size={18} />
            </span>
            <span className="grow">{m.title}</span>
            {nav.includes(m.id) && <span className="hint">n° {nav.indexOf(m.id) + 1}</span>}
          </label>
        ))}
      </div>
    </>
  );
}
