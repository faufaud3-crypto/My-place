/** Fonds d'écran intégrés : dégradés doux et motifs (aucune image à télécharger). */
export const GRADIENTS: { id: string; name: string; css: string }[] = [
  { id: 'poudre', name: 'Rose poudré', css: 'linear-gradient(160deg, #F9DDE6 0%, #FBF1EE 55%, #F3E3F3 100%)' },
  { id: 'lilas', name: 'Lilas', css: 'linear-gradient(160deg, #E6DDF6 0%, #F7F1FB 55%, #F6E1EE 100%)' },
  { id: 'creme', name: 'Crème', css: 'linear-gradient(170deg, #FBF3E4 0%, #FFFBF4 60%, #F5E9DA 100%)' },
  { id: 'peche', name: 'Pêche', css: 'linear-gradient(160deg, #FDE1D3 0%, #FFF4EE 55%, #FADCE2 100%)' },
  { id: 'menthe', name: 'Menthe', css: 'linear-gradient(160deg, #DDF2E9 0%, #F5FBF8 55%, #E9EEF8 100%)' },
  { id: 'ciel', name: 'Ciel', css: 'linear-gradient(170deg, #DCE8F8 0%, #F6F9FE 55%, #F4E5EE 100%)' },
  { id: 'aurore', name: 'Aurore', css: 'linear-gradient(150deg, #F7C8DC 0%, #E8D2F2 40%, #FCE6D6 100%)' },
  { id: 'nuit', name: 'Nuit douce', css: 'linear-gradient(170deg, #2C2440 0%, #3A2E52 50%, #4B2A45 100%)' },
];

const svg = (body: string, size = 40) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>${body}</svg>`)}")`;

/** Motifs dessinés dans la couleur du thème. */
export const PATTERNS: { id: string; name: string; css: (c: string) => string }[] = [
  { id: 'pois', name: 'Pois', css: (c) => svg(`<circle cx='10' cy='10' r='3' fill='${c}'/><circle cx='30' cy='30' r='3' fill='${c}'/>`) },
  { id: 'rayures', name: 'Rayures', css: (c) => `repeating-linear-gradient(135deg, ${c}33 0 10px, transparent 10px 22px)` },
  { id: 'vichy', name: 'Vichy', css: (c) => `repeating-linear-gradient(0deg, ${c}22 0 12px, transparent 12px 24px), repeating-linear-gradient(90deg, ${c}22 0 12px, transparent 12px 24px)` },
  { id: 'coeurs', name: 'Cœurs', css: (c) => svg(`<path d='M20 30 C10 22 6 17 9 12 C12 8 17 9 20 13 C23 9 28 8 31 12 C34 17 30 22 20 30Z' fill='${c}' opacity='.55'/>`, 48) },
  { id: 'etoiles', name: 'Étoiles', css: (c) => svg(`<path d='M12 6 L13.5 10.5 L18 12 L13.5 13.5 L12 18 L10.5 13.5 L6 12 L10.5 10.5Z' fill='${c}'/><path d='M34 28 L35 31 L38 32 L35 33 L34 36 L33 33 L30 32 L33 31Z' fill='${c}' opacity='.7'/>`, 44) },
  { id: 'fleurs', name: 'Fleurs', css: (c) => svg(`<g fill='${c}' opacity='.6'><circle cx='20' cy='13' r='5'/><circle cx='27' cy='20' r='5'/><circle cx='20' cy='27' r='5'/><circle cx='13' cy='20' r='5'/></g><circle cx='20' cy='20' r='3.5' fill='#fff'/>`, 56) },
];
