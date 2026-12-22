/** Paper grain and small canvas helpers shared by the stage and the scenes. */
import { createRng } from '../core/rng';

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement, opaque = false): CanvasRenderingContext2D {
  const ctx = c.getContext('2d', { alpha: !opaque });
  if (!ctx) throw new Error('2D canvas is not available');
  return ctx;
}

let tile: HTMLCanvasElement | null = null;

/** A small tile of warm speckles. Drawn over paper it reads as grain; it costs one pattern fill. */
export function grainTile(): HTMLCanvasElement {
  if (tile) return tile;
  const size = 160;
  const c = makeCanvas(size, size);
  const ctx = ctx2d(c);
  const img = ctx.createImageData(size, size);
  const rng = createRng(4);
  for (let i = 0; i < size * size; i++) {
    // two samples averaged: softer than raw noise, closer to paper fibre
    const n = (rng.next() + rng.next()) / 2;
    const a = Math.max(0, Math.min(1, 1.7 * n - 0.68));
    img.data[i * 4] = 107;
    img.data[i * 4 + 1] = 92;
    img.data[i * 4 + 2] = 66;
    img.data[i * 4 + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);
  tile = c;
  return c;
}

/**
 * Lays grain over whatever is already painted on the canvas, in device pixels.
 * Only touches pixels that are already painted, so transparent layers stay transparent.
 */
export function applyGrain(ctx: CanvasRenderingContext2D, opacity: number): void {
  const pattern = ctx.createPattern(grainTile(), 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = opacity;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export const FONT_NUM = "'Fredoka Variable', 'Fredoka', 'Arial Rounded MT Bold', system-ui, sans-serif";
export const FONT_TALK = "'Patrick Hand', 'Chalkboard SE', 'Comic Sans MS', cursive";

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  o: {
    size?: number;
    color?: string;
    font?: string;
    weight?: number;
    align?: CanvasTextAlign;
    alpha?: number;
    baseline?: CanvasTextBaseline;
  } = {},
): void {
  const {
    size = 32,
    color = '#221d2b',
    font = FONT_NUM,
    weight = 600,
    align = 'center',
    alpha = 1,
    baseline = 'middle',
  } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
