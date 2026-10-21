import { h, svg } from './dom';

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
  /** Counts per x position, drawn as small crosses against a second axis on the right (mistakes). */
  errors?: { label: string; values: number[] };
  /** Name of the left axis. */
  yLabel?: string;
  /** Heading of the hover tooltip for point `i`. Defaults to the x label. */
  pointTitle?: (i: number) => string;
  width?: number;
  height?: number;
  /** Accessible name and summary read by screen readers. */
  summary?: string;
}

const PAD = { t: 10, b: 26 };

/** Top of the axis: four gridlines apart by a round step (a short list of multiples of a power of ten). */
export function niceMax(v: number): number {
  const raw = Math.max(v, 1) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  // 2.5 only once steps are whole numbers, so tick labels stay integers.
  const multipliers = mag >= 10 ? [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10];
  const step = (multipliers.find((m) => m * mag >= raw) ?? 10) * mag;
  return Math.max(4, step * 4);
}

/** Index of the point closest to an x position, for hover and touch. */
export function nearestIndex(x: number, count: number, left: number, width: number): number {
  if (count <= 1) return 0;
  const i = Math.round(((x - left) / width) * (count - 1));
  return Math.max(0, Math.min(count - 1, i));
}

/** A smooth curve through the points that never overshoots them (monotone cubic), so speed never dips below zero. */
export function smoothPath(pts: ReadonlyArray<readonly [number, number]>): string {
  const n = pts.length;
  if (n === 0) return '';
  const p = (i: number): readonly [number, number] => pts[i] as readonly [number, number];
  const move = `M${p(0)[0]},${p(0)[1]}`;
  if (n === 1) return move;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(p(i + 1)[0] - p(i)[0]);
    m.push(dx[i] === 0 ? 0 : (p(i + 1)[1] - p(i)[1]) / (dx[i] as number));
  }
  const t: number[] = [m[0] as number];
  for (let i = 1; i < n - 1; i++) {
    const a = m[i - 1] as number;
    const b = m[i] as number;
    t.push(a * b <= 0 ? 0 : (a + b) / 2);
  }
  t.push(m[n - 2] as number);
  for (let i = 0; i < n - 1; i++) {
    const slope = m[i] as number;
    if (slope === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = (t[i] as number) / slope;
    const b = (t[i + 1] as number) / slope;
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * slope;
      t[i + 1] = k * b * slope;
    }
  }
  let d = move;
  for (let i = 0; i < n - 1; i++) {
    const w = (dx[i] as number) / 3;
    d += `C${p(i)[0] + w},${p(i)[1] + (t[i] as number) * w} ${p(i + 1)[0] - w},${p(i + 1)[1] - (t[i + 1] as number) * w} ${p(i + 1)[0]},${p(i + 1)[1]}`;
  }
  return d;
}

/**
 * Responsive SVG line chart with a hover tooltip. Scales to its container via viewBox.
 * Pointer, touch and the arrow keys all move a crosshair along the points.
 */
export function lineChart({ series, labels, errors, yLabel, pointTitle, width: wanted, height = 240, summary }: ChartOptions): HTMLElement {
  // Drawn at roughly the size it is shown, so text stays readable on a phone instead of shrinking with the viewBox.
  const width = wanted ?? Math.max(300, Math.min(760, window.innerWidth - 80));
  const root = svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'chart',
    role: 'img',
    tabindex: 0,
    'aria-label': summary ?? series.map((s) => s.label).join(' and ') + ' chart',
    preserveAspectRatio: 'xMidYMid meet',
  });
  const n = Math.max(1, ...series.map((s) => s.values.length));
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const errMax = Math.max(1, ...(errors?.values ?? []));
  const pad = {
    ...PAD,
    // Room for the axis title (16px) plus the widest tick label.
    l: 16 + String(Math.round(max)).length * 7 + 14,
    r: errors ? 40 : 14,
  };
  const w = width - pad.l - pad.r;
  const hh = height - PAD.t - PAD.b;
  const x = (i: number): number => pad.l + (n === 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number): number => PAD.t + hh - (v / max) * hh;
  const yErr = (v: number): number => PAD.t + hh - (v / errMax) * hh;
  const text = (attrs: Record<string, string | number>, content: string): SVGTextElement => {
    const t = svg('text', attrs);
    t.textContent = content;
    return t;
  };

  for (let g = 0; g <= 4; g++) {
    const v = (max / 4) * g;
    root.append(svg('line', { x1: pad.l, x2: width - pad.r, y1: y(v), y2: y(v), class: 'grid' }));
    root.append(text({ x: pad.l - 8, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' }, String(Math.round(v))));
  }
  if (yLabel) {
    root.append(text({ transform: `translate(11 ${PAD.t + hh / 2}) rotate(-90)`, class: 'tick', 'text-anchor': 'middle' }, yLabel));
  }
  if (errors) {
    const ticks = errMax <= 4 ? Array.from({ length: errMax + 1 }, (_, i) => i) : [0, Math.round(errMax / 2), errMax];
    for (const v of ticks) root.append(text({ x: width - pad.r + 8, y: yErr(v) + 4, class: 'tick', 'text-anchor': 'start' }, String(v)));
    root.append(
      text({ transform: `translate(${width - 8} ${PAD.t + hh / 2}) rotate(90)`, class: 'tick', 'text-anchor': 'middle' }, errors.label),
    );
  }
  if (labels) {
    const stride = Math.max(1, Math.ceil(labels.length / 10));
    labels.forEach((label, i) => {
      if (i % stride === 0) root.append(text({ x: x(i), y: height - 6, class: 'tick', 'text-anchor': 'middle' }, label));
    });
  }

  const cross = svg('line', { y1: PAD.t, y2: PAD.t + hh, class: 'cross', visibility: 'hidden' });
  root.append(cross);
  const focusDots = series.map((s) => svg('circle', { r: 5, fill: s.color, class: 'focus-dot', visibility: 'hidden' }));

  for (const s of series) {
    if (s.values.length === 0) continue;
    const pts = s.values.map((v, i): [number, number] => [x(i), y(v)]);
    root.append(
      svg('path', {
        d: smoothPath(pts),
        fill: 'none',
        stroke: s.color,
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
        ...(s.dashed ? { 'stroke-dasharray': '5 5' } : {}),
      }),
    );
    if (s.values.length <= 60) for (const [cx, cy] of pts) root.append(svg('circle', { cx, cy, r: 2.5, fill: s.color }));
  }
  errors?.values.forEach((v, i) => {
    if (v <= 0) return;
    const cx = x(i);
    const cy = yErr(v);
    root.append(svg('path', { d: `M${cx - 3},${cy - 3} L${cx + 3},${cy + 3} M${cx + 3},${cy - 3} L${cx - 3},${cy + 3}`, class: 'miss' }));
  });
  root.append(...focusDots);

  const tip = h('div', { class: 'chart-tip', 'aria-live': 'polite', hidden: true });
  const box = h('div', { class: 'chart-box' }, root, tip);

  const show = (i: number): void => {
    const cx = x(i);
    cross.setAttribute('x1', String(cx));
    cross.setAttribute('x2', String(cx));
    cross.setAttribute('visibility', 'visible');
    series.forEach((s, k) => {
      const dot = focusDots[k] as SVGCircleElement;
      const v = s.values[i];
      dot.setAttribute('visibility', v === undefined ? 'hidden' : 'visible');
      if (v !== undefined) {
        dot.setAttribute('cx', String(cx));
        dot.setAttribute('cy', String(y(v)));
      }
    });
    const rows = series.flatMap((s) =>
      s.values[i] === undefined ? [] : [{ label: s.label, value: s.values[i] as number, color: s.color }],
    );
    const errVal = errors?.values[i];
    if (errors && errVal !== undefined) rows.push({ label: errors.label, value: errVal, color: 'var(--error)' });
    tip.replaceChildren(
      h('div', { class: 'tip-title' }, pointTitle ? pointTitle(i) : (labels?.[i] ?? String(i + 1))),
      ...rows.map((r) =>
        h(
          'div',
          { class: 'tip-row' },
          h('i', { style: `background:${r.color}` }),
          h('span', {}, r.label),
          h('strong', {}, String(r.value)),
        ),
      ),
    );
    tip.hidden = false;
    const frac = cx / width;
    tip.style.left = `${frac * 100}%`;
    tip.classList.toggle('flip', frac > 0.6);
  };
  const hide = (): void => {
    cross.setAttribute('visibility', 'hidden');
    focusDots.forEach((d) => d.setAttribute('visibility', 'hidden'));
    tip.hidden = true;
  };

  let current = n - 1;
  const atPointer = (e: PointerEvent): void => {
    const rect = root.getBoundingClientRect();
    if (rect.width === 0) return;
    current = nearestIndex(((e.clientX - rect.left) / rect.width) * width, n, pad.l, w);
    show(current);
  };
  root.addEventListener('pointermove', atPointer);
  root.addEventListener('pointerdown', atPointer);
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hide();
  });
  root.addEventListener('focus', () => show(current));
  root.addEventListener('blur', hide);
  root.addEventListener('keydown', (e) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
    if (e.key === 'Home') current = 0;
    else if (e.key === 'End') current = n - 1;
    else if (step[e.key] !== undefined) current = Math.max(0, Math.min(n - 1, current + (step[e.key] as number)));
    else return;
    e.preventDefault();
    show(current);
  });
  return box;
}
