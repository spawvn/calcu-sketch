/** The staircase of the metric system: a step down is times, a step up is divided by. */
import { fmt } from '../../core/skills/num';
import type { StairsModel } from '../../core/skills/types';
import { arc, INK, type ModelState, type Painter, slot, text } from './kit';

const unitText = (state: ModelState, unit: string): string =>
  unit.startsWith('w:') ? state.words({ key: unit.slice(2) }) : unit;

export const paintStairs: Painter<StairsModel> = (ctx, m, area, state) => {
  const n = m.units.length;
  if (n === 0) return;
  const sw = Math.min(118, (area.w - 40) / n);
  const sh = Math.min(40, (area.h - 190) / Math.max(1, n));
  const w = n * sw;
  const h = n * sh;
  const x0 = area.x + (area.w - w) / 2;
  const y0 = area.y + (area.h - h) / 2 + 44;
  const stepX = (i: number): number => x0 + i * sw;
  const stepY = (i: number): number => y0 + i * sh;

  // the stairs as one shape, going down to the right
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0 + h + 14);
  ctx.lineTo(x0, y0);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(stepX(i + 1), stepY(i));
    ctx.lineTo(stepX(i + 1), i < n - 1 ? stepY(i + 1) : y0 + h + 14);
  }
  ctx.closePath();
  ctx.fillStyle = '#f3e3c2';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();

  m.units.forEach((u, i) => {
    const cx = stepX(i) + sw / 2;
    text(ctx, unitText(state, u), cx, stepY(i) + 22, { size: Math.min(24, sw * 0.24), weight: 700 });
    const also = m.also[i];
    if (also)
      text(ctx, `= ${unitText(state, also)}`, cx, stepY(i) + 46, {
        size: Math.min(19, sw * 0.19),
        weight: 600,
        color: 'rgba(34, 29, 43, 0.65)',
      });
  });
  for (const v of m.values) {
    const cx = stepX(v.at) + sw / 2;
    const cy = stepY(v.at) - 26;
    if (v.slot) slot(ctx, state, v.slot, cx, cy, { size: 26, places: v.places, minW: Math.min(sw - 14, 84) });
    else if (v.n !== null) text(ctx, fmt(v.n, v.places), cx, cy, { size: 27, weight: 700, color: '#1d4ed8' });
  }
  const a = m.arrow;
  if (a && a.from !== a.to) {
    const down = a.from < a.to;
    const xa = stepX(a.from) + sw / 2;
    const xb = stepX(a.to) + sw / 2;
    const top = Math.min(stepY(a.from), stepY(a.to)) - 58;
    const hgt = Math.min(60, top - area.y - 34);
    const peak = arc(ctx, xa, xb, top, Math.max(20, hgt), { color: '#3f6fd8' });
    const sign = down ? '×' : ':';
    const typed = a.slot ? state.values[a.slot] : undefined;
    if (a.slot && state.asked.has(a.slot) && (typed === undefined || state.pop?.slot === a.slot)) {
      text(ctx, sign, peak.x - 40, peak.y - 20, { size: 25, weight: 700, color: '#2a4fa8' });
      slot(ctx, state, a.slot, peak.x + 10, peak.y - 20, { size: 24, color: '#2a4fa8' });
    } else if (typed !== undefined)
      text(ctx, `${sign} ${fmt(typed)}`, peak.x, peak.y - 20, { size: 25, weight: 700, color: '#2a4fa8' });
    else text(ctx, `${sign} ${fmt(a.by)}`, peak.x, peak.y - 20, { size: 25, weight: 700, color: '#2a4fa8' });
  }
};
