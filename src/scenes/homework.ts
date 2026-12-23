/**
 * Stip's homework: a sheet of ruled school paper on the page. The lines of the working, which are tapped and
 * corrected, are in src/ui/Homework.tsx; this draws the paper under them and the confetti over a sheet put right.
 */
import { PAGE_H, PAGE_W } from '../core/layout';
import { createRng } from '../core/rng';
import { Particles } from '../engine/particles';
import { C, Sketcher } from '../engine/sketch';
import type { Scene } from '../engine/stage';

/** Where the working is written, in page units: the first line's top, and the room for all of them. */
export const HW_TOP = 300;
export const HW_ROOM = 640;
export const HW_LEFT = 170;
export const HW_WIDTH = 770;

/** The height of one line of the working: roomy for a short one, tighter for a long one. */
export const rowHeight = (lines: number): number => Math.min(104, HW_ROOM / Math.max(6, lines));

const CONFETTI = [C.coral, C.yellow, C.green, C.blue, C.violet, C.pink] as const;

export class HomeworkScene implements Scene {
  private bits = new Particles();
  private ruling: Path2D | null = null;
  private margin: Path2D | null = null;

  constructor(private rows: number) {}

  /** A new sheet: its lines may be closer together. */
  setRows(rows: number): void {
    if (rows === this.rows) return;
    this.rows = rows;
    this.ruling = null;
  }

  /** The sheet is right. */
  cheer(): void {
    this.bits.confetti(CONFETTI);
  }

  /** The next sheet is a clean one. */
  sweep(): void {
    this.bits = new Particles();
  }

  update(dt: number): void {
    this.bits.update(dt);
  }

  /** Ruled by hand: one line under every row of writing, and on over the rest of the sheet. */
  private rule(): Path2D {
    const pen = new Sketcher(createRng(41));
    const row = rowHeight(this.rows);
    let d = '';
    for (let y = HW_TOP + row - 14; y < PAGE_H - 30; y += row)
      d += pen.seg([70, y], [PAGE_W - 40, y], 1.2, 6);
    for (let y = HW_TOP - 14; y > 60; y -= row) d += pen.seg([70, y], [PAGE_W - 40, y], 1.2, 6);
    this.margin = new Path2D(pen.seg([140, 16], [140, PAGE_H - 16], 1.2, 2));
    return new Path2D(d);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.ruling ??= this.rule();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#a9cdea';
    ctx.lineWidth = 2.5;
    ctx.stroke(this.ruling);
    if (this.margin) {
      ctx.strokeStyle = '#f2a0a8';
      ctx.lineWidth = 3;
      ctx.stroke(this.margin);
    }
    ctx.restore();
    this.bits.draw(ctx);
  }
}
