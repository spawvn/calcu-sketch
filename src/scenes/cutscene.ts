/** A short piece of story: a picture, a few lines from Stip, and a tap to go on. Never longer than 20 seconds. */
import { signal } from '@preact/signals';
import { clearCaption, say, sayFrom } from '../app/talk';
import { PAGE_W } from '../core/layout';
import { FrameCache, Living } from '../draw/living';
import { type Drawing, isEmpty } from '../draw/model';
import { crowned, livingOf, roomFor } from '../draw/shown';
import { RevealLayers } from '../engine/reveal';
import { C } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import { ease, type Scope } from '../engine/tween';
import type { Key } from '../i18n';
import { sfx } from '../platform/audio';
import { Eraser } from './art/eraser';
import { castleArt } from './art/places';
import { pageArt } from './art/polder';

export interface CutsceneDef {
  lines: readonly Key[];
  /** Which picture: a page theme, or 'castle'. */
  picture: string;
  /** Stip drops onto the page before he speaks. */
  drop?: boolean;
  /** The Evil Eraser lies on the castle. */
  villain?: boolean;
  /** The ending: the castle in colour, the Eraser small and tame, and a parade of the player's drawings. */
  ending?: boolean;
}

export const CUTSCENES: Record<string, CutsceneDef> = {
  arrive: { lines: ['intro.1', 'intro.2', 'intro.3', 'intro.4'], picture: 'blank-page', drop: true },
  eraser: { lines: ['eraser.1', 'eraser.2', 'eraser.3', 'eraser.4'], picture: 'castle', villain: true },
  ending: { lines: ['ending.1', 'ending.2', 'ending.3', 'ending.4'], picture: 'castle', ending: true },
};

export class CutScene implements Scene {
  /** The line being said, counted from 0; -1 before Stip is there. */
  readonly at = signal(-1);
  private scope: Scope | null = null;
  private layers: RevealLayers | null = null;
  private frames = new FrameCache();
  private villain: Eraser | null = null;
  private cast: Living[] = [];
  private dot = { x: PAGE_W / 2, y: -60, r: 30, on: false, sx: 1, sy: 1 };
  private over = false;
  /** The ending's parade: everything the player drew, walking past in a row that never ends. */
  readonly parade: Living[] = [];

  constructor(
    readonly def: CutsceneDef,
    drawings: { hero?: Drawing; helper?: Drawing; all?: Drawing[]; crown?: Drawing | null },
    private onEnd: () => void,
  ) {
    if (def.ending) {
      // small, tame, and relieved
      const b = new Eraser(936);
      b.x = 500;
      // sitting on the wall between his towers
      b.y = 270;
      b.rx = 92;
      b.ry = 56;
      b.mood = 'giggle';
      b.tamed = true;
      this.villain = b;
      // a drawing that was wiped clean is not in the parade: of a spot, only its cow would walk by
      const all = (drawings.all ?? []).filter((d) => !isEmpty(d));
      const everyone = all.length ? all : [drawings.hero, drawings.helper].filter((d): d is Drawing => !!d);
      // the crown is on the hero's head; it walks by itself only when there is no hero to wear it
      const worn = everyone.some((d) => d.kind === 'hero') ? drawings.crown?.id : undefined;
      const cast = everyone.filter((d) => d.id !== worn);
      cast.forEach((d, i) => {
        const l = livingOf(d, this.frames);
        if (d.kind === 'hero' && drawings.crown) crowned(l, drawings.crown, this.frames);
        l.alive = true;
        l.size = d.kind === 'hero' ? 170 : 130 * roomFor(d);
        l.x = 1100 + i * 190;
        l.y = 930 - (i % 2) * 26;
        l.facing = -1;
        this.parade.push(l);
      });
    }
    if (def.villain) {
      const b = new Eraser(936);
      b.x = 500;
      // asleep on top of his castle: the towers and the wall stay in sight underneath him
      b.y = 170;
      b.rx = 220;
      b.ry = 88;
      b.mood = 'asleep';
      b.belly = '936';
      this.villain = b;
      // the hero and the helper watch from the foot of the hill
      const place = (d: Drawing | undefined, x: number, size: number) => {
        if (!d) return;
        const l = new Living(d, this.frames);
        l.size = size;
        l.x = x;
        l.y = 940;
        l.look = { x: 500, y: 300 };
        this.cast.push(l);
      };
      place(drawings.hero, 300, 170);
      place(drawings.helper, 440, 110);
    }
  }

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.frames.pagePx = stage.pagePixelScale;
    const art = this.def.picture === 'castle' ? castleArt() : pageArt(this.def.picture);
    this.layers = new RevealLayers(stage, art.props, 5);
    if (this.def.ending) {
      sfx('win');
      void this.layers.revealAll(scope, 1600);
    }
    clearCaption();
    void this.begin(scope);
  }

  private async begin(scope: Scope): Promise<void> {
    if (this.def.drop) {
      const d = this.dot;
      d.on = true;
      await scope.wait(350);
      await scope.run(520, (k) => (d.y = -60 + k * 720), ease.inQuad);
      sfx('pop');
      await scope.run(140, (k) => {
        d.sy = 1 - 0.45 * Math.sin(k * Math.PI);
        d.sx = 1 + 0.35 * Math.sin(k * Math.PI);
      });
      await scope.run(360, (k) => (d.y = 660 - Math.sin(k * Math.PI) * 150));
      await scope.run(420, (k) => {
        d.x = PAGE_W / 2 + k * 640;
        d.y = 660 - Math.sin(k * Math.PI) * 260;
      });
      d.on = false;
    } else await scope.wait(500);
    this.next();
  }

  /** On to the next line; after the last one the scene is over. */
  next(): void {
    if (this.over) return;
    const n = this.at.peek() + 1;
    const key = this.def.lines[n];
    if (!key) {
      this.finish();
      return;
    }
    this.at.value = n;
    // what the Eraser says himself is in a bubble under him
    if (this.villain) sayFrom(key, { x: this.villain.x, y: this.villain.y + this.villain.ry });
    else say(key);
    if (this.villain && n === 1 && this.scope) {
      // the belly with its number swells a little when Stip points it out
      const b = this.villain;
      void this.scope.run(900, (k) => (b.sx = 1 + Math.sin(k * Math.PI) * 0.06));
    }
  }

  finish(): void {
    if (this.over) return;
    this.over = true;
    clearCaption();
    this.onEnd();
  }

  tap(): void {
    if (this.at.peek() >= 0) this.next();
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

  update(dt: number): void {
    this.villain?.update(dt);
    for (const l of this.cast) l.update(dt);
    if (this.def.ending) {
      // the parade walks from right to left and comes round again
      const span = Math.max(1300, this.parade.length * 190 + 200);
      for (const l of this.parade) {
        l.update(dt);
        l.x -= dt * 0.09;
        if (l.x < -140) l.x += span;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.layers?.draw(ctx);
    this.villain?.draw(ctx);
    for (const l of this.cast) l.draw(ctx, stage.pagePixelScale);
    for (const l of this.parade) if (l.x < 1140) l.draw(ctx, stage.pagePixelScale);
    const d = this.dot;
    if (d.on) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.sx, d.sy);
      ctx.fillStyle = C.coral;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
