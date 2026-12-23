/**
 * Turns stored marks into paint.
 * A drawing has two layers: marker colour underneath, ink lines on top, so colouring never hides an outline.
 * The eraser rubs both. Googly eyes sit on top of everything and are drawn fresh every frame, because they move.
 */
import { getStroke } from 'perfect-freehand';
import { applyGrain, ctx2d, makeCanvas } from '../engine/paper';
import { C } from '../engine/sketch';
import { type Box, bounds, type EyeMark, type Mark, PALETTE, type StrokeMark, type Tool } from './model';

type Ctx = CanvasRenderingContext2D;

/** How see-through marker colour is when it lands on the page. */
export const MARKER_ALPHA = 0.93;

const STYLE: Record<Tool, { thinning: number; smoothing: number; streamline: number }> = {
  pen: { thinning: 0.62, smoothing: 0.55, streamline: 0.42 },
  marker: { thinning: 0.14, smoothing: 0.6, streamline: 0.5 },
  eraser: { thinning: 0, smoothing: 0.5, streamline: 0.3 },
};

/** The shimmer of a living line: which of the frames, and how far points may stray (in the drawing's own units). */
export interface Wobble {
  frame: number;
  amp: number;
}

/** A small, repeatable number in -1..1 for a stroke, a frame and a channel. */
function phase(strokeIndex: number, frame: number, channel: number): number {
  let h = (strokeIndex + 1) * 374761393 + (frame + 1) * 668265263 + (channel + 1) * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * Math.PI * 2;
}

/**
 * The outline of a stroke as a polygon.
 * `upTo` draws only the first part of the stroke (a number of points, fractions allowed), which is how
 * a drawing redraws itself.
 */
export function outline(
  mark: StrokeMark,
  strokeIndex = 0,
  wobble: Wobble | null = null,
  upTo = Number.POSITIVE_INFINITY,
): number[][] {
  const total = Math.floor(mark.p.length / 3);
  const whole = Math.min(total, Math.floor(upTo));
  const pts: number[][] = [];
  const amp = wobble ? wobble.amp : 0;
  const a1 = wobble ? phase(strokeIndex, wobble.frame, 0) : 0;
  const a2 = wobble ? phase(strokeIndex, wobble.frame, 1) : 0;
  const a3 = wobble ? phase(strokeIndex, wobble.frame, 2) : 0;
  const push = (x: number, y: number, pr: number, i: number) => {
    if (amp > 0) {
      // slow drift along the stroke plus a little shake: the line moves as a whole, it does not crumble
      x += amp * (0.65 * Math.sin(i * 0.19 + a1) + 0.35 * Math.sin(i * 0.61 + a3));
      y += amp * (0.65 * Math.sin(i * 0.23 + a2) + 0.35 * Math.sin(i * 0.53 + a1));
    }
    pts.push([x, y, pr]);
  };
  for (let i = 0; i < whole; i++)
    push(mark.p[i * 3] as number, mark.p[i * 3 + 1] as number, mark.p[i * 3 + 2] as number, i);
  if (whole < total && whole > 0) {
    // the tip of a line that is still being drawn: partway to the next point
    const f = upTo - whole;
    if (f > 0.01) {
      const j = whole * 3;
      const k = j - 3;
      push(
        (mark.p[k] as number) + ((mark.p[j] as number) - (mark.p[k] as number)) * f,
        (mark.p[k + 1] as number) + ((mark.p[j + 1] as number) - (mark.p[k + 1] as number)) * f,
        mark.p[j + 2] as number,
        whole,
      );
    }
  }
  if (pts.length === 0) return [];
  const st = STYLE[mark.tool];
  return getStroke(pts, {
    size: mark.w,
    thinning: st.thinning,
    smoothing: st.smoothing,
    streamline: st.streamline,
    simulatePressure: false,
    last: true,
  });
}

/** Adds a closed, smoothed polygon to a path. */
export function tracePolygon(path: Path2D | Ctx, pts: number[][]): void {
  const n = pts.length;
  if (n < 3) return;
  const a = pts[0] as number[];
  const b = pts[1] as number[];
  path.moveTo(((a[0] as number) + (b[0] as number)) / 2, ((a[1] as number) + (b[1] as number)) / 2);
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n] as number[];
    const q = pts[(i + 1) % n] as number[];
    path.quadraticCurveTo(
      p[0] as number,
      p[1] as number,
      ((p[0] as number) + (q[0] as number)) / 2,
      ((p[1] as number) + (q[1] as number)) / 2,
    );
  }
  path.closePath();
}

/** Paints one stroke into the two layers. Both contexts must already be scaled to the drawing's units. */
export function paintStroke(
  mark: StrokeMark,
  ink: Ctx,
  marker: Ctx,
  strokeIndex = 0,
  wobble: Wobble | null = null,
  upTo = Number.POSITIVE_INFINITY,
): void {
  const pts = outline(mark, strokeIndex, wobble, upTo);
  if (pts.length < 3) return;
  if (mark.tool === 'eraser') {
    for (const ctx of [ink, marker]) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      tracePolygon(ctx, pts);
      ctx.fill();
      ctx.restore();
    }
    return;
  }
  const ctx = mark.tool === 'marker' ? marker : ink;
  ctx.fillStyle = PALETTE[mark.c] ?? PALETTE[0];
  ctx.beginPath();
  tracePolygon(ctx, pts);
  ctx.fill();
}

/** Paints every stroke of a list, in order. Eyes and "clear" marks are skipped: pass visible marks. */
export function paintMarks(
  marks: readonly Mark[],
  ink: Ctx,
  marker: Ctx,
  wobble: Wobble | null = null,
): void {
  let i = 0;
  for (const m of marks) {
    if (m.k === 's') paintStroke(m, ink, marker, i, wobble);
    i++;
  }
}

/** How far along its strokes a drawing is while it redraws itself: `progress` runs from 0 to 1. */
export function paintPartial(
  marks: readonly Mark[],
  ink: Ctx,
  marker: Ctx,
  progress: number,
): { eyes: number } {
  // every stroke takes time in proportion to its length; an eye pops in like a short stroke
  const lengths = marks.map((m) => (m.k === 's' ? 6 + Math.floor(m.p.length / 3) : m.k === 'e' ? 10 : 0));
  const total = lengths.reduce((a, b) => a + b, 0);
  let budget = progress >= 1 ? Number.POSITIVE_INFINITY : progress * total;
  let eyes = 0;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i] as Mark;
    const len = lengths[i] as number;
    if (budget <= 0) break;
    if (m.k === 's')
      paintStroke(
        m,
        ink,
        marker,
        i,
        null,
        budget >= len ? Number.POSITIVE_INFINITY : Math.max(1, budget - 6),
      );
    else if (m.k === 'e' && budget >= len) eyes++;
    budget -= len;
  }
  return { eyes };
}

// ---------- eyes ----------

export interface EyeLook {
  /** Where the pupil sits, each from -1 to 1. */
  dx: number;
  dy: number;
  /** 0 open, 1 shut. */
  blink: number;
}

export const EYE_REST: EyeLook = { dx: 0, dy: 0.15, blink: 0 };

/** One googly eye. Drawn in the drawing's units. */
export function drawEye(ctx: Ctx, e: EyeMark, look: EyeLook = EYE_REST): void {
  const lw = Math.max(2.2, e.r * 0.15);
  const open = 1 - 0.92 * look.blink;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(1, open);
  ctx.fillStyle = C.white;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(0, 0, e.r, 0, Math.PI * 2);
  ctx.fill();
  if (look.blink < 0.7) {
    const pr = e.r * 0.48;
    const reach = e.r - pr - lw * 0.4;
    const m = Math.hypot(look.dx, look.dy);
    const k = m > 1 ? 1 / m : 1;
    ctx.save();
    ctx.clip();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(look.dx * k * reach, look.dy * k * reach, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.arc(look.dx * k * reach - pr * 0.3, look.dy * k * reach - pr * 0.35, pr * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, e.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export const eyesOf = (marks: readonly Mark[]): EyeMark[] => marks.filter((m): m is EyeMark => m.k === 'e');

// ---------- cached frames ----------

export interface Frames {
  /** The same drawing, each with its lines shifted a hair. Cycling them makes the lines shimmer. */
  canvases: HTMLCanvasElement[];
  /** The part of the drawing's own space the canvases cover. */
  box: Box;
  /** Pixels per drawing unit. */
  scale: number;
}

/** Renders a drawing (without its eyes) to small canvases at the size it will be shown. */
export function buildFrames(marks: readonly Mark[], pxPerUnit: number, count = 3, amp = 0): Frames | null {
  const b = bounds({ marks: marks as Mark[] });
  if (!b) return null;
  const pad = 4 + amp * 2;
  const box: Box = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
  // never build a canvas larger than a page-sized layer, however big the request
  const scale = Math.min(pxPerUnit, 2400 / Math.max(box.w, box.h));
  const w = Math.max(2, Math.ceil(box.w * scale));
  const h = Math.max(2, Math.ceil(box.h * scale));
  const ink = makeCanvas(w, h);
  const marker = makeCanvas(w, h);
  const ictx = ctx2d(ink);
  const mctx = ctx2d(marker);
  const canvases: HTMLCanvasElement[] = [];
  for (let f = 0; f < count; f++) {
    for (const c of [ictx, mctx]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      c.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
    }
    paintMarks(marks, ictx, mctx, count > 1 && amp > 0 ? { frame: f, amp } : null);
    const out = makeCanvas(w, h);
    const octx = ctx2d(out);
    octx.globalAlpha = MARKER_ALPHA;
    octx.drawImage(marker, 0, 0);
    octx.globalAlpha = 1;
    octx.drawImage(ink, 0, 0);
    applyGrain(octx, 0.22);
    canvases.push(out);
  }
  ink.width = 1;
  marker.width = 1;
  return { canvases, box, scale };
}

/** A whole drawing as one picture on paper, for thumbnails and for saving to Photos or Files. */
export function renderPicture(
  marks: readonly Mark[],
  width: number,
  height: number,
  paper = true,
): HTMLCanvasElement {
  const out = makeCanvas(width, height);
  const ctx = ctx2d(out, paper);
  if (paper) {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, width, height);
  }
  const b = bounds({ marks: marks as Mark[] });
  if (!b) return out;
  const margin = Math.min(width, height) * 0.08;
  const scale = Math.min((width - margin * 2) / b.w, (height - margin * 2) / b.h, 4);
  const f = buildFrames(marks, scale, 1, 0);
  if (f) {
    const ox = (width - b.w * scale) / 2 - (b.x - f.box.x) * scale;
    const oy = (height - b.h * scale) / 2 - (b.y - f.box.y) * scale;
    ctx.drawImage(f.canvases[0] as HTMLCanvasElement, ox, oy, f.box.w * scale, f.box.h * scale);
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      (width - b.w * scale) / 2 - b.x * scale,
      (height - b.h * scale) / 2 - b.y * scale,
    );
    for (const e of eyesOf(marks)) drawEye(ctx, e);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  return out;
}
