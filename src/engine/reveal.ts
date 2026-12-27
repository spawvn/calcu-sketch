/**
 * Colour gone, colour back. A scene is drawn twice into two cached layers, grey pencil and ink-and-marker,
 * and a mask of spreading blobs decides which one shows where.
 */
import { PAGE_H, PAGE_W } from '../core/layout';
import { createRng } from '../core/rng';
import { applyGrain, ctx2d, makeCanvas } from './paper';
import { C, drawProps, type Prop, Sketcher, smoothPath } from './sketch';
import type { Stage } from './stage';
import { ease, type Scope } from './tween';

interface Spot {
  x: number;
  y: number;
  r: number;
  /** Growth, 0 to 1. */
  k: number;
  path: Path2D;
}

const MASK_SCALE = 0.5;

export class RevealLayers {
  private grey!: HTMLCanvasElement;
  private colour!: HTMLCanvasElement;
  private mask!: HTMLCanvasElement;
  private out!: HTMLCanvasElement;
  private spots: Spot[] = [];
  private all = 0;
  private dirty = true;
  private sk: Sketcher;

  constructor(
    stage: Stage,
    private props: readonly Prop[],
    seed = 1,
  ) {
    this.sk = new Sketcher(createRng(seed));
    this.rebuild(stage);
  }

  /** Builds both layers at the current page size. Call again from Scene.relayout. */
  rebuild(stage: Stage): void {
    const g = stage.makePageLayer();
    g.ctx.fillStyle = C.paper;
    g.ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    drawProps(g.ctx, this.props, 'grey');
    g.ctx.globalCompositeOperation = 'multiply';
    g.ctx.globalAlpha = 0.55;
    g.ctx.fillStyle = C.greyWash;
    g.ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    g.ctx.globalCompositeOperation = 'source-over';
    g.ctx.globalAlpha = 1;
    applyGrain(g.ctx, 0.42);
    this.grey = g.canvas;

    const c = stage.makePageLayer();
    c.ctx.fillStyle = C.paper;
    c.ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    drawProps(c.ctx, this.props, 'colour');
    applyGrain(c.ctx, 0.42);
    this.colour = c.canvas;

    this.mask = makeCanvas(this.colour.width * MASK_SCALE, this.colour.height * MASK_SCALE);
    this.out = makeCanvas(this.colour.width, this.colour.height);
    this.dirty = true;
  }

  /** How much of the page is in colour, roughly, from 0 to 1. */
  get fraction(): number {
    if (this.all >= 1) return 1;
    const area = this.spots.reduce((a, s) => a + Math.PI * (s.r * s.k) ** 2, 0);
    return Math.min(1, area / (PAGE_W * PAGE_H));
  }

  /** Colour spreads out from a point. */
  reveal(scope: Scope, x: number, y: number, r: number, ms = 900): Promise<void> {
    // a hundred times too large: a path is written in tenths, which would make steps of so small a shape
    const pts = this.sk.blob(0, 0, 100, 100, 22, [
      [2, 0.08],
      [3, 0.07],
      [5, 0.05],
      [7, 0.03],
    ]);
    const spot: Spot = { x, y, r, k: 0, path: new Path2D(smoothPath(pts, true)) };
    this.spots.push(spot);
    return scope.run(
      ms,
      (k) => {
        spot.k = k;
        this.dirty = true;
      },
      ease.outBack,
    );
  }

  /** The whole page floods with colour. */
  revealAll(scope: Scope, ms = 1400): Promise<void> {
    return scope.run(
      ms,
      (k) => {
        this.all = k;
        this.dirty = true;
      },
      ease.inOutCubic,
    );
  }

  /** Jumps to all grey or all colour, without animation. */
  set(revealed: boolean): void {
    this.spots = [];
    this.all = revealed ? 1 : 0;
    this.dirty = true;
  }

  /** Puts back spots that were revealed earlier (when a page is resumed). */
  restore(spots: readonly { x: number; y: number; r: number }[]): void {
    for (const s of spots) {
      const pts = this.sk.blob(0, 0, 100, 100, 22);
      this.spots.push({ ...s, k: 1, path: new Path2D(smoothPath(pts, true)) });
    }
    this.dirty = true;
  }

  private compose(): void {
    const m = ctx2d(this.mask);
    const s = (this.mask.width / PAGE_W) * 1;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, this.mask.width, this.mask.height);
    m.fillStyle = '#000';
    for (const spot of this.spots) {
      if (spot.k <= 0) continue;
      const size = (s * spot.r * spot.k) / 100;
      m.setTransform(size, 0, 0, size, s * spot.x, s * spot.y);
      m.fill(spot.path);
    }
    if (this.all > 0) {
      // the flood: a big blob growing from the middle until it covers the corners
      m.setTransform(s, 0, 0, s, 0, 0);
      m.beginPath();
      m.arc(PAGE_W / 2, PAGE_H / 2, this.all * Math.hypot(PAGE_W, PAGE_H) * 0.56, 0, Math.PI * 2);
      m.fill();
    }
    const o = ctx2d(this.out);
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.globalCompositeOperation = 'source-over';
    o.clearRect(0, 0, this.out.width, this.out.height);
    o.drawImage(this.colour, 0, 0);
    o.globalCompositeOperation = 'destination-in';
    o.drawImage(this.mask, 0, 0, this.out.width, this.out.height);
    o.globalCompositeOperation = 'source-over';
    this.dirty = false;
  }

  /** Draws the page. The context is in page units. */
  draw(ctx: CanvasRenderingContext2D): void {
    if (this.all >= 1) {
      ctx.drawImage(this.colour, 0, 0, PAGE_W, PAGE_H);
      return;
    }
    ctx.drawImage(this.grey, 0, 0, PAGE_W, PAGE_H);
    if (this.spots.length === 0 && this.all <= 0) return;
    if (this.dirty) this.compose();
    ctx.drawImage(this.out, 0, 0, PAGE_W, PAGE_H);
  }
}
