import { svg } from './dom';

export interface ChartSeries {
  label: string;
  values: number[];
  /** CSS color, normally a theme variable. */
  color: string;
  dashed?: boolean;
}

export interface ChartOptions {
  series: ChartSeries[];
  /** X labels (same length as values), shown at a few ticks. */
  labels?: string[];
  /** Marker positions on the x axis, drawn as small crosses (mistakes). */
  markers?: number[];
  width?: number;
  height?: number;
  /** Accessible name and summary read by screen readers. */
  summary?: string;
}

const PAD = { l: 44, r: 12, t: 10, b: 26 };

function niceMax(v: number): number {
  if (v <= 10) return 10;
  const step = 10 ** Math.floor(Math.log10(v)) / 2;
  return Math.ceil(v / step) * step;
}

/** Minimal responsive SVG line chart. Scales to its container via viewBox. */
export function lineChart({ series, labels, markers = [], width = 760, height = 220, summary }: ChartOptions): SVGSVGElement {
  const root = svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'chart',
    role: 'img',
    'aria-label': summary ?? series.map((s) => s.label).join(' and ') + ' chart',
    preserveAspectRatio: 'xMidYMid meet',
  });
  const n = Math.max(1, ...series.map((s) => s.values.length));
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const w = width - PAD.l - PAD.r;
  const hh = height - PAD.t - PAD.b;
  const x = (i: number): number => PAD.l + (n === 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number): number => PAD.t + hh - (v / max) * hh;

  for (let g = 0; g <= 4; g++) {
    const v = (max / 4) * g;
    root.append(svg('line', { x1: PAD.l, x2: width - PAD.r, y1: y(v), y2: y(v), class: 'grid' }));
    const t = svg('text', { x: PAD.l - 8, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' });
    t.textContent = String(Math.round(v));
    root.append(t);
  }
  if (labels) {
    const stride = Math.max(1, Math.ceil(labels.length / 8));
    labels.forEach((label, i) => {
      if (i % stride !== 0) return;
      const t = svg('text', { x: x(i), y: height - 6, class: 'tick', 'text-anchor': 'middle' });
      t.textContent = label;
      root.append(t);
    });
  }
  for (const s of series) {
    if (s.values.length === 0) continue;
    const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    root.append(
      svg('polyline', {
        points: pts,
        fill: 'none',
        stroke: s.color,
        'stroke-width': 2.5,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
        ...(s.dashed ? { 'stroke-dasharray': '5 5' } : {}),
      }),
    );
    if (s.values.length <= 60) s.values.forEach((v, i) => root.append(svg('circle', { cx: x(i), cy: y(v), r: 3, fill: s.color })));
  }
  for (const m of markers) {
    const cx = x(m);
    const cy = height - PAD.b - 6;
    root.append(svg('path', { d: `M${cx - 3},${cy - 3} L${cx + 3},${cy + 3} M${cx + 3},${cy - 3} L${cx - 3},${cy + 3}`, class: 'miss' }));
  }
  return root;
}
