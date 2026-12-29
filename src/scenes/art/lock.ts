/**
 * The lock in the Canals: two tall wooden gates between brick walls. The picture of the page has them shut. When the
 * page is painted they swing open over it, and there is water behind them.
 */
import { createRng } from '../../core/rng';
import { C, drawProps, type Prop, type Pt, Sketcher } from '../../engine/sketch';
import { Art } from './scenery';

const FOOT = 262;
const TOP = 134;
const HALF = 92;
const WALL = 34;

const rect = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** Where a boat comes through: the middle of the gates, on the water. */
export const LOCK_MOUTH = { x: 500, y: FOOT - 2, w: HALF * 2, h: FOOT - TOP };

function doors(art: Art): void {
  for (const s of [-1, 1]) {
    const x = s < 0 ? 500 - HALF : 500;
    art.shape(rect(x, TOP + 8, HALF, FOOT - TOP - 8), {
      fill: '#a86f3f',
      gap: 7,
      w: 7,
      angle: 88,
      smooth: false,
    });
    const boards = art.prop();
    for (const k of [0.25, 0.5, 0.75])
      boards.lines.push(art.sk.seg([x + HALF * k, TOP + 14], [x + HALF * k, FOOT - 4], 1, 0));
    // a beam from the hinge up to the middle, as on every lock gate
    boards.lines.push(art.sk.seg([500 + s * HALF, FOOT - 22], [500 + s * 4, TOP + 40], 1, 0));
    for (const y of [TOP + 24, FOOT - 22])
      art.shape(rect(x + 1, y - 6, HALF - 2, 12), {
        fill: '#7a4a2a',
        gap: 4,
        w: 5,
        angle: 0,
        smooth: false,
      });
  }
}

function walls(art: Art): void {
  for (const s of [-1, 1]) {
    const x = s < 0 ? 500 - HALF - WALL : 500 + HALF;
    art.shape(rect(x, TOP - 6, WALL, FOOT - TOP + 10), {
      fill: '#c96a4a',
      gap: 6,
      w: 7,
      angle: 35,
      smooth: false,
    });
    const bricks = art.prop();
    for (let i = 1; i < 6; i++) {
      const y = TOP - 6 + i * 23;
      bricks.thin.push(art.sk.seg([x + 3, y], [x + WALL - 3, y], 0.8, 0));
      const mid = x + WALL * (i % 2 ? 0.35 : 0.65);
      bricks.thin.push(art.sk.seg([mid, y - 21], [mid, y - 2], 0.6, 0));
    }
    // a stone on top of each wall
    art.shape(rect(x - 5, TOP - 18, WALL + 10, 14), {
      fill: '#d9d2c4',
      gap: 6,
      w: 6,
      angle: 10,
      smooth: false,
    });
  }
}

/** The lock, shut. */
export function lockGates(art: Art): void {
  doors(art);
  walls(art);
}

/** The lock while its gates open, and after that. */
export class OpenLock {
  /** From 0, shut, to 1, wide open. */
  open = 0;
  private doors: Prop[];
  private walls: Prop[];

  constructor() {
    const d = new Art(new Sketcher(createRng('lock-doors')));
    doors(d);
    this.doors = d.props;
    const w = new Art(new Sketcher(createRng('lock-walls')));
    walls(w);
    this.walls = w.props;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.open <= 0) return;
    const [x, y, w, h] = [500 - HALF, TOP + 8, HALF * 2, FOOT - TOP - 8];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    // what is behind it: the sky, a green bank far away, and the canal going on
    ctx.fillStyle = '#d4ecf7';
    ctx.fillRect(x, y, w, h);
    const far = y + h * 0.5;
    ctx.fillStyle = '#8fc46a';
    ctx.beginPath();
    ctx.ellipse(500 - 46, far, 74, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(500 + 60, far, 66, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b9fdc';
    ctx.fillRect(x, far, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [a, b, l] of [
      [-58, 14, 22],
      [20, 20, 30],
      [-30, 32, 34],
      [44, 42, 26],
    ] as const) {
      ctx.moveTo(500 + a, far + b);
      ctx.lineTo(500 + a + l, far + b);
    }
    ctx.stroke();
    ctx.restore();
    // each gate is its half of the picture of the shut ones, narrower the further it has swung
    for (const s of [-1, 1]) {
      const hinge = 500 + s * HALF;
      ctx.save();
      ctx.translate(hinge, 0);
      ctx.scale(1 - this.open * 0.8, 1);
      ctx.translate(-hinge, 0);
      ctx.beginPath();
      ctx.rect(s < 0 ? 500 - HALF - 6 : 500, TOP, HALF + 6, FOOT - TOP + 6);
      ctx.clip();
      drawProps(ctx, this.doors, 'colour');
      ctx.restore();
    }
    drawProps(ctx, this.walls, 'colour');
    ctx.save();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(500 - HALF, TOP + 8);
    ctx.lineTo(500 - HALF, FOOT);
    ctx.moveTo(500 + HALF, TOP + 8);
    ctx.lineTo(500 + HALF, FOOT);
    ctx.stroke();
    ctx.restore();
  }
}
