/**
 * Food: what is cut up and shared out on the division pages. A thing and not a someone: it has no face, and
 * nothing that is cut in this game has one, the rubber of the Evil Eraser aside. It has a blot's handles
 * (where it is, how big, the number written on it), so it stands wherever the maths pictures expect something
 * that holds a number.
 *
 * What is cut is long: a slab of cake, a bar of chocolate, a loaf. It gets shorter with every chunk that
 * comes off, and along what is left a cut at 400 of 584 lies where 400 is. Round food is cut into equal slices,
 * which is another sum.
 * What is dealt out one by one is a pile: a wheel of cheese, or a tub of fish. The fish are not food: they go for
 * a trip in the boats, and nothing cuts them.
 */
import { drawText, FONT_NUM, roundRectPath } from '../../engine/paper';
import { C } from '../../engine/sketch';

export type FoodKind = 'cake' | 'chocolate' | 'loaf' | 'fish' | 'cheese';

const SPONGE = '#f7dfa9';
const JAM = '#d9475b';
const CREAM = '#fffaf0';
const CHOCOLATE = '#6f4326';
const GROOVE = '#4e2c17';
const CRUST = '#a9662f';
const CRUMB = '#f1d6a2';
const SCALES = ['#f58a5b', '#5fb7d4', '#f6c445', '#8fcf9a'] as const;
const TUB = '#c98d55';
const HOOP = '#8a5a34';
const WHEEL = '#ffd75e';
const RIND = '#e9a321';

/** A colour made deep enough for white numbers to be read on it. */
export function deep(hex: string): string {
  let [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  const light = () => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  for (let n = 0; n < 8 && light() > 0.58; n++) {
    r = Math.round(r * 0.9 + 0x22 * 0.1);
    g = Math.round(g * 0.9 + 0x1d * 0.1);
    b = Math.round(b * 0.9 + 0x2b * 0.1);
  }
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** The colour of a piece of each food, of the lumps that fly from it and of the crumbs it leaves. */
export function foodColour(kind: FoodKind, icing: string): string {
  if (kind === 'chocolate') return CHOCOLATE;
  if (kind === 'loaf') return CRUST;
  if (kind === 'fish') return '#24708f';
  if (kind === 'cheese') return '#b97a00';
  return deep(icing);
}

/** A number that reads on light food: dark, with a pale edge round it. */
function numberOnLight(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.font = `700 ${size}px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.28;
  ctx.strokeStyle = C.white;
  ctx.strokeText(text, x, y);
  ctx.restore();
  drawText(ctx, text, x, y, { size, weight: 700, font: FONT_NUM, color: C.ink });
}

/**
 * A piece cut off a food, drawn round the origin: `r` is half its height. Its left side is the cut face. The
 * number on it is written by whoever draws the piece, in white.
 */
export function drawPiece(ctx: CanvasRenderingContext2D, kind: FoodKind, icing: string, r: number): void {
  const w = r * 2.4;
  const h = r * 1.72;
  const face = r * 0.46;
  ctx.save();
  ctx.lineJoin = 'round';
  roundRectPath(ctx, -w / 2, -h / 2, w, h, r * 0.24);
  ctx.fillStyle = foodColour(kind, icing);
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (kind === 'cake') {
    // the sponge under the icing, and on the cut face the layers with jam between them
    ctx.fillStyle = SPONGE;
    ctx.fillRect(-w / 2, h * 0.3, w, h * 0.2);
    ctx.fillRect(-w / 2, -h / 2, face, h);
    ctx.fillStyle = JAM;
    ctx.fillRect(-w / 2, -h * 0.06, face, h * 0.12);
  } else if (kind === 'chocolate') {
    ctx.fillStyle = '#8c5a36';
    ctx.fillRect(-w / 2, -h / 2, face, h);
    ctx.strokeStyle = GROOVE;
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(-w / 2 + face, 0);
    ctx.lineTo(w / 2, 0);
    ctx.stroke();
  } else {
    // a slice of the loaf: the crumb shows where it was cut
    ctx.fillStyle = CRUMB;
    ctx.fillRect(-w / 2, -h / 2, face, h);
  }
  ctx.restore();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, r * 0.24);
  ctx.stroke();
  ctx.restore();
}

/**
 * One fish, drawn round its middle: `r` is half its height. `dir` is the side its nose points to. Fish are only
 * ever carried, never cut: that is why they may have an eye (docs/DECISIONS.md, 242).
 */
export function drawFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  n = 0,
  dir: 1 | -1 = 1,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(dir, 1);
  ctx.lineJoin = 'round';
  ctx.fillStyle = SCALES[n % SCALES.length] as string;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.5, r * 0.13);
  // the tail first, so that the body lies over it
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, 0);
  ctx.lineTo(-r * 1.95, -r * 0.8);
  ctx.quadraticCurveTo(-r * 1.6, 0, -r * 1.95, r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.4, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(r * 0.72, -r * 0.2, Math.max(1.2, r * 0.15), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export class Food {
  x = 500;
  y = 300;
  /** Half the width and half the height of the food. */
  rx = 160;
  ry = 90;
  kind: FoodKind = 'cake';
  /** The colour of the icing on a cake: the colour of the place, made deep enough for a white number. */
  color: string = C.red;
  /** 'giggle' makes it wobble; it has no other moods, and no face to show one. */
  mood: 'asleep' | 'awake' | 'giggle' | 'grumpy' = 'awake';
  /** The number written on it, if any. */
  belly = '';
  alpha = 1;
  /** How many fish are left in a tub of them. */
  count = Number.POSITIVE_INFINITY;
  /** Extra squash and stretch, set by tweens. */
  sx = 1;
  sy = 1;
  rot = 0;
  /** Where the number stood when the food was last drawn, up and down from its middle: a cut drawn over it goes faint there. */
  band: { top: number; bottom: number } | null = null;
  private t = 0;

  constructor(kind: FoodKind = 'cake') {
    this.kind = kind;
  }

  update(dt: number): void {
    this.t += dt;
  }

  /** How round the top corners are: a loaf has a domed top, the others are nearly square. */
  private get corner(): number {
    if (this.kind === 'loaf') return Math.min(this.ry * 0.9, this.rx * 0.5);
    return Math.min(this.rx, this.ry) * (this.kind === 'chocolate' ? 0.16 : 0.22);
  }

  /**
   * How far up and down the food reaches at `dx` from its middle, for a cut drawn straight through it: less
   * near the ends, where the corners are round.
   */
  span(dx: number): { top: number; bottom: number } {
    const r = this.corner;
    const over = Math.abs(dx) - (this.rx - r);
    const dip = over > 0 ? r - Math.sqrt(Math.max(0, r * r - over * over)) : 0;
    const base = this.kind === 'cake' ? this.ry * 0.86 : this.ry;
    return { top: -this.ry + dip, bottom: base };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.alpha <= 0) return;
    this.band = null;
    const jig = this.mood === 'giggle' ? Math.sin(this.t / 45) * 0.025 : 0;
    ctx.save();
    ctx.globalAlpha *= this.alpha;
    ctx.translate(this.x, this.y + this.ry);
    ctx.rotate(this.rot + jig);
    ctx.scale(this.sx, this.sy);
    ctx.translate(0, -this.ry);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (this.kind === 'cake') this.cake(ctx);
    else if (this.kind === 'chocolate') this.chocolate(ctx);
    else if (this.kind === 'loaf') this.loaf(ctx);
    else if (this.kind === 'fish') this.fish(ctx);
    else this.cheese(ctx);
    ctx.restore();
  }

  private get line(): number {
    return Math.max(2.5, Math.min(this.rx, this.ry) * 0.05);
  }

  /** The number, as large as the food has room for. `room` is the height it may take, `y` its middle. */
  private number(ctx: CanvasRenderingContext2D, y: number, room: number, light: boolean): void {
    if (!this.belly) return;
    const size = Math.min(room, (this.rx * 1.5) / Math.max(2, this.belly.length));
    this.band = { top: y - size * 0.46, bottom: y + size * 0.46 };
    if (light) numberOnLight(ctx, this.belly, 0, y, size);
    else drawText(ctx, this.belly, 0, y, { size, weight: 700, font: FONT_NUM, color: C.white, alpha: 0.96 });
  }

  /** A long slab of cake on a board: sponge in two layers with jam between, icing over it, cream on top. */
  private cake(ctx: CanvasRenderingContext2D): void {
    const { rx, ry } = this;
    const r = this.corner;
    const base = ry * 0.86;
    // the board it stands on
    ctx.fillStyle = C.wood;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    roundRectPath(ctx, -rx - ry * 0.16, base - 2, rx * 2 + ry * 0.32, ry * 0.16 + 2, ry * 0.07);
    ctx.fill();
    ctx.stroke();
    // the sponge
    const body = (): void => {
      ctx.beginPath();
      ctx.moveTo(-rx, base);
      ctx.lineTo(-rx, -ry + r);
      ctx.quadraticCurveTo(-rx, -ry, -rx + r, -ry);
      ctx.lineTo(rx - r, -ry);
      ctx.quadraticCurveTo(rx, -ry, rx, -ry + r);
      ctx.lineTo(rx, base);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = SPONGE;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = JAM;
    ctx.fillRect(-rx, ry * 0.5, rx * 2, ry * 0.1);
    // the icing, running down in drips of two lengths
    const edge = ry * 0.26;
    const drips = Math.max(3, Math.round((rx * 2) / (ry * 0.62)));
    const step = (rx * 2) / drips;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.moveTo(-rx - 2, -ry - 2);
    ctx.lineTo(rx + 2, -ry - 2);
    ctx.lineTo(rx + 2, edge);
    for (let i = drips; i > 0; i--) {
      const x1 = -rx + i * step;
      const x0 = x1 - step;
      const low = edge + ry * (i % 2 ? 0.2 : 0.11);
      ctx.bezierCurveTo(x1 - step * 0.1, low, x0 + step * 0.1, low, x0, edge);
    }
    ctx.closePath();
    ctx.fill();
    // a shine along the top
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = Math.max(4, ry * 0.08);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.84, -ry * 0.8);
    ctx.lineTo(-rx * 0.3, -ry * 0.8);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    body();
    ctx.stroke();
    this.number(ctx, -ry * 0.34, ry * 0.86, false);
  }

  /** A bar of chocolate in squares, lying on its wrapper. */
  private chocolate(ctx: CanvasRenderingContext2D): void {
    const { rx, ry } = this;
    const r = this.corner;
    // the wrapper it lies on, folded open: a strip of silver paper showing under it
    ctx.fillStyle = '#e9e6ee';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    roundRectPath(ctx, -rx - ry * 0.14, ry * 0.72, rx * 2 + ry * 0.28, ry * 0.36, ry * 0.08);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, -rx, -ry, rx * 2, ry * 2, r);
    ctx.fillStyle = CHOCOLATE;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the squares: one groove along the bar, and one across it for every square
    const cols = Math.max(2, Math.round((rx * 2) / (ry * 1.05)));
    const step = (rx * 2) / cols;
    ctx.lineWidth = Math.max(2.5, ry * 0.06);
    for (const [colour, shift] of [
      [GROOVE, 0],
      ['rgba(255, 255, 255, 0.16)', ctx.lineWidth * 0.8],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-rx, shift);
      ctx.lineTo(rx, shift);
      for (let i = 1; i < cols; i++) {
        ctx.moveTo(-rx + i * step + shift, -ry);
        ctx.lineTo(-rx + i * step + shift, ry);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(4, ry * 0.08);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.84, -ry * 0.8);
    ctx.lineTo(-rx * 0.3, -ry * 0.8);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    roundRectPath(ctx, -rx, -ry, rx * 2, ry * 2, r);
    ctx.stroke();
    if (this.belly) {
      // the number is pressed into the chocolate: dark round it, so the grooves do not run through it
      const size = Math.min(ry * 0.92, (rx * 1.5) / Math.max(2, this.belly.length));
      this.band = { top: -size * 0.46, bottom: size * 0.46 };
      ctx.save();
      ctx.font = `700 ${size}px ${FONT_NUM}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size * 0.3;
      ctx.strokeStyle = CHOCOLATE;
      ctx.strokeText(this.belly, 0, 0);
      ctx.restore();
      drawText(ctx, this.belly, 0, 0, { size, weight: 700, font: FONT_NUM, color: CREAM });
    }
  }

  /** A long loaf of bread with a domed top and cuts in the crust. */
  private loaf(ctx: CanvasRenderingContext2D): void {
    const { rx, ry } = this;
    const r = this.corner;
    const foot = Math.min(ry * 0.22, 12);
    const body = (): void => {
      ctx.beginPath();
      ctx.moveTo(-rx + foot, ry);
      ctx.lineTo(rx - foot, ry);
      ctx.quadraticCurveTo(rx, ry, rx, ry - foot);
      ctx.lineTo(rx, -ry + r);
      ctx.quadraticCurveTo(rx, -ry, rx - r, -ry);
      ctx.lineTo(-rx + r, -ry);
      ctx.quadraticCurveTo(-rx, -ry, -rx, -ry + r);
      ctx.lineTo(-rx, ry - foot);
      ctx.quadraticCurveTo(-rx, ry, -rx + foot, ry);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = CRUST;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // paler along the bottom, where the tin was
    ctx.fillStyle = 'rgba(255, 236, 190, 0.3)';
    ctx.fillRect(-rx, ry * 0.62, rx * 2, ry * 0.4);
    // the baker's cuts along the top
    const cuts = Math.max(2, Math.round((rx * 2) / (ry * 0.9)));
    ctx.strokeStyle = CRUMB;
    ctx.lineWidth = Math.max(4, ry * 0.09);
    ctx.beginPath();
    for (let i = 0; i < cuts; i++) {
      const x = -rx + ((i + 0.5) * rx * 2) / cuts;
      ctx.moveTo(x - ry * 0.16, -ry * 0.92);
      ctx.lineTo(x + ry * 0.16, -ry * 0.62);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    body();
    ctx.stroke();
    this.number(ctx, ry * 0.14, ry * 0.9, false);
  }

  /**
   * A tub with the fish that are waiting for a boat. While there are few enough to see one by one it holds exactly
   * as many as are left (`count`); a larger number is a heap that goes down with the tub.
   */
  private fish(ctx: CanvasRenderingContext2D): void {
    const { rx, ry } = this;
    const rim = ry * 0.02;
    const r = Math.min(ry * 0.36, 30);
    // from the back of the heap to the front: each row lower and wider than the one behind it
    const heap: { x: number; y: number; n: number; dir: 1 | -1; rot: number }[] = [];
    for (const [row, wide, up] of [
      [0, 0.34, 0.66],
      [1, 0.6, 0.34],
      [2, 0.78, 0.04],
    ] as const) {
      const n = Math.max(2, Math.round((rx * wide * 2) / (r * 1.7)));
      for (let i = 0; i < n; i++) {
        const k = (i / (n - 1)) * 2 - 1;
        heap.push({
          x: k * rx * wide,
          y: rim - ry * up - (1 - k * k) * ry * 0.06,
          n: row * 2 + i,
          dir: (i + row) % 2 ? 1 : -1,
          rot: k * 0.35 + (i % 2 ? 0.2 : -0.2),
        });
      }
    }
    if (this.count < heap.length) {
      // few enough to count: side by side over the rim, so that none hides another
      const per = Math.min(this.count, 5);
      for (let i = this.count - 1; i >= 0; i--) {
        const row = Math.floor(i / 5);
        const inRow = Math.min(per, this.count - row * 5);
        const x = ((i % 5) - (inRow - 1) / 2) * rx * 0.37;
        drawFish(ctx, x, rim - ry * (0.17 + row * 0.33), Math.min(r * 0.62, rx * 0.105), i, 1);
      }
    } else for (const f of heap) drawFish(ctx, f.x, f.y, r, f.n, f.dir, f.rot);
    // the tub, a little narrower at its foot, with two hoops
    const body = (): void => {
      ctx.beginPath();
      ctx.moveTo(-rx * 0.98, rim);
      ctx.lineTo(rx * 0.98, rim);
      ctx.lineTo(rx * 0.86, ry);
      ctx.lineTo(-rx * 0.86, ry);
      ctx.closePath();
    };
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    body();
    ctx.fillStyle = TUB;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = HOOP;
    ctx.fillRect(-rx, rim + ry * 0.12, rx * 2, ry * 0.09);
    ctx.fillRect(-rx, ry * 0.86, rx * 2, ry * 0.09);
    ctx.restore();
    body();
    ctx.stroke();
    ctx.fillStyle = TUB;
    roundRectPath(ctx, -rx * 1.04, rim - ry * 0.07, rx * 2.08, ry * 0.15, ry * 0.07);
    ctx.fill();
    ctx.stroke();
    this.number(ctx, ry * 0.54, ry * 0.74, true);
  }

  /** A wheel of cheese, with a wedge cut out so that its holes show. */
  private cheese(ctx: CanvasRenderingContext2D): void {
    const { rx, ry } = this;
    const r = Math.min(ry * 0.5, rx * 0.4);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    roundRectPath(ctx, -rx, -ry * 0.82, rx * 2, ry * 1.82, r);
    ctx.fillStyle = WHEEL;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the rind along the top and the bottom
    ctx.fillStyle = RIND;
    ctx.fillRect(-rx, -ry * 0.82, rx * 2, ry * 0.2);
    ctx.fillRect(-rx, ry * 0.82, rx * 2, ry * 0.2);
    // holes
    ctx.fillStyle = 'rgba(214, 150, 20, 0.55)';
    for (const [dx, dy, k] of [
      [-0.72, -0.2, 0.13],
      [-0.5, 0.42, 0.09],
      [0.62, -0.28, 0.1],
      [0.76, 0.36, 0.14],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(dx * rx, dy * ry, ry * k * 1.2, ry * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    roundRectPath(ctx, -rx, -ry * 0.82, rx * 2, ry * 1.82, r);
    ctx.stroke();
    this.number(ctx, ry * 0.1, ry * 0.9, true);
  }
}
