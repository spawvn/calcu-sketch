/**
 * A drawing that is alive: it redraws itself stroke by stroke, its lines shimmer, its eyes blink and look
 * around, and it moves the way its owner chose (hop, waddle, float, wiggle, roll) with squash and stretch.
 * The picture itself is never changed: all of this is how it is shown.
 */
import { isCalm } from '../engine/calm';
import { ctx2d, makeCanvas } from '../engine/paper';
import { ease, type Scope } from '../engine/tween';
import {
  type Box,
  bounds,
  type Drawing,
  type EyeMark,
  type Mark,
  type MoveStyle,
  visibleMarks,
} from './model';
import { type Bearing, gaitFor, isPuppet, limbAngle, type Pt, type Rig, type RigLimb, rigOf } from './puppet';
import {
  buildFrames,
  drawEye,
  type EyeLook,
  eyesOf,
  type Frames,
  MARKER_ALPHA,
  paintPartial,
} from './render';

type Ctx = CanvasRenderingContext2D;

/** How far a living line may stray, in page units on the page (whatever size the drawing is shown at). */
const BOIL_AMP = 0.75;
const BOIL_MS = 135;

/** Keeps the shimmer frames of drawings at the sizes they are shown, so an army of 42 costs three small pictures. */
export class FrameCache {
  private map = new Map<string, Frames | null>();

  get(id: string, rev: number, marks: readonly Mark[], pxPerUnit: number, boil: boolean): Frames | null {
    // sizes are bucketed so a drawing that grows a little while it bounces does not rebuild every frame
    const bucket = Math.max(1, Math.round(Math.log2(Math.max(0.02, pxPerUnit)) * 4));
    const key = `${id}|${rev}|${bucket}|${boil ? 3 : 1}`;
    if (this.map.has(key)) {
      const hit = this.map.get(key) ?? null;
      // move to the back: least recently used goes first
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const scale = 2 ** (bucket / 4);
    const frames = buildFrames(marks, scale, boil ? 3 : 1, boil ? BOIL_AMP / (scale / this.pagePx) : 0);
    this.map.set(key, frames);
    if (this.map.size > 90) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) {
        release(this.map.get(oldest));
        this.map.delete(oldest);
      }
    }
    return frames;
  }

  /** Device pixels per page unit; the stage sets it. Shimmer is sized so it shows the same at any drawing size. */
  pagePx = 1.5;

  clear(): void {
    for (const f of this.map.values()) release(f);
    this.map.clear();
  }
}

/** Gives a picture's memory back at once. Safari keeps a canvas's pixels until it is collected otherwise. */
function release(f: Frames | null | undefined): void {
  if (!f) return;
  for (const c of f.canvases) {
    c.width = 0;
    c.height = 0;
  }
}

export type Reaction = 'cheer' | 'oops' | 'surprise' | 'sleep' | 'wake';

let nextSeed = 1;

export class Living {
  /** Where its feet are, in page units. */
  x = 0;
  y = 0;
  /** Its longest side on the page, in page units. */
  size = 140;
  /** Height above the ground, for jumps. */
  lift = 0;
  sx = 1;
  sy = 1;
  rot = 0;
  /**
   * Null: it stands on its feet. A number: it lies flat, as a spot lies on a cow. Its middle is then the middle of
   * the square it fits in, and it is turned by this much about that middle.
   */
  turn: number | null = null;
  alpha = 1;
  /** 1 faces the way it was drawn, -1 the other way. */
  facing = 1;
  /** False for a still picture: no shimmer, no blinking, no idle motion. */
  alive = true;
  /**
   * What it wears: other drawings laid on it, as a cow wears her spots. Each lies flat (`turn` is set), and its
   * place and its size are in the units of this drawing. They are drawn over its lines and under its eyes.
   */
  worn: Living[] = [];
  /** True for what is worn: it keeps still on its wearer and moves only as she moves. */
  held = false;
  /** A point on the page its eyes follow, or null to let them wander. */
  look: { x: number; y: number } | null = null;
  /** How much of it has been drawn, 0 to 1. Below 1 it is in the middle of drawing itself. */
  drawn = 1;
  asleep = false;
  move: MoveStyle;
  marks: Mark[];
  box: Box | null;
  eyes: EyeMark[];

  private t: number;
  private blinkIn: number;
  private blink = 0;
  private rattle = 0;
  private wander = { x: 0, y: 0.15, until: 0 };
  private scratch: { ink: HTMLCanvasElement; marker: HTMLCanvasElement; scale: number } | null = null;
  /** A puppet: arms and legs drawn as parts of their own, each swinging from its joint (src/draw/puppet.ts). */
  puppet = false;
  private rig: Rig = { body: [], limbs: [] };
  private bearing: Bearing = { gait: 0, stride: 0, raise: 0, t: 0 };
  private was: Pt | null = null;
  private cheering = false;

  constructor(
    public drawing: Drawing,
    private cache: FrameCache,
  ) {
    const seed = nextSeed++;
    this.t = (seed * 977) % 4000;
    this.blinkIn = 800 + ((seed * 613) % 2600);
    this.move = drawing.move;
    this.marks = visibleMarks(drawing);
    this.box = bounds(drawing);
    this.eyes = eyesOf(this.marks);
    this.joint();
  }

  /** Call after the drawing was edited. */
  refresh(): void {
    this.move = this.drawing.move;
    this.marks = visibleMarks(this.drawing);
    this.box = bounds(this.drawing);
    this.eyes = eyesOf(this.marks);
    this.scratch = null;
    this.joint();
  }

  /** Sorts the lines of a puppet into its body and its limbs, and finds where each limb hangs from. */
  private joint(): void {
    this.puppet = isPuppet(this.marks);
    this.rig = this.puppet ? rigOf(this.marks) : { body: [], limbs: [] };
  }

  /** How a puppet holds its limbs right now: an angle for each limb it has, in radians. */
  get pose(): Partial<Record<RigLimb['limb'], number>> {
    const bearing = { ...this.bearing, t: this.alive ? this.t : 0 };
    const pose: Partial<Record<RigLimb['limb'], number>> = {};
    for (const l of this.rig.limbs) pose[l.limb] = limbAngle(l, bearing);
    return pose;
  }

  get fit(): number {
    return this.box ? this.size / Math.max(this.box.w, this.box.h) : 1;
  }

  /** Its height on the page, in page units. */
  get height(): number {
    return this.box ? this.box.h * this.fit : this.size;
  }

  get width(): number {
    return this.box ? this.box.w * this.fit : this.size;
  }

  update(dt: number): void {
    if (!this.alive) return;
    this.t += dt;
    for (const w of this.worn) w.update(dt);
    this.rattle = Math.max(0, this.rattle - dt);
    if (this.puppet) this.carry(dt);
    if (this.asleep) {
      this.blink = 1;
      return;
    }
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      const phase = -this.blinkIn;
      this.blink = phase < 70 ? phase / 70 : phase < 150 ? 1 - (phase - 70) / 80 : 0;
      if (phase >= 150) this.blinkIn = 1700 + ((this.t * 7) % 3300);
    } else this.blink = 0;
    if (this.t > this.wander.until) {
      const a = (this.t * 0.0137) % (Math.PI * 2);
      this.wander = {
        x: Math.cos(a) * 0.55,
        y: 0.1 + Math.sin(a * 1.7) * 0.35,
        until: this.t + 900 + ((this.t * 3) % 1800),
      };
    }
  }

  /** A puppet's legs go with the ground it covers, and its arms go up when it is in the air or cheering. */
  private carry(dt: number): void {
    const b = this.bearing;
    const moved = this.was ? Math.hypot(this.x - this.was.x, this.y - this.was.y) : 0;
    this.was = { x: this.x, y: this.y };
    const walking = moved > 0.05 && !this.asleep;
    if (walking) b.gait += gaitFor(moved, this.size);
    const inAir = Math.min(1, Math.max(0, this.lift) / Math.max(1, this.height * 0.25));
    const raise = this.asleep ? 0 : this.cheering ? 1 : inAir;
    b.stride += ((walking ? 1 : 0) - b.stride) * Math.min(1, dt / 90);
    b.raise += (raise - b.raise) * Math.min(1, dt / 110);
    // come to rest with both feet under it
    if (!walking && b.stride < 0.02) {
      b.stride = 0;
      b.gait = 0;
    }
  }

  private eyeLook(e: EyeMark): EyeLook {
    let dx = this.wander.x;
    let dy = this.wander.y;
    const b = this.box;
    if (this.look && b) {
      const ex = this.x + (e.x - (b.x + b.w / 2)) * this.fit * this.facing;
      const ey = this.y - this.lift + (e.y - (b.y + b.h)) * this.fit;
      const vx = (this.look.x - ex) * this.facing;
      const vy = this.look.y - ey;
      const d = Math.hypot(vx, vy) || 1;
      const k = Math.min(1, d / 160);
      dx = (vx / d) * k;
      dy = (vy / d) * k;
    }
    if (this.rattle > 0) {
      const k = this.rattle / 260;
      dx += Math.sin(this.t * 0.09) * 0.9 * k;
      dy += Math.cos(this.t * 0.11) * 0.9 * k;
    }
    if (this.turn !== null) {
      // the eyes are turned along with the drawing: turn the look back, so they look where they looked
      const c = Math.cos(this.turn);
      const s = Math.sin(this.turn);
      [dx, dy] = [dx * c + dy * s, dy * c - dx * s];
    }
    return { dx, dy, blink: this.alive ? this.blink : 0 };
  }

  /** Draws it at its place. `pagePx` is device pixels per page unit. */
  draw(ctx: Ctx, pagePx: number): void {
    const b = this.box;
    if (!b || this.alpha <= 0) return;
    const fit = this.fit;
    let sy = this.sy;
    let rot = this.rot;
    let lift = this.lift;
    if (this.alive && !this.held && this.drawn >= 1) {
      // a little life while standing still, different for each way of moving
      const t = this.t / 1000;
      if (this.asleep) sy *= 1 + 0.025 * Math.sin(t * 1.6);
      else if (this.move === 'float') lift += 5 + 4 * Math.sin(t * 2.1);
      else if (this.move === 'wiggle') rot += 0.035 * Math.sin(t * 5.2);
      else if (this.move === 'waddle') rot += 0.02 * Math.sin(t * 2.6);
      else if (this.move === 'roll') rot += 0.03 * Math.sin(t * 1.7);
      else sy *= 1 + 0.018 * Math.sin(t * 3.1);
    }
    ctx.save();
    ctx.globalAlpha *= this.alpha;
    ctx.translate(this.x, this.y - lift);
    ctx.rotate(rot);
    ctx.scale(this.sx * this.facing * fit, sy * fit);
    if (this.turn === null) ctx.translate(-(b.x + b.w / 2), -(b.y + b.h));
    else {
      ctx.translate(0, -this.size / 2 / fit);
      ctx.rotate(this.turn);
      ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
    }
    if (this.drawn < 1) this.drawPartial(ctx, pagePx * fit);
    else {
      if (this.puppet) this.drawParts(ctx, pagePx * fit);
      else this.drawLayer(ctx, this.drawing.id, this.marks, pagePx * fit);
      for (const w of this.worn) w.draw(ctx, pagePx * fit);
      for (const e of this.eyes) drawEye(ctx, e, this.eyeLook(e));
    }
    ctx.restore();
  }

  /** One cached picture of some of the drawing's lines, shimmering if it is alive. */
  private drawLayer(ctx: Ctx, id: string, marks: readonly Mark[], pxPerUnit: number): void {
    const frames = this.cache.get(id, this.drawing.rev, marks, pxPerUnit, this.alive);
    if (!frames) return;
    const i =
      frames.canvases.length > 1 && !isCalm() ? Math.floor(this.t / BOIL_MS) % frames.canvases.length : 0;
    const c = frames.canvases[i] as HTMLCanvasElement;
    ctx.drawImage(c, frames.box.x, frames.box.y, frames.box.w, frames.box.h);
  }

  /** A puppet: the legs behind the body, the arms in front of it, each turned about its joint. */
  private drawParts(ctx: Ctx, pxPerUnit: number): void {
    // a still picture holds its limbs exactly as they were drawn
    const bearing = { ...this.bearing, t: this.alive ? this.t : 0 };
    const id = this.drawing.id;
    const limb = (l: RigLimb): void => {
      ctx.save();
      ctx.translate(l.joint.x, l.joint.y);
      ctx.rotate(limbAngle(l, bearing));
      ctx.translate(-l.joint.x, -l.joint.y);
      this.drawLayer(ctx, `${id}#${l.limb}`, l.marks, pxPerUnit);
      ctx.restore();
    };
    for (const l of this.rig.limbs) if (l.limb === 'legL' || l.limb === 'legR') limb(l);
    this.drawLayer(ctx, `${id}#body`, this.rig.body, pxPerUnit);
    for (const l of this.rig.limbs) if (l.limb === 'armL' || l.limb === 'armR') limb(l);
  }

  private drawPartial(ctx: Ctx, pxPerUnit: number): void {
    const b = this.box;
    if (!b) return;
    const pad = 6;
    const scale = Math.min(pxPerUnit, 2000 / Math.max(b.w, b.h));
    const w = Math.ceil((b.w + pad * 2) * scale);
    const h = Math.ceil((b.h + pad * 2) * scale);
    if (!this.scratch || this.scratch.ink.width !== w || this.scratch.ink.height !== h)
      this.scratch = { ink: makeCanvas(w, h), marker: makeCanvas(w, h), scale };
    const ictx = ctx2d(this.scratch.ink);
    const mctx = ctx2d(this.scratch.marker);
    for (const c of [ictx, mctx]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      c.setTransform(scale, 0, 0, scale, -(b.x - pad) * scale, -(b.y - pad) * scale);
    }
    const { eyes } = paintPartial(this.marks, ictx, mctx, this.drawn);
    ctx.save();
    ctx.globalAlpha *= MARKER_ALPHA;
    ctx.drawImage(this.scratch.marker, b.x - pad, b.y - pad, w / scale, h / scale);
    ctx.restore();
    ctx.drawImage(this.scratch.ink, b.x - pad, b.y - pad, w / scale, h / scale);
    for (let i = 0; i < eyes && i < this.eyes.length; i++) drawEye(ctx, this.eyes[i] as EyeMark);
  }

  // ---------- things it can do ----------

  /** Draws itself from nothing, then gives a little bounce. */
  async drawItself(scope: Scope, ms?: number): Promise<void> {
    const points = this.marks.reduce((n, m) => n + (m.k === 's' ? m.p.length / 3 : 8), 0);
    const duration = ms ?? Math.max(700, Math.min(2400, 500 + points * 2.2));
    this.drawn = 0;
    await scope.run(duration, (k) => {
      this.drawn = Math.min(0.999, k);
    });
    this.drawn = 1;
    this.scratch = null;
    await this.pop(scope);
  }

  /** A quick squash and stretch on the spot. */
  async pop(scope: Scope, amount = 0.16): Promise<void> {
    await scope.run(
      110,
      (k) => {
        this.sx = 1 + amount * k;
        this.sy = 1 - amount * k;
      },
      ease.outQuad,
    );
    await scope.run(
      260,
      (k) => {
        this.sx = 1 + amount * (1 - k);
        this.sy = 1 - amount * (1 - k);
      },
      ease.outElastic,
    );
    this.sx = 1;
    this.sy = 1;
  }

  /** One jump on the spot or to another place, with squash on take-off and landing. */
  async jump(scope: Scope, toX = this.x, toY = this.y, height = this.height * 0.45, ms = 300): Promise<void> {
    const x0 = this.x;
    const y0 = this.y;
    await scope.run(
      70,
      (k) => {
        this.sx = 1 + 0.14 * k;
        this.sy = 1 - 0.16 * k;
      },
      ease.outQuad,
    );
    await scope.run(ms, (k) => {
      this.x = x0 + (toX - x0) * k;
      this.y = y0 + (toY - y0) * k;
      this.lift = height * 4 * k * (1 - k);
      const s = 0.12 * Math.sin(Math.PI * k);
      this.sx = 1 - s * 0.6;
      this.sy = 1 + s;
    });
    this.x = toX;
    this.y = toY;
    this.lift = 0;
    this.rattle = 260;
    await scope.run(
      150,
      (k) => {
        const s = 0.17 * (1 - k);
        this.sx = 1 + s;
        this.sy = 1 - s;
      },
      ease.outQuad,
    );
    this.sx = 1;
    this.sy = 1;
  }

  /** Goes somewhere, the way it moves. */
  async travel(scope: Scope, toX: number, toY: number, speed = 1): Promise<void> {
    const x0 = this.x;
    const y0 = this.y;
    const dist = Math.hypot(toX - x0, toY - y0);
    if (dist < 2) return;
    if (Math.abs(toX - x0) > 4) this.facing = toX < x0 ? -1 : 1;
    const step = Math.max(40, this.width * 0.9);
    // a puppet with legs of its own walks on them where it would have hopped
    const onLegs = this.puppet && this.rig.limbs.some((l) => l.limb === 'legL' || l.limb === 'legR');
    if (this.move === 'hop' && !onLegs) {
      const hops = Math.max(1, Math.round(dist / step));
      for (let i = 1; i <= hops; i++) {
        await this.jump(
          scope,
          x0 + ((toX - x0) * i) / hops,
          y0 + ((toY - y0) * i) / hops,
          this.height * 0.32,
          210 / speed,
        );
      }
      return;
    }
    const ms =
      (dist / (this.move === 'float' ? 0.34 : this.move === 'roll' ? 0.6 : 0.42) / speed) *
      (140 / Math.max(80, this.size)) ** 0.3;
    const turns = dist / Math.max(30, (this.width / 2) * 1.2);
    const rot0 = this.rot;
    await scope.run(
      ms,
      (k) => {
        const e = this.move === 'float' ? ease.inOutQuad(k) : k;
        this.x = x0 + (toX - x0) * e;
        this.y = y0 + (toY - y0) * e;
        const cycles = dist / step;
        if (this.move === 'hop') {
          this.lift = Math.abs(Math.sin(k * cycles * Math.PI * 2)) * this.height * 0.035;
        } else if (this.move === 'waddle') {
          this.rot = rot0 + 0.13 * Math.sin(k * cycles * Math.PI * 2);
          this.lift = Math.abs(Math.sin(k * cycles * Math.PI * 2)) * this.height * 0.04;
        } else if (this.move === 'wiggle') {
          const s = 0.14 * Math.sin(k * cycles * Math.PI * 2);
          this.sx = 1 + s;
          this.sy = 1 - s;
        } else if (this.move === 'roll') {
          this.rot = rot0 + turns * this.facing * k;
          this.lift = this.height * 0.02;
        } else if (this.move === 'float') {
          this.lift =
            this.height * (0.12 * Math.sin(k * Math.PI) + 0.03 * Math.sin(k * cycles * Math.PI * 2));
        }
      },
      ease.linear,
    );
    this.x = toX;
    this.y = toY;
    this.sx = 1;
    this.sy = 1;
    this.lift = 0;
    if (this.move === 'roll') {
      // come to rest the right way up
      const rest = Math.round((this.rot - rot0) / (Math.PI * 2)) * Math.PI * 2 + rot0;
      await scope.to(this as unknown as { rot: number }, { rot: rest }, 160, ease.outQuad);
    }
    this.rot = rot0;
  }

  /** A puppet throws its arms up and waves where it stands; any other drawing gives a little bounce. */
  async wave(scope: Scope, ms = 900): Promise<void> {
    this.cheering = true;
    try {
      await this.pop(scope, 0.07);
      await scope.wait(ms);
    } finally {
      this.cheering = false;
    }
    await scope.wait(220);
  }

  async react(scope: Scope, kind: Reaction): Promise<void> {
    if (kind === 'cheer') {
      this.asleep = false;
      this.cheering = true;
      this.look = { x: this.x, y: this.y - this.height * 3 };
      try {
        await this.jump(scope, this.x, this.y, this.height * 0.5, 240);
        await this.jump(scope, this.x, this.y, this.height * 0.3, 200);
      } finally {
        this.cheering = false;
      }
      this.look = null;
    } else if (kind === 'oops') {
      this.look = { x: this.x, y: this.y + 200 };
      await scope.run(
        140,
        (k) => {
          this.sx = 1 + 0.1 * k;
          this.sy = 1 - 0.14 * k;
        },
        ease.outQuad,
      );
      await scope.run(360, (k) => {
        this.rot = 0.09 * Math.sin(k * Math.PI * 5) * (1 - k);
      });
      await scope.run(
        180,
        (k) => {
          this.sx = 1 + 0.1 * (1 - k);
          this.sy = 1 - 0.14 * (1 - k);
        },
        ease.outBack,
      );
      this.rot = 0;
      this.sx = 1;
      this.sy = 1;
      this.look = null;
    } else if (kind === 'surprise') {
      this.asleep = false;
      this.rattle = 260;
      await scope.run(
        120,
        (k) => {
          this.sx = 1 - 0.12 * k;
          this.sy = 1 + 0.22 * k;
          this.lift = this.height * 0.12 * k;
        },
        ease.outQuad,
      );
      await scope.run(
        320,
        (k) => {
          this.sx = 1 - 0.12 * (1 - k);
          this.sy = 1 + 0.22 * (1 - k);
          this.lift = this.height * 0.12 * (1 - k);
        },
        ease.outBounce,
      );
      this.sx = 1;
      this.sy = 1;
      this.lift = 0;
    } else if (kind === 'sleep') {
      this.asleep = true;
      await scope.run(
        420,
        (k) => {
          this.sx = 1 + 0.06 * k;
          this.sy = 1 - 0.08 * k;
        },
        ease.inOutQuad,
      );
    } else {
      this.asleep = false;
      await scope.run(
        300,
        (k) => {
          this.sx = 1.06 - 0.06 * k;
          this.sy = 0.92 + 0.08 * k;
        },
        ease.outBack,
      );
      this.sx = 1;
      this.sy = 1;
      this.rattle = 200;
    }
  }
}
