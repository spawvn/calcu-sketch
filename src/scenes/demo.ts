/** The first scene: a grey polder that takes colour wherever the page is tapped. Used by the shell checks. */
import { createRng } from '../core/rng';
import { RevealLayers } from '../engine/reveal';
import { C, Sketcher } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import type { Scope } from '../engine/tween';
import { Art } from './art/scenery';

export function polderArt(seed = 20261222): Art {
  const art = new Art(new Sketcher(createRng(seed)));
  const hz = 300;
  art.sky(hz);
  art.cloud(130, 108, 0.74);
  art.cloud(640, 122, 0.82);
  art.cloud(930, 232, 0.5);
  art.sun(868, 108, 44);
  art.ground(hz, C.green);
  art.tree(74, hz + 2, 132);
  art.windmill(752, hz + 2);
  art.sails(752, hz + 2 - 140, (24 * Math.PI) / 180);
  art.house(560, hz + 2, 78, 48);
  art.tree(640, hz + 3, 98);
  art.tree(948, hz + 2, 116);
  const colours = [C.red, C.pink, C.yellow, C.red, C.orange, C.pink];
  const xs = [36, 98, 160, 254, 322, 400, 460, 522, 590, 668, 718, 808, 866, 916, 968];
  xs.forEach((x, i) => {
    art.tulip(
      x + art.sk.rs(6),
      362 + art.sk.rs(22),
      42 + art.sk.rnd(10),
      colours[i % colours.length] as string,
    );
  });
  art.tufts(40, { x: 14, y: hz + 90, w: 972, h: 620 });
  return art;
}

export class DemoScene implements Scene {
  private layers: RevealLayers | null = null;
  private scope: Scope | null = null;
  private art = polderArt();
  /** How many taps have spread colour: read by the shell test. */
  spots = 0;

  enter(stage: Stage): void {
    this.scope = stage.scope.child();
    this.layers = new RevealLayers(stage, this.art.props, 7);
  }

  exit(): void {
    this.scope?.dispose();
  }

  relayout(stage: Stage): void {
    this.layers?.rebuild(stage);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.layers?.draw(ctx);
  }

  tap(x: number, y: number): void {
    this.revealAt(x, y);
  }

  revealAt(x: number, y: number, r = 170): void {
    if (!this.layers || !this.scope) return;
    this.spots++;
    void this.layers.reveal(this.scope, x, y, r);
  }
}
