/** The cover of the sketchbook: the title, whose book it is, the hero and helper, and two doors. */
import { PAGE_W, type Rect } from '../core/layout';
import { createRng } from '../core/rng';
import { standIn } from '../draw/doodles';
import { FrameCache, Living } from '../draw/living';
import { type Drawing, isEmpty } from '../draw/model';
import { crowned } from '../draw/shown';
import { drawText, FONT_NUM } from '../engine/paper';
import { C, drawProps, ellipsePts, type Pt, Sketcher } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import type { Scope } from '../engine/tween';
import { Art } from './art/scenery';

export const DOORS: Record<'adventure' | 'pages', Rect> = {
  adventure: { x: 96, y: 430, w: 300, h: 430 },
  pages: { x: 604, y: 430, w: 300, h: 430 },
};

const GROUND = 862;

function arch(r: Rect): Pt[] {
  const rad = r.w / 2;
  const pts: Pt[] = [[r.x, r.y + r.h]];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    pts.push([r.x + rad + Math.cos(a) * rad, r.y + rad - Math.sin(a) * rad]);
  }
  pts.push([r.x + r.w, r.y + r.h]);
  return pts;
}

/** The words on the cover. Asked for at every frame, so a change of language shows at once. */
export type CoverLabel = (which: 'title' | 'adventure' | 'pages') => string;

/** How much room the player's name has on the cover, in page units. */
const NAME_BAND = { w: 520, h: 118 };

export class CoverScene implements Scene {
  private layer: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
  private frames = new FrameCache();
  private scope: Scope | null = null;
  readonly hero: Living;
  readonly helper: Living;
  private name: Living;

  constructor(
    drawings: { hero?: Drawing; helper?: Drawing; name?: Drawing; crown?: Drawing | null },
    private label: CoverLabel,
  ) {
    const use = (d: Drawing | undefined, id: string, kind: Drawing['kind']) =>
      d && !isEmpty(d) ? d : standIn(id, kind);
    this.hero = new Living(use(drawings.hero, 'hero', 'hero'), this.frames);
    this.helper = new Living(use(drawings.helper, 'helper', 'helper'), this.frames);
    this.name = new Living(use(drawings.name, 'name', 'name'), this.frames);
    this.hero.size = 250;
    if (drawings.crown) crowned(this.hero, drawings.crown, this.frames);
    this.hero.x = 448;
    this.hero.y = 968;
    this.helper.size = 150;
    this.helper.x = 580;
    this.helper.y = 978;
    // The name has the band between the line under the title and the tops of the doors: a written name is
    // wide and may fill it from side to side, a tall drawing is held to the band's height and stays off the
    // title.
    this.name.size = 1;
    this.name.size = Math.min(NAME_BAND.w / this.name.width, NAME_BAND.h / this.name.height);
    this.name.x = PAGE_W / 2;
    this.name.y = 372;
  }

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.relayout(stage);
    void (async () => {
      this.hero.drawn = 0;
      this.helper.drawn = 0;
      await scope.wait(250);
      await this.hero.drawItself(scope, 1100);
      await this.helper.drawItself(scope, 900);
      this.helper.look = { x: this.hero.x, y: this.hero.y - 200 };
    })();
  }

  exit(): void {
    this.scope?.dispose();
    this.scope = null;
    if (this.layer) this.layer.canvas.width = 0;
    this.layer = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
    const art = new Art(new Sketcher(createRng(31)));
    // a strip of floor for everyone to stand on
    art.shape(
      [
        [-10, GROUND],
        [PAGE_W + 10, GROUND - 6],
        [PAGE_W + 10, 1040],
        [-10, 1040],
      ],
      { fill: C.sand, gap: 13, w: 12, angle: -8, thin: true, amp: 2 },
    );
    const door = (r: Rect, color: string, knobLeft: boolean) => {
      art.shape(arch({ x: r.x - 16, y: r.y - 16, w: r.w + 32, h: r.h + 16 }), {
        fill: C.wood,
        gap: 9,
        w: 9,
        angle: 80,
      });
      art.shape(arch(r), { fill: color, gap: 11, w: 12, angle: -55 });
      const kx = knobLeft ? r.x + 44 : r.x + r.w - 44;
      art.shape(ellipsePts(kx, r.y + r.h * 0.6, 15, 15, 12), { fill: C.yellow, smooth: true, gap: 5, w: 6 });
      art.pad(r.x - 6, r.y + r.w * 0.5 - 4, r.w + 12, 78, 16, C.white);
    };
    door(DOORS.adventure, C.green, false);
    door(DOORS.pages, C.blue, true);
    // the title's underline, like a swipe of marker
    const p = art.prop();
    p.fills.push({
      d: art.sk.smooth(
        [
          [188, 232],
          [420, 244],
          [640, 230],
          [820, 240],
        ],
        { amp: 2, passes: 1 },
      ),
      color: C.coral,
      w: 16,
      op: 0.9,
    });
    this.layer = stage.makePageLayer();
    drawProps(this.layer.ctx, art.props, 'colour');
  }

  update(dt: number): void {
    this.hero.update(dt);
    this.helper.update(dt);
    this.name.update(dt);
  }

  tap(x: number, y: number): void {
    if (!this.scope || this.scope.busy) return;
    for (const s of [this.hero, this.helper]) {
      if (Math.abs(x - s.x) < s.width * 0.55 && y < s.y + 10 && y > s.y - s.height - 10 && s.drawn >= 1) {
        void s.react(this.scope, 'cheer');
        return;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    if (this.layer)
      ctx.drawImage(this.layer.canvas, 0, 0, PAGE_W, this.layer.canvas.height / stage.pagePixelScale);
    drawText(ctx, this.label('title'), PAGE_W / 2, 150, {
      size: 118,
      weight: 700,
      font: FONT_NUM,
      align: 'center',
      color: C.ink,
    });
    for (const [key, r] of Object.entries(DOORS) as ['adventure' | 'pages', Rect][]) {
      const text = this.label(key);
      drawText(ctx, text, r.x + r.w / 2, r.y + r.w * 0.5 + 36, {
        size: text.length > 14 ? 34 : 40,
        weight: 600,
        font: FONT_NUM,
        align: 'center',
        color: C.ink,
      });
    }
    this.name.draw(ctx, stage.pagePixelScale);
    this.helper.draw(ctx, stage.pagePixelScale);
    this.hero.draw(ctx, stage.pagePixelScale);
  }
}
