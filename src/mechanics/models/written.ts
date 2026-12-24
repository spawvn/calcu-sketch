/**
 * Sums on squared paper, one digit a square (docs/GROUPS.md §3): cijferen in columns with what is carried
 * or exchanged written small above, kolomsgewijs with a line for every part, and dividing in bites with its
 * helper table.
 */
import type { Rect } from '../../core/layout';
import { fmt } from '../../core/skills/num';
import type { WrittenModel } from '../../core/skills/types';
import { roundRectPath } from '../../engine/paper';
import { ASK, ASK_FILL, FAINT, INK, line, type ModelState, type Painter, text, widthOf } from './kit';

const PAPER = 'rgba(63, 143, 224, 0.2)';
const SMALL = '#c2410c';

/** The digits of a number for the squares, the last one first: 4,05 with two places is 5, 0, 4. */
function digitsOf(n: number, places: number): number[] {
  const whole = Math.round(Math.abs(n) * 10 ** places);
  return [...String(whole).padStart(places + 1, '0')].map(Number).reverse();
}

interface Sheet {
  ctx: CanvasRenderingContext2D;
  state: ModelState;
  /** The size of a square. */
  s: number;
  /** The right edge of the ones column, and the top of the first row. */
  right: number;
  top: number;
  places: number;
}

const colX = (p: Sheet, col: number): number => p.right - col * p.s - p.s / 2;
const rowY = (p: Sheet, row: number): number => p.top + row * p.s + p.s / 2;

function paper(p: Sheet, cols: number, rows: number, fromRow = 0): void {
  const { ctx, s } = p;
  const x0 = p.right - cols * s;
  const y0 = p.top + fromRow * s;
  ctx.save();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    ctx.moveTo(x0 + c * s, y0);
    ctx.lineTo(x0 + c * s, y0 + rows * s);
  }
  for (let r = 0; r <= rows; r++) {
    ctx.moveTo(x0, y0 + r * s);
    ctx.lineTo(x0 + cols * s, y0 + r * s);
  }
  ctx.stroke();
  ctx.restore();
}

/** A number in its squares, lined up on the right. `grow`: how far it has landed (0 to 1). */
function number(
  p: Sheet,
  n: number,
  row: number,
  o: { color?: string; minus?: boolean; grow?: number; places?: number } = {},
): void {
  const places = o.places ?? p.places;
  const digits = digitsOf(n, places);
  const size = p.s * 0.74 * (0.7 + 0.3 * (o.grow ?? 1));
  digits.forEach((d, c) => {
    text(p.ctx, String(d), colX(p, c), rowY(p, row), { size, weight: 700, color: o.color ?? INK });
  });
  if (places > 0)
    text(p.ctx, ',', p.right - places * p.s, rowY(p, row) + p.s * 0.2, { size: p.s * 0.7, weight: 700 });
  if (o.minus)
    text(p.ctx, '−', colX(p, digits.length) + p.s * 0.1, rowY(p, row), { size, weight: 700, color: o.color });
}

/** The place of a number that is typed whole: an empty run of squares, or the number once it is there. */
function wholeSlot(p: Sheet, name: string, row: number, cols: number, minus = false): void {
  const { ctx, state, s } = p;
  const v = state.values[name];
  if (v !== undefined) {
    const k = state.pop?.slot === name ? state.pop.k : 1;
    number(p, v, row, { minus, grow: k, color: '#1d4ed8' });
    return;
  }
  const here = state.active === name;
  const w = cols * s - 6;
  const x = p.right - cols * s + 3;
  const y = p.top + row * s + 4;
  ctx.save();
  roundRectPath(ctx, x, y, w, s - 8, 9);
  ctx.fillStyle = here ? ASK_FILL : 'rgba(255, 253, 246, 0.85)';
  ctx.globalAlpha = here ? 0.8 + 0.2 * Math.sin(state.time * 4.2) : 1;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = here ? 3.5 : 2.2;
  ctx.strokeStyle = here ? ASK : FAINT;
  ctx.setLineDash(here ? [] : [7, 6]);
  ctx.stroke();
  ctx.restore();
  if (here) text(ctx, '?', x + w / 2, rowY(p, row) + 1, { size: s * 0.6, weight: 700, color: ASK });
  if (minus) text(ctx, '−', x - s * 0.35, rowY(p, row), { size: s * 0.7, weight: 700 });
}

/** The line under the numbers, with the sign of what is done at its right-hand end. */
function rule(p: Sheet, underRow: number, cols: number, sign: string): void {
  const y = p.top + (underRow + 1) * p.s;
  line(p.ctx, p.right - cols * p.s - 6, y, p.right + 6, y, { width: 3.4 });
  if (sign) text(p.ctx, sign, p.right + p.s * 0.62, y - p.s * 0.5, { size: p.s * 0.74, weight: 700 });
}

/** Cijferen in columns: +, − and × by one digit. A step a column, from the right. */
function columns(p: Sheet, m: WrittenModel): void {
  const { ctx, state, s } = p;
  const rows = m.rows.length;
  const cols = m.width;
  // one row above the sum for what is carried or exchanged
  paper(p, cols + 1, rows + 2, -1);
  const done = (() => {
    let i = 0;
    while (i < m.digits && state.values[`a${i}`] !== undefined) i++;
    return i;
  })();
  const minus = m.op === '−';

  // what is exchanged in a subtraction, as far as the steps have come
  const swapped = new Map<number, number>();
  if (minus) for (const sw of m.swaps) if (sw.at <= done) for (const n of sw.now) swapped.set(n.col, n.n);

  m.rows.forEach((row, r) => {
    const times = m.op === '×' && r === rows - 1;
    number(p, row.n, r, { places: times ? 0 : row.places });
    if (r === 0)
      for (const [col, n] of swapped) {
        // the old digit is struck through, the new amount stands small above it
        const x = colX(p, col);
        const y = rowY(p, 0);
        line(ctx, x - s * 0.3, y + s * 0.3, x + s * 0.3, y - s * 0.3, { width: 2.6, color: SMALL });
        text(ctx, String(n), x, rowY(p, -1) + s * 0.12, { size: s * 0.46, weight: 700, color: SMALL });
      }
  });
  rule(p, rows - 1, cols, m.op);

  const answerRow = rows;
  for (let i = 0; i < m.digits; i++) {
    const name = `a${i}`;
    const v = state.values[name];
    const x = colX(p, i);
    const y = rowY(p, answerRow);
    if (v === undefined) {
      const here = state.active === name;
      ctx.save();
      roundRectPath(ctx, x - s / 2 + 4, y - s / 2 + 4, s - 8, s - 8, 8);
      ctx.fillStyle = here ? ASK_FILL : 'rgba(255, 253, 246, 0.85)';
      ctx.globalAlpha = here ? 0.8 + 0.2 * Math.sin(state.time * 4.2) : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = here ? 3.5 : 2;
      ctx.strokeStyle = here ? ASK : FAINT;
      ctx.setLineDash(here ? [] : [6, 5]);
      ctx.stroke();
      ctx.restore();
      if (here) text(ctx, '?', x, y + 1, { size: s * 0.56, weight: 700, color: ASK });
      continue;
    }
    const k = state.pop?.slot === name ? state.pop.k : 1;
    const size = s * 0.74 * (0.7 + 0.3 * k);
    const last = i === m.digits - 1;
    if (minus || last) {
      // a digit of a subtraction; or the last column, which writes all it comes to
      [...String(Math.abs(v))].reverse().forEach((d, c) => {
        text(ctx, d, colX(p, i + c), y, { size, weight: 700, color: '#1d4ed8' });
      });
    } else {
      text(ctx, String(v % 10), x, y, { size, weight: 700, color: '#1d4ed8' });
      const carry = Math.floor(v / 10);
      if (carry > 0)
        text(ctx, String(carry), colX(p, i + 1), rowY(p, -1) + s * 0.12, {
          size: s * 0.46 * (0.7 + 0.3 * k),
          weight: 700,
          color: SMALL,
        });
    }
  }
  if (m.places > 0 && done > m.places)
    text(ctx, ',', p.right - m.places * s, rowY(p, answerRow) + s * 0.2, { size: s * 0.7, weight: 700 });
}

/** The numbers, a line for every part, and their total: kolomsgewijs, × by two digits, and a sum typed whole. */
function lines(p: Sheet, m: WrittenModel): void {
  const { ctx, s } = p;
  const rows = m.rows.length;
  const cols = m.width;
  const total = rows + m.lines.length + 1;
  paper(p, cols + 1, total);
  m.rows.forEach((row, r) => {
    const times = m.op === '×' && r === rows - 1;
    number(p, row.n, r, { places: times ? 0 : row.places });
  });
  rule(p, rows - 1, cols, m.op);
  m.lines.forEach((l, i) => {
    const row = rows + i;
    wholeSlot(p, l.slot, row, cols, l.minus);
    if (l.beside) {
      // the small sum this line is the answer of, beside the paper
      const words = l.beside.join(' ');
      const w = widthOf(ctx, words, s * 0.5, 600);
      text(ctx, words, p.right - (cols + 1) * s - 14 - w / 2, rowY(p, row), {
        size: s * 0.5,
        weight: 600,
        color: 'rgba(34, 29, 43, 0.6)',
      });
    }
  });
  if (m.lines.length > 0) rule(p, rows + m.lines.length - 1, cols, '+');
  wholeSlot(p, 'a', rows + m.lines.length, cols);
}

/** Dividing in bites (kolomsgewijs delen): the helper table, a bite at a time, and the times added up. */
function division(p: Sheet, m: WrittenModel, area: Rect): void {
  const { ctx, state, s } = p;
  const [whole, by] = m.rows;
  if (!whole || !by) return;
  const cols = m.width;
  // how many bites are on the paper: the first at once, the next when what is left is known
  let shown = 0;
  for (let i = 0; i < m.bites.length; i++)
    if (i === 0 || state.values[`r${i - 1}`] !== undefined) shown = i + 1;
  paper(p, cols + 1, 1 + 2 * m.bites.length);

  // 3732 : 23 = [answer] rest [rest]
  number(p, whole.n, 0);
  let x = p.right + s * 0.5;
  const sumText = `: ${fmt(by.n)} =`;
  const size = s * 0.74;
  text(ctx, sumText, x + widthOf(ctx, sumText, size, 700) / 2, rowY(p, 0), { size, weight: 700 });
  x += widthOf(ctx, sumText, size, 700) + s * 0.4;
  const box = (name: string, w: number): void => {
    const v = state.values[name];
    const cy = rowY(p, 0);
    if (v !== undefined) {
      const k = state.pop?.slot === name ? state.pop.k : 1;
      text(ctx, fmt(v), x + w / 2, cy, { size: size * (0.7 + 0.3 * k), weight: 700, color: '#1d4ed8' });
    } else {
      const here = state.active === name;
      ctx.save();
      roundRectPath(ctx, x, cy - s / 2 + 3, w, s - 6, 9);
      ctx.fillStyle = here ? ASK_FILL : 'rgba(255, 253, 246, 0.85)';
      ctx.fill();
      ctx.lineWidth = here ? 3.5 : 2.2;
      ctx.strokeStyle = here ? ASK : FAINT;
      ctx.setLineDash(here ? [] : [7, 6]);
      ctx.stroke();
      ctx.restore();
      if (here) text(ctx, '?', x + w / 2, cy + 1, { size: s * 0.6, weight: 700, color: ASK });
    }
    x += w + s * 0.3;
  };
  box('a', s * 2);
  if (m.rest) {
    const word = state.words({ key: 'word.rest' });
    text(ctx, word, x + widthOf(ctx, word, s * 0.5, 600) / 2, rowY(p, 0), { size: s * 0.5, weight: 600 });
    x += widthOf(ctx, word, s * 0.5, 600) + s * 0.3;
    box(m.rest, s * 1.3);
  }

  // the bites, each with how many times it is at its right
  const timesX = p.right + s * 1.5;
  for (let i = 0; i < shown; i++) {
    const b = m.bites[i];
    if (!b) continue;
    const row = 1 + 2 * i;
    number(p, b.n, row);
    const y = p.top + (row + 1) * s;
    line(ctx, p.right - cols * s - 6, y, p.right + 6, y, { width: 3 });
    text(ctx, '−', p.right + s * 0.5, y - s * 0.5, { size: s * 0.7, weight: 700 });
    text(ctx, `${fmt(b.times)} ×`, timesX + s * 0.9, rowY(p, row), {
      size: s * 0.62,
      weight: 700,
      color: SMALL,
    });
    wholeSlot(p, b.slot, row + 1, cols);
  }
  const last = m.bites.at(-1);
  if (last && state.values[last.slot] !== undefined) {
    // all the bites are taken: the times are added up
    const y = p.top + 2 * m.bites.length * s + 4;
    line(ctx, timesX, y, timesX + s * 2, y, { width: 2.6, color: SMALL });
    text(ctx, '+', timesX + s * 2.3, y - s * 0.4, { size: s * 0.56, weight: 700, color: SMALL });
    const a = state.values.a;
    if (a !== undefined)
      text(ctx, `${fmt(a)} ×`, timesX + s * 0.9, y + s * 0.5, { size: s * 0.62, weight: 700, color: SMALL });
  }

  // the helper table, at the right of the sheet
  if (m.table.length > 0) {
    const tw = 190;
    const th = 36;
    const tx = area.x + area.w - tw - 6;
    const ty = p.top + s * 1.5;
    ctx.save();
    roundRectPath(ctx, tx, ty, tw, th * m.table.length + 12, 12);
    ctx.fillStyle = '#fff6d8';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.5)';
    ctx.stroke();
    ctx.restore();
    m.table.forEach((t, i) => {
      const cy = ty + 6 + th * (i + 0.5);
      text(ctx, `${fmt(t.times)} ×`, tx + 62, cy, { size: 23, weight: 700, align: 'right' });
      text(ctx, '=', tx + 80, cy, { size: 23, weight: 600 });
      text(ctx, fmt(t.n), tx + tw - 16, cy, { size: 23, weight: 700, align: 'right' });
    });
  }
}

export const paintWritten: Painter<WrittenModel> = (ctx, m, area, state) => {
  const dividing = m.op === ':';
  const cols = m.width + 1;
  const rows = dividing
    ? 1 + 2 * m.bites.length + 1
    : m.digits > 0
      ? m.rows.length + 2
      : m.rows.length + m.lines.length + 1;
  const s = Math.max(
    30,
    Math.min(56, (area.h - 16) / (rows + (m.digits > 0 ? 0.2 : 0)), (area.w - 260) / (cols + 2)),
  );
  const beside = !dividing && m.lines.some((l) => l.beside) ? 150 : 0;
  const w = cols * s;
  // dividing leaves the right of the sheet to its sum and its table; the others stand in the middle
  const right = dividing
    ? area.x + Math.max(w + 30, area.w * 0.34)
    : area.x + (area.w + w + beside) / 2 - s * 0.6;
  const h = rows * s;
  const top = area.y + Math.max(4, (area.h - h) / 2) + (m.digits > 0 && !dividing ? s : 0);
  const p: Sheet = { ctx, state, s, right, top, places: m.places };
  if (dividing) division(p, m, area);
  else if (m.digits > 0) columns(p, m);
  else lines(p, m);
};
