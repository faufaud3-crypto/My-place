import { parseISO } from 'date-fns';

/** Petite courbe d'évolution (dates → valeurs), sans librairie. */
export function LineChart({ points, label, height = 90 }: { points: { d: string; v: number }[]; label: string; height?: number }) {
  const W = 300, H = height, P = 6;
  const min = Math.min(...points.map((p) => p.v));
  const max = Math.max(...points.map((p) => p.v));
  const span = max - min || 1;
  const t0 = parseISO(points[0].d).getTime();
  const t1 = parseISO(points[points.length - 1].d).getTime();
  const x = (d: string) => P + ((parseISO(d).getTime() - t0) / (t1 - t0 || 1)) * (W - 2 * P);
  const y = (v: number) => (max === min ? H / 2 : H - P - ((v - min) / span) * (H - 2 * P));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  return (
    <svg className="tk-line" style={{ height: H }} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path d={`${path} L${x(points[points.length - 1].d)},${H} L${x(points[0].d)},${H} Z`} className="tk-area" />
      <path d={path} className="tk-path" />
      {points.map((p, i) => <circle key={i} cx={x(p.d)} cy={y(p.v)} r={3} className="tk-pt" />)}
    </svg>
  );
}
