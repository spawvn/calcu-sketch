/**
 * The ratio table (verhoudingstabel): two rows that grow together, with the arrows that say what happens from
 * one column to another.
 */
import { fmt } from '../../core/skills/num';
import type { Cell, TableModel } from '../../core/skills/types';
import { FONT_TALK, roundRectPath } from '../../engine/paper';
import { arc, INK, type Painter, slot, text, widthOf } from './kit';

export const paintTable: Painter<TableModel> = (ctx, m, area, state) => {
  const n = m.cols.length;
  if (n === 0) return;
  // two offers side by side in one table: a gap where no arrow crosses and both sides have their own
  const inArrow = (c: number): boolean => m.arrows.some((a) => a.from === c || a.to === c);
  const crossed = (c: number): boolean =>
    m.arrows.some((a) => Math.min(a.from, a.to) <= c && c < Math.max(a.from, a.to));
  const gapAfter = (c: number): boolean => c < n - 1 && !crossed(c) && inArrow(c) && inArrow(c + 1);
  const gaps: number[] = Array.from({ length: n }, (_, c) => (gapAfter(c) ? 26 : 0));
  const gapSum = gaps.reduce((a, b) => a + b, 0);
  const labels = m.rows.map((r) => `${state.words(r.label)}${r.unit ? ` (${r.unit})` : ''}`);
  const labelW = Math.min(230, Math.max(120, ...labels.map((s) => widthOf(ctx, s, 22, 400, FONT_TALK) + 26)));
  const cw = Math.min(132, (area.w - labelW - 30 - gapSum) / n);
  const rh = 66;
  const w = labelW + n * cw + gapSum;
  const x = area.x + (area.w - w) / 2;
  const arrows = m.arrows.length > 0;
  const y = area.y + Math.max(arrows ? 96 : 20, (area.h - 2 * rh) / 2 + (arrows ? 30 : 0));
  const colX = (c: number): number => x + labelW + c * cw + gaps.slice(0, c).reduce((a, b) => a + b, 0);

  ctx.save();
  // the names of the rows, on a strip of their own
  roundRectPath(ctx, x, y, labelW - 6, 2 * rh, 12);
  ctx.fillStyle = '#f3ead2';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + rh);
  ctx.lineTo(x + labelW - 6, y + rh);
  ctx.stroke();
  ctx.restore();
  labels.forEach((s, r) => {
    const size = Math.min(22, (22 * (labelW - 22)) / Math.max(1, widthOf(ctx, s, 22, 400, FONT_TALK)));
    text(ctx, s, x + (labelW - 6) / 2, y + rh * (r + 0.5), { size, weight: 400, font: FONT_TALK });
  });

  // the cells: every run of columns between two gaps is a table of its own
  let start = 0;
  for (let c = 0; c < n; c++) {
    if (c < n - 1 && gaps[c] === 0) continue;
    const bx = colX(start);
    const bw = colX(c) + cw - bx;
    ctx.save();
    roundRectPath(ctx, bx, y, bw, 2 * rh, 12);
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx, y + rh);
    ctx.lineTo(bx + bw, y + rh);
    for (let k = start + 1; k <= c; k++) {
      ctx.moveTo(colX(k), y);
      ctx.lineTo(colX(k), y + 2 * rh);
    }
    ctx.stroke();
    ctx.restore();
    start = c + 1;
  }
  const cell = (v: Cell, cx: number, cy: number) => {
    const size = Math.min(30, cw * 0.3);
    if ('slot' in v)
      slot(ctx, state, v.slot, cx, cy, { places: v.places, size, minW: Math.min(cw - 16, 64) });
    else text(ctx, fmt(v.n, v.places), cx, cy, { size, weight: 700 });
  };
  m.cols.forEach((col, c) => {
    cell(col[0], colX(c) + cw / 2, y + rh / 2);
    cell(col[1], colX(c) + cw / 2, y + rh * 1.5);
  });

  // the arrows over the table: longer ones go higher
  const room = y - area.y - 40;
  for (const a of m.arrows) {
    const xa = colX(a.from) + cw / 2;
    const xb = colX(a.to) + cw / 2;
    const cols = Math.abs(a.to - a.from);
    const h = Math.min(room, 22 + 16 * cols);
    const top = arc(ctx, xa, xb, y - 8, h, { color: '#3f6fd8' });
    const ty = top.y - 20;
    const typed = a.slot ? state.values[a.slot] : undefined;
    if (a.slot && state.asked.has(a.slot) && (typed === undefined || state.pop?.slot === a.slot)) {
      text(ctx, a.op, top.x - 34, ty, { size: 24, weight: 700, color: '#2a4fa8' });
      slot(ctx, state, a.slot, top.x + 12, ty, { size: 24, color: '#2a4fa8' });
    } else if (typed !== undefined)
      text(ctx, `${a.op} ${fmt(typed)}`, top.x, ty, { size: 24, weight: 700, color: '#2a4fa8' });
    else text(ctx, `${a.op} ${fmt(a.by)}`, top.x, ty, { size: 24, weight: 700, color: '#2a4fa8' });
  }
};
