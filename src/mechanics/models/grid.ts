/** Squared paper with figures on it: for perimeter and area. */
import type { GridModel } from '../../core/skills/types';
import { INK, line, type Painter, slot, text } from './kit';

const FILLS = ['transparent', '#c9ecb4', '#ffe0a3', '#c4dcf8', '#f9c9da'];

export const paintGrid: Painter<GridModel> = (ctx, m, area, state) => {
  // room is kept beside and under the paper for what is written along the sides
  const s = Math.min((area.w - 240) / m.cols, (area.h - 76) / m.rows, 76);
  const w = m.cols * s;
  const h = m.rows * s;
  const x0 = area.x + (area.w - w) / 2;
  const y0 = area.y + (area.h - h) / 2;
  const X = (c: number): number => x0 + c * s;
  const Y = (r: number): number => y0 + r * s;

  if (m.squares) {
    ctx.save();
    ctx.strokeStyle = 'rgba(63, 143, 224, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let c = 0; c <= m.cols; c++) {
      ctx.moveTo(X(c), y0);
      ctx.lineTo(X(c), y0 + h);
    }
    for (let r = 0; r <= m.rows; r++) {
      ctx.moveTo(x0, Y(r));
      ctx.lineTo(x0 + w, Y(r));
    }
    ctx.stroke();
    ctx.restore();
  }

  // the middle of all the figures: what is written along a side goes on the far side of it
  const all = m.shapes.flatMap((sh) => sh.pts);
  const mid: [number, number] = all.length
    ? [all.reduce((a, p) => a + p[0], 0) / all.length, all.reduce((a, p) => a + p[1], 0) / all.length]
    : [m.cols / 2, m.rows / 2];

  for (const sh of m.shapes) {
    ctx.save();
    ctx.beginPath();
    sh.pts.forEach(([c, r], i) => {
      if (i === 0) ctx.moveTo(X(c), Y(r));
      else ctx.lineTo(X(c), Y(r));
    });
    ctx.closePath();
    if (sh.fill > 0) {
      ctx.fillStyle = FILLS[sh.fill % FILLS.length] as string;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = sh.sides ? INK : 'rgba(34, 29, 43, 0.55)';
    ctx.lineWidth = sh.sides ? 3.4 : 2.4;
    ctx.setLineDash(sh.sides ? [] : [8, 7]);
    ctx.stroke();
    ctx.restore();
  }
  for (const c of m.cuts)
    line(ctx, X(c.a[0]), Y(c.a[1]), X(c.b[0]), Y(c.b[1]), {
      width: 2.4,
      color: 'rgba(34, 29, 43, 0.6)',
      dash: [7, 7],
    });

  for (const l of m.lengths) {
    const ax = X(l.a[0]);
    const ay = Y(l.a[1]);
    const bx = X(l.b[0]);
    const by = Y(l.b[1]);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    // the side's normal, pointing away from the middle of the figures
    let nx = -(by - ay);
    let ny = bx - ax;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    if (nx * (mx - X(mid[0])) + ny * (my - Y(mid[1])) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const flat = Math.abs(nx) < 0.5;
    const off = flat ? 28 : l.slot && state.asked.has(l.slot) ? 66 : 48;
    const tx = mx + nx * off;
    const ty = my + ny * off;
    if (l.slot && state.asked.has(l.slot))
      slot(ctx, state, l.slot, tx, ty, { size: 24, places: l.places, unit: m.unit });
    else if (l.text) text(ctx, l.text, tx, ty, { size: 23, weight: 700 });
  }
  for (const a of m.areas) {
    const tx = X(a.at[0]);
    const ty = Y(a.at[1]);
    if (a.slot && state.asked.has(a.slot))
      slot(ctx, state, a.slot, tx, ty, { size: 25, places: a.places, unit: a.unit });
    else if (a.text) text(ctx, a.text, tx, ty, { size: 24, weight: 700 });
  }
};
