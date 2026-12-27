/**
 * The Big Cheese's tower: whole cheeses in rows, like a wall, with himself on top. One cheese for every sum of his
 * page. They leave one at a time, from the top row down, and he sinks a little whenever a row is gone.
 */
import { drawText, FONT_NUM } from '../../engine/paper';
import { C } from '../../engine/sketch';

/** Cheeses side by side in a full row, and how much room the whole tower has. */
const PER_ROW = 4;
const ROOM = 108;

export interface Cheese {
  x: number;
  y: number;
  /** Which cheese it is: it decides its wax. */
  n: number;
}

/** How many cheeses each row holds, from the bottom up: as even as it goes, the wider rows at the bottom. */
export function rowsOf(planned: number): number[] {
  const n = Math.max(1, planned);
  const rows = Math.ceil(n / PER_ROW);
  const few = Math.floor(n / rows);
  return Array.from({ length: rows }, (_, i) => few + (i < n % rows ? 1 : 0));
}

export class CheeseTower {
  /** Half the width and half the height of one cheese. */
  readonly rx: number;
  readonly ry: number;
  private rows: number[];

  constructor(
    planned: number,
    private x: number,
    private base: number,
  ) {
    this.rows = rowsOf(planned);
    const h = Math.min(40, ROOM / this.rows.length);
    this.ry = h / 2;
    this.rx = Math.min(38, h * 1.05);
  }

  /** The cheeses that are still there when `left` are, bottom row first. A row empties from its two ends inwards. */
  standing(left: number): Cheese[] {
    const out: Cheese[] = [];
    let n = 0;
    this.rows.forEach((wide, row) => {
      const here = Math.max(0, Math.min(wide, left - n));
      // which of the row are left: the middle ones stay longest
      const order = Array.from({ length: wide }, (_, i) => i).sort(
        (a, b) => Math.abs(a - (wide - 1) / 2) - Math.abs(b - (wide - 1) / 2) || a - b,
      );
      for (const i of order.slice(0, here).sort((a, b) => a - b))
        out.push({
          x: this.x + (i - (wide - 1) / 2) * this.rx * 2,
          y: this.base - (row + 0.5) * this.ry * 2,
          n: n + i,
        });
      n += wide;
    });
    return out;
  }

  /** The one that goes next when `left` are there. */
  next(left: number): Cheese {
    const after = this.standing(left - 1);
    return (
      this.standing(left).find((c) => !after.some((a) => a.n === c.n)) ?? { x: this.x, y: this.base, n: 0 }
    );
  }

  /** Where the top of the tower is while `left` cheeses are there. */
  top(left: number): number {
    let n = 0;
    let rows = 0;
    for (const wide of this.rows) {
      if (left <= n) break;
      n += wide;
      rows++;
    }
    return this.base - rows * this.ry * 2;
  }

  draw(ctx: CanvasRenderingContext2D, left: number): void {
    // a market board under it all
    ctx.save();
    ctx.fillStyle = C.wood;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.rect(this.x - this.rx * (PER_ROW + 0.4), this.base, this.rx * (PER_ROW + 0.4) * 2, 9);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    for (const c of this.standing(left)) drawCheese(ctx, c.x, c.y, this.rx, this.ry, c.n);
  }
}

const WAX = [
  { side: '#ffcf4a', top: '#ffe48f', dark: '#e9a321' },
  { side: '#e2504c', top: '#f08a80', dark: '#a93234' },
  { side: '#ff9f1c', top: '#ffc36b', dark: '#d97a00' },
] as const;

/** A whole cheese lying flat, seen a little from above: a round belly of wax, a pale lid and a label. */
export function drawCheese(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  n = 0,
): void {
  const wax = WAX[n % WAX.length] as (typeof WAX)[number];
  const lid = ry * 0.36;
  const up = -ry + lid;
  const down = ry - lid * 0.7;
  const inner = rx * 0.86;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.5;
  const body = (): void => {
    ctx.beginPath();
    ctx.moveTo(-inner, up);
    ctx.bezierCurveTo(-rx * 1.04, up + ry * 0.3, -rx * 1.04, down - ry * 0.3, -inner, down);
    ctx.quadraticCurveTo(0, down + lid * 1.3, inner, down);
    ctx.bezierCurveTo(rx * 1.04, down - ry * 0.3, rx * 1.04, up + ry * 0.3, inner, up);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = wax.side;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = wax.dark;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(rx * 0.62, -ry, rx, ry * 2);
  ctx.restore();
  body();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, up, inner, lid, 0, 0, Math.PI * 2);
  ctx.fillStyle = wax.top;
  ctx.fill();
  ctx.stroke();
  // every third one has had a wedge taken out for tasting, and shows its holes; the others have a label
  if (n % 3 === 0) {
    ctx.beginPath();
    ctx.moveTo(-rx * 0.1, up);
    ctx.lineTo(-rx * 0.42, up + lid * 0.9);
    ctx.lineTo(-rx * 0.42, down + lid * 0.5);
    ctx.lineTo(-rx * 0.1, down - ry * 0.2);
    ctx.lineTo(rx * 0.3, down + lid * 0.56);
    ctx.lineTo(rx * 0.3, up + lid * 0.94);
    ctx.closePath();
    ctx.fillStyle = '#fff0a8';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-rx * 0.1, up);
    ctx.lineTo(-rx * 0.1, down - ry * 0.2);
    ctx.stroke();
    ctx.fillStyle = wax.dark;
    for (const [hx, hy, r] of [
      [-0.28, 0.16, 0.15],
      [0.08, 0.02, 0.13],
      [0.16, 0.46, 0.1],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(hx * rx, hy * ry, r * ry * 0.8, r * ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = C.white;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.04, ry * 0.26, rx * 0.36, ry * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawText(ctx, '★', -rx * 0.04, ry * 0.28, {
      size: ry * 0.62,
      weight: 700,
      font: FONT_NUM,
      color: wax.dark,
    });
  }
  ctx.restore();
}
