/** Polices proposées : jolies, lisibles, embarquées dans l'app (fonctionnent hors ligne). */
export interface FontDef {
  id: string;
  name: string;
  css: string;
  /** Graisse des titres pour cette police. */
  weight?: number;
  load?: () => Promise<unknown>;
}

const SYSTEM_SERIF = "'New York', ui-serif, Georgia, 'Times New Roman', serif";
const SYSTEM_SANS = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, 'Segoe UI', Roboto, sans-serif";

export const TITLE_FONTS: FontDef[] = [
  { id: 'systeme', name: 'Élégante (iPhone)', css: SYSTEM_SERIF, weight: 600 },
  {
    id: 'playfair', name: 'Playfair', css: `'Playfair Display', ${SYSTEM_SERIF}`, weight: 600,
    load: () => Promise.all([import('@fontsource/playfair-display/latin-600.css'), import('@fontsource/playfair-display/latin-700.css')]),
  },
  {
    id: 'cormorant', name: 'Cormorant', css: `'Cormorant Garamond', ${SYSTEM_SERIF}`, weight: 700,
    load: () => Promise.all([import('@fontsource/cormorant-garamond/latin-600.css'), import('@fontsource/cormorant-garamond/latin-700.css')]),
  },
  { id: 'dmserif', name: 'DM Serif', css: `'DM Serif Display', ${SYSTEM_SERIF}`, weight: 400, load: () => import('@fontsource/dm-serif-display/latin-400.css') },
  {
    id: 'dancing', name: 'Manuscrite', css: `'Dancing Script', cursive`, weight: 700,
    load: () => Promise.all([import('@fontsource/dancing-script/latin-600.css'), import('@fontsource/dancing-script/latin-700.css')]),
  },
  {
    id: 'quicksand', name: 'Arrondie', css: `'Quicksand', ${SYSTEM_SANS}`, weight: 700,
    load: () => Promise.all([import('@fontsource/quicksand/latin-600.css'), import('@fontsource/quicksand/latin-700.css')]),
  },
];

export const BODY_FONTS: FontDef[] = [
  { id: 'systeme', name: 'Classique (iPhone)', css: SYSTEM_SANS },
  {
    id: 'nunito', name: 'Nunito', css: `'Nunito', ${SYSTEM_SANS}`,
    load: () => Promise.all([import('@fontsource/nunito/latin-400.css'), import('@fontsource/nunito/latin-600.css'), import('@fontsource/nunito/latin-700.css')]),
  },
  {
    id: 'quicksand', name: 'Quicksand', css: `'Quicksand', ${SYSTEM_SANS}`,
    load: () => Promise.all([import('@fontsource/quicksand/latin-500.css'), import('@fontsource/quicksand/latin-600.css'), import('@fontsource/quicksand/latin-700.css')]),
  },
  {
    id: 'lora', name: 'Lora', css: `'Lora', ${SYSTEM_SERIF}`,
    load: () => Promise.all([import('@fontsource/lora/latin-400.css'), import('@fontsource/lora/latin-600.css'), import('@fontsource/lora/latin-700.css')]),
  },
];

export const findFont = (list: FontDef[], id: string) => list.find((f) => f.id === id) ?? list[0];

/** Charge une police (une seule fois). */
const loaded = new Set<string>();
export async function loadFont(f: FontDef): Promise<void> {
  if (!f.load || loaded.has(f.css)) return;
  loaded.add(f.css);
  await f.load();
}
