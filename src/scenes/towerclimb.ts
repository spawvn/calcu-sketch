/**
 * The Ink Tower as it is seen on its page (docs/PLAN.md §3.7): a wall with a ladder, the climber on it, the
 * floors numbered as they go by, three spare ink drops, night falling with the height, and the parachute for
 * the way down. The tower fills the page from top to bottom, so the way already climbed is seen going down
 * behind the sheet of paper the sums are worked out on. The climber stays in the band above that sheet.
 */
import { PAGE_H } from '../core/layout';
import type { Living } from '../draw/living';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';

/** Where the climber's feet are: in the band above the sheet. */
const FEET = 204;
/** The sheet of paper the sums are worked out on, laid over the picture. */
const SHEET = { x: 30, y: 250, w: 940, h: PAGE_H - 250 - 22 };
const FLOOR_H = 112;
const WALL = { x0: 318, x1: 682 };
const INK = '#3b2a8c';
const WALL_COLOUR = '#6b5bb8';
const RUNG = 28;

const STARS: readonly [number, number, number][] = [
  [60, 40, 3],
  [150, 110, 2],
  [228, 30, 2.5],
  [270, 150, 2],
  [740, 36, 3],
  [800, 130, 2],
  [868, 70, 2.5],
  [948, 24, 2],
  [966, 160, 3],
  [110, 190, 2],
  [16, 330, 2.5],
  [984, 420, 2],
  [12, 560, 2],
  [988, 640, 3],
  [18, 800, 2.5],
  [982, 900, 2],
  [300, 1012, 2],
  [700, 1010, 2.5],
];

/** Clouds: where they hang at the start, how big, and how fast they fall behind as the tower is climbed. */
const CLOUDS: readonly { x: number; y: number; s: number; far: number }[] = [
  { x: 150, y: 60, s: 0.7, far: 0.3 },
  { x: 850, y: 130, s: 0.55, far: 0.22 },
  { x: 790, y: -70, s: 0.8, far: 0.36 },
  { x: 120, y: -190, s: 0.6, far: 0.26 },
];

export class TowerClimb {
  /** Floors climbed, as shown: it moves smoothly from one floor to the next. */
  at = 0;
  /** Spare drops left, and the one that is falling away (0 to 1). */
  drops = 3;
  private spent: { i: number; k: number } | null = null;
  /** The way down: 0 to 1 while the parachute is open. */
  private chute = 0;
  private sway = 0;
  private t = 0;
  /** The highest floor ever reached: a flag marks it on the wall. 0 when there is none yet. */
  best = 0;

  constructor(
    readonly climber: Living,
    private readonly maxDrops: number,
  ) {
    climber.size = 92;
    climber.x = 500;
    climber.y = FEET;
    climber.alive = true;
  }

  /** Puts the picture where a climb that was left stands. */
  restore(height: number, drops: number): void {
    this.at = height;
    this.drops = drops;
  }

  /** One floor up: the wall slides down past the climber. */
  async climb(scope: Scope, height: number): Promise<void> {
    const from = this.at;
    if (height <= from) return;
    void this.climber.pop(scope, 0.12);
    await scope.run(520, (k) => (this.at = from + (height - from) * k), ease.inOutQuad);
    this.at = height;
  }

  /** A spare drop absorbs a mistake: it falls away. */
  async spend(scope: Scope, left: number): Promise<void> {
    const drop = { i: left, k: 0 };
    this.spent = drop;
    this.drops = left;
    await scope.run(520, (k) => (drop.k = k), ease.inQuad);
    this.spent = null;
  }

  /** The drops are used up: the parachute opens and the climber floats down to the ground. */
  async fall(scope: Scope): Promise<void> {
    const from = this.at;
    await scope.run(260, (k) => (this.chute = k), ease.outBack);
    const ms = Math.min(3200, 1100 + from * 110);
    await scope.run(
      ms,
      (k) => {
        this.at = from * (1 - k);
        this.sway = Math.sin(k * Math.PI * (2 + Math.min(4, from / 4))) * (1 - k);
      },
      ease.inOutQuad,
    );
    this.at = 0;
    this.sway = 0;
    await scope.run(220, (k) => (this.chute = 1 - k));
    this.chute = 0;
  }

  update(dt: number): void {
    this.t += dt;
    this.climber.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    const { at } = this;
    ctx.save();

    // night falls with the height, and the stars come out
    const night = Math.min(0.66, at / 60);
    if (night > 0) {
      ctx.fillStyle = `rgba(26, 20, 64, ${night})`;
      ctx.fillRect(0, 0, 1000, PAGE_H);
    }
    if (night > 0.14) {
      ctx.fillStyle = C.white;
      for (const [x, y, r] of STARS) {
        ctx.globalAlpha = Math.min(1, (night - 0.14) * 3) * (0.6 + 0.4 * Math.sin(this.t / 700 + x));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // clouds fall behind, slower than the wall, and come round again
    for (const c of CLOUDS) {
      const span = PAGE_H + 240;
      const y = ((((c.y + at * FLOOR_H * c.far + 120) % span) + span) % span) - 120;
      const x = c.x + Math.sin(this.t / 4000 + c.x) * 14;
      ctx.fillStyle = `rgba(255, 253, 246, ${0.9 - night * 0.5})`;
      ctx.beginPath();
      ctx.ellipse(x - 34 * c.s, y + 6 * c.s, 44 * c.s, 24 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 8 * c.s, y - 12 * c.s, 50 * c.s, 32 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 50 * c.s, y + 8 * c.s, 38 * c.s, 22 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // the ground, while it is still in sight
    const ground = FEET + at * FLOOR_H;
    if (ground < PAGE_H) {
      ctx.fillStyle = C.green;
      ctx.fillRect(0, ground, 1000, PAGE_H - ground);
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, ground);
      ctx.lineTo(1000, ground);
      ctx.stroke();
    }

    // the wall and its bricks
    const top = Math.min(PAGE_H, ground);
    ctx.fillStyle = WALL_COLOUR;
    ctx.fillRect(WALL.x0, 0, WALL.x1 - WALL.x0, top);
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.22)';
    ctx.lineWidth = 2;
    const shift = (at * FLOOR_H) % (RUNG * 2);
    ctx.beginPath();
    for (let y = FEET + shift - RUNG * 2 * 10, row = 0; y < top; y += RUNG, row++) {
      if (y < 0) continue;
      ctx.moveTo(WALL.x0, y);
      ctx.lineTo(WALL.x1, y);
      for (let x = WALL.x0 + (row % 2 ? 46 : 0); x < WALL.x1; x += 92) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, Math.min(top, y + RUNG));
      }
    }
    ctx.stroke();

    // the way in, at the foot of the wall
    if (ground < PAGE_H + 90) {
      const dx = WALL.x0 + 74;
      ctx.fillStyle = INK;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx - 26, ground);
      ctx.lineTo(dx - 26, ground - 50);
      ctx.arc(dx, ground - 50, 26, Math.PI, 0);
      ctx.lineTo(dx + 26, ground);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.yellow;
      ctx.beginPath();
      ctx.arc(dx + 13, ground - 34, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // every floor in sight: a ledge, its number, a lit window
    // one floor below the edge of the page as well: its number and its window still reach up into sight
    const lowest = Math.max(1, Math.ceil(at - (PAGE_H - FEET) / FLOOR_H) - 1);
    for (let n = lowest; n <= Math.floor(at) + 3; n++) {
      const y = FEET + (at - n) * FLOOR_H;
      if (y < -20 || y > PAGE_H + FLOOR_H) continue;
      ctx.fillStyle = '#8a7bd2';
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.rect(WALL.x0 - 12, y, WALL.x1 - WALL.x0 + 24, 10);
      ctx.fill();
      ctx.stroke();
      drawText(ctx, String(n), WALL.x0 + 74, y - 44, {
        size: n > 99 ? 44 : 56,
        weight: 700,
        font: FONT_NUM,
        color: C.white,
        alpha: 0.9,
      });
      const wx = WALL.x1 - 74;
      ctx.fillStyle = C.yellow;
      ctx.beginPath();
      ctx.moveTo(wx - 22, y - 16);
      ctx.lineTo(wx - 22, y - 56);
      ctx.arc(wx, y - 56, 22, Math.PI, 0);
      ctx.lineTo(wx + 22, y - 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx, y - 78);
      ctx.lineTo(wx, y - 16);
      ctx.moveTo(wx - 22, y - 46);
      ctx.lineTo(wx + 22, y - 46);
      ctx.stroke();
    }

    // the flag on the floor that was never passed yet
    if (this.best > 0) {
      const y = FEET + (at - this.best) * FLOOR_H;
      if (y > -10 && y < PAGE_H + 100) {
        const x = WALL.x1 + 30;
        const wave = Math.sin(this.t / 420) * 5;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(WALL.x1 + 12, y + 5);
        ctx.lineTo(x, y + 5);
        ctx.lineTo(x, y - 88);
        ctx.stroke();
        ctx.fillStyle = C.red;
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y - 88);
        ctx.quadraticCurveTo(x + 34, y - 84 + wave, x + 68, y - 66 + wave * 0.6);
        ctx.quadraticCurveTo(x + 34, y - 54 - wave, x, y - 46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // the edges of the wall, and the ladder up the middle of it
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(WALL.x0, 0);
    ctx.lineTo(WALL.x0, top);
    ctx.moveTo(WALL.x1, 0);
    ctx.lineTo(WALL.x1, top);
    ctx.stroke();
    ctx.strokeStyle = '#a9744a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (const x of [462, 538]) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, top);
    }
    const rung = (at * FLOOR_H) % RUNG;
    for (let y = FEET + rung - RUNG * 10; y < top; y += RUNG) {
      if (y < 0) continue;
      ctx.moveTo(462, y);
      ctx.lineTo(538, y);
    }
    ctx.stroke();

    // the climber, under the parachute on the way down
    const c = this.climber;
    c.x = 500 + this.sway * 150;
    c.y = FEET;
    if (this.chute > 0) {
      const k = this.chute;
      const top0 = c.y - c.height - 64 * k;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const dx of [-66, -22, 22, 66]) {
        ctx.moveTo(c.x + dx * k, top0 + 34 * k);
        ctx.lineTo(c.x + dx * 0.12, c.y - c.height * 0.72);
      }
      ctx.stroke();
      const stripes = [C.red, C.yellow, C.red, C.yellow];
      stripes.forEach((colour, i) => {
        const a0 = Math.PI + (i * Math.PI) / stripes.length;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(c.x, top0 + 36 * k);
        ctx.ellipse(c.x, top0 + 36 * k, 74 * k, 46 * k, 0, a0, a0 + Math.PI / stripes.length);
        ctx.closePath();
        ctx.fill();
      });
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(c.x, top0 + 36 * k, 74 * k, 46 * k, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.stroke();
    }
    // the sheet the sums are worked out on: the tower shows through it faintly
    ctx.fillStyle = 'rgba(251, 245, 230, 0.87)';
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.4)';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16);
    ctx.fill();
    ctx.stroke();
    for (const [tx, turn] of [
      [SHEET.x + 70, -0.06],
      [SHEET.x + SHEET.w - 70, 0.05],
    ] as const) {
      ctx.save();
      ctx.translate(tx, SHEET.y);
      ctx.rotate(turn);
      ctx.fillStyle = 'rgba(255, 201, 60, 0.8)';
      ctx.fillRect(-36, -11, 72, 22);
      ctx.restore();
    }

    c.draw(ctx, pagePx);

    // the spare drops, top right: the ones that are left are full
    for (let i = 0; i < this.maxDrops; i++) {
      const x = 800 + i * 62;
      const falling = this.spent?.i === i ? this.spent.k : 0;
      const full = i < this.drops || falling > 0;
      this.drop(ctx, x, 54 + falling * falling * 240, full, falling > 0 ? 1 - falling * 0.4 : 1);
    }
    ctx.restore();
  }

  private drop(ctx: CanvasRenderingContext2D, x: number, y: number, full: boolean, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x, y - 30);
    ctx.bezierCurveTo(x + 6, y - 14, x + 20, y - 4, x + 20, y + 10);
    ctx.arc(x, y + 10, 20, 0, Math.PI);
    ctx.bezierCurveTo(x - 20, y - 4, x - 6, y - 14, x, y - 30);
    ctx.closePath();
    if (full) {
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.strokeStyle = C.white;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x - 2, y + 8, 11, Math.PI * 0.62, Math.PI * 0.96);
      ctx.stroke();
    } else {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255, 253, 246, 0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(34, 29, 43, 0.5)';
      ctx.lineDashOffset = 6;
      ctx.stroke();
    }
    ctx.restore();
  }
}
