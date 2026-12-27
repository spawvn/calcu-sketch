/**
 * The gate of the Ink Castle: two doors with a lock on them, in an arch in the wall. The picture of the page has it
 * shut. When the player's key has turned in the lock, the open gate is drawn over it, its doors swinging inwards.
 */
import { createRng } from '../../core/rng';
import { C, drawProps, ellipsePts, type Prop, type Pt, polyPath, Sketcher } from '../../engine/sketch';
import { Art } from './scenery';

const FOOT = 236;
const HALF = 62;
const HIGH = 86;
/** The keyhole, in page units. */
export const LOCK = { x: 500, y: 196 };

const arch = (): Pt[] => {
  const pts: Pt[] = [
    [500 + HALF, FOOT],
    [500 - HALF, FOOT],
  ];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * (1 - i / 16);
    pts.push([500 + Math.cos(a) * HALF, FOOT - HIGH * (0.34 + 0.66 * Math.sin(a))]);
  }
  return pts;
};

/** The two doors, shut. */
export function gateDoors(art: Art): void {
  art.shape(arch(), { fill: '#a86f3f', gap: 7, w: 7, angle: 88, smooth: false });
  const boards = art.prop();
  for (const x of [462, 481, 519, 538]) boards.lines.push(art.sk.seg([x, FOOT - 66], [x, FOOT - 2], 1, 0));
  boards.lines.push(art.sk.seg([500, FOOT - HIGH], [500, FOOT], 0.6, 0));
  for (const y of [FOOT - 56, FOOT - 14])
    art.shape(
      [
        [500 - HALF + 2, y - 4],
        [500 + HALF - 2, y - 4],
        [500 + HALF - 2, y + 4],
        [500 - HALF + 2, y + 4],
      ],
      { fill: '#7d8794', gap: 4, w: 5, angle: 0, smooth: false },
    );
  // the lock, large enough to see that the gate has one
  art.shape(ellipsePts(LOCK.x, LOCK.y, 14, 16, 14), {
    fill: C.yellow,
    gap: 4,
    w: 5,
    angle: 30,
    smooth: true,
  });
  // the keyhole is a line as well as a dark shape, so that it is there before the page has its colour
  const hole = art.prop();
  const shape: Pt[] = [
    [LOCK.x - 2.5, LOCK.y],
    [LOCK.x - 4, LOCK.y - 5],
    [LOCK.x, LOCK.y - 8],
    [LOCK.x + 4, LOCK.y - 5],
    [LOCK.x + 2.5, LOCK.y],
    [LOCK.x + 4, LOCK.y + 8],
    [LOCK.x - 4, LOCK.y + 8],
  ];
  hole.solid.push({ d: polyPath(shape), fill: C.ink });
  hole.lines.push(polyPath(shape));
}

/** The gate while it opens, and after that. */
export class OpenGate {
  /** From 0, shut, to 1, wide open. */
  open = 0;
  private doors: Prop[];
  private way = new Path2D(`${polyPath(arch())}Z`);

  constructor() {
    const art = new Art(new Sketcher(createRng('gate')));
    gateDoors(art);
    this.doors = art.props;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.open <= 0) return;
    ctx.save();
    ctx.clip(this.way);
    // what is behind it: lamplight, and the stairs of the next page
    const light = ctx.createRadialGradient(500, FOOT - 50, 4, 500, FOOT - 40, 90);
    light.addColorStop(0, '#ffe9a3');
    light.addColorStop(0.55, '#c99be8');
    light.addColorStop(1, '#5b3f9c');
    ctx.fillStyle = light;
    ctx.fillRect(430, FOOT - HIGH - 4, 140, HIGH + 8);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const w = 50 - i * 7;
      ctx.fillStyle = i % 2 ? '#d9cdef' : '#c9b8e8';
      ctx.fillRect(500 - w, FOOT - 10 - i * 10, w * 2, 10);
      ctx.strokeRect(500 - w, FOOT - 10 - i * 10, w * 2, 10);
    }
    ctx.restore();
    // each door is its half of the picture of the shut gate, narrower the further it has swung
    for (const s of [-1, 1]) {
      const hinge = 500 + s * HALF;
      ctx.save();
      ctx.translate(hinge, 0);
      ctx.scale(1 - this.open * 0.74, 1);
      ctx.translate(-hinge, 0);
      ctx.beginPath();
      ctx.rect(s < 0 ? 500 - HALF - 6 : 500, FOOT - HIGH - 8, HALF + 6, HIGH + 12);
      ctx.clip();
      drawProps(ctx, this.doors, 'colour');
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.4;
    ctx.lineJoin = 'round';
    ctx.stroke(this.way);
    ctx.restore();
  }
}
