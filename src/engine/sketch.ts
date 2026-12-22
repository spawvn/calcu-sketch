/**
 * The art kit: everything in the world is drawn with these few tricks.
 *  - seeded, wobbly, double-stroked outlines (nothing is a perfect line)
 *  - marker zigzag fills that run a little outside the lines
 *  - every prop described once and rendered two ways: grey pencil, or ink and colour
 *
 * Shapes come out as SVG path strings, so the canvas (through Path2D) and the menus (inline SVG) share them.
 * Ported from the style frame in docs/art/style-frame.gen.mjs.
 */
import type { Rng } from '../core/rng';

export type Pt = [number, number];

export const C = {
  desk: '#2f4b57',
  deskDark: '#1f333c',
  paper: '#fbf5e6',
  white: '#fffdf6',
  ink: '#221d2b',
  pencil: '#85817b',
  greyWash: '#d3d0cc',
  green: '#6fc24c',
  greenDark: '#3d9a4b',
  sky: '#8fd0f4',
  blue: '#3f8fe0',
  blueDark: '#2a62b8',
  yellow: '#ffc93c',
  orange: '#ff9f1c',
  red: '#ef4d5a',
  pink: '#ff7fb0',
  brick: '#dc6b43',
  roof: '#e2504c',
  violet: '#8f5be8',
  violetDark: '#5b3aa8',
  coral: '#ff6a3d',
  sand: '#fff1c4',
  wood: '#a9744f',
  cheese: '#ffd75e',
  mud: '#4a3b35',
} as const;

const f = (n: number): string => String(Math.round(n * 10) / 10);
export const dist = (a: Pt, b: Pt): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Points along a polyline, no further apart than `step`. */
export function resample(pts: readonly Pt[], step: number): Pt[] {
  const first = pts[0];
  if (!first) return [];
  const out: Pt[] = [first];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    const n = Math.max(1, Math.round(dist(a, b) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** Catmull-Rom spline through the points, as SVG cubic beziers. */
export function smoothPath(pts: readonly Pt[], closed = false): string {
  const n = pts.length;
  if (n < 2) return '';
  const at = (i: number): Pt => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]) as Pt;
  const p = at(0);
  let d = `M${f(p[0])} ${f(p[1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(
      p2[1] - (p3[1] - p1[1]) / 6,
    )} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

export const polyPath = (pts: readonly Pt[], closed = true): string =>
  pts.length ? `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}${closed ? 'Z' : ''}` : '';

export function ellipsePts(cx: number, cy: number, rx: number, ry: number, n = 18): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]);
  }
  return pts;
}

/** A rounded rectangle as a ring of points (for smoothPath or hachure). */
export function rrectPts(x: number, y: number, w: number, h: number, r: number, step = 28): Pt[] {
  const rad = Math.min(r, w / 2, h / 2);
  const pts: Pt[] = [];
  const arc = (cx: number, cy: number, a0: number) => {
    for (let k = 0; k <= 3; k++) {
      const a = a0 + ((k / 3) * Math.PI) / 2;
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
  };
  arc(x + w - rad, y + rad, -Math.PI / 2);
  arc(x + w - rad, y + h - rad, 0);
  arc(x + rad, y + h - rad, Math.PI / 2);
  arc(x + rad, y + rad, Math.PI);
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i] as Pt;
    const b = pts[(i + 1) % pts.length] as Pt;
    out.push(a);
    const n = Math.floor(dist(a, b) / step);
    for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

export const rectPts = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

export const movePts = (pts: readonly Pt[], dx: number, dy: number, s = 1): Pt[] =>
  pts.map(([x, y]) => [dx + x * s, dy + y * s]);

export interface HachureOptions {
  angle?: number;
  gap?: number;
  jit?: number;
  inset?: number;
}

/** A pencil with a seed: every wobble it draws can be drawn again exactly. */
export class Sketcher {
  constructor(public rng: Rng) {}

  rnd(a: number, b?: number): number {
    return b === undefined ? this.rng.next() * a : a + this.rng.next() * (b - a);
  }

  rs(amp: number): number {
    return (this.rng.next() * 2 - 1) * amp;
  }

  jitter(pts: readonly Pt[], amp: number): Pt[] {
    return pts.map((p) => [p[0] + this.rs(amp), p[1] + this.rs(amp)]);
  }

  /** A blob: a circle whose radius breathes with a few harmonics. */
  blob(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    n = 26,
    harm: readonly (readonly [number, number])[] = [
      [2, 0.07],
      [3, 0.06],
      [5, 0.04],
    ],
  ): Pt[] {
    const ph = harm.map(() => this.rnd(Math.PI * 2));
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      let k = 1;
      harm.forEach(([h, a], j) => {
        k += a * Math.sin(h * t + (ph[j] as number));
      });
      pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
    }
    return pts;
  }

  /** One straight edge, drawn like a person would: slightly long or short, slightly bent. */
  seg(a: Pt, b: Pt, amp = 1.5, over = 3): string {
    const d = dist(a, b) || 1;
    const ux = (b[0] - a[0]) / d;
    const uy = (b[1] - a[1]) / d;
    const o1 = this.rnd(-over * 0.3, over);
    const o2 = this.rnd(-over * 0.3, over);
    const A: Pt = [a[0] - ux * o1, a[1] - uy * o1];
    const B: Pt = [b[0] + ux * o2, b[1] + uy * o2];
    const step = Math.max(14, Math.min(34, d / 5));
    return smoothPath(this.jitter(resample([A, B], step), Math.min(amp, d * 0.05 + 0.4)));
  }

  /** Polygon or polyline with real corners: each edge is its own stroke, so corners cross a little. */
  poly(
    pts: readonly Pt[],
    o: { closed?: boolean; amp?: number; over?: number; passes?: number } = {},
  ): string {
    const { closed = true, amp = 1.5, over = 3, passes = 2 } = o;
    let out = '';
    for (let p = 0; p < passes; p++) {
      const segs = closed ? pts.length : pts.length - 1;
      for (let i = 0; i < segs; i++)
        out += this.seg(pts[i] as Pt, pts[(i + 1) % pts.length] as Pt, amp, over);
    }
    return out;
  }

  /** Smooth closed shape (circle, blob, rounded card), drawn twice with different wobble. */
  curve(pts: readonly Pt[], o: { amp?: number; passes?: number } = {}): string {
    const { amp = 1.3, passes = 2 } = o;
    let out = '';
    for (let p = 0; p < passes; p++) out += smoothPath(this.jitter(pts, amp), true);
    return out;
  }

  /** Smooth open line through a few guide points. */
  smooth(pts: readonly Pt[], o: { amp?: number; passes?: number; step?: number } = {}): string {
    const { amp = 1.2, passes = 2, step = 26 } = o;
    let out = '';
    for (let p = 0; p < passes; p++) out += smoothPath(this.jitter(resample(pts, step), amp));
    return out;
  }

  /**
   * Marker colouring-in: one continuous zigzag across the shape (even-odd, so rings can be holes).
   * Endpoints are jittered so the colour sometimes stops short of, or pokes past, the outline.
   */
  hachure(rings: readonly (readonly Pt[])[], o: HachureOptions = {}): string {
    const { angle = -35, gap = 12, jit = 3, inset = 0 } = o;
    const a = (angle * Math.PI) / 180;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rot = ([x, y]: Pt): Pt => [x * ca + y * sa, -x * sa + y * ca];
    const unrot = ([x, y]: Pt): Pt => [x * ca - y * sa, x * sa + y * ca];
    const rr = rings.map((r) => r.map(rot));
    let ymin = Number.POSITIVE_INFINITY;
    let ymax = Number.NEGATIVE_INFINITY;
    for (const r of rr) {
      for (const p of r) {
        ymin = Math.min(ymin, p[1]);
        ymax = Math.max(ymax, p[1]);
      }
    }
    const strokes: Pt[][] = [];
    let cur: Pt[] = [];
    let k = 0;
    for (let y = ymin + gap * 0.5; y < ymax; y += gap * this.rnd(0.86, 1.14)) {
      const xs: number[] = [];
      for (const r of rr) {
        for (let i = 0; i < r.length; i++) {
          const p = r[i] as Pt;
          const q = r[(i + 1) % r.length] as Pt;
          if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) {
            xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
          }
        }
      }
      xs.sort((m, n) => m - n);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x1 = (xs[i] as number) + inset + this.rs(jit);
        const x2 = (xs[i + 1] as number) - inset + this.rs(jit);
        if (x2 - x1 < 2) continue;
        const seg: Pt[] =
          k % 2 === 0
            ? [
                [x1, y + this.rs(1)],
                [x2, y + this.rs(1)],
              ]
            : [
                [x2, y + this.rs(1)],
                [x1, y + this.rs(1)],
              ];
        if (xs.length === 2 && cur.length) cur.push(...seg);
        else {
          if (cur.length) strokes.push(cur);
          cur = [...seg];
        }
      }
      k++;
    }
    if (cur.length) strokes.push(cur);
    return strokes.map((s) => polyPath(s.map(unrot), false)).join('');
  }
}

// ---------- props: one description, two renderings ----------

export interface Solid {
  d: string;
  fill: string;
  op?: number;
  evenodd?: boolean;
}

export interface Stroke {
  d: string;
  color: string;
  w: number;
  op?: number;
}

/**
 * A thing in a scene. `paper` hides what is behind it; `solid` and `fills` are colour (only drawn when the
 * colour is back); `shade` is faint pencil shading (only drawn while the colour is gone); `strokes` are
 * coloured lines (pencil-grey while the colour is gone); `lines` and `thin` are the outlines.
 */
export interface Prop {
  paper: string[];
  solid: Solid[];
  fills: Stroke[];
  shade: string[];
  strokes: Stroke[];
  lines: string[];
  thin: string[];
}

export const newProp = (): Prop => ({
  paper: [],
  solid: [],
  fills: [],
  shade: [],
  strokes: [],
  lines: [],
  thin: [],
});

export type RenderMode = 'grey' | 'colour';

const paths = new WeakMap<object, Map<string, Path2D>>();
const pathOf = (owner: object, d: string): Path2D => {
  let m = paths.get(owner);
  if (!m) {
    m = new Map();
    paths.set(owner, m);
  }
  let p = m.get(d);
  if (!p) {
    p = new Path2D(d);
    m.set(d, p);
  }
  return p;
};

export function strokeD(
  ctx: CanvasRenderingContext2D,
  d: string | Path2D,
  color: string,
  w: number,
  op = 1,
): void {
  ctx.globalAlpha = op;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(typeof d === 'string' ? new Path2D(d) : d);
  ctx.globalAlpha = 1;
}

export function fillD(
  ctx: CanvasRenderingContext2D,
  d: string | Path2D,
  color: string,
  op = 1,
  evenodd = false,
): void {
  ctx.globalAlpha = op;
  ctx.fillStyle = color;
  ctx.fill(typeof d === 'string' ? new Path2D(d) : d, evenodd ? 'evenodd' : 'nonzero');
  ctx.globalAlpha = 1;
}

/** Draws props back to front. Path2D objects are cached per prop, so drawing again is cheap. */
export function drawProps(ctx: CanvasRenderingContext2D, props: readonly Prop[], mode: RenderMode): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of props) {
    for (const d of p.paper) fillD(ctx, pathOf(p, d), C.paper);
    if (mode === 'colour') {
      for (const m of p.solid) fillD(ctx, pathOf(p, m.d), m.fill, m.op ?? 1, m.evenodd);
      for (const m of p.fills) strokeD(ctx, pathOf(p, m.d), m.color, m.w, m.op ?? 0.85);
      for (const m of p.strokes) strokeD(ctx, pathOf(p, m.d), m.color, m.w, m.op ?? 1);
      for (const d of p.lines) strokeD(ctx, pathOf(p, d), C.ink, 3);
      for (const d of p.thin) strokeD(ctx, pathOf(p, d), C.ink, 1.8);
    } else {
      for (const d of p.shade) strokeD(ctx, pathOf(p, d), C.pencil, 1.3, 0.38);
      for (const m of p.strokes) strokeD(ctx, pathOf(p, m.d), C.pencil, 1.6, 0.85);
      for (const d of p.lines) strokeD(ctx, pathOf(p, d), C.pencil, 2.2, 0.85);
      for (const d of p.thin) strokeD(ctx, pathOf(p, d), C.pencil, 1.5, 0.85);
    }
  }
  ctx.restore();
}

/** The same props as SVG markup, for menus and for the icon script. */
export function propsToSvg(props: readonly Prop[], mode: RenderMode): string {
  const line = (d: string, color: string, w: number, op = 1) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${
      op < 1 ? ` opacity="${op}"` : ''
    }/>`;
  let s = '';
  for (const p of props) {
    for (const d of p.paper) s += `<path d="${d}" fill="${C.paper}"/>`;
    if (mode === 'colour') {
      for (const m of p.solid) {
        s += `<path d="${m.d}" fill="${m.fill}"${m.op ? ` opacity="${m.op}"` : ''}${m.evenodd ? ' fill-rule="evenodd"' : ''}/>`;
      }
      for (const m of p.fills) s += line(m.d, m.color, m.w, m.op ?? 0.85);
      for (const m of p.strokes) s += line(m.d, m.color, m.w, m.op ?? 1);
      for (const d of p.lines) s += line(d, C.ink, 3);
      for (const d of p.thin) s += line(d, C.ink, 1.8);
    } else {
      for (const d of p.shade) s += line(d, C.pencil, 1.3, 0.38);
      for (const m of p.strokes) s += line(m.d, C.pencil, 1.6, 0.85);
      for (const d of p.lines) s += line(d, C.pencil, 2.2, 0.85);
      for (const d of p.thin) s += line(d, C.pencil, 1.5, 0.85);
    }
  }
  return s;
}
