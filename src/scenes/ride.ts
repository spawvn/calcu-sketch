/**
 * The end of the cable car page: the cheese goes up to the top of the mountain in the cabins, and then the hero and
 * the helper ride up themselves, in the thing the player drew to hang on the cable. The cable is the game's own and
 * does all the moving, so whatever was drawn will do: a cabin, a bathtub, a shoe.
 */

import { type FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { isCalm } from '../engine/calm';
import { ease, type Scope } from '../engine/tween';
import { drawHangers, type Hooks, hooksIn, inBoat, type Seat, seatIn } from '../mechanics/share';
import { drawGood } from './art/food';

interface Cabin {
  body: Living;
  /** How far along the cable it is: 0 at the bottom of the page, 1 at the very top. */
  u: number;
  alpha: number;
}

type Pt = { x: number; y: number };

/** The two ends of the cable: low on the left of the page, and just over the top of the mountain. */
const LOW = { x: 20, y: 560 };
const HIGH = { x: 850, y: 40 };
/** Where the cabins are boarded, and where the riders get to: near the top, and clear of its edge. */
const FROM = 0.2;
const TO = 0.86;
/** The longest side of a cabin. It does not get smaller on its way: who is in it has to be made out at the top as well. */
const SIZE = 310;
/** How deep the riders sit behind the rim, as a share of their own height. */
const SUNK = 0.2;

/** A point of the cable, which hangs down a little in the middle. */
export const cableAt = (u: number): Pt => ({
  x: LOW.x + (HIGH.x - LOW.x) * u,
  y: LOW.y + (HIGH.y - LOW.y) * u + 4 * u * (1 - u) * 46,
});

export class CableRide {
  /** The cabins with cheese in them, and the last one, for the riders. */
  readonly cheese: Cabin[];
  readonly own: Cabin;
  /** True from the moment the riders are in: they go where the cabin goes. */
  aboard = false;
  private seat: Seat;
  private hooks: Hooks;
  private cable = 0;
  private t = 0;

  constructor(
    cabin: Drawing,
    readonly riders: Living[],
    frames: FrameCache,
  ) {
    const hang = (): Cabin => {
      const body = new Living(cabin, frames);
      body.held = true;
      return { body, u: FROM, alpha: 0 };
    };
    this.cheese = [hang(), hang()];
    this.own = hang();
    const { marks, box } = this.own.body;
    this.seat = box ? seatIn(marks, box) : { rim: 0.5, mid: 0.5, wide: 1 };
    this.hooks = box ? hooksIn(marks, box) : [];
    this.place(this.own);
  }

  /** The cheese goes first. Then everybody climbs in, and up they go. */
  async go(
    scope: Scope,
    hooks: { cabin?: (n: number) => void; board?: () => void; leave?: () => void } = {},
  ): Promise<void> {
    await scope.run(350, (k) => (this.cable = k));
    const up = this.cheese.map(async (c, i) => {
      await scope.wait(i * 800);
      hooks.cabin?.(i + 1);
      await scope.run(200, (k) => (c.alpha = k));
      await scope.run(
        2200,
        (k) => {
          c.u = FROM + (1 - FROM) * k;
          // over the top, and out of sight
          c.alpha = Math.min(1, (1 - k) * 8);
        },
        ease.inOutQuad,
      );
      c.alpha = 0;
    });
    await scope.wait(1700);
    await scope.run(250, (k) => (this.own.alpha = k));
    await Promise.all(this.riders.map((r, i) => this.board(scope, r, i, hooks.board)));
    this.aboard = true;
    hooks.cabin?.(this.cheese.length + 1);
    void scope.wait(800).then(() => hooks.leave?.());
    await scope.run(2700, (k) => (this.own.u = FROM + (TO - FROM) * k), ease.inOutQuad);
    await Promise.all(up);
  }

  /** One of the riders comes to the cabin and jumps in. */
  private async board(scope: Scope, who: Living, i: number, landed?: () => void): Promise<void> {
    const to = this.placeOf(i);
    const from = who.size;
    // who is far away comes nearer first
    const near = this.own.body.x + 230;
    if (who.x > near) await who.travel(scope, near, who.y, 2);
    who.held = true;
    await Promise.all([
      who.jump(scope, to.x, to.y, 150, 420),
      scope.run(420, (k) => (who.size = from + (to.size - from) * k)),
    ]);
    landed?.();
  }

  update(dt: number): void {
    this.t += dt;
    for (const c of [...this.cheese, this.own]) c.body.update(dt);
  }

  /** Hangs a cabin at its place on the cable. */
  private place(c: Cabin): void {
    const { body } = c;
    const at = cableAt(c.u);
    body.size = SIZE;
    body.alpha = c.alpha;
    const sway = isCalm() ? 0 : Math.sin(this.t / 520 + this.cheese.indexOf(c)) * body.size * 0.012;
    body.x = at.x + sway;
    body.y = at.y + body.size * 0.24 + body.height;
  }

  private rim(c: Cabin): { x: number; y: number; wide: number } {
    const { body } = c;
    return {
      x: body.x + (this.seat.mid - 0.5) * body.width,
      y: body.y - body.height * (1 - this.seat.rim),
      wide: this.seat.wide * body.width,
    };
  }

  /** Where a rider sits: side by side, as large as the cabin can carry and never too small to be made out. */
  private placeOf(i: number): Pt & { size: number } {
    const { body } = this.own;
    const rim = this.rim(this.own);
    const who = this.riders[i] as Living;
    const n = this.riders.length;
    const { w, h } = who.box ?? { w: 1, h: 1 };
    const fit = Math.min((rim.wide * (n > 1 ? 0.46 : 0.7)) / w, (body.size * 0.5) / h);
    const size = Math.max(body.size * 0.36, fit * Math.max(w, h));
    const step = Math.max(rim.wide * 0.46, body.size * 0.24);
    return {
      size,
      x: rim.x + (i - (n - 1) / 2) * step,
      y: rim.y + size * (h / Math.max(w, h)) * SUNK,
    };
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    ctx.save();
    ctx.globalAlpha *= this.cable;
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.8)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const p = cableAt(i / 24);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
    // the furthest first
    for (const c of this.cheese) this.drawCabin(ctx, c, pagePx);
    this.drawCabin(ctx, this.own, pagePx);
    // on their way to the cabin they are in front of it
    if (!this.aboard) for (const r of [...this.riders].reverse()) r.draw(ctx, pagePx);
  }

  private drawCabin(ctx: CanvasRenderingContext2D, c: Cabin, pagePx: number): void {
    this.place(c);
    if (c.alpha <= 0) return;
    drawHangers(ctx, c.body, this.hooks, cableAt(c.u));
    const rim = this.rim(c);
    inBoat(ctx, c.body, rim.y, pagePx, (cut) => {
      if (c === this.own) {
        if (!this.aboard) return;
        for (let i = this.riders.length - 1; i >= 0; i--) {
          const who = this.riders[i] as Living;
          const at = this.placeOf(i);
          who.size = at.size;
          who.x = at.x;
          who.y = at.y + cut - rim.y;
          who.draw(ctx, pagePx);
        }
        return;
      }
      const step = rim.wide / 4;
      ctx.save();
      ctx.globalAlpha *= c.alpha;
      for (const [x, y, n] of [
        [0, 1.05, 1],
        [1, 0.3, 2],
        [0, 0.3, 0],
        [-1, 0.3, 1],
      ] as const)
        drawGood(ctx, 'cheeses', rim.x + x * step, cut - step * y, step * 0.5, n, 1, 0);
      ctx.restore();
    });
  }
}
