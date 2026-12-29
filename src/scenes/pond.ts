/**
 * What the player drew for the page of the lock lives in the canal on the map. It lies in the water and leaps when
 * it is tapped, and now and then by itself. It goes straight up and comes down where it was: nothing in a drawing
 * says which end is the front.
 */
import { type FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { isCalm } from '../engine/calm';
import type { Scope } from '../engine/tween';
import { sfx } from '../platform/audio';

/** The page it was drawn for: it lives here once that page is painted. */
export const POND_PAGE = 'c2p3';

/** The water line, and the room there is above the road. */
const WATER = 712;
const WIDE = 112;
const HIGH = 74;
/** How much of it is under water, as a share of its height; a flat drawing lies on top, or it would be gone. */
const SUNK = 0.24;
/** How far around it a finger still counts, in page units. */
const REACH = 16;
/** By itself it leaps this long after the last time, in ms. */
const REST = 11000;

export class Pond {
  readonly fish: Living;
  /** How many times it has leapt. */
  leaps = 0;
  /** Out of sight until it comes to live here. */
  here = true;
  private busy = false;
  private angle = 0;
  /** Since it last went through the surface, in ms: the drops and the rings go by it. */
  private splash = 9999;
  private quiet = 0;
  private t = 0;

  constructor(
    drawing: Drawing,
    frames: FrameCache,
    private x: number,
  ) {
    this.fish = new Living(drawing, frames);
    const b = this.fish.box;
    if (b) this.fish.size = Math.min(WIDE / b.w, HIGH / b.h) * Math.max(b.w, b.h);
    this.fish.held = true;
  }

  update(dt: number, scope: Scope | null): void {
    this.t += dt;
    this.splash += dt;
    if (!this.here) return;
    this.fish.update(dt);
    this.quiet += dt;
    if (scope && this.quiet > REST && !isCalm()) void this.leap(scope, 0.55);
  }

  /** True when this spot on the page is on the fish, or close enough for a finger. */
  hit(x: number, y: number): boolean {
    const w = Math.max(40, this.fish.width / 2 + REACH);
    return this.here && Math.abs(x - this.x) <= w && y >= WATER - this.fish.height - REACH && y <= WATER + 26;
  }

  /** A tap on it. */
  poke(scope: Scope): void {
    if (this.busy) return;
    sfx('splash');
    // every other time with a somersault
    void this.leap(scope, 1, this.leaps % 2 === 1 && !isCalm());
  }

  async leap(scope: Scope, strength = 1, flip = false): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.here = true;
    this.leaps++;
    this.splash = 0;
    const top = (isCalm() ? 60 : 130) * strength;
    try {
      await scope.run(430 + 270 * strength, (k) => {
        this.fish.lift = top * 4 * k * (1 - k);
        this.angle = flip ? k * Math.PI * 2 : 0.14 * Math.sin(k * Math.PI * 2);
      });
      this.splash = 0;
    } finally {
      this.fish.lift = 0;
      this.angle = 0;
      this.quiet = 0;
      this.busy = false;
    }
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    const f = this.fish;
    if (!this.here || !f.box) return;
    const bob = isCalm() || this.busy ? 0 : Math.sin(this.t / 620) * 2.6;
    f.x = this.x;
    f.y = WATER + Math.max(0, Math.min(f.height * SUNK, f.height - 30)) + bob;
    ctx.save();
    // what is under the surface is not seen
    ctx.beginPath();
    ctx.rect(this.x - 160, WATER - 400, 320, 400);
    ctx.clip();
    const cy = f.y - f.lift - f.height / 2;
    ctx.translate(this.x, cy);
    ctx.rotate(this.angle);
    ctx.translate(-this.x, -cy);
    f.draw(ctx, pagePx);
    ctx.restore();
    this.water(ctx);
  }

  /** The line it lies in, the rings that go out from a leap, and the drops that fly up. */
  private water(ctx: CanvasRenderingContext2D): void {
    const half = Math.max(24, this.fish.width / 2);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    const drift = isCalm() ? 0 : Math.sin(this.t / 700) * 3;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(this.x - half - 5 + drift, WATER);
    ctx.lineTo(this.x + half + 5 + drift, WATER);
    ctx.moveTo(this.x - half * 0.5 - drift, WATER + 9);
    ctx.lineTo(this.x + half * 0.6 - drift, WATER + 9);
    ctx.stroke();
    const k = this.splash / 620;
    if (k < 1) {
      ctx.globalAlpha = 0.8 * (1 - k);
      ctx.beginPath();
      ctx.ellipse(this.x, WATER + 2, half * (0.5 + 0.7 * k), 4 + 7 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1 - k * k;
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) / 3;
        ctx.beginPath();
        const up = (38 + (i % 3) * 13) * 4 * k * (1 - k);
        ctx.arc(this.x + a * half * (0.6 + 0.8 * k), WATER - up, 4.6 - (i % 2) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
