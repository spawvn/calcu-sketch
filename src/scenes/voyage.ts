/**
 * The end of the lock page: the gates open and the boats come sailing out. In the first of them stands the thing
 * the player drew for the page, the captain. The gates, the water and the way through are the game's own; a drawing
 * only has to sit in its boat, so it does not matter which way it looks, or what it is.
 */

import { type FrameCache, Living } from '../draw/living';
import type { Box, Drawing, Mark } from '../draw/model';
import { isCalm } from '../engine/calm';
import { ease, type Scope } from '../engine/tween';
import { inBoat, type Seat, seatIn } from '../mechanics/share';
import { drawGood } from './art/food';
import { LOCK_MOUTH, OpenLock } from './art/lock';

interface Sailor {
  boat: Living;
  /** The drawing that rides in it, or null: then three little fish do. */
  captain: Living | null;
  to: { x: number; y: number; size: number };
  /** How far it has come, 0 in the lock to 1 at its place. */
  k: number;
  alpha: number;
  /** Which way it swings out on its way. */
  sway: number;
  hop: number;
}

/** Where the boats end up: the captain's in front, large, the others behind it and smaller the further away. */
const PLACES = [
  { x: 500, y: 800, size: 330 },
  { x: 205, y: 590, size: 180 },
  { x: 800, y: 560, size: 180 },
  { x: 345, y: 425, size: 120 },
];

/** How deep the captain sits behind the rim, as a share of its own height. */
const SUNK = 0.2;

/**
 * On which side of a boat there is room to stand: -1 left, 1 right, 0 when it makes no difference. A sail is mostly
 * on one side of its mast, and a thin drawing in front of it would be hard to make out.
 */
export function freeSide(marks: readonly Mark[], box: Box, seat: Seat): -1 | 0 | 1 {
  const rim = box.y + box.h * seat.rim;
  const mid = box.x + box.w * seat.mid;
  let left = 0;
  let right = 0;
  for (const m of marks) {
    if (m.k !== 's' || m.tool === 'eraser') continue;
    for (let i = 3; i + 2 < m.p.length; i += 3) {
      const [x0, y0, x, y] = [m.p[i - 3], m.p[i - 2], m.p[i], m.p[i + 1]] as [number, number, number, number];
      if ((y0 + y) / 2 >= rim) continue;
      // the mast itself is on neither side
      const from = (x0 + x) / 2 - mid;
      if (Math.abs(from) < box.w * 0.04) continue;
      const ink = Math.hypot(x - x0, y - y0) * m.w;
      if (from < 0) left += ink;
      else right += ink;
    }
  }
  if (left < right * 0.6) return -1;
  return right < left * 0.6 ? 1 : 0;
}

export class Voyage {
  readonly lock = new OpenLock();
  readonly fleet: Sailor[];
  private seat: Seat;
  private side: -1 | 0 | 1;
  private t = 0;

  constructor(boat: Drawing, captain: Drawing, frames: FrameCache) {
    const still = (d: Drawing): Living => {
      const it = new Living(d, frames);
      it.held = true;
      return it;
    };
    this.fleet = PLACES.map((to, i) => ({
      boat: still(boat),
      captain: i === 0 ? still(captain) : null,
      to,
      k: 0,
      alpha: 0,
      sway: i === 0 ? 34 : 0,
      hop: 0,
    }));
    const first = (this.fleet[0] as Sailor).boat;
    this.seat = first.box ? seatIn(first.marks, first.box) : { rim: 0.5, mid: 0.5, wide: 1 };
    this.side = first.box ? freeSide(first.marks, first.box, this.seat) : 0;
  }

  get captain(): Living {
    return (this.fleet[0] as Sailor).captain as Living;
  }

  /** The gates swing open, and the boats come out one after the other. */
  async sail(scope: Scope, hooks: { open?: () => void; boat?: (n: number) => void } = {}): Promise<void> {
    hooks.open?.();
    await scope.run(900, (k) => (this.lock.open = k), ease.inOutCubic);
    await Promise.all(
      this.fleet.map(async (s, i) => {
        // the captain has the water to himself for a moment
        await scope.wait(i === 0 ? 0 : 900 + i * 380);
        hooks.boat?.(i + 1);
        void scope.run(260, (k) => (s.alpha = k));
        await scope.run(i === 0 ? 2300 : 1500, (k) => (s.k = k), ease.inOutQuad);
      }),
    );
  }

  /** The captain jumps for joy, and stays aboard. */
  async cheer(scope: Scope): Promise<void> {
    const s = this.fleet[0] as Sailor;
    for (let i = 0; i < 2; i++) await scope.run(300, (k) => (s.hop = Math.sin(k * Math.PI)), ease.linear);
    s.hop = 0;
  }

  update(dt: number): void {
    this.t += dt;
    for (const s of this.fleet) {
      s.boat.update(dt);
      s.captain?.update(dt);
    }
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    this.lock.draw(ctx);
    // the furthest first
    for (const s of [...this.fleet].sort((a, b) => a.to.y - b.to.y)) this.drawBoat(ctx, s, pagePx);
  }

  private drawBoat(ctx: CanvasRenderingContext2D, s: Sailor, pagePx: number): void {
    if (s.alpha <= 0) return;
    const { boat, to, k } = s;
    const i = this.fleet.indexOf(s);
    const calm = isCalm();
    boat.alpha = s.alpha;
    boat.size = 74 + (to.size - 74) * k;
    boat.x = LOCK_MOUTH.x + (to.x - LOCK_MOUTH.x) * k + Math.sin(k * Math.PI * 2) * s.sway;
    boat.y =
      LOCK_MOUTH.y +
      (to.y - LOCK_MOUTH.y) * k +
      (calm ? 0 : Math.sin(this.t / 420 + i * 1.7) * boat.size * 0.014);
    this.ripples(ctx, boat, i);
    const rim = boat.y - boat.height * (1 - this.seat.rim);
    const mid = boat.x + (this.seat.mid - 0.5) * boat.width;
    const wide = this.seat.wide * boat.width;
    inBoat(ctx, boat, rim, pagePx, (cut) => {
      const who = s.captain;
      if (who?.box) {
        // as large as the boat can carry, and never so small that nobody sees who is the captain
        const { w, h } = who.box;
        const fit = Math.min((wide * 0.72) / w, (boat.size * 0.62) / h);
        who.size = Math.max(boat.size * 0.42, fit * Math.max(w, h));
        who.alpha = s.alpha;
        who.x = mid + this.side * Math.min(wide * 0.22, Math.max(wide * 0.06, (wide - who.width) / 2));
        who.y = cut + who.height * SUNK - s.hop * boat.size * 0.16;
        who.draw(ctx, pagePx);
        return;
      }
      const step = wide / 4;
      ctx.save();
      ctx.globalAlpha *= s.alpha;
      for (const n of [2, 1, 0]) {
        const bob = calm ? 0 : Math.sin(this.t / 260 + n * 1.9 + i) * step * 0.04;
        drawGood(ctx, 'fish', mid + (n - 1) * step, cut - step * 0.2 + bob, step * 0.44, n + i, 1, -0.1);
      }
      ctx.restore();
    });
  }

  /** White lines on the water under a boat, so that it floats and does not hang. */
  private ripples(ctx: CanvasRenderingContext2D, boat: Living, i: number): void {
    const w = this.seat.wide * boat.width;
    const x = boat.x + (this.seat.mid - 0.5) * boat.width;
    const drift = isCalm() ? 0 : Math.sin(this.t / 700 + i) * w * 0.03;
    ctx.save();
    ctx.globalAlpha *= boat.alpha * 0.75;
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.6, boat.size * 0.016);
    ctx.beginPath();
    for (const [from, to, down] of [
      [-0.62, -0.18, 0.015],
      [0.1, 0.6, 0.03],
      [-0.3, 0.26, 0.075],
    ] as const) {
      const y = boat.y + boat.size * down;
      ctx.moveTo(x + from * w + drift, y);
      ctx.lineTo(x + to * w + drift, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}
