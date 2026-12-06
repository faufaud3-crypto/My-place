import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { getTheme, type Palette } from './themes';
import { BODY_FONTS, TITLE_FONTS, findFont, loadFont } from './fonts';
import { isHex, luminance, mix } from './colors';

const VAR_NAMES: Record<keyof Palette, string> = {
  bg: '--bg', surface: '--surface', surface2: '--surface-2', text: '--text', textSoft: '--text-soft',
  primary: '--primary', primarySoft: '--primary-soft', onPrimary: '--on-primary', accent: '--accent', border: '--border',
};

function useSystemDark(): boolean {
  const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const [dark, setDark] = useState(mq?.matches ?? false);
  useEffect(() => {
    if (!mq) return;
    const fn = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [mq]);
  return dark;
}

/** Palette du thème, avec mes couleurs personnelles si j'en ai choisi. */
export function buildPalette(themeId: string, dark: boolean, primary: string | null, accent: string | null): Palette {
  const t = getTheme(themeId);
  const p = { ...(dark ? t.dark : t.light) };
  if (isHex(primary)) {
    if (dark) {
      p.primary = mix(primary, '#ffffff', 0.3);
      p.primarySoft = mix(primary, p.bg, 0.68);
      p.onPrimary = '#1a1418';
    } else {
      p.primary = primary;
      p.primarySoft = mix(primary, '#ffffff', 0.84);
      p.onPrimary = luminance(primary) > 0.5 ? '#2a1f26' : '#ffffff';
      p.border = mix(primary, '#ffffff', 0.86);
    }
  }
  if (isHex(accent)) {
    p.accent = dark ? mix(accent, '#ffffff', 0.2) : accent;
    if (!dark) p.surface2 = mix(accent, '#ffffff', 0.8);
  }
  return p;
}

/** Applique le thème, les couleurs, les polices et le style choisis. */
export function useApplyTheme(): void {
  const { theme, mode, primary, accent, fontTitle, fontBody, style } = useSettings();
  const systemDark = useSystemDark();
  const dark = mode === 'sombre' || (mode === 'auto' && systemDark);

  useEffect(() => {
    const p = buildPalette(theme, dark, primary, accent);
    const root = document.documentElement;
    for (const [k, v] of Object.entries(p)) root.style.setProperty(VAR_NAMES[k as keyof Palette], v);
    root.dataset.mode = dark ? 'sombre' : 'clair';
    root.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.bg);
  }, [theme, dark, primary, accent]);

  useEffect(() => {
    const t = findFont(TITLE_FONTS, fontTitle);
    const b = findFont(BODY_FONTS, fontBody);
    const root = document.documentElement;
    root.style.setProperty('--font-title', t.css);
    root.style.setProperty('--title-weight', String(t.weight ?? 600));
    root.style.setProperty('--font-body', b.css);
    void loadFont(t);
    void loadFont(b);
  }, [fontTitle, fontBody]);

  useEffect(() => {
    document.documentElement.dataset.style = style;
  }, [style]);
}
