// Génère les icônes PNG à partir d'un dessin SVG (npm run icons).
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const art = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d3d8"/><stop offset="1" stop-color="#d9c8ec"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <g transform="translate(256 262) scale(${1 - pad}) translate(-256 -262)">
    <path d="M256 112 L404 236 L372 236 L372 384 Q372 400 356 400 L156 400 Q140 400 140 384 L140 236 L108 236 Z"
          fill="#fffaf6" stroke="#fffaf6" stroke-width="18" stroke-linejoin="round"/>
    <path d="M256 352 C 196 312 186 282 200 262 C 214 242 244 246 256 270 C 268 246 298 242 312 262 C 326 282 316 312 256 352 Z"
          fill="#d98fa0"/>
  </g>
</svg>`;

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon.svg', art(0));
const out = [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['icon-512-maskable.png', 512, 0.2],
  ['apple-touch-icon.png', 180, 0.05],
];
for (const [name, size, pad] of out) {
  await sharp(Buffer.from(art(pad))).resize(size, size).png().toFile(`public/icons/${name}`);
}
console.log('Icônes générées.');
