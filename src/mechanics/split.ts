/**
 * Split rows (docs/PLAN.md §3.3): 6 × 14 is 6 × 10 in one colour and 6 × 4 in another. The player types
 * both parts, then the total. Tens stand as stacks, so 4 × 67 fits on the page as well.
 */
import type { Rect } from '../core/layout';
import { type FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';
import { drawStack } from './props';

export interface SplitSetup {
  /** 6 in 6 × 14. */
  rows: number;
  /** 14 in 6 × 14: the tens become stacks, the ones stand alone. */
  each: number;
}

export interface SplitHooks {
  stamp?(n: number): void;
  row?(n: number): void;
}

interface Tag {
  x: number;
  y: number;
  text: string;
  k: number;
  alpha: number;
}

const TENS = '#fff1b8';
const ONES = '#cfe6fb';

export class SplitView {
  setupNow: SplitSetup | null = null;
  empty = true;
  /** How many of the three steps are done: 0 to 3. */
  done = 0;
  /** How far each block is filled, in rows (fractions while it fills). */
  private filled = [0, 0];
  private tags: (Tag | null)[] = [null, null, null];
  private ones: Living[] = [];
  private away = 0;

  constructor(
    private frames: FrameCache,
    private drawing: Drawing,
    private area: Rect,
  ) {}

  setDrawing(d: Drawing): void {
    this.drawing = d;
  }

  private get tens(): number {
    return Math.floor((this.setupNow?.each ?? 0) / 10);
  }

  private get units(): number {
    return (this.setupNow?.each ?? 0) % 10;
  }

  /** Where everything goes: two blocks side by side, the tens on the left. */
  private get grid() {
    const s = this.setupNow as SplitSetup;
    const a = this.area;
    const cols = this.tens + this.units;
    const gap = 34;
    const cell = Math.min(78, (a.w - 60 - gap) / Math.max(cols, 1), (a.h - 218) / s.rows);
    const w = cols * cell + gap;
    const x0 = a.x + (a.w - w) / 2;
    const y0 = a.y + 124 + (a.h - 218 - s.rows * cell) / 2;
    return { cell, gap, x0, y0, tensW: this.tens * cell, onesX: x0 + this.tens * cell + gap };
  }

  setup(s: SplitSetup, values: readonly number[] = []): void {
    this.setupNow = s;
    this.empty = false;
    this.away = 0;
    this.ones = [];
    this.tags = [null, null, null];
    this.filled = [0, 0];
    this.done = 0;
    // a page picked up again shows the parts that were already typed
    values.slice(0, 2).forEach((v, i) => {
      this.filled[i] = s.rows;
      this.tags[i] = this.tagFor(i, v);
      this.done = i + 1;
    });
    if (this.done >= 2) this.standOnes(s.rows);
  }

  clear(): void {
    this.setupNow = null;
    this.empty = true;
    this.ones = [];
    this.tags = [null, null, null];
  }

  private tagFor(part: number, value: number): Tag {
    const g = this.grid;
    const s = this.setupNow as SplitSetup;
    const x = part === 0 ? g.x0 + g.tensW / 2 : g.onesX + (this.units * g.cell) / 2;
    return { x, y: g.y0 + s.rows * g.cell + 44, text: String(value), k: 1, alpha: 1 };
  }

  private standOnes(rows: number): void {
    const g = this.grid;
    this.ones = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < this.units; c++) {
        const one = new Living(this.drawing, this.frames);
        one.size = g.cell * 0.9;
        one.x = g.onesX + (c + 0.5) * g.cell;
        one.y = g.y0 + (r + 1) * g.cell - 3;
        this.ones.push(one);
      }
    }
  }

  /** A part was typed right: its block fills, row by row, and the number lands under it. */
  async playPart(scope: Scope, value: number, hooks: SplitHooks = {}): Promise<void> {
    const s = this.setupNow;
    if (!s || this.done >= 2) return;
    const part = this.done;
    if (part === 1) {
      this.standOnes(s.rows);
      for (const one of this.ones) one.alpha = 0;
    }
    for (let r = 0; r < s.rows; r++) {
      hooks.row?.(r + 1);
      await scope.run(s.rows > 6 ? 90 : 130, (k) => {
        this.filled[part] = r + k;
        if (part === 1) {
          for (let c = 0; c < this.units; c++) {
            const one = this.ones[r * this.units + c];
            if (one) one.alpha = k;
          }
        }
      });
    }
    this.filled[part] = s.rows;
    const tag = this.tagFor(part, value);
    tag.k = 0;
    this.tags[part] = tag;
    await scope.run(220, (k) => (tag.k = k), ease.outBack);
    this.done = part + 1;
    await scope.wait(250);
  }

  /** The total was typed right: the two numbers slide together and become one. */
  async playTotal(scope: Scope, value: number): Promise<void> {
    const s = this.setupNow;
    const [a, b] = this.tags;
    if (!s || !a || !b) return;
    const mid = (a.x + b.x) / 2;
    const ax = a.x;
    const bx = b.x;
    await scope.run(
      320,
      (k) => {
        a.x = ax + (mid - ax) * k;
        b.x = bx + (mid - bx) * k;
        a.alpha = 1 - k;
        b.alpha = 1 - k;
      },
      ease.inOutQuad,
    );
    const sum: Tag = { x: mid, y: a.y, text: String(value), k: 0, alpha: 1 };
    this.tags[2] = sum;
    await scope.run(260, (k) => (sum.k = 1 + 0.35 * Math.sin(k * Math.PI)), ease.outCubic);
    sum.k = 1;
    this.done = 3;
    void Promise.all(this.ones.slice(0, 8).map((one) => one.react(scope, 'cheer')));
    await scope.wait(500);
  }

  /** Everything rolls off the page to the right. */
  async leave(scope: Scope): Promise<void> {
    await scope.run(520, (k) => (this.away = k), ease.inQuad);
    this.clear();
  }

  update(dt: number): void {
    for (const one of this.ones) one.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    const s = this.setupNow;
    if (!s || this.empty) return;
    const g = this.grid;
    const shift = this.away * (this.area.w + 300);
    ctx.save();
    ctx.translate(shift, 0);
    ctx.globalAlpha = 1 - this.away * 0.6;
    const blocks = [
      { x: g.x0, n: this.tens, color: TENS, head: `${s.rows} × ${this.tens * 10}` },
      { x: g.onesX, n: this.units, color: ONES, head: `${s.rows} × ${this.units}` },
    ];
    // the sum it is all about, above the two blocks
    drawText(ctx, `${s.rows} × ${s.each}`, this.area.x + this.area.w / 2, this.area.y + 34, {
      size: 44,
      weight: 700,
      font: FONT_NUM,
      color: C.ink,
    });
    blocks.forEach((b, part) => {
      if (b.n === 0) return;
      const w = b.n * g.cell;
      const h = s.rows * g.cell;
      // the block's ground, in its own colour
      ctx.fillStyle = b.color;
      ctx.strokeStyle = 'rgba(34, 29, 43, 0.45)';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, b.x - 8, g.y0 - 8, w + 16, h + 16, 14);
      ctx.fill();
      ctx.stroke();
      drawText(ctx, b.head, b.x + w / 2, g.y0 - 34, { size: 30, weight: 700, font: FONT_NUM, color: C.ink });
      // seats, as faint marks
      ctx.fillStyle = 'rgba(34, 29, 43, 0.16)';
      for (let r = 0; r < s.rows; r++) {
        for (let c = 0; c < b.n; c++) {
          ctx.beginPath();
          ctx.ellipse(
            b.x + (c + 0.5) * g.cell,
            g.y0 + (r + 1) * g.cell - 6,
            g.cell * 0.3,
            4,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
      if (part === 0) {
        const rows = this.filled[0] ?? 0;
        for (let r = 0; r < Math.ceil(rows); r++) {
          const alpha = Math.min(1, rows - r);
          for (let c = 0; c < b.n; c++)
            drawStack(ctx, b.x + (c + 0.5) * g.cell, g.y0 + (r + 1) * g.cell - 3, g.cell * 0.92, 10, alpha);
        }
      }
    });
    for (const one of this.ones) one.draw(ctx, pagePx);
    for (const t of this.tags) {
      if (!t || t.k <= 0 || t.alpha <= 0) continue;
      const size = 46 * t.k;
      ctx.save();
      ctx.globalAlpha *= t.alpha;
      ctx.lineJoin = 'round';
      ctx.font = `700 ${size}px ${FONT_NUM}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = size * 0.28;
      ctx.strokeStyle = C.white;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.restore();
      drawText(ctx, t.text, t.x, t.y, { size, weight: 700, font: FONT_NUM, color: C.ink, alpha: t.alpha });
    }
    ctx.restore();
  }
}
