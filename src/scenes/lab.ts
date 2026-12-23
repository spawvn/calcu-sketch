/** A workbench behind ?debug: one mechanic on an empty page, driven from the console and the tests. */
import { FrameCache } from '../draw/living';
import type { Drawing } from '../draw/model';
import type { Scene, Stage } from '../engine/stage';
import type { Scope } from '../engine/tween';
import { type StampSetup, StampView } from '../mechanics/stamp';

export class LabScene implements Scene {
  private frames = new FrameCache();
  scope: Scope | null = null;
  readonly stamp: StampView;

  constructor(helper: Drawing) {
    this.stamp = new StampView(this.frames, helper, { x: 50, y: 150, w: 900, h: 700 });
    this.stamp.setup({ rows: 6, perRow: 7, support: 'see', picture: 'rows' });
  }

  /** Lays out a sum and plays one outcome: 'right', or a typed number that is wrong. */
  async play(setup: StampSetup, typed: number | 'right' | 'wild' | null): Promise<void> {
    const scope = this.scope;
    if (!scope) return;
    this.stamp.setup(setup);
    if (typed === null) return;
    if (typed === 'right') {
      await this.stamp.playRight(scope);
      return;
    }
    if (typed === 'wild') await this.stamp.playWild(scope);
    else if (typed < this.stamp.total) await this.stamp.playTooFew(scope, typed);
    else await this.stamp.playTooMany(scope, typed);
  }

  enter(stage: Stage): void {
    this.scope = stage.scope.child();
    this.frames.pagePx = stage.pagePixelScale;
  }

  exit(): void {
    this.scope?.dispose();
    this.scope = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
  }

  tap(x: number, y: number): void {
    if (this.scope) this.stamp.handStamp(this.scope, x, y);
  }

  update(dt: number): void {
    this.stamp.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.stamp.draw(ctx, stage.pagePixelScale);
  }
}
