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
  light: Palette;
  dark: Palette;
}

const darkBase = {
  bg: '#1f1a1e',
  surface: '#2a2329',
  surface2: '#342b33',
  text: '#f4ebef',
  textSoft: '#bfaeb8',
  onPrimary: '#1f1a1e',
  border: '#40353e',
};

export const THEMES: Theme[] = [
  {
    id: 'rose',
    name: 'Rose poudré',
    light: {
      bg: '#fbf5f3', surface: '#ffffff', surface2: '#f8e9ea', text: '#3d2e33', textSoft: '#8a7479',
      primary: '#c97b8c', primarySoft: '#f4dde2', onPrimary: '#ffffff', accent: '#b9a3d6', border: '#efdfe1',
    },
    dark: { ...darkBase, primary: '#e3a3b1', primarySoft: '#4a3139', accent: '#c4b0e0' },
  },
  {
    id: 'lilas',
    name: 'Lilas',
    light: {
      bg: '#f7f4fb', surface: '#ffffff', surface2: '#eee7f7', text: '#352e40', textSoft: '#7f7590',
      primary: '#9b84c7', primarySoft: '#e7dff5', onPrimary: '#ffffff', accent: '#e0a5b5', border: '#e6dff0',
    },
    dark: { ...darkBase, bg: '#1c1a21', surface: '#26232d', surface2: '#2f2b38', border: '#3b3646', primary: '#bba7e3', primarySoft: '#3a3150', accent: '#e8b3c1' },
  },
  {
    id: 'creme',
    name: 'Crème',
    light: {
      bg: '#fcf9f2', surface: '#fffefb', surface2: '#f5eedf', text: '#3b342a', textSoft: '#857a68',
      primary: '#c39a6b', primarySoft: '#f1e5d2', onPrimary: '#ffffff', accent: '#d9a3a8', border: '#eee5d4',
    },
    dark: { ...darkBase, bg: '#1e1b17', surface: '#29251f', surface2: '#332e26', border: '#413a30', primary: '#dbb88d', primarySoft: '#46392a', accent: '#e3b2b6' },
  },
  {
    id: 'sable',
    name: 'Beige & sauge',
    light: {
      bg: '#f7f5f0', surface: '#ffffff', surface2: '#ece9e0', text: '#33352f', textSoft: '#7c7e72',
      primary: '#8fa88b', primarySoft: '#e1e9dc', onPrimary: '#ffffff', accent: '#d4a59a', border: '#e5e2d8',
    },
    dark: { ...darkBase, bg: '#1a1c19', surface: '#242722', surface2: '#2d312b', border: '#3a3f37', primary: '#aec4a9', primarySoft: '#33402f', accent: '#ddb3a8' },
  },
];

export function getTheme(id: ThemeId): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
