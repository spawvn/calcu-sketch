/**
 * What a small pile is made of in each place. A division fact comes back for practice in every place after the
 * Canals, and it wears what belongs there: little cheeses in the mountains, tulips in the fields, chocolates in
 * the castle, bread rolls at the Leftovers. The sum and the way it is acted out are the same everywhere.
 */
import { C } from '../../engine/sketch';

export type Goods = 'fish' | 'cheeses' | 'tulips' | 'chocolates' | 'rolls';

const PLACE: Record<number, Goods> = { 3: 'cheeses', 4: 'tulips', 5: 'chocolates', 6: 'rolls' };

/** What is shared out in a place. The Canals and the pages of no place in particular have the fish. */
export const goodsOf = (chapter: number): Goods => PLACE[chapter] ?? 'fish';

/** How far each stands out over the rim of what it is in, in halves of its own height: a tulip has a stem to stand on. */
export const RISE: Record<Goods, number> = {
  fish: 0.45,
  cheeses: 0.45,
  tulips: 1.35,
  chocolates: 0.75,
  rolls: 0.6,
};

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number): void => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
};

const both = (ctx: Ctx): void => {
  ctx.fill();
  ctx.stroke();
};

/** A little round cheese: a red one in shining wax, a yellow and an orange one with holes. Neighbours differ, to be counted. */
function cheese(ctx: Ctx, r: number, n: number): void {
  const [body, dark] = (
    [
      ['#ffd23f', '#dd9a1c'],
      ['#e8483f', '#b5312f'],
      ['#ffa23a', '#cf701c'],
    ] as const
  )[n % 3] as readonly [string, string];
  const outline = (): void => oval(ctx, 0, 0, r * 1.1, r * 0.96);
  outline();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.fillStyle = dark;
  if (n % 3 === 1) {
    // the shade under the wax, and its shine
    ctx.beginPath();
    ctx.moveTo(-r * 1.06, r * 0.24);
    ctx.quadraticCurveTo(0, r * 0.86, r * 1.06, r * 0.24);
    ctx.bezierCurveTo(r * 0.86, r * 1.2, -r * 0.86, r * 1.2, -r * 1.06, r * 0.24);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.save();
    ctx.rotate(-0.5);
    oval(ctx, -r * 0.2, -r * 0.6, r * 0.34, r * 0.13);
    ctx.fill();
    ctx.restore();
  } else
    for (const [x, y, k] of [
      [-0.42, -0.24, 0.24],
      [0.34, -0.42, 0.16],
      [0.3, 0.26, 0.27],
      [-0.4, 0.46, 0.14],
    ] as const) {
      oval(ctx, x * r, y * r, k * r * 1.1, k * r);
      ctx.fill();
    }
  outline();
  ctx.stroke();
}

/** A tulip on its stem. The stem is long enough to stand in a vase. */
function tulip(ctx: Ctx, r: number, n: number): void {
  const [petal, dark] = (
    [
      ['#ef5a6a', '#c23a55'],
      ['#ffc93c', '#ee9b24'],
      ['#b57bea', '#8450c4'],
      ['#ff9a4d', '#e06a2b'],
      ['#ff8fc0', '#dc5b98'],
    ] as const
  )[n % 5] as readonly [string, string];
  const w = ctx.lineWidth;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.7);
  ctx.lineTo(0, r * 2.9);
  ctx.lineWidth = w * 3.2;
  ctx.stroke();
  ctx.strokeStyle = '#4fa85a';
  ctx.lineWidth = w * 1.6;
  ctx.stroke();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = w;
  // the petal at the back, then the cup with its two points
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, 0);
  ctx.quadraticCurveTo(-r * 0.3, -r * 0.8, 0, -r * 1.12);
  ctx.quadraticCurveTo(r * 0.3, -r * 0.8, r * 0.5, 0);
  both(ctx);
  ctx.fillStyle = petal;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.95);
  ctx.bezierCurveTo(-r * 1.1, r * 0.9, -r * 0.98, -r * 0.2, -r * 0.74, -r * 0.98);
  ctx.quadraticCurveTo(-r * 0.3, -r * 0.75, 0, -r * 0.16);
  ctx.quadraticCurveTo(r * 0.3, -r * 0.75, r * 0.74, -r * 0.98);
  ctx.bezierCurveTo(r * 0.98, -r * 0.2, r * 1.1, r * 0.9, 0, r * 0.95);
  ctx.closePath();
  both(ctx);
}

/** A chocolate from a box: round, square or a heart, dark, milk or white, with a line of icing on it. */
function chocolate(ctx: Ctx, r: number, n: number): void {
  const [body, icing] = (
    [
      ['#7a4a2a', '#fff3dc'],
      ['#fff0d0', '#a8663a'],
      ['#a8663a', '#ff9fc4'],
      ['#5a3320', '#ffc93c'],
    ] as const
  )[n % 4] as readonly [string, string];
  const shape = n % 3;
  ctx.fillStyle = body;
  if (shape === 0) oval(ctx, 0, 0, r * 1.02, r * 0.96);
  else if (shape === 1) {
    ctx.beginPath();
    ctx.roundRect(-r * 0.95, -r * 0.9, r * 1.9, r * 1.8, r * 0.36);
  } else {
    ctx.beginPath();
    ctx.moveTo(0, r * 1.02);
    ctx.bezierCurveTo(-r * 1.5, r * 0.1, -r * 1.05, -r * 1.25, 0, -r * 0.5);
    ctx.bezierCurveTo(r * 1.05, -r * 1.25, r * 1.5, r * 0.1, 0, r * 1.02);
    ctx.closePath();
  }
  both(ctx);
  ctx.strokeStyle = icing;
  ctx.lineWidth *= 1.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.56, -r * 0.02);
  ctx.quadraticCurveTo(-r * 0.36, -r * 0.42, -r * 0.14, -r * 0.04);
  ctx.quadraticCurveTo(r * 0.04, r * 0.34, r * 0.24, -r * 0.04);
  ctx.quadraticCurveTo(r * 0.4, -r * 0.36, r * 0.58, -r * 0.06);
  ctx.stroke();
}

/** A bread roll: with a cross cut in it, with seeds, or with one long cut. */
function roll(ctx: Ctx, r: number, n: number): void {
  const kind = n % 3;
  const crust = (['#d9934a', '#c97f38', '#e2a45c'] as const)[kind] as string;
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.12, r * 0.42);
    ctx.bezierCurveTo(-r * 1.2, -r * 1.2, r * 1.2, -r * 1.2, r * 1.12, r * 0.42);
    ctx.quadraticCurveTo(r * 1.0, r * 0.92, 0, r * 0.9);
    ctx.quadraticCurveTo(-r * 1.0, r * 0.92, -r * 1.12, r * 0.42);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = crust;
  ctx.fill();
  oval(ctx, -r * 0.3, -r * 0.36, r * 0.42, r * 0.2);
  ctx.fillStyle = 'rgba(255, 236, 200, 0.6)';
  ctx.fill();
  path();
  ctx.stroke();
  if (kind === 1) {
    ctx.fillStyle = '#fff3dc';
    for (const [x, y] of [
      [-0.5, -0.1],
      [-0.1, -0.45],
      [0.12, 0],
      [0.48, -0.32],
      [0.62, 0.14],
      [-0.2, 0.3],
    ] as const) {
      oval(ctx, x * r, y * r, r * 0.13, r * 0.09);
      ctx.fill();
    }
    return;
  }
  ctx.strokeStyle = '#fbe3b4';
  ctx.lineWidth *= 1.7;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, r * 0.08);
  ctx.quadraticCurveTo(0, -r * 0.3, r * 0.55, r * 0.08);
  if (kind === 0) {
    ctx.moveTo(-r * 0.05, -r * 0.56);
    ctx.quadraticCurveTo(r * 0.1, -r * 0.1, 0, r * 0.4);
  }
  ctx.stroke();
}

const DRAW: Record<Exclude<Goods, 'fish'>, (ctx: Ctx, r: number, n: number) => void> = {
  cheeses: cheese,
  tulips: tulip,
  chocolates: chocolate,
  rolls: roll,
};

/** One of the goods, drawn round its middle: `r` is half its height. `n` says which one it is, so that neighbours differ. */
export function drawThing(
  ctx: Ctx,
  goods: Exclude<Goods, 'fish'>,
  x: number,
  y: number,
  r: number,
  n: number,
  rot: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.4, r * 0.12);
  DRAW[goods](ctx, r, n);
  ctx.restore();
}
