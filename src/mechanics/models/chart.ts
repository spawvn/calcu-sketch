/** Tables and graphs to read numbers from: bars, a line, pictures, a circle in slices, or a plain table. */
import type { Rect } from '../../core/layout';
import { fmt, placesOf } from '../../core/skills/num';
import type { ChartModel } from '../../core/skills/types';
import { FONT_TALK, roundRectPath } from '../../engine/paper';
import { ASK, FAINT, INK, line, type ModelState, type Painter, slot, text, widthOf, withUnit } from './kit';

const COLOURS = ['#6fb1ee', '#ffb347', '#8fd67a', '#f58fb3', '#b59bf0', '#5cc8b8', '#f2d24b', '#e98a6b'];

const num = (v: number): string => fmt(v, Math.min(placesOf(v), 2));

/** The number of value i as it stands now: typed, given, or still to come. */
function shownValue(m: ChartModel, state: ModelState, i: number): number | null {
  const name = m.slots[i];
  if (name && state.asked.has(name)) return state.values[name] ?? null;
  return m.values[i] ?? null;
}

/** The number at a value: a slot when it is asked, the number when numbers are written. */
function label(
  ctx: CanvasRenderingContext2D,
  m: ChartModel,
  state: ModelState,
  i: number,
  x: number,
  y: number,
  size = 22,
): void {
  const name = m.slots[i];
  if (name && state.asked.has(name))
    slot(ctx, state, name, x, y, { size, unit: m.unit, places: placesOf(m.values[i] ?? 0) });
  else if (m.written)
    text(ctx, withUnit(m.values[i] ?? 0, placesOf(m.values[i] ?? 0), m.unit), x, y, { size, weight: 700 });
}

function fitted(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  max: number,
  size = 20,
): void {
  const w = widthOf(ctx, s, size, 400, FONT_TALK);
  text(ctx, s, x, y, {
    size: Math.max(12, Math.min(size, (size * max) / Math.max(1, w))),
    weight: 400,
    font: FONT_TALK,
  });
}

function axes(
  ctx: CanvasRenderingContext2D,
  m: ChartModel,
  state: ModelState,
  box: Rect,
): (v: number) => number {
  const Y = (v: number): number => box.y + box.h - (v / m.max) * box.h;
  const lines = Math.round(m.max / m.step);
  for (let i = 0; i <= lines; i++) {
    const v = i * m.step;
    line(ctx, box.x, Y(v), box.x + box.w, Y(v), {
      width: i === 0 ? 3 : 1.4,
      color: i === 0 ? INK : 'rgba(34, 29, 43, 0.22)',
    });
    text(ctx, num(v), box.x - 10, Y(v), { size: 21, weight: 600, align: 'right' });
  }
  line(ctx, box.x, box.y - 6, box.x, box.y + box.h, { width: 3 });
  if (m.axis) {
    const words = `${state.words(m.axis)}${m.unit ? ` (${m.unit})` : ''}`;
    ctx.save();
    ctx.translate(box.x - 58, box.y + box.h / 2);
    ctx.rotate(-Math.PI / 2);
    text(ctx, words, 0, 0, { size: 22, weight: 400, font: FONT_TALK });
    ctx.restore();
  }
  return Y;
}

function bars(ctx: CanvasRenderingContext2D, m: ChartModel, area: Rect, state: ModelState): void {
  const box: Rect = { x: area.x + 92, y: area.y + 34, w: area.w - 130, h: area.h - 92 };
  const Y = axes(ctx, m, state, box);
  const n = m.values.length;
  const cell = box.w / n;
  const bw = Math.min(70, cell * 0.62);
  m.values.forEach((_, i) => {
    const cx = box.x + cell * (i + 0.5);
    const v = shownValue(m, state, i);
    const hidden = m.hidden.includes(i);
    if (m.kind === 'bar') {
      if (hidden && v === null) {
        // a bar that is still to come: an empty place with a question mark
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = state.active === m.slots[i] ? ASK : FAINT;
        ctx.strokeRect(cx - bw / 2, box.y + 8, bw, box.h - 8);
        ctx.restore();
      } else {
        const top = Y(hidden ? (v ?? 0) : (m.values[i] ?? 0));
        ctx.save();
        ctx.fillStyle = COLOURS[i % COLOURS.length] as string;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.fillRect(cx - bw / 2, top, bw, box.y + box.h - top);
        ctx.strokeRect(cx - bw / 2, top, bw, box.y + box.h - top);
        ctx.restore();
      }
    }
    const shownTop =
      hidden && v === null ? box.y + box.h * 0.5 : Y(hidden ? (v ?? 0) : (m.values[i] ?? 0)) - 20;
    label(ctx, m, state, i, cx, shownTop);
    const name = m.labels[i];
    if (name) fitted(ctx, state.words(name), cx, box.y + box.h + 24, cell - 6, 23);
  });
  if (m.kind === 'line') {
    ctx.save();
    ctx.strokeStyle = '#2f7fd6';
    ctx.lineWidth = 3.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    m.values.forEach((v, i) => {
      const px = box.x + cell * (i + 0.5);
      if (i === 0) ctx.moveTo(px, Y(v));
      else ctx.lineTo(px, Y(v));
    });
    ctx.stroke();
    m.values.forEach((v, i) => {
      ctx.beginPath();
      ctx.arc(box.x + cell * (i + 0.5), Y(v), 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fffdf6';
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }
  const mean = m.mean;
  if (mean) {
    const v = mean.slot ? state.values[mean.slot] : mean.n;
    if (v !== undefined && v !== null) {
      line(ctx, box.x, Y(v), box.x + box.w, Y(v), { width: 3, color: '#d9480f', dash: [10, 7] });
      text(ctx, fmt(v, mean.places), box.x + box.w + 6, Y(v), {
        size: 20,
        weight: 700,
        color: '#d9480f',
        align: 'left',
      });
    }
  }
}

function icon(
  ctx: CanvasRenderingContext2D,
  kind: 'book' | 'bike' | 'apple',
  x: number,
  y: number,
  s: number,
  half: boolean,
): void {
  ctx.save();
  if (half) {
    ctx.beginPath();
    ctx.rect(x - s / 2 - 2, y - s / 2 - 4, s / 2 + 2, s + 8);
    ctx.clip();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  if (kind === 'book') {
    ctx.fillStyle = '#6fb1ee';
    roundRectPath(ctx, x - s * 0.36, y - s * 0.44, s * 0.72, s * 0.88, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.2, y - s * 0.44);
    ctx.lineTo(x - s * 0.2, y + s * 0.44);
    ctx.stroke();
  } else if (kind === 'apple') {
    ctx.fillStyle = '#ef5d68';
    ctx.beginPath();
    ctx.arc(x, y + s * 0.06, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.3);
    ctx.quadraticCurveTo(x + s * 0.06, y - s * 0.48, x + s * 0.2, y - s * 0.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fffdf6';
    for (const wx of [x - s * 0.26, x + s * 0.26]) {
      ctx.beginPath();
      ctx.arc(wx, y + s * 0.16, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x - s * 0.26, y + s * 0.16);
    ctx.lineTo(x - s * 0.06, y - s * 0.2);
    ctx.lineTo(x + s * 0.2, y - s * 0.2);
    ctx.lineTo(x + s * 0.26, y + s * 0.16);
    ctx.moveTo(x - s * 0.06, y - s * 0.2);
    ctx.lineTo(x + s * 0.04, y + s * 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

function pictures(ctx: CanvasRenderingContext2D, m: ChartModel, area: Rect, state: ModelState): void {
  const pic = m.picture;
  if (!pic) return;
  const n = m.values.length;
  const rh = Math.min(84, (area.h - 80) / n);
  const names = m.labels.map((l) => state.words(l));
  const nameW = Math.min(220, Math.max(90, ...names.map((s) => widthOf(ctx, s, 24, 400, FONT_TALK) + 20)));
  const most = Math.max(...m.values) / pic.per;
  const s = Math.min(rh - 10, (area.w - nameW - 150) / Math.max(1, Math.ceil(most)), 62);
  const x0 = area.x + 20;
  const y0 = area.y + Math.max(12, (area.h - rh * n - 64) / 2);
  m.values.forEach((v, i) => {
    const cy = y0 + rh * (i + 0.5);
    fitted(ctx, names[i] ?? '', x0 + nameW / 2, cy, nameW - 8, 24);
    line(ctx, x0 + nameW, cy + rh / 2, area.x + area.w - 20, cy + rh / 2, {
      width: 1.4,
      color: 'rgba(34, 29, 43, 0.2)',
    });
    const count = v / pic.per;
    const whole = Math.floor(count + 1e-9);
    for (let k = 0; k < whole; k++) icon(ctx, pic.icon, x0 + nameW + 16 + s * (k + 0.5), cy, s, false);
    if (count - whole > 0.25) icon(ctx, pic.icon, x0 + nameW + 16 + s * (whole + 0.5), cy, s, true);
    label(ctx, m, state, i, area.x + area.w - 66, cy);
  });
  line(ctx, x0 + nameW, y0, x0 + nameW, y0 + rh * n, { width: 2.6 });
  // the key: what one picture stands for
  const ky = y0 + rh * n + 34;
  icon(ctx, pic.icon, area.x + area.w / 2 - 70, ky, 40, false);
  text(ctx, `= ${withUnit(pic.per, placesOf(pic.per), m.unit)}`, area.x + area.w / 2 - 40, ky, {
    size: 25,
    weight: 700,
    align: 'left',
  });
}

function pie(ctx: CanvasRenderingContext2D, m: ChartModel, area: Rect, state: ModelState): void {
  const total = m.values.reduce((a, b) => a + b, 0) || 1;
  const r = Math.min(area.h / 2 - 16, area.w * 0.25, 170);
  const cx = area.x + r + 40;
  const cy = area.y + area.h / 2;
  let from = -Math.PI / 2;
  m.values.forEach((v, i) => {
    const to = from + (v / total) * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, from, to);
    ctx.closePath();
    ctx.fillStyle = COLOURS[i % COLOURS.length] as string;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
    from = to;
  });
  // the names beside the circle, each with its colour and its number
  const lx = cx + r + 44;
  const rh = Math.min(56, (area.h - 20) / m.values.length);
  const y0 = cy - (rh * m.values.length) / 2;
  const names = m.values.map((_, i) => (m.labels[i] ? state.words(m.labels[i] as never) : ''));
  // the numbers stand under each other, after the longest name
  const widest = Math.max(...names.map((s) => widthOf(ctx, s, 25, 400, FONT_TALK)));
  const nx = Math.min(area.x + area.w - 60, lx + 38 + widest + 66);
  m.values.forEach((_, i) => {
    const y = y0 + rh * (i + 0.5);
    ctx.save();
    ctx.fillStyle = COLOURS[i % COLOURS.length] as string;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, lx, y - 12, 24, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    text(ctx, names[i] as string, lx + 38, y, { size: 25, weight: 400, font: FONT_TALK, align: 'left' });
    label(ctx, m, state, i, nx, y, 25);
  });
}

function table(ctx: CanvasRenderingContext2D, m: ChartModel, area: Rect, state: ModelState): void {
  const n = m.values.length;
  const rh = Math.min(62, (area.h - 20) / (n + 1));
  const names = m.labels.map((l) => state.words(l));
  const head = m.axis ? `${state.words(m.axis)}${m.unit ? ` (${m.unit})` : ''}` : m.unit;
  const c1 = Math.min(280, Math.max(140, ...names.map((s) => widthOf(ctx, s, 25, 400, FONT_TALK) + 36)));
  const c2 = Math.min(280, Math.max(150, widthOf(ctx, head, 23, 400, FONT_TALK) + 36));
  const w = c1 + c2;
  const h = rh * (n + 1);
  const x = area.x + (area.w - w) / 2;
  const y = area.y + (area.h - h) / 2;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = '#f3ead2';
  ctx.fillRect(x, y, w, rh);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i <= n; i++) {
    ctx.moveTo(x, y + rh * i);
    ctx.lineTo(x + w, y + rh * i);
  }
  ctx.moveTo(x + c1, y);
  ctx.lineTo(x + c1, y + h);
  ctx.stroke();
  ctx.lineWidth = 3;
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.restore();
  fitted(ctx, head, x + c1 + c2 / 2, y + rh / 2, c2 - 14, 23);
  m.values.forEach((v, i) => {
    const cy = y + rh * (i + 1.5);
    fitted(ctx, names[i] ?? '', x + c1 / 2, cy, c1 - 14, 25);
    const name = m.slots[i];
    // a table is read: its numbers stand in it, and only a number the sum is about finding is left open
    if (name && state.asked.has(name) && m.hidden.includes(i))
      slot(ctx, state, name, x + c1 + c2 / 2, cy, { size: 26, places: placesOf(v) });
    else text(ctx, num(v), x + c1 + c2 / 2, cy, { size: 28, weight: 700 });
  });
}

export const paintChart: Painter<ChartModel> = (ctx, m, area, state) => {
  let inner = area;
  if (m.title) {
    text(ctx, state.words(m.title), area.x + area.w / 2, area.y + 14, { size: 25, weight: 700 });
    inner = { x: area.x, y: area.y + 34, w: area.w, h: area.h - 34 };
  }
  if (m.kind === 'bar' || m.kind === 'line') bars(ctx, m, inner, state);
  else if (m.kind === 'picture') pictures(ctx, m, inner, state);
  else if (m.kind === 'pie') pie(ctx, m, inner, state);
  else table(ctx, m, inner, state);
};
