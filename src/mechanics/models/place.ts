/**
 * The place-value chart (positieschema): one column a place. A row that is asked stays empty until its
 * number is typed; then its digits stand each in their own column.
 */
import type { PlaceModel } from '../../core/skills/types';
import { roundRectPath } from '../../engine/paper';
import { ASK, ASK_FILL, FAINT, INK, type Painter, text } from './kit';

/** The digits of a typed number in the columns of the chart: nothing in front of its first digit. */
function spread(n: number, columns: readonly number[]): (number | null)[] {
  const low = Math.min(0, ...columns);
  const whole = Math.round(Math.abs(n) * 10 ** -low);
  const digits = String(whole).padStart(1 - low, '0');
  return columns.map((p) => {
    const at = digits.length - 1 - (p - low);
    return at < 0 ? null : Number(digits[at]);
  });
}

export const paintPlace: Painter<PlaceModel> = (ctx, m, area, state) => {
  const n = m.columns.length;
  if (n === 0) return;
  // a chart of a few columns is drawn large: its digits are what the sum is about
  const cw = Math.min(n <= 4 ? 124 : n <= 7 ? 104 : 92, (area.w - 40) / n);
  const head = n <= 7 ? 54 : 48;
  const rh = Math.min(n <= 7 ? 86 : 70, (area.h - head - 30) / Math.max(1, m.rows.length));
  const w = n * cw;
  const h = head + m.rows.length * rh;
  const x = area.x + (area.w - w) / 2;
  const y = area.y + Math.max(8, (area.h - h) / 2);
  const colX = (i: number): number => x + i * cw;
  const hot = m.highlight === null ? -1 : m.columns.indexOf(m.highlight);

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.clip();
  // the heads of the columns: thousands, ones and what is behind the comma each have their own tint
  m.columns.forEach((p, i) => {
    ctx.fillStyle = p >= 6 ? '#ead9f7' : p >= 3 ? '#d9e8fb' : p >= 0 ? '#e2f4d8' : '#ffe9c9';
    ctx.fillRect(colX(i), y, cw + 0.5, head);
  });
  if (hot >= 0) {
    ctx.fillStyle = 'rgba(255, 201, 60, 0.3)';
    ctx.fillRect(colX(hot), y + head, cw, h - head);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    ctx.moveTo(colX(i), y);
    ctx.lineTo(colX(i), y + h);
  }
  for (let r = 0; r < m.rows.length; r++) {
    ctx.moveTo(x, y + head + r * rh);
    ctx.lineTo(x + w, y + head + r * rh);
  }
  ctx.stroke();
  // a heavier line between every three places, where the dot in a big number goes, and at the comma
  ctx.lineWidth = 4;
  ctx.beginPath();
  m.columns.forEach((p, i) => {
    if (i > 0 && (p === -1 || (p >= 2 && p % 3 === 2))) {
      ctx.moveTo(colX(i), y);
      ctx.lineTo(colX(i), y + h);
    }
  });
  ctx.stroke();
  ctx.lineWidth = 3;
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.restore();

  m.columns.forEach((p, i) => {
    const name = state.words({ key: `chart.col.${p < 0 ? `m${-p}` : p}` });
    text(ctx, name, colX(i) + cw / 2, y + head / 2 + 1, { size: Math.min(28, cw * 0.3), weight: 700 });
  });
  const comma = m.columns.indexOf(-1);
  m.rows.forEach((row, r) => {
    const cy = y + head + (r + 0.5) * rh;
    const typed = row.slot ? state.values[row.slot] : undefined;
    const digits = typed !== undefined ? spread(typed, m.columns) : row.digits;
    const waiting = row.slot !== null && typed === undefined;
    const here = waiting && state.active === row.slot;
    if (waiting) {
      ctx.save();
      roundRectPath(ctx, x + 8, cy - rh / 2 + 8, w - 16, rh - 16, 10);
      ctx.fillStyle = here ? ASK_FILL : 'rgba(255, 253, 246, 0.6)';
      ctx.globalAlpha = here ? 0.75 + 0.2 * Math.sin(state.time * 4.2) : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.setLineDash(here ? [] : [7, 6]);
      ctx.lineWidth = here ? 3.5 : 2.2;
      ctx.strokeStyle = here ? ASK : FAINT;
      ctx.stroke();
      ctx.restore();
      if (here) text(ctx, '?', x + w / 2, cy + 1, { size: Math.min(36, rh * 0.45), weight: 700, color: ASK });
      return;
    }
    const k = row.slot && state.pop?.slot === row.slot ? state.pop.k : 1;
    digits.forEach((d, i) => {
      if (d === null) return;
      text(ctx, String(d), colX(i) + cw / 2, cy, {
        size: Math.min(48, rh * 0.56) * (0.7 + 0.3 * k),
        weight: 700,
        color: i === hot ? '#c05a00' : INK,
      });
    });
    if (comma > 0 && digits[comma] !== null)
      text(ctx, ',', colX(comma), cy + rh * 0.12, { size: Math.min(44, rh * 0.5), weight: 700 });
  });
};
