/**
 * What the pictures of the skills are drawn with (docs/GROUPS.md §3): the state of a picture on the page, a
 * place for a typed number (a slot), numbers and fractions as the workbooks write them. A painter is a pure
 * function of a model and this state; it keeps nothing.
 */
import type { Rect } from '../../core/layout';
import { fmt, readFrac } from '../../core/skills/num';
import type { Say } from '../../core/skills/types';
import { FONT_NUM, FONT_TALK, roundRectPath } from '../../engine/paper';
import { C } from '../../engine/sketch';

export interface ModelState {
  /** The numbers typed so far, by slot. */
  values: Readonly<Record<string, number>>;
  /** The slot of the step in hand: it is marked, so the player sees where the number will go. */
  active: string | null;
  /** Every slot a step of the exercise fills. A part of the picture that could be a slot, but is not asked, is written from the start. */
  asked: ReadonlySet<string>;
  /** Seconds since the picture was put down: what breathes, breathes by this. */
  time: number;
  /** The slot whose number is landing, and how far it has landed (0 to 1). */
  pop: { slot: string; k: number } | null;
  /** A line of src/i18n as text, in the language of the game. */
  words: (say: Say) => string;
}

export type Painter<M> = (ctx: CanvasRenderingContext2D, model: M, area: Rect, state: ModelState) => void;

export const INK = C.ink;
export const FAINT = 'rgba(34, 29, 43, 0.35)';
/** The colour of the place where the number in hand goes. */
export const ASK = '#ff9f1c';
export const ASK_FILL = '#fff3cf';

export interface TextOptions {
  size?: number;
  color?: string;
  weight?: number;
  align?: CanvasTextAlign;
  font?: string;
  alpha?: number;
}

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  o: TextOptions = {},
): void {
  const { size = 30, color = INK, weight = 600, align = 'center', font = FONT_NUM, alpha = 1 } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
}

export function widthOf(
  ctx: CanvasRenderingContext2D,
  s: string,
  size: number,
  weight = 600,
  font = FONT_NUM,
): number {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
}

/** A number with its unit: the euro sign goes in front, anything else behind. */
export function withUnit(n: number, places: number, unit: string): string {
  const s = fmt(n, places);
  if (!unit) return s;
  return unit === '€' ? `€ ${s}` : unit === '%' ? `${s}%` : `${s} ${unit}`;
}

/** Breaks a line of talk into lines no wider than `max`. */
export function wrap(
  ctx: CanvasRenderingContext2D,
  s: string,
  max: number,
  size: number,
  font = FONT_TALK,
): string[] {
  ctx.save();
  ctx.font = `400 ${size}px ${font}`;
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

export interface SlotOptions {
  /** Digits behind the comma the number is written with. */
  places?: number;
  unit?: string;
  /** The size of the number. The empty box is sized to it. */
  size?: number;
  /** The least width of the empty box. */
  minW?: number;
  color?: string;
  /** How the number is written when it is not a plain number (a digit of a sum, a negative shortage). */
  format?: (n: number) => string;
}

/**
 * A place for a typed number, centred on (x, y). Filled: the number, popping in when it has just landed.
 * Empty: a dashed box; the box of the step in hand is orange and breathes. Returns the width it took.
 */
export function slot(
  ctx: CanvasRenderingContext2D,
  state: ModelState,
  name: string,
  x: number,
  y: number,
  o: SlotOptions = {},
): number {
  const { places = 0, unit = '', size = 30, color = INK } = o;
  const value = state.values[name];
  if (value !== undefined) {
    const s = o.format ? o.format(value) : withUnit(value, places, unit);
    const k = state.pop?.slot === name ? state.pop.k : 1;
    // lands a little too big, then settles
    const grow = k < 1 ? 0.6 + 0.4 * k + 0.25 * Math.sin(k * Math.PI) : 1;
    text(ctx, s, x, y, { size: size * grow, color, weight: 700 });
    return widthOf(ctx, s, size, 700);
  }
  const active = state.active === name;
  const w = Math.max(o.minW ?? size * 1.5, size * 1.5);
  const h = size * 1.35;
  const breathe = active ? 1 + 0.045 * Math.sin(state.time * 4.2) : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(breathe, breathe);
  roundRectPath(ctx, -w / 2, -h / 2, w, h, Math.min(12, h / 3));
  ctx.fillStyle = active ? ASK_FILL : 'rgba(255, 253, 246, 0.9)';
  ctx.fill();
  ctx.lineWidth = active ? 3.5 : 2.2;
  ctx.strokeStyle = active ? ASK : FAINT;
  ctx.setLineDash(active ? [] : [7, 6]);
  ctx.stroke();
  ctx.restore();
  if (active) text(ctx, '?', x, y + 1, { size: size * 0.82, color: ASK, weight: 700 });
  if (unit && unit !== '€' && unit !== '%') {
    text(ctx, unit, x + w / 2 + 8, y, { size: size * 0.7, color: FAINT, align: 'left' });
  } else if (unit === '%') {
    text(ctx, '%', x + w / 2 + 6, y, { size: size * 0.8, color: FAINT, align: 'left' });
  } else if (unit === '€') {
    text(ctx, '€', x - w / 2 - 6, y, { size: size * 0.8, color: FAINT, align: 'right' });
  }
  return w;
}

/** One part of a fraction on the page: a number that is given, or the name of a slot. */
export type Part = number | { slot: string } | null;

/**
 * A fraction with its bar, centred on (x, y): the whole in front at full height, top over bottom. A part is
 * a number, a slot, or nothing. Returns its width.
 */
export function fraction(
  ctx: CanvasRenderingContext2D,
  state: ModelState,
  x: number,
  y: number,
  f: { w?: Part; n: Part; d: Part },
  size = 30,
  color: string = INK,
): number {
  const part = (p: Part, px: number, py: number, s: number): number => {
    if (p === null) return 0;
    if (typeof p === 'number') {
      text(ctx, fmt(p), px, py, { size: s, color, weight: 700 });
      return widthOf(ctx, fmt(p), s, 700);
    }
    return slot(ctx, state, p.slot, px, py, { size: s * 0.92, color });
  };
  const measure = (p: Part, s: number): number =>
    p === null
      ? 0
      : typeof p === 'number'
        ? widthOf(ctx, fmt(p), s, 700)
        : state.values[p.slot] !== undefined
          ? widthOf(ctx, fmt(state.values[p.slot] as number), s, 700)
          : s * 1.5;
  const small = size * 0.9;
  const barW = Math.max(measure(f.n, small), measure(f.d, small), size * 0.8) + 10;
  const wholeW = f.w === undefined || f.w === null ? 0 : measure(f.w, size * 1.15) + 8;
  const total = wholeW + barW;
  const left = x - total / 2;
  if (wholeW > 0) part(f.w as Part, left + (wholeW - 8) / 2, y, size * 1.15);
  const cx = left + wholeW + barW / 2;
  const gap = small * 0.78;
  part(f.n, cx, y - gap, small);
  part(f.d, cx, y + gap, small);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, size / 11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - barW / 2, y);
  ctx.lineTo(cx + barW / 2, y);
  ctx.stroke();
  ctx.restore();
  return total;
}

/**
 * A token of a sum on the page: a number or sign as it is, a fraction token (`f:3/4`, `f:2&1/4`) with its
 * bar. Returns the width it took. For labels on number lines and in tables.
 */
export function token(
  ctx: CanvasRenderingContext2D,
  state: ModelState,
  tk: string,
  x: number,
  y: number,
  size = 28,
  color: string = INK,
): number {
  const f = readFrac(tk);
  if (!f) {
    text(ctx, tk, x, y, { size, color, weight: 700 });
    return widthOf(ctx, tk, size, 700);
  }
  const num = (s: string | null): Part => (s === null || s === '_' || s === '?' ? null : Number(s));
  return fraction(
    ctx,
    state,
    x,
    y,
    { w: f.whole === null ? undefined : num(f.whole), n: num(f.n), d: num(f.d) },
    size * 0.8,
    color,
  );
}

/** A hand-drawn line: straight enough to measure by, not straight enough to look printed. */
export function line(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  o: { width?: number; color?: string; dash?: number[] } = {},
): void {
  ctx.save();
  ctx.strokeStyle = o.color ?? INK;
  ctx.lineWidth = o.width ?? 3;
  ctx.lineCap = 'round';
  ctx.setLineDash(o.dash ?? []);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/** A brace over (or under) a run: two small hooks and a line, the way a child marks "this much". */
export function brace(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  up: boolean,
  color: string = INK,
): void {
  const h = up ? -12 : 12;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1 + 2, y);
  ctx.quadraticCurveTo(x1 + 2, y + h, x1 + 14, y + h);
  ctx.lineTo(x2 - 14, y + h);
  ctx.quadraticCurveTo(x2 - 2, y + h, x2 - 2, y);
  ctx.stroke();
  ctx.restore();
}

/** How wide a label of mixed text and fractions ("+ 2/5", "1 1/2") comes out. */
function richParts(text: string): { frac: [number, number] | null; text: string }[] {
  return text.split(' ').map((part) => {
    const m = /^(\d+)\/(\d+)$/.exec(part);
    return m ? { frac: [Number(m[1]), Number(m[2])], text: part } : { frac: null, text: part };
  });
}

export function richWidth(ctx: CanvasRenderingContext2D, label: string, size: number): number {
  let w = 0;
  for (const part of richParts(label)) {
    if (part.frac)
      w +=
        Math.max(
          widthOf(ctx, String(part.frac[0]), size * 0.72, 700),
          widthOf(ctx, String(part.frac[1]), size * 0.72, 700),
          size * 0.64,
        ) + 8;
    else w += widthOf(ctx, part.text, size, 700);
    w += size * 0.28;
  }
  return Math.max(0, w - size * 0.28);
}

/**
 * A label over a jump or beside a line, centred on (x, y): plain text, with every `a/b` in it written as a
 * fraction with its bar.
 */
export function rich(
  ctx: CanvasRenderingContext2D,
  state: ModelState,
  label: string,
  x: number,
  y: number,
  size = 24,
  color: string = INK,
): void {
  const parts = richParts(label);
  let at = x - richWidth(ctx, label, size) / 2;
  for (const part of parts) {
    if (part.frac) {
      const w =
        Math.max(
          widthOf(ctx, String(part.frac[0]), size * 0.72, 700),
          widthOf(ctx, String(part.frac[1]), size * 0.72, 700),
          size * 0.64,
        ) + 8;
      fraction(ctx, state, at + w / 2, y, { n: part.frac[0], d: part.frac[1] }, size * 0.8, color);
      at += w;
    } else {
      const w = widthOf(ctx, part.text, size, 700);
      text(ctx, part.text, at + w / 2, y, { size, color, weight: 700 });
      at += w;
    }
    at += size * 0.28;
  }
}

/**
 * An arc from one point of a line to another with an arrowhead where it lands; returns its top. `round`: half
 * an oval, which goes straight up and comes straight down, so that a smaller arc fits under its shoulder.
 */
export function arc(
  ctx: CanvasRenderingContext2D,
  xa: number,
  xb: number,
  y: number,
  h: number,
  o: { color?: string; width?: number; down?: boolean; round?: boolean } = {},
): { x: number; y: number } {
  const dir = o.down ? 1 : -1;
  const mx = (xa + xb) / 2;
  const cy = y + dir * 2 * h;
  ctx.save();
  ctx.strokeStyle = o.color ?? INK;
  ctx.fillStyle = o.color ?? INK;
  ctx.lineWidth = o.width ?? 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (o.round) ctx.ellipse(mx, y, Math.abs(xb - xa) / 2, h, 0, Math.PI, 0, Boolean(o.down));
  else {
    ctx.moveTo(xa, y);
    ctx.quadraticCurveTo(mx, cy, xb, y);
  }
  ctx.stroke();
  // the head, along the way the arc comes in
  const ang = o.round ? (dir * -Math.PI) / 2 : Math.atan2(y - cy, xb - mx);
  const s = 10;
  ctx.beginPath();
  ctx.moveTo(xb, y);
  ctx.lineTo(xb - s * Math.cos(ang - 0.42), y - s * Math.sin(ang - 0.42));
  ctx.lineTo(xb - s * Math.cos(ang + 0.42), y - s * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return { x: mx, y: y + dir * h };
}
