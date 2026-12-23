/**
 * What a drawing is: an ordered list of marks (strokes, googly eyes, "clear"), kept as lines, never as pixels.
 * That is what lets the game redraw a drawing stroke by stroke, make its lines shimmer, and undo anything.
 * Pure data and pure functions: no canvas in here.
 */

/** The sixteen colours of the kit. A stroke stores the index, so the palette can be tuned without touching drawings. */
export const PALETTE = [
  '#221d2b', // ink
  '#8a8791', // grey
  '#8b5a3c', // brown
  '#ef4d5a', // red
  '#ff9f1c', // orange
  '#ffc93c', // yellow
  '#a6d84a', // light green
  '#3d9a4b', // green
  '#2cb5a5', // turquoise
  '#6ec6f2', // light blue
  '#3f6fe0', // blue
  '#8f5be8', // purple
  '#ff7fb0', // pink
  '#d946b0', // magenta
  '#f7c59f', // peach
  '#fffdf6', // white
] as const;

export type Tool = 'pen' | 'marker' | 'eraser';
export type SizeIndex = 0 | 1 | 2;

/** Line widths in page units, three per tool. */
export const TOOL_SIZES: Record<Tool, readonly [number, number, number]> = {
  pen: [5, 9, 15],
  marker: [22, 36, 54],
  eraser: [24, 40, 64],
};

/** The parts of a puppet that swing from a joint. A stroke without one belongs to the body. */
export const LIMBS = ['legL', 'legR', 'armL', 'armR'] as const;
export type Limb = (typeof LIMBS)[number];

export interface StrokeMark {
  k: 's';
  tool: Tool;
  /** Set when the stroke was drawn as an arm or a leg in the puppet workshop (src/draw/puppet.ts). */
  limb?: Limb;
  /** Index into PALETTE (ignored for the eraser). */
  c: number;
  /** Width in page units. */
  w: number;
  /** Flat x, y, pressure triples in page units; pressure 0 to 1. */
  p: number[];
}

export interface EyeMark {
  k: 'e';
  x: number;
  y: number;
  r: number;
}

/** Everything before this mark is wiped. Kept as a mark so that "clear" can be undone like anything else. */
export interface ClearMark {
  k: 'c';
}

export type Mark = StrokeMark | EyeMark | ClearMark;

export const MOVES = ['hop', 'waddle', 'float', 'wiggle', 'roll'] as const;
export type MoveStyle = (typeof MOVES)[number];

/** What a drawing is for. 'free' pages belong to the free sketchbook; the others answer a prompt of the adventure. */
export type DrawingKind = 'hero' | 'helper' | 'prop' | 'name' | 'free' | 'monster';

export interface Drawing {
  /** Stable id: the prompt it answers ('hero', 'helper', 'c2.boat', …) or 'free-<n>' for free pages. */
  id: string;
  kind: DrawingKind;
  marks: Mark[];
  /** Marks that were undone and can still be redone. Not part of the picture. */
  redo: Mark[];
  move: MoveStyle;
  /** True when this is still the built-in doodle and the player has not drawn it themselves. */
  builtin: boolean;
  /** True once the player has brought it to life: it then lives in the Creature Club. */
  alive: boolean;
  created: number;
  updated: number;
  /** Goes up with every change; caches are keyed on it. */
  rev: number;
}

export function newDrawing(id: string, kind: DrawingKind, now: number): Drawing {
  return {
    id,
    kind,
    marks: [],
    redo: [],
    move: 'hop',
    builtin: false,
    alive: false,
    created: now,
    updated: now,
    rev: 0,
  };
}

const touch = (d: Drawing, now: number): void => {
  d.updated = now;
  d.rev++;
};

/** Adds a mark. Anything that had been undone is gone for good, as in every drawing app. */
export function addMark(d: Drawing, m: Mark, now: number): void {
  d.marks.push(m);
  d.redo = [];
  d.builtin = false;
  touch(d, now);
}

export const canUndo = (d: Drawing): boolean => d.marks.length > 0;
export const canRedo = (d: Drawing): boolean => d.redo.length > 0;

export function undo(d: Drawing, now: number): boolean {
  const m = d.marks.pop();
  if (!m) return false;
  d.redo.push(m);
  // stepping back can bring the player's own lines back from under a doodle: it is theirs from here on
  d.builtin = false;
  touch(d, now);
  return true;
}

export function redo(d: Drawing, now: number): boolean {
  const m = d.redo.pop();
  if (!m) return false;
  d.marks.push(m);
  d.builtin = false;
  touch(d, now);
  return true;
}

/** Wipes the page. It is a mark like any other, so one undo brings everything back. */
export function clear(d: Drawing, now: number): boolean {
  if (visibleMarks(d).length === 0) return false;
  addMark(d, { k: 'c' }, now);
  return true;
}

/** The marks that are actually on the page: everything after the last "clear". */
export function visibleMarks(d: Pick<Drawing, 'marks'>): Mark[] {
  let from = 0;
  for (let i = d.marks.length - 1; i >= 0; i--) {
    if ((d.marks[i] as Mark).k === 'c') {
      from = i + 1;
      break;
    }
  }
  return d.marks.slice(from);
}

export const isEmpty = (d: Pick<Drawing, 'marks'>): boolean =>
  !visibleMarks(d).some((m) => m.k === 'e' || (m.k === 's' && m.tool !== 'eraser'));

/**
 * The colour a drawing is mostly made of: the palette index whose lines cover the most paper (length × width).
 * The eraser does not count. Null for a drawing without lines.
 */
export function mainColour(d: Pick<Drawing, 'marks'>): number | null {
  const paper = new Map<number, number>();
  for (const m of visibleMarks(d)) {
    if (m.k !== 's' || m.tool === 'eraser') continue;
    // a dot is as long as it is wide
    let len = m.w;
    for (let i = 3; i + 1 < m.p.length; i += 3)
      len += Math.hypot(
        (m.p[i] as number) - (m.p[i - 3] as number),
        (m.p[i + 1] as number) - (m.p[i - 2] as number),
      );
    paper.set(m.c, (paper.get(m.c) ?? 0) + len * m.w);
  }
  let best: number | null = null;
  for (const [c, a] of paper) if (best === null || a > (paper.get(best) as number)) best = c;
  return best;
}

/**
 * True when nothing was ever drawn that could still come back. A page cleared or undone to white is empty
 * but not blank: its lines are one "redo" away, so it is kept.
 */
export const isBlank = (d: Pick<Drawing, 'marks' | 'redo'>): boolean =>
  d.marks.length === 0 && d.redo.length === 0;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The smallest box around everything visible (strokes with their width, eyes). Null for an empty page. */
export function bounds(d: Pick<Drawing, 'marks'>): Box | null {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const m of visibleMarks(d)) {
    if (m.k === 's') {
      if (m.tool === 'eraser') continue;
      const half = m.w / 2;
      for (let i = 0; i + 2 < m.p.length; i += 3) {
        const x = m.p[i] as number;
        const y = m.p[i + 1] as number;
        x0 = Math.min(x0, x - half);
        y0 = Math.min(y0, y - half);
        x1 = Math.max(x1, x + half);
        y1 = Math.max(y1, y + half);
      }
    } else if (m.k === 'e') {
      x0 = Math.min(x0, m.x - m.r);
      y0 = Math.min(y0, m.y - m.r);
      x1 = Math.max(x1, m.x + m.r);
      y1 = Math.max(y1, m.y + m.r);
    }
  }
  if (!Number.isFinite(x0)) return null;
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

export const pointCount = (m: StrokeMark): number => Math.floor(m.p.length / 3);

/** Rough size of a drawing in stored numbers, for the storage report. */
export function weight(d: Pick<Drawing, 'marks' | 'redo'>): number {
  let n = 0;
  for (const m of [...d.marks, ...d.redo]) n += m.k === 's' ? m.p.length : 3;
  return n;
}

/** Checks that something read from a backup file really is a drawing, and repairs what can be repaired. */
export function sanitizeDrawing(raw: unknown): Drawing | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !Array.isArray(r.marks)) return null;
  const cleanMarks = (list: unknown): Mark[] => {
    const out: Mark[] = [];
    if (!Array.isArray(list)) return out;
    for (const m of list) {
      if (!m || typeof m !== 'object') continue;
      const q = m as Record<string, unknown>;
      if (q.k === 'c') out.push({ k: 'c' });
      else if (q.k === 'e' && [q.x, q.y, q.r].every((v) => typeof v === 'number' && Number.isFinite(v))) {
        out.push({ k: 'e', x: q.x as number, y: q.y as number, r: Math.max(2, q.r as number) });
      } else if (
        q.k === 's' &&
        Array.isArray(q.p) &&
        (q.tool === 'pen' || q.tool === 'marker' || q.tool === 'eraser')
      ) {
        // a point is x, y and pressure: one bad number drops its point, never shifts the ones after it
        const raw = q.p as unknown[];
        const p: number[] = [];
        for (let i = 0; i + 2 < raw.length; i += 3) {
          const point = [raw[i], raw[i + 1], raw[i + 2]];
          if (point.every((v) => typeof v === 'number' && Number.isFinite(v))) p.push(...(point as number[]));
        }
        if (p.length >= 3) {
          const c = typeof q.c === 'number' ? Math.max(0, Math.min(PALETTE.length - 1, Math.round(q.c))) : 0;
          const stroke: StrokeMark = {
            k: 's',
            tool: q.tool,
            c,
            w: typeof q.w === 'number' && q.w > 0 ? Math.min(200, q.w) : 9,
            p,
          };
          if (LIMBS.includes(q.limb as Limb)) stroke.limb = q.limb as Limb;
          out.push(stroke);
        }
      }
    }
    return out;
  };
  const kinds: DrawingKind[] = ['hero', 'helper', 'prop', 'name', 'free', 'monster'];
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    id: r.id,
    kind: kinds.includes(r.kind as DrawingKind) ? (r.kind as DrawingKind) : 'free',
    marks: cleanMarks(r.marks),
    redo: cleanMarks(r.redo),
    move: MOVES.includes(r.move as MoveStyle) ? (r.move as MoveStyle) : 'hop',
    builtin: r.builtin === true,
    alive: r.alive === true,
    created: num(r.created, 0),
    updated: num(r.updated, 0),
    rev: num(r.rev, 0),
  };
}
