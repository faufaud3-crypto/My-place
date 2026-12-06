import type { ThemeId } from '../settings';

export interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  textSoft: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  border: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  /** Couleurs de la palette d'inspiration (aperçu dans les réglages). */
  swatches: string[];
  light: Palette;
  dark: Palette;
}

/** Construit une version sombre à partir de quelques couleurs clés. */
function dark(p: {
  bg: string; surface: string; surface2: string; border: string;
  text: string; textSoft: string; primary: string; primarySoft: string; accent: string; onPrimary?: string;
}): Palette {
  return { onPrimary: '#1a1418', ...p };
}

export const THEMES: Theme[] = [
  {
    id: 'jacarta',
    name: 'Jacarta',
    swatches: ['#3A345B', '#F3C8DD', '#D183A9', '#71557A', '#4B1535'],
    light: {
      bg: '#FBF0F5', surface: '#FFFFFF', surface2: '#F3C8DD', text: '#3A345B', textSoft: '#71557A',
      primary: '#8E4A79', primarySoft: '#F6D9E7', onPrimary: '#FFFFFF', accent: '#D183A9', border: '#EED3E0',
    },
    dark: dark({
      bg: '#211A2E', surface: '#2C2440', surface2: '#3A345B', border: '#463D63',
      text: '#F7E6EF', textSoft: '#C9AFCB', primary: '#E59BC0', primarySoft: '#4B1535', accent: '#B49ACB',
    }),
  },
  {
    id: 'rubis',
    name: 'Rubis',
    swatches: ['#4E0714', '#781727', '#AC5B67', '#E2B3C2', '#EFD4C4'],
    light: {
      bg: '#FBF0EC', surface: '#FFFFFF', surface2: '#EFD4C4', text: '#4E0714', textSoft: '#86505A',
      primary: '#781727', primarySoft: '#F4DCE3', onPrimary: '#FFFFFF', accent: '#AC5B67', border: '#EFDAD4',
    },
    dark: dark({
      bg: '#1F0C10', surface: '#2D1419', surface2: '#4E0714', border: '#4A2229',
      text: '#F8E6E9', textSoft: '#D2A9B2', primary: '#E2B3C2', primarySoft: '#5A1220', accent: '#EFD4C4',
    }),
  },
  {
    id: 'agrumes',
    name: 'Fleurs d’orange',
    swatches: ['#642F37', '#C0350F', '#F3904B', '#F7C767', '#B89DBB'],
    light: {
      bg: '#FCF2E7', surface: '#FFFFFF', surface2: '#FCE2C8', text: '#642F37', textSoft: '#93605F',
      primary: '#C0350F', primarySoft: '#FDDCC8', onPrimary: '#FFFFFF', accent: '#8F6E93', border: '#F2DDCB',
    },
    dark: dark({
      bg: '#21120F', surface: '#2E1B17', surface2: '#642F37', border: '#4A2C25',
      text: '#FBEBDD', textSoft: '#D9B39E', primary: '#F3904B', primarySoft: '#5A2614', accent: '#B89DBB',
    }),
  },
  {
    id: 'jardin',
    name: 'Jardin rose',
    swatches: ['#707318', '#ABA415', '#FB8BA3', '#FFB1C2', '#FFD4C9', '#F9F8FE'],
    light: {
      bg: '#FDF5F6', surface: '#FFFFFF', surface2: '#FFD4C9', text: '#3E4012', textSoft: '#6B6D2E',
      primary: '#D4466A', primarySoft: '#FFE0E8', onPrimary: '#FFFFFF', accent: '#707318', border: '#F8DDE2',
    },
    dark: dark({
      bg: '#1B1C10', surface: '#262818', surface2: '#3A3D1C', border: '#3F4224',
      text: '#FCEFF2', textSoft: '#C9C99A', primary: '#FB8BA3', primarySoft: '#4A2430', accent: '#ABA415',
    }),
  },
  {
    id: 'noel',
    name: 'Noël',
    swatches: ['#FFFBE9', '#8F0500', '#044529', '#FFECC5', '#562400'],
    light: {
      bg: '#FFFBE9', surface: '#FFFFFF', surface2: '#FFECC5', text: '#562400', textSoft: '#86573A',
      primary: '#8F0500', primarySoft: '#F8DCD4', onPrimary: '#FFFFFF', accent: '#044529', border: '#F1E4C6',
    },
    dark: dark({
      bg: '#0F1A13', surface: '#16261C', surface2: '#044529', border: '#24392C',
      text: '#FFF6E0', textSoft: '#D8C7A3', primary: '#F07A6E', primarySoft: '#4E0E0B', accent: '#FFECC5',
    }),
  },
  {
    id: 'glaucous',
    name: 'Ciel & caramel',
    swatches: ['#E1FBDA', '#D2EBFF', '#758AD1', '#A3683E', '#45290C'],
    light: {
      bg: '#F3F8FF', surface: '#FFFFFF', surface2: '#D2EBFF', text: '#45290C', textSoft: '#7D5C3E',
      primary: '#5468B8', primarySoft: '#DDE4F8', onPrimary: '#FFFFFF', accent: '#A3683E', border: '#DCE6F3',
    },
    dark: dark({
      bg: '#1C130A', surface: '#2A1D11', surface2: '#45290C', border: '#43301D',
      text: '#F3EEE6', textSoft: '#CDB59C', primary: '#9FB0E8', primarySoft: '#2E3560', accent: '#E1FBDA',
    }),
  },
  {
    id: 'neon',
    name: 'Néon',
    swatches: ['#0446EF', '#1C1859', '#440327', '#8B0535', '#F10393', '#FE6EF0'],
    light: {
      bg: '#FDF0FA', surface: '#FFFFFF', surface2: '#FBD5F2', text: '#1C1859', textSoft: '#594B86',
      primary: '#C8037A', primarySoft: '#FDD9EF', onPrimary: '#FFFFFF', accent: '#0446EF', border: '#F2D6EB',
    },
    dark: dark({
      bg: '#120F3A', surface: '#1C1859', surface2: '#2A2470', border: '#332C7E',
      text: '#FCEBFA', textSoft: '#C3B5E8', primary: '#FE6EF0', primarySoft: '#440327', accent: '#5C8BFF',
    }),
  },
  {
    id: 'rose',
    name: 'Poudré (doux)',
    swatches: ['#C97B8C', '#F4DDE2', '#B9A3D6', '#FBF5F3'],
    light: {
      bg: '#FBF5F3', surface: '#FFFFFF', surface2: '#F8E9EA', text: '#3D2E33', textSoft: '#8A7479',
      primary: '#C97B8C', primarySoft: '#F4DDE2', onPrimary: '#FFFFFF', accent: '#B9A3D6', border: '#EFDFE1',
    },
    dark: dark({
      bg: '#1F1A1E', surface: '#2A2329', surface2: '#342B33', border: '#40353E',
      text: '#F4EBEF', textSoft: '#BFAEB8', primary: '#E3A3B1', primarySoft: '#4A3139', accent: '#C4B0E0',
    }),
  },
];

export function getTheme(id: ThemeId): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
