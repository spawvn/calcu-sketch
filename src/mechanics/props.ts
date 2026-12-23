/** Small things the maths pictures share: a stack that stands for ten or a hundred, and the taped strip. */
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';

/**
 * A stack of cheeses that counts as ten, or as a hundred: the number is written on it, so nothing has to be
 * counted. `x`, `y` is where it stands (bottom centre); `size` is the room it has.
 */
export function drawStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  unit: number,
  alpha = 1,
): void {
  if (alpha <= 0) return;
  const big = unit >= 100;
  const wheels = big ? 4 : 3;
  const w = size * (big ? 0.92 : 0.74);
  const h = (size * (big ? 0.86 : 0.7)) / wheels;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineWidth = Math.max(2, size * 0.035);
  ctx.strokeStyle = C.ink;
  for (let i = 0; i < wheels; i++) {
    const top = y - (i + 1) * h;
    ctx.fillStyle = big ? (i % 2 ? '#ffb347' : '#ff9f1c') : i % 2 ? '#ffe066' : '#ffd23f';
    roundRectPath(ctx, x - w / 2 + (i % 2 ? 2 : -1), top, w, h + 1, h * 0.42);
    ctx.fill();
    ctx.stroke();
  }
  const text = String(unit);
  const ty = y - (wheels * h) / 2;
  const ts = Math.min(size * 0.36, (w * 0.9) / (text.length * 0.6));
  ctx.lineJoin = 'round';
  ctx.font = `700 ${ts}px ${FONT_NUM}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = ts * 0.3;
  ctx.strokeStyle = C.white;
  ctx.strokeText(text, x, ty);
  ctx.restore();
  drawText(ctx, text, x, ty, { size: ts, weight: 700, font: FONT_NUM, color: C.ink, alpha });
}

/** A paper card taped to the page, drawn around the origin. */
export function drawCard(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#fffdf2';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 3;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 201, 60, 0.75)';
  ctx.fillRect(-26, -h / 2 - 10, 52, 18);
}

/**
 * The strip of Half-see: a small sum on a taped card, `▢ × 7 = 42` or `4 × 3 = 12`. A `?` is drawn as the
 * empty box. `right`, `y` is the strip's top right corner.
 */
export function drawStrip(
  ctx: CanvasRenderingContext2D,
  tokens: readonly string[],
  right: number,
  y: number,
): void {
  const widths = tokens.map((t) => (t === '?' ? 40 : t.length * 23));
  const gap = 12;
  const inner = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
  const w = inner + 44;
  ctx.save();
  ctx.translate(right - w / 2, y + 32);
  ctx.rotate(-0.03);
  drawCard(ctx, w, 64);
  let x = -inner / 2;
  tokens.forEach((t, i) => {
    const tw = widths[i] as number;
    if (t === '?') {
      ctx.strokeStyle = C.coral;
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, x + 2, -19, 36, 38, 7);
      ctx.stroke();
    } else drawText(ctx, t, x + tw / 2, 2, { size: 38, weight: 700, font: FONT_NUM, color: C.ink });
    x += tw + gap;
  });
  ctx.restore();
}
