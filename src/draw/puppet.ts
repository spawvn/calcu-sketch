/**
 * Puppets (docs/PLAN.md §3.5): a drawing whose arms and legs were drawn as parts of their own, over a faint
 * mannequin. Each part swings from a joint, so the drawing walks and waves. Nothing about the picture changes:
 * a stroke only remembers which limb it was drawn as. Pure data and geometry: no canvas in here.
 */
import { bounds, LIMBS, type Limb, type Mark, type StrokeMark } from './model';

export type Part = Limb | 'body';
export const PARTS: readonly Part[] = ['body', 'armL', 'armR', 'legL', 'legR'];

export interface Pt {
  x: number;
  y: number;
}

/**
 * The mannequin of the workshop, in page units: a head, a body, and for every limb the joint it hangs from
 * and where it ends when it hangs straight. It is only a guide; a puppet may be any shape, anywhere.
 */
export const MANNEQUIN: {
  head: Pt & { r: number };
  body: Pt & { rx: number; ry: number };
  joints: Record<Limb, Pt>;
  ends: Record<Limb, Pt>;
} = {
  head: { x: 500, y: 290, r: 112 },
  body: { x: 500, y: 545, rx: 128, ry: 160 },
  joints: {
    armL: { x: 392, y: 468 },
    armR: { x: 608, y: 468 },
    legL: { x: 446, y: 686 },
    legR: { x: 554, y: 686 },
  },
  ends: {
    armL: { x: 296, y: 652 },
    armR: { x: 704, y: 652 },
    legL: { x: 426, y: 900 },
    legR: { x: 574, y: 900 },
  },
};

const inked = (m: Mark): m is StrokeMark => m.k === 's' && m.tool !== 'eraser';
const isLeg = (limb: Limb): boolean => limb === 'legL' || limb === 'legR';

export const partOf = (m: Mark): Part => (m.k === 's' && m.limb) || 'body';

/** The limbs that have a line of their own, legs first: they are drawn behind the body. */
export const limbsOf = (marks: readonly Mark[]): Limb[] =>
  LIMBS.filter((limb) => marks.some((m) => inked(m) && m.limb === limb));

/** A drawing is a puppet as soon as one limb has a line of its own. */
export const isPuppet = (marks: readonly Mark[]): boolean => marks.some((m) => inked(m) && !!m.limb);

/**
 * The strokes of one part's layer, in the order they were made: its own lines, and every stroke of the
 * eraser. The eraser rubs out whatever is under it, whichever part was being drawn, as it does on the page.
 */
export const partMarks = (marks: readonly Mark[], part: Part): StrokeMark[] =>
  marks.filter((m): m is StrokeMark => m.k === 's' && (m.tool === 'eraser' || partOf(m) === part));

function points(marks: readonly StrokeMark[]): Pt[] {
  const out: Pt[] = [];
  for (const m of marks)
    for (let i = 0; i + 1 < m.p.length; i += 3) out.push({ x: m.p[i] as number, y: m.p[i + 1] as number });
  return out;
}

function nearest(pts: readonly Pt[], to: Pt): Pt {
  let best = pts[0] as Pt;
  let d = Number.POSITIVE_INFINITY;
  for (const p of pts) {
    const q = (p.x - to.x) ** 2 + (p.y - to.y) ** 2;
    if (q < d) {
      d = q;
      best = p;
    }
  }
  return best;
}

function farthest(pts: readonly Pt[], from: Pt): Pt {
  let best = pts[0] as Pt;
  let d = -1;
  for (const p of pts) {
    const q = (p.x - from.x) ** 2 + (p.y - from.y) ** 2;
    if (q > d) {
      d = q;
      best = p;
    }
  }
  return best;
}

/** One limb of a puppet, ready to be swung. */
export interface RigLimb {
  limb: Limb;
  marks: StrokeMark[];
  /** The point it turns about: the end of its lines that is nearest to the middle of the body. */
  joint: Pt;
  /** Which side of the body it is on: -1 left of the middle, 1 right of it. Arms go up on their own side. */
  side: -1 | 1;
  /** How far it turns to point up and outward, in radians (clockwise on the page is positive). */
  up: number;
}

export interface Rig {
  body: StrokeMark[];
  limbs: RigLimb[];
}

/** An arm in the air points up and a little outward: this far from straight up. */
const UP_LEAN = 0.36;

/**
 * Sorts a puppet's lines into its body and its limbs and works out how each limb swings. A limb hangs from
 * the end of its own lines that is nearest to the middle of the body, wherever on the page it was drawn and
 * whichever button was used for it. Without a body the mannequin's joints are used.
 */
export function rigOf(marks: readonly Mark[]): Rig {
  const body = partMarks(marks, 'body');
  const box = bounds({
    marks: marks.filter((m) => m.k === 'e' || (inked(m) && !m.limb)) as Mark[],
  });
  const middle = box ? { x: box.x + box.w / 2, y: box.y + box.h / 2 } : null;
  const limbs: RigLimb[] = [];
  for (const limb of limbsOf(marks)) {
    const own = partMarks(marks, limb);
    const pts = points(own.filter(inked));
    if (pts.length === 0) continue;
    const joint = nearest(pts, middle ?? MANNEQUIN.joints[limb]);
    const tip = farthest(pts, joint);
    const mean = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const from = middle ? middle.x : MANNEQUIN.body.x;
    const named = limb === 'armL' || limb === 'legL' ? -1 : 1;
    const side = Math.abs(mean - from) < 4 ? named : mean < from ? -1 : 1;
    // from where it hangs to up-and-outward, going round by the outside of the body
    const rest = Math.atan2(tip.y - joint.y, tip.x - joint.x);
    const goal = -Math.PI / 2 + side * UP_LEAN;
    let up = goal - rest;
    if (side > 0) {
      while (up > 1) up -= Math.PI * 2;
      while (up <= 1 - Math.PI * 2) up += Math.PI * 2;
    } else {
      while (up < -1) up += Math.PI * 2;
      while (up >= Math.PI * 2 - 1) up -= Math.PI * 2;
    }
    limbs.push({ limb, marks: own, joint, side, up });
  }
  return { body, limbs };
}

export interface Bearing {
  /** How far it has walked, as the angle of its stride: a full stride is 2π. */
  gait: number;
  /** 0 standing, 1 walking. */
  stride: number;
  /** 0 arms down, 1 arms in the air (a cheer, a jump). */
  raise: number;
  /** Its own clock, in milliseconds: the arms sway a little while it stands, and wave when they are up. */
  t: number;
}

/** How far a leg swings at full stride, and an arm with it. */
const LEG_SWING = 0.5;
const ARM_SWING = 0.4;

/**
 * The angle of one limb for a bearing, in radians, clockwise on the page. Legs swing against each other and
 * the arms against the legs; raised arms go up on their own side and wave a little.
 */
export function limbAngle(l: Pick<RigLimb, 'limb' | 'up'>, b: Bearing): number {
  const swing = Math.sin(b.gait) * b.stride;
  const phase = l.limb === 'legL' || l.limb === 'armR' ? 1 : -1;
  if (isLeg(l.limb)) return phase * swing * LEG_SWING;
  const down = 1 - b.raise;
  const sway = Math.sin(b.t / 720) * 0.045 * (1 - b.stride) * down;
  const wave = Math.sin(b.t / 95) * 0.2 * b.raise;
  return phase * swing * ARM_SWING * down + sway + l.up * b.raise + wave;
}

/** How much stride a step of this length is, for a puppet shown at this size. */
export const gaitFor = (distance: number, size: number): number =>
  (distance / Math.max(30, size * 0.55)) * Math.PI;
