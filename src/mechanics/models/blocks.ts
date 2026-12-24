/** A box drawn at a slant, for volume: in cubes, or plain with its edges named. */
import type { BlocksModel } from '../../core/skills/types';
import { brace, INK, type Painter, slot, text } from './kit';

export const paintBlocks: Painter<BlocksModel> = (ctx, m, area, state) => {
  // the depth runs up to the right at half its length
  const k = 0.5;
  const u = Math.min((area.w - 300) / (m.w + m.d * k), (area.h - 110) / (m.h + m.d * k), 64);
  const fw = m.w * u;
  const fh = m.h * u;
  const dx = m.d * u * k;
  const dy = m.d * u * k * 0.8;
  const x = area.x + (area.w - fw - dx) / 2 - 40;
  const y = area.y + (area.h - fh - dy) / 2 + dy - 6;
  const poly = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  poly(
    [
      [x, y],
      [x + fw, y],
      [x + fw, y + fh],
      [x, y + fh],
    ],
    '#ffe2a8',
  );
  poly(
    [
      [x, y],
      [x + dx, y - dy],
      [x + fw + dx, y - dy],
      [x + fw, y],
    ],
    '#fff3d6',
  );
  poly(
    [
      [x + fw, y],
      [x + fw + dx, y - dy],
      [x + fw + dx, y + fh - dy],
      [x + fw, y + fh],
    ],
    '#f1c873',
  );
  if (m.cubes === 'layer') {
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.75)';
    ctx.beginPath();
    // the layers, on the front and on the side
    for (let i = 1; i < m.h; i++) {
      ctx.moveTo(x, y + fh - i * u);
      ctx.lineTo(x + fw, y + fh - i * u);
      ctx.lineTo(x + fw + dx, y + fh - i * u - dy);
    }
    // the cubes of the bottom layer
    for (let i = 1; i < m.w; i++) {
      ctx.moveTo(x + i * u, y + fh);
      ctx.lineTo(x + i * u, y + fh - u);
    }
    for (let i = 1; i < m.d; i++) {
      const t = i / m.d;
      ctx.moveTo(x + fw + dx * t, y + fh - dy * t);
      ctx.lineTo(x + fw + dx * t, y + fh - u - dy * t);
    }
    // and the top, where a whole layer can be counted
    for (let i = 1; i < m.w; i++) {
      ctx.moveTo(x + i * u, y);
      ctx.lineTo(x + i * u + dx, y - dy);
    }
    for (let i = 1; i < m.d; i++) {
      const t = i / m.d;
      ctx.moveTo(x + dx * t, y - dy * t);
      ctx.lineTo(x + fw + dx * t, y - dy * t);
    }
    ctx.stroke();
    // the bottom layer stands out
    ctx.fillStyle = 'rgba(255, 140, 60, 0.2)';
    ctx.fillRect(x, y + fh - u, fw, u);
  }
  ctx.restore();

  for (const e of m.edges) {
    const [tx, ty] =
      e.edge === 'w'
        ? [x + fw / 2, y + fh + 26]
        : e.edge === 'h'
          ? [x - 44, y + fh / 2]
          : [x + fw + dx / 2 + 44, y + fh - dy / 2 + 14];
    if (e.slot && state.asked.has(e.slot)) slot(ctx, state, e.slot, tx, ty, { size: 24, unit: m.unit });
    else if (e.text) text(ctx, e.text, tx, ty, { size: 23, weight: 700 });
  }
  const rightX = x + fw + dx + 120;
  for (const n of m.notes) {
    if (n.at === 'layer') {
      const cy = y + fh - u / 2 - dy;
      text(ctx, '←', rightX - 76, cy, { size: 26, weight: 700, color: '#c2410c' });
      slot(ctx, state, n.slot, rightX, cy, { size: 26, places: n.places, unit: n.unit });
    } else if (n.at === 'total') {
      const cy = y - dy - 34;
      brace(ctx, x + dx, x + fw + dx, y - dy - 6, true);
      slot(ctx, state, n.slot, x + dx + fw / 2, cy - 4, { size: 26, places: n.places, unit: n.unit });
    } else {
      slot(ctx, state, n.slot, x + fw / 2, y + fh + 66, { size: 26, places: n.places, unit: n.unit });
    }
  }
};
