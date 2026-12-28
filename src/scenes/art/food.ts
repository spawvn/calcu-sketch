/**
 * Food: what is cut up and shared out on the division pages. A thing and not a someone: it has no face, and
 * nothing that is cut in this game has one, the rubber of the Evil Eraser aside. It has a blot's handles
 * (where it is, how big, the number written on it), so it stands wherever the maths pictures expect something
 * that holds a number.
 *
 * What is cut is long: a slab of cake, a bar of chocolate, a loaf. It gets shorter with every chunk that
 * comes off, and along what is left a cut at 400 of 584 lies where 400 is. Round food is cut into equal slices,
 * which is another sum.
 * What is dealt out one by one is a pile: a wheel of cheese, or a heap of small things that belong to the place
 * (goods.ts). In the Canals it is a bucket of fish. The fish are not food: they go for a trip in the boats, and
 * nothing cuts them.
 */
import { drawText, FONT_NUM, roundRectPath } from '../../engine/paper';
import { C } from '../../engine/sketch';
import { drawThing, type Goods } from './goods';

export type FoodKind = 'cake' | 'chocolate' | 'loaf' | 'cheese' | Goods;

const LONG: readonly FoodKind[] = ['cake', 'chocolate', 'loaf', 'cheese'];

/** True for a heap of small things that are shared out one by one: fish, tulips, bread rolls. */
export const isGoods = (kind: FoodKind): kind is Goods => !LONG.includes(kind);

const SPONGE = '#f7dfa9';
const JAM = '#d9475b';
const CREAM = '#fffaf0';
const CHOCOLATE = '#6f4326';
const GROOVE = '#4e2c17';
const CRUST = '#a9662f';
const CRUMB = '#f1d6a2';
/** The fish: the colour of the body, a deeper one for its fins and markings, and a pale one for the belly. */
const FISH = [
  { body: '#ff8a4f', fin: '#d9475b', belly: '#ffe0b8' },
  { body: '#4fb9e0', fin: '#2f6fc0', belly: '#d8f3fb' },
  { body: '#ffcf3f', fin: '#f08a24', belly: '#fff4c9' },
  { body: '#7fcf83', fin: '#2f9a86', belly: '#e6f8d6' },
  { body: '#c08bea', fin: '#7d4fc4', belly: '#f3e4ff' },
] as const;
/** Up to this many fish (or tulips, or rolls) are drawn one by one in the bucket, so that they can be counted; more are a heap. */
export const FISH_ONE_BY_ONE = 10;
/** The bucket the fish wait in: zinc, because a wooden one looks like one more boat. */
const ZINC = '#b7c3ce';
const ZINC_LIGHT = '#e6edf2';
const ZINC_DARK = '#8b9aa9';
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
  if (kind === 'cheese' || kind === 'cheeses') return '#b97a00';
  if (kind === 'tulips') return '#b0305c';
  if (kind === 'chocolates') return CHOCOLATE;
  if (kind === 'rolls') return CRUST;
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
 * A share as it lies on a plate, drawn round its middle, with its number on it: a slice of the cake with a cherry on
 * top, a few squares of the chocolate, or a slice of the loaf. `h` is about its height; it is wide enough for `text`.
 */
export function drawSlice(
  ctx: CanvasRenderingContext2D,
  kind: FoodKind,
  icing: string,
  x: number,
  y: number,
  h: number,
  text: string,
): void {
  const size = h * 0.74;
  const w = Math.max(h * 1.75, size * (0.62 * text.length + 1.05));
  const l = -w / 2;
  const r = w / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.6, h * 0.06);
  if (kind === 'chocolate') {
    roundRectPath(ctx, l, -h * 0.48, w, h * 0.96, h * 0.12);
    ctx.fillStyle = CHOCOLATE;
    ctx.fill();
    ctx.stroke();
    // the squares it was broken into, with a light edge along the top
    const cols = Math.max(2, Math.round(w / (h * 0.7)));
    ctx.strokeStyle = GROOVE;
    ctx.beginPath();
    for (let i = 1; i < cols; i++) {
      ctx.moveTo(l + (w * i) / cols, -h * 0.4);
      ctx.lineTo(l + (w * i) / cols, h * 0.4);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(l + h * 0.16, -h * 0.36);
    ctx.lineTo(r - h * 0.16, -h * 0.36);
    ctx.stroke();
    numberOnDark(ctx, text, 0, h * 0.03, size, CHOCOLATE);
  } else if (kind === 'loaf') {
    // a slice of bread lying down: a domed crust round the crumb
    const slice = (d: number): void => {
      ctx.beginPath();
      ctx.moveTo(l + d + h * 0.1, h * 0.5 - d);
      ctx.lineTo(l + d + h * 0.1, -h * 0.05);
      ctx.bezierCurveTo(l + d - h * 0.16, -h * 0.5 + d, l + h * 0.4, -h * 0.52 + d, 0, -h * 0.5 + d);
      ctx.bezierCurveTo(
        r - h * 0.4,
        -h * 0.52 + d,
        r - d + h * 0.16,
        -h * 0.5 + d,
        r - d - h * 0.1,
        -h * 0.05,
      );
      ctx.lineTo(r - d - h * 0.1, h * 0.5 - d);
      ctx.closePath();
    };
    slice(0);
    ctx.fillStyle = CRUST;
    ctx.fill();
    ctx.stroke();
    slice(h * 0.1);
    ctx.fillStyle = CRUMB;
    ctx.fill();
    numberOnLight(ctx, text, 0, h * 0.06, size);
  } else {
    // A wedge: its point is at the left, and it is seen a little from above, so that the top is a triangle of
    // icing. The number stands on the cut side, on the sponge.
    const edge = -h * 0.24;
    const back = -h * 0.62;
    const foot = h * 0.5;
    const right = r - h * 0.2;
    ctx.beginPath();
    ctx.moveTo(right, edge);
    ctx.lineTo(r, back + h * 0.06);
    ctx.lineTo(r, foot - h * 0.3);
    ctx.lineTo(right, foot);
    ctx.closePath();
    ctx.fillStyle = icing;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(l, edge, right - l, foot - edge);
    ctx.fillStyle = SPONGE;
    ctx.fill();
    ctx.fillStyle = JAM;
    ctx.fillRect(l, h * 0.1, right - l, h * 0.1);
    ctx.stroke();
    // the icing, with a few drips over the cut side
    ctx.beginPath();
    ctx.moveTo(l, edge);
    ctx.lineTo(r, back + h * 0.06);
    ctx.lineTo(right, edge);
    const drips = 4;
    const step = (right - l) / drips;
    for (let i = drips; i > 0; i--) {
      const x1 = l + i * step;
      const low = edge + h * (i % 2 ? 0.2 : 0.12);
      ctx.bezierCurveTo(x1 - step * 0.1, low, x1 - step * 0.9, low, x1 - step, edge);
    }
    ctx.closePath();
    ctx.fillStyle = icing;
    ctx.fill();
    ctx.stroke();
    numberOnLight(ctx, text, (l + right) / 2, h * 0.16, size);
    // a tuft of cream and a cherry at the wide end
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.ellipse(r - h * 0.36, back + h * 0.12, h * 0.2, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0283f';
    ctx.beginPath();
    ctx.arc(r - h * 0.36, back - h * 0.02, h * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** A pale number with an edge in the colour it lies on, so that no line runs through it. */
function numberOnDark(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  edge: string,
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.font = `700 ${size}px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.3;
  ctx.strokeStyle = edge;
  ctx.strokeText(text, x, y);
  ctx.restore();
  drawText(ctx, text, x, y, { size, weight: 700, font: FONT_NUM, color: CREAM });
}

/**
 * One fish, drawn round its middle: `r` is half its height. `dir` is the side its nose points to. `n` says which
 * fish it is: five colours, four kinds of markings and three faces, so that neighbours never look alike. Fish are
 * only ever carried, never cut: that is why they may have a face (docs/DECISIONS.md, 242).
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
  const { body, fin, belly } = FISH[n % FISH.length] as (typeof FISH)[number];
  const line = Math.max(1.4, r * 0.12);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(dir, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = line;
  // the tail, flicked up, and the fin on its back: first, so that the body lies over them
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, 0);
  ctx.quadraticCurveTo(-r * 1.25, -r * 0.25, -r * 1.45, -r * 0.98);
  ctx.quadraticCurveTo(-r * 2.05, -r * 0.75, -r * 1.72, -r * 0.12);
  ctx.quadraticCurveTo(-r * 2.1, r * 0.3, -r * 1.72, r * 0.62);
  ctx.quadraticCurveTo(-r * 1.2, r * 0.55, -r * 0.85, r * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(r * 0.42, -r * 0.8);
  ctx.quadraticCurveTo(r * 0.2, -r * 1.42, -r * 0.12, -r * 1.3);
  ctx.quadraticCurveTo(-r * 0.2, -r * 1.12, -r * 0.3, -r * 1.16);
  ctx.quadraticCurveTo(-r * 0.62, -r * 1.2, -r * 0.7, -r * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // a round body
  const outline = (): void => {
    ctx.beginPath();
    ctx.moveTo(r * 1.3, r * 0.08);
    ctx.bezierCurveTo(r * 1.2, -r * 1.18, -r * 0.45, -r * 1.32, -r * 1.08, 0);
    ctx.bezierCurveTo(-r * 0.45, r * 1.28, r * 1.15, r * 1.3, r * 1.3, r * 0.08);
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.moveTo(r * 1.24, r * 0.38);
  ctx.quadraticCurveTo(r * 0.1, r * 0.62, -r * 0.94, r * 0.2);
  ctx.bezierCurveTo(-r * 0.4, r * 1.24, r * 1.0, r * 1.24, r * 1.24, r * 0.38);
  ctx.fill();
  markings(ctx, r, n % 4, fin);
  outline();
  ctx.stroke();
  // the fin on its side
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(r * 0.08, r * 0.2);
  ctx.quadraticCurveTo(-r * 0.62, r * 0.12, -r * 0.56, r * 0.62);
  ctx.quadraticCurveTo(-r * 0.1, r * 0.78, r * 0.08, r * 0.2);
  ctx.fill();
  ctx.lineWidth = line * 0.75;
  ctx.stroke();
  // a cheek, a big round eye that looks where it is going, and a mouth
  ctx.fillStyle = 'rgba(239, 77, 90, 0.4)';
  ctx.beginPath();
  ctx.ellipse(r * 0.5, r * 0.36, r * 0.2, r * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.arc(r * 0.58, -r * 0.26, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(r * 0.68, -r * 0.24, r * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.arc(r * 0.74, -r * 0.31, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  const face = n % 3;
  ctx.beginPath();
  if (face === 0) {
    ctx.moveTo(r * 0.76, r * 0.36);
    ctx.quadraticCurveTo(r * 0.98, r * 0.6, r * 1.16, r * 0.3);
    ctx.stroke();
  } else if (face === 1) {
    // laughing
    ctx.moveTo(r * 0.74, r * 0.3);
    ctx.quadraticCurveTo(r * 0.98, r * 0.4, r * 1.18, r * 0.24);
    ctx.quadraticCurveTo(r * 1.08, r * 0.78, r * 0.74, r * 0.3);
    ctx.fillStyle = '#8c2438';
    ctx.fill();
    ctx.stroke();
  } else {
    // an o of surprise
    ctx.ellipse(r * 1.0, r * 0.38, r * 0.12, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8c2438';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** One of the small things a place shares out. */
export function drawGood(
  ctx: CanvasRenderingContext2D,
  goods: Goods,
  x: number,
  y: number,
  r: number,
  n = 0,
  dir: 1 | -1 = 1,
  rot = 0,
): void {
  if (goods === 'fish') drawFish(ctx, x, y, r, n, dir, rot);
  else drawThing(ctx, goods, x, y, r, n, rot);
}

/** What a fish has on its back: stripes, spots, scales or a saddle. All of it lies inside the body, so nothing is clipped. */
function markings(ctx: CanvasRenderingContext2D, r: number, kind: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === 0) {
    ctx.lineWidth = r * 0.2;
    for (const [x, up, down] of [
      [0.02, 0.72, 0.1],
      [-0.42, 0.6, 0.12],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(r * x, -r * up);
      ctx.quadraticCurveTo(r * (x - 0.2), -r * 0.3, r * (x - 0.02), r * down);
      ctx.stroke();
    }
  } else if (kind === 1) {
    for (const [x, y, k] of [
      [0.02, -0.6, 0.15],
      [-0.36, -0.36, 0.18],
      [0.0, -0.12, 0.12],
      [-0.7, -0.08, 0.11],
    ] as const) {
      ctx.beginPath();
      ctx.arc(r * x, r * y, r * k, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 2) {
    ctx.lineWidth = r * 0.11;
    for (const [x, y] of [
      [0.0, -0.5],
      [-0.4, -0.5],
      [0.0, -0.08],
      [-0.4, -0.08],
      [-0.78, -0.08],
    ] as const) {
      ctx.beginPath();
      ctx.arc(r * x, r * y, r * 0.17, -Math.PI * 0.5, Math.PI * 0.5, true);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(r * 0.12, -r * 0.88);
    ctx.quadraticCurveTo(r * 0.1, -r * 0.1, -r * 0.24, -r * 0.16);
    ctx.quadraticCurveTo(-r * 0.7, -r * 0.2, -r * 0.7, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.4, -r * 0.88, r * 0.12, -r * 0.88);
    ctx.fill();
  }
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
  /** How many are left in a heap of small things. */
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
    else if (isGoods(this.kind)) this.heap(ctx, this.kind);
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
   * A bucket with the fish that are waiting for a boat, or a heap of what the place has instead. While there are few enough to see one by one it holds exactly
   * as many as are left (`count`); a larger number is a heap that goes down with the bucket. Which of the two it is
   * depends on the number alone, never on the size of the bucket, which changes while it fills and empties.
   */
  private heap(ctx: CanvasRenderingContext2D, goods: Goods): void {
    const { rx, ry } = this;
    const rim = ry * 0.02;
    if (this.count <= FISH_ONE_BY_ONE) {
      // side by side over the rim, the back row first and looking over the front one
      const r = Math.min(ry * 0.29, rx * 0.155);
      for (const row of [1, 0]) {
        const inRow = Math.min(5, this.count - row * 5);
        // from the right, so that no tail lies over a face
        for (let i = inRow - 1; i >= 0; i--) {
          const x = (i - (inRow - 1) / 2) * rx * 0.37 + r * 0.2;
          drawGood(ctx, goods, x, rim - r * (0.62 + row * 1.5), r, row * 5 + i, 1, -0.12);
        }
      }
    } else {
      // from the back of the heap to the front: each row lower and wider than the one behind it
      const r = Math.min(ry * 0.33, rx * 0.2);
      for (const [row, n, wide, up] of [
        [0, 3, 0.4, 0.66],
        [1, 4, 0.62, 0.34],
        [2, 5, 0.7, 0.04],
      ] as const) {
        for (let i = 0; i < n; i++) {
          const k = (i / (n - 1)) * 2 - 1;
          const dir = (i + row) % 2 ? 1 : -1;
          const rot = k * 0.3 + (i % 2 ? 0.2 : -0.2);
          const y = rim - ry * up - (1 - k * k) * ry * 0.06;
          drawGood(ctx, goods, k * rx * wide, y, r, row * 3 + i, dir, rot);
        }
      }
    }
    if (goods === 'fish' || goods === 'tulips') this.bucket(ctx, rim);
    else this.crate(ctx, rim, goods);
    this.number(ctx, ry * 0.58, ry * 0.74, goods !== 'chocolates');
  }

  /** What the cheeses, the chocolates and the rolls wait in: a blue crate, a box with a ribbon, a bag of brown paper. */
  private crate(ctx: CanvasRenderingContext2D, rim: number, goods: Goods): void {
    const { rx, ry } = this;
    const foot = ry * 1.1;
    const w = rx * (goods === 'rolls' ? 0.9 : 1);
    const side = (): void => {
      ctx.beginPath();
      if (goods === 'rolls') {
        // torn off along a row of little teeth
        ctx.moveTo(-w, rim);
        for (let i = 1; i <= 16; i++) ctx.lineTo(-w + (w * 2 * i) / 16, rim + (i % 2 ? ry * 0.09 : 0));
        ctx.lineTo(w * 0.95, foot);
        ctx.lineTo(-w * 0.95, foot);
        ctx.closePath();
      } else ctx.rect(-w, rim, w * 2, foot - rim);
    };
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    side();
    ctx.fillStyle = goods === 'cheeses' ? '#7fb6e6' : goods === 'rolls' ? '#dcb98a' : '#6b4a9e';
    ctx.fill();
    if (goods === 'cheeses') {
      // two boards, with a post at each end
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w, rim + (foot - rim) * 0.14);
      ctx.lineTo(w, rim + (foot - rim) * 0.14);
      ctx.stroke();
      ctx.fillStyle = '#5b97cf';
      for (const x of [-w, w - rx * 0.16]) {
        ctx.beginPath();
        ctx.rect(x, rim, rx * 0.16, foot - rim);
        ctx.fill();
        ctx.stroke();
      }
    } else if (goods === 'chocolates') {
      ctx.fillStyle = '#ffc93c';
      for (const x of [-w * 0.8, w * 0.64]) ctx.fillRect(x, rim, w * 0.16, foot - rim);
      side();
      ctx.stroke();
    } else {
      ctx.stroke();
      // the folds of the bag
      ctx.lineWidth = this.line * 0.6;
      ctx.strokeStyle = '#a98352';
      ctx.beginPath();
      for (const x of [-0.78, 0.78]) {
        ctx.moveTo(w * x, rim + ry * 0.24);
        ctx.lineTo(w * x * 0.98, foot - ry * 0.12);
      }
      ctx.stroke();
    }
  }

  private bucket(ctx: CanvasRenderingContext2D, rim: number): void {
    const { rx, ry } = this;
    // zinc, with a ring at each side, two ridges pressed into it and a rolled rim
    const foot = ry * 1.1;
    const deep = foot - rim;
    ctx.strokeStyle = C.ink;
    for (const side of [-1, 1]) {
      const ring = (): void => {
        ctx.beginPath();
        ctx.ellipse(side * rx * 1.0, rim + deep * 0.36, ry * 0.17, ry * 0.2, 0, 0, Math.PI * 2);
      };
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = this.line * 3.2;
      ring();
      ctx.stroke();
      ctx.strokeStyle = ZINC_DARK;
      ctx.lineWidth = this.line * 1.3;
      ring();
      ctx.stroke();
    }
    // a strip of the side from `from` to `to`, as shares of its half width: it narrows with the bucket
    const strip = (from: number, to: number): void => {
      ctx.beginPath();
      ctx.moveTo(rx * 0.98 * from, rim);
      ctx.lineTo(rx * 0.98 * to, rim);
      ctx.lineTo(rx * 0.84 * to, foot);
      ctx.lineTo(rx * 0.84 * from, foot);
      ctx.closePath();
    };
    strip(-1, 1);
    ctx.fillStyle = ZINC;
    ctx.fill();
    // it is round and it shines: light on the left, dark towards the right
    for (const [from, to, color] of [
      [-1, -0.9, ZINC_DARK],
      [-0.8, -0.62, ZINC_LIGHT],
      [-0.57, -0.52, ZINC_LIGHT],
      [0.74, 1, ZINC_DARK],
    ] as const) {
      strip(from, to);
      ctx.fillStyle = color;
      ctx.fill();
    }
    for (const k of [0.2, 0.86]) {
      const w = rx * (0.98 - 0.14 * k);
      const y = rim + deep * k;
      ctx.lineWidth = this.line * 0.8;
      ctx.strokeStyle = '#6f7f8f';
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.strokeStyle = ZINC_LIGHT;
      ctx.beginPath();
      ctx.moveTo(-w, y + this.line * 0.8);
      ctx.lineTo(w, y + this.line * 0.8);
      ctx.stroke();
    }
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = this.line;
    strip(-1, 1);
    ctx.stroke();
    ctx.fillStyle = ZINC_LIGHT;
    roundRectPath(ctx, -rx * 1.04, rim - ry * 0.07, rx * 2.08, ry * 0.15, ry * 0.07);
    ctx.fill();
    ctx.stroke();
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
