import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Minus, Plus, RotateCw, Trash2 } from 'lucide-react';
import { updateSettings, useSettings, type Sticker } from '../core/settings';
import { useFileUrl } from '../core/files';
import { GRADIENTS, PATTERNS } from '../core/theme/wallpapers';

/** Fond d'écran (mode décoratif uniquement), derrière tout le contenu. */
export function WallpaperLayer() {
  const { wallpaper: w, style, primary } = useSettings();
  const photo = useFileUrl(w.kind === 'photo' ? w.value : undefined);
  const [color, setColor] = useState('#D183A9');
  useEffect(() => {
    // Couleur du motif : la couleur principale (lue dans les variables du thème).
    const c = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (/^#[0-9a-f]{6}$/i.test(c)) setColor(c);
  }, [primary, w.kind, w.value, style]);
  if (style === 'minimaliste' || w.kind === 'aucun') return null;
  let background = '';
  if (w.kind === 'degrade') background = GRADIENTS.find((g) => g.id === w.value)?.css ?? '';
  if (w.kind === 'motif') background = PATTERNS.find((p) => p.id === w.value)?.css(color) ?? '';
  if (w.kind === 'photo') background = photo.url ? `center / cover no-repeat url("${photo.url}")` : '';
  if (!background) return null;
  return <div className="wallpaper" aria-hidden style={{ background, opacity: w.intensity }} />;
}

function StickerView({ s }: { s: Sticker }) {
  const img = useFileUrl(s.kind === 'image' ? s.value : undefined);
  if (s.kind === 'emoji') return <span className="sticker-emoji" style={{ fontSize: s.size }}>{s.value}</span>;
  return img.url ? <img src={img.url} alt="" style={{ width: s.size * 1.3 }} draggable={false} /> : null;
}

/**
 * Les stickers posés sur l'accueil. En mode « placement », on les fait glisser
 * du doigt, et on peut les agrandir, les tourner ou les retirer.
 */
export function StickerLayer({ editing, onDone }: { editing: boolean; onDone: () => void }) {
  const { stickers, style } = useSettings();
  const [local, setLocal] = useState<Sticker[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const list = local ?? stickers;
  useEffect(() => {
    if (!editing) setLocal(null);
  }, [editing]);
  if (style === 'minimaliste' && !editing) return null;
  if (!list.length && !editing) return null;

  const update = (id: string, patch: Partial<Sticker>) => setLocal(list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const save = async () => {
    if (local) await updateSettings({ stickers: local });
    setSel(null);
    onDone();
  };
  const selected = list.find((s) => s.id === sel);

  return (
    <>
      <div
        ref={layer}
        className={`sticker-layer ${editing ? 'editing' : ''}`}
        onPointerMove={(e) => {
          if (!drag.current || !layer.current) return;
          const r = layer.current.getBoundingClientRect();
          const x = ((e.clientX - r.left - drag.current.dx) / r.width) * 100;
          const y = e.clientY - r.top - drag.current.dy;
          update(drag.current.id, { x: Math.max(-5, Math.min(95, x)), y: Math.max(-10, y) });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {list.map((s) => (
          <div
            key={s.id}
            className={`sticker ${sel === s.id ? 'sel' : ''}`}
            style={{ left: `${s.x}%`, top: s.y, transform: `rotate(${s.rotate}deg)` }}
            onPointerDown={(e) => {
              if (!editing || !layer.current) return;
              e.preventDefault();
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              drag.current = { id: s.id, dx: e.clientX - r.left, dy: e.clientY - r.top };
              setSel(s.id);
            }}
          >
            <StickerView s={s} />
          </div>
        ))}
      </div>
      {editing && (
        <div className="sticker-bar">
          {selected ? (
            <>
              <button className="icon-btn" aria-label="Plus petit" onClick={() => update(selected.id, { size: Math.max(20, selected.size - 8) })}>
                <Minus size={18} />
              </button>
              <button className="icon-btn" aria-label="Plus grand" onClick={() => update(selected.id, { size: Math.min(140, selected.size + 8) })}>
                <Plus size={18} />
              </button>
              <button className="icon-btn" aria-label="Tourner" onClick={() => update(selected.id, { rotate: ((selected.rotate + 15 + 180) % 360) - 180 })}>
                <RotateCw size={18} />
              </button>
              <button
                className="icon-btn"
                aria-label="Retirer ce sticker"
                onClick={() => {
                  setLocal(list.filter((s) => s.id !== selected.id));
                  setSel(null);
                }}
              >
                <Trash2 size={18} />
              </button>
            </>
          ) : (
            <span className="small grow">{list.length ? 'Fais glisser un sticker, touche-le pour le modifier.' : 'Aucun sticker : ajoute-en dans Personnalisation.'}</span>
          )}
          <button className="btn btn-small" onClick={save}>
            <Check size={16} /> Terminé
          </button>
        </div>
      )}
    </>
  );
}

/** Ajoute un sticker au milieu du haut de l'accueil. */
export function newSticker(kind: Sticker['kind'], value: string, count: number): Sticker {
  return { id: crypto.randomUUID(), kind, value, x: 30 + ((count * 17) % 50), y: 20 + ((count * 37) % 120), size: 44, rotate: count % 2 ? 10 : -8 };
}

/** Indique si on est sur une page où le fond d'écran doit rester discret. */
export function useIsHome() {
  return useLocation().pathname === '/';
}
