/** Clocks side by side, with hands or with digits, and the time that passes between them. */
import type { Rect } from '../../core/layout';
import type { ClockModel } from '../../core/skills/types';
import { FONT_TALK, roundRectPath } from '../../engine/paper';
import { arc, INK, type ModelState, type Painter, slot, text, widthOf } from './kit';

const two = (n: number): string => String(n).padStart(2, '0');

const MINUTE = '#d9480f';

function hands(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, h: number, m: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    const r1 = r - (long ? 12 : 8);
    ctx.lineWidth = long ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
    ctx.lineTo(cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2));
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    text(ctx, String(i), cx + Math.sin(a) * (r - 27), cy - Math.cos(a) * (r - 27), {
      size: Math.max(13, r * 0.2),
      weight: 700,
    });
  }
  const hand = (angle: number, from: number, len: number, width: number, color: string) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(angle) * from, cy - Math.cos(angle) * from);
    ctx.lineTo(cx + Math.sin(angle) * len, cy - Math.cos(angle) * len);
    ctx.stroke();
    ctx.restore();
  };
  const minute = (m / 60) * Math.PI * 2;
  hand((((h % 12) + m / 60) / 12) * Math.PI * 2, -r * 0.06, r * 0.5, 7, INK);
  hand(minute, -r * 0.09, r * 0.74, 4.5, MINUTE);
  // a thin tip that reaches the minute marks, so that the exact minute can be read off
  hand(minute, r * 0.74, r - 11, 2, MINUTE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
}

function digits(
  ctx: CanvasRenderingContext2D,
  state: ModelState,
  cx: number,
  cy: number,
  w: number,
  face: ClockModel['faces'][number],
): void {
  const h = w * 0.46;
  ctx.save();
  roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, 16);
  ctx.fillStyle = '#2f3b46';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  roundRectPath(ctx, cx - w / 2 + 9, cy - h / 2 + 9, w - 18, h - 18, 10);
  ctx.fillStyle = '#e6f3da';
  ctx.fill();
  ctx.restore();
  const size = h * 0.5;
  const part = (name: string | null, value: number, x: number) => {
    if (name && state.asked.has(name))
      slot(ctx, state, name, x, cy, { size: size * 0.86, format: two, minW: w * 0.28 });
    else text(ctx, two(value), x, cy, { size, weight: 700 });
  };
  part(face.slots.h, face.h, cx - w * 0.21);
  text(ctx, ':', cx, cy - 2, { size, weight: 700 });
  part(face.slots.m, face.m, cx + w * 0.21);
}

export const paintClock: Painter<ClockModel> = (ctx, m, area: Rect, state) => {
  const n = m.faces.length;
  if (n === 0) return;
  const between = m.between;
  const cell = Math.min((area.w - 20) / n, 360);
  const r = Math.min(cell * 0.4, (area.h - (between ? 150 : 70)) / 2, 140);
  const total = n * cell;
  const cy = area.y + (between ? 96 : 30) + r + Math.max(0, (area.h - (between ? 150 : 70) - 2 * r) / 2);
  const cx = (i: number): number => area.x + (area.w - total) / 2 + cell * (i + 0.5);
  m.faces.forEach((f, i) => {
    if (f.mode === 'hands') hands(ctx, cx(i), cy, r, f.h, f.m);
    else digits(ctx, state, cx(i), cy, Math.min(cell - 30, r * 2.1), f);
    if (f.caption)
      text(ctx, state.words(f.caption), cx(i), cy + r + 30, { size: 26, weight: 400, font: FONT_TALK });
  });
  if (between && n >= 2) {
    const top = arc(ctx, cx(0), cx(1), cy - r - 12, 26, { color: '#3f6fd8' });
    // "1 uur 50 min": a part that is nothing and is not asked is left out
    const parts: { name: string | null; n: number; word: string }[] = [];
    const hWord = state.words({ key: 'word.hr' });
    const mWord = state.words({ key: 'word.min' });
    if (between.slots.h || between.h !== 0) parts.push({ name: between.slots.h, n: between.h, word: hWord });
    if (between.slots.m || between.m !== 0) parts.push({ name: between.slots.m, n: between.m, word: mWord });
    const size = 24;
    const widths = parts.map(
      (p) =>
        (p.name && state.asked.has(p.name) ? 56 : widthOf(ctx, String(p.n), size, 700)) +
        8 +
        widthOf(ctx, p.word, size, 600),
    );
    let x = top.x - (widths.reduce((a, b) => a + b, 0) + (parts.length - 1) * 16) / 2;
    const y = top.y - 24;
    parts.forEach((p, i) => {
      const asked = !!p.name && state.asked.has(p.name);
      const nw = asked ? 56 : widthOf(ctx, String(p.n), size, 700);
      if (asked && p.name) slot(ctx, state, p.name, x + nw / 2, y, { size: 23, color: '#2a4fa8', minW: 52 });
      else text(ctx, String(p.n), x + nw / 2, y, { size, weight: 700, color: '#2a4fa8' });
      const ww = widthOf(ctx, p.word, size, 600);
      text(ctx, p.word, x + nw + 8 + ww / 2, y, { size, weight: 600, color: '#2a4fa8' });
      x += (widths[i] as number) + 16;
    });
  }
};
