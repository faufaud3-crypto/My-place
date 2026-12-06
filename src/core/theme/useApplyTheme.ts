import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { getTheme, type Palette } from './themes';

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

/** Applique le thème choisi (variables CSS + couleur de la barre de statut). */
export function useApplyTheme(): void {
  const { theme, mode } = useSettings();
  const systemDark = useSystemDark();
  const dark = mode === 'sombre' || (mode === 'auto' && systemDark);

  useEffect(() => {
    const p = dark ? getTheme(theme).dark : getTheme(theme).light;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(p)) root.style.setProperty(VAR_NAMES[k as keyof Palette], v);
    root.dataset.mode = dark ? 'sombre' : 'clair';
    root.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.bg);
  }, [theme, dark]);
}
