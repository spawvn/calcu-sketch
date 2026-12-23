/**
 * The Monster Workshop (docs/PLAN.md §3.7): the monster the player drew stands on the page, the ones that
 * were tamed before sit on the workbench. The buttons beside the page are in src/ui/Workshop.tsx.
 */
import { FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { drawText, FONT_NUM } from '../engine/paper';
import { RevealLayers } from '../engine/reveal';
import { C } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import type { Scope } from '../engine/tween';
import { pageArt } from './art/polder';

/** Where the tamed monsters sit on the bench, between the bottles and the plan on the wall. */
const SEATS = [400, 480, 560, 640];

export class WorkshopScene implements Scene {
  private frames = new FrameCache();
  private layers: RevealLayers | null = null;
  private scope: Scope | null = null;
  /** The monster to take on, in the middle of the page. Null while none has been drawn. */
  readonly monster: Living | null;
  private shelf: Living[] = [];
  private t = 0;

  constructor(
    bench: Drawing | null,
    tamed: readonly Drawing[],
    /** The one that was tamed just now: it cheers on the bench. */
    private readonly cheer: string | undefined,
  ) {
    if (bench) {
      const m = new Living(bench, this.frames);
      m.alive = true;
      m.size = 400;
      m.x = 500;
      m.y = 800;
      this.monster = m;
    } else this.monster = null;
    tamed.slice(0, SEATS.length).forEach((d, i) => {
      const l = new Living(d, this.frames);
      l.size = 96;
      l.x = SEATS[i] as number;
      l.y = 232;
      this.shelf.push(l);
    });
  }

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.frames.pagePx = stage.pagePixelScale;
    this.layers = new RevealLayers(stage, pageArt('workshop').props, 7);
    // the workshop is always in colour
    void this.layers.revealAll(scope, 500);
    const hero = this.shelf.find((l) => l.drawing.id === this.cheer);
    if (hero) void scope.wait(500).then(() => hero.react(scope, 'cheer'));
  }

  exit(): void {
    this.scope?.dispose();
    this.scope = null;
    this.layers = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
    this.layers?.rebuild(stage);
  }

  /** A poke makes a monster jump: the one in the middle, or one on the bench. */
  tap(x: number, y: number): void {
    const scope = this.scope;
    if (!scope) return;
    for (const l of [...this.shelf, ...(this.monster ? [this.monster] : [])]) {
      if (Math.abs(x - l.x) <= l.width / 2 + 14 && y <= l.y + 14 && y >= l.y - l.height - 14) {
        void l.pop(scope);
        return;
      }
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.monster?.update(dt);
    for (const l of this.shelf) l.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.layers?.draw(ctx);
    for (const l of this.shelf) l.draw(ctx, stage.pagePixelScale);
    // where the monster stands: a round mat, with a question mark on it while there is no monster yet
    ctx.save();
    ctx.fillStyle = 'rgba(34, 29, 43, 0.1)';
    ctx.beginPath();
    ctx.ellipse(500, 806, 250, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (this.monster) this.monster.draw(ctx, stage.pagePixelScale);
    else {
      ctx.save();
      ctx.strokeStyle = C.pencil;
      ctx.lineWidth = 5;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.ellipse(500, 600, 170, 200, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawText(ctx, '?', 500, 600 + Math.sin(this.t / 500) * 8, {
        size: 190,
        weight: 700,
        font: FONT_NUM,
        color: C.pencil,
      });
    }
  }
}
