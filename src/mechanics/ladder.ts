/**
 * Stip's ladder (docs/PLAN.md §3.3), written the way school counts: 10 × 4 = 40, 20 × 4 = 80 … with
 * 100 × 4 and 200 × 4 on top when the hundreds are wanted. On the summit page the player fills it in,
 * rung by rung from the bottom; later it is a tool beside the monster, already filled.
 */
import type { Rect } from '../core/layout';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';

export interface LadderSetup {
  /** The number the ladder is for: 4 in 10 × 4. */
  divisor: number;
  /** The rungs, bottom first: 10, 20, 30 … and perhaps 100, 200. */
  rungs: readonly number[];
}

export class LadderView {
  setupNow: LadderSetup | null = null;
  empty = true;
  /** The products typed so far, bottom rung first. */
  private values: number[] = [];
  /** How far the newest number has popped in, 0 to 1. */
  private pop = 1;
  private away = 0;

  constructor(private area: Rect) {}

  setup(s: LadderSetup, values: readonly number[] = []): void {
    this.setupNow = s;
    this.values = values.slice();
    this.empty = false;
    this.pop = 1;
    this.away = 0;
  }

  clear(): void {
    this.setupNow = null;
    this.empty = true;
    this.values = [];
  }

  /** How many rungs are filled in. */
  get filled(): number {
    return this.values.length;
  }

  /** A rung was typed right: its number pops in, and the next rung up waits. */
  async playRung(scope: Scope, value: number): Promise<void> {
    if (!this.setupNow) return;
    this.values.push(value);
    this.pop = 0;
    await scope.run(240, (k) => (this.pop = k), ease.outBack);
    this.pop = 1;
    await scope.wait(160);
  }

  async leave(scope: Scope): Promise<void> {
    await scope.wait(500);
    await scope.run(480, (k) => (this.away = k), ease.inQuad);
    this.clear();
  }

  update(_dt: number): void {}

  draw(ctx: CanvasRenderingContext2D): void {
    const s = this.setupNow;
    if (!s || this.empty) return;
    const a = this.area;
    const n = s.rungs.length;
    const step = Math.min(74, (a.h - 60) / n);
    const w = 400;
    const x = a.x + a.w / 2 - w / 2;
    const bottom = a.y + a.h - 30 - (a.h - 60 - n * step) / 2;
    ctx.save();
    ctx.translate(0, -this.away * (a.h + 400));
    // the two rails
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    for (const rx of [x - 16, x + w + 16]) {
      ctx.beginPath();
      ctx.moveTo(rx, bottom + 18);
      ctx.lineTo(rx + (rx < x ? 10 : -10), bottom - n * step - 6);
      ctx.stroke();
    }
    s.rungs.forEach((times, i) => {
      const y = bottom - (i + 0.5) * step;
      const done = i < this.values.length;
      const now = i === this.values.length;
      ctx.fillStyle = done ? '#ffe9b0' : now ? '#fffdf2' : 'rgba(255, 253, 242, 0.55)';
      ctx.strokeStyle = now ? C.coral : 'rgba(34, 29, 43, 0.5)';
      ctx.lineWidth = now ? 4 : 2.5;
      roundRectPath(ctx, x, y - step * 0.36, w, step * 0.72, 10);
      ctx.fill();
      ctx.stroke();
      const size = Math.min(36, step * 0.5);
      const text = `${times} × ${s.divisor} =`;
      drawText(ctx, text, x + w * 0.42, y + 1, {
        size,
        weight: 700,
        font: FONT_NUM,
        color: C.ink,
        alpha: done || now ? 1 : 0.4,
        align: 'right',
      });
      if (done) {
        const k = i === this.values.length - 1 ? this.pop : 1;
        drawText(ctx, String(this.values[i]), x + w * 0.46, y + 1, {
          size: size * k,
          weight: 700,
          font: FONT_NUM,
          color: C.ink,
          align: 'left',
        });
      } else if (now) {
        ctx.strokeStyle = C.coral;
        ctx.lineWidth = 3;
        roundRectPath(ctx, x + w * 0.46, y - size * 0.55, size * 2.4, size * 1.1, 7);
        ctx.stroke();
      }
    });
    ctx.restore();
  }
}
