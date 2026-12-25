/**
 * The speed test (docs/PLAN.md §6.2): a hundred living drawings on the page for ten seconds. It measures the
 * script time of every frame and how many frames came late, and says so in numbers a grown-up can read out.
 */
import { signal } from '@preact/signals';
import { PAGE_H, PAGE_W } from '../core/layout';
import { FrameCache, type Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { livingOf } from '../draw/shown';
import { C } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';

export interface SpeedResult {
  frames: number;
  /** Script time per frame in milliseconds: the middle frame, and the frame 95% of frames are quicker than. */
  median: number;
  p95: number;
  /** The share of frames that took longer than 25 ms to arrive, 0 to 1. */
  late: number;
  /** Frames per second over the whole test. */
  fps: number;
  /** How many drawings were on the page. */
  drawings: number;
}

/** The last result, for the grown-ups page to show again. */
export const lastSpeed = signal<SpeedResult | null>(null);

const COUNT = 100;
const LATE_MS = 25;

const at = (sorted: readonly number[], q: number): number =>
  sorted.length ? (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] as number) : 0;

export class SpeedScene implements Scene {
  /** Seconds left, for the panel beside the page. */
  readonly left = signal(0);
  readonly result = signal<SpeedResult | null>(null);
  private frames = new FrameCache();
  private cast: Living[] = [];
  private script: number[] = [];
  private gaps: number[] = [];
  private began = 0;
  private last = 0;
  private start = 0;
  private t = 0;

  constructor(
    drawings: Drawing[],
    private readonly ms = 10_000,
  ) {
    this.left.value = Math.ceil(ms / 1000);
    for (let i = 0; i < COUNT; i++) {
      const l = livingOf(drawings[i % drawings.length] as Drawing, this.frames);
      l.size = 78;
      l.x = 60 + (i % 10) * ((PAGE_W - 120) / 9);
      l.y = 130 + Math.floor(i / 10) * ((PAGE_H - 190) / 9);
      l.facing = i % 2 ? 1 : -1;
      this.cast.push(l);
    }
  }

  enter(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.start = performance.now();
  }

  exit(): void {
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
  }

  update(dt: number): void {
    this.began = performance.now();
    this.t += dt;
    this.cast.forEach((l, i) => {
      l.update(dt);
      // everybody bobs, out of step, so every drawing is drawn anew every frame
      l.lift = Math.abs(Math.sin(this.t / 260 + i * 0.7)) * 16;
      l.rot = Math.sin(this.t / 420 + i) * 0.08;
    });
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    for (const l of this.cast) l.draw(ctx, stage.pagePixelScale);
    if (this.result.value) return;
    const now = performance.now();
    // the first frames build the pictures: they are not what the test is about
    if (now - this.start > 400) {
      this.script.push(now - this.began);
      if (this.last) this.gaps.push(now - this.last);
    }
    this.last = now;
    const gone = now - this.start;
    this.left.value = Math.max(0, Math.ceil((this.ms - gone) / 1000));
    if (gone >= this.ms) this.finish(gone);
  }

  private finish(gone: number): void {
    const script = this.script.slice().sort((a, b) => a - b);
    const res: SpeedResult = {
      frames: script.length,
      median: at(script, 0.5),
      p95: at(script, 0.95),
      late: this.gaps.length ? this.gaps.filter((g) => g > LATE_MS).length / this.gaps.length : 0,
      fps: gone > 400 ? (script.length * 1000) / (gone - 400) : 0,
      drawings: this.cast.length,
    };
    this.result.value = res;
    lastSpeed.value = res;
  }
}
