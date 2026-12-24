/**
 * The strip (strook): bars in equal parts under each other. On the fraction pages a bar is something to eat;
 * with numbers over and under it, it is the double number line of the workbooks (docs/GROUPS.md §3).
 */
import type { Rect } from '../../core/layout';
import { placesOf, round } from '../../core/skills/num';
import type { StripBar, StripLook, StripModel, StripNote } from '../../core/skills/types';
import { roundRectPath } from '../../engine/paper';
import { brace, fraction, INK, type ModelState, type Painter, type Part, slot, text, withUnit } from './kit';

/** What a coloured piece looks like: its colour, the lighter middle that makes it a piece of something, and the colour of a second run. */
const LOOKS: Record<StripLook, { fill: string; light: string; more: string; moreLight: string }> = {
  chocolate: { fill: '#8a5a3c', light: '#a87552', more: '#e8c07a', moreLight: '#f5dba6' },
  loaf: { fill: '#dd9a4e', light: '#f6d69a', more: '#b8763a', moreLight: '#d9a469' },
  cake: { fill: '#ff8fbb', light: '#ffd3e4', more: '#ffd75e', moreLight: '#fff0b8' },
  ribbon: { fill: '#ef5d68', light: '#f78d95', more: '#3f8fe0', moreLight: '#86bbf0' },
  plain: { fill: '#6fb1ee', light: '#a9d2f7', more: '#ffb347', moreLight: '#ffd596' },
};

const ROW = 58;

/** Notes that overlap go on rows of their own, the shortest run nearest the bar. */
function rowsOf(notes: StripNote[]): StripNote[][] {
  const rows: StripNote[][] = [];
  for (const n of [...notes].sort((a, b) => a.to - a.from - (b.to - b.from))) {
    const row = rows.find((r) => r.every((o) => n.from >= o.to || n.to <= o.from));
    if (row) row.push(n);
    else rows.push([n]);
  }
  return rows;
}

function paintBar(
  ctx: CanvasRenderingContext2D,
  b: StripBar,
  look: StripLook,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const c = LOOKS[look];
  const cell = w / b.parts;
  ctx.save();
  // the whole bar: paper white, so that what is not coloured is still there to count
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.clip();
  for (let i = 0; i < b.marked + b.more && i < b.parts; i++) {
    const second = i >= b.marked;
    ctx.fillStyle = second ? c.more : c.fill;
    ctx.fillRect(x + i * cell, y, cell + 0.5, h);
    // each piece has a lighter middle: a block of chocolate, a slice with its crumb
    const inset = Math.min(9, cell * 0.16, h * 0.16);
    if (b.cuts && cell > 26) {
      roundRectPath(ctx, x + i * cell + inset, y + inset, cell - 2 * inset, h - 2 * inset, 7);
      ctx.fillStyle = second ? c.moreLight : c.light;
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  if (b.cuts) {
    ctx.lineWidth = 2.4;
    for (let i = 1; i < b.parts; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * cell, y + 1);
      ctx.lineTo(x + i * cell, y + h - 1);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 3.4;
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.restore();
}

function paintLabel(
  ctx: CanvasRenderingContext2D,
  state: ModelState,
  b: StripBar,
  x: number,
  y: number,
): void {
  const coloured = b.marked + b.more;
  if (b.label === 'fraction') {
    const s = b.labelSlot;
    const part = (name: string, n: number): Part =>
      s && state.asked.has(`${s}.${name}`) ? { slot: `${s}.${name}` } : n;
    // the wholes in front, when the bars before this one are whole and the player counts them
    const whole: Part | undefined = s && state.asked.has(`${s}.w`) ? { slot: `${s}.w` } : undefined;
    fraction(ctx, state, x, y, { w: whole, n: part('n', coloured), d: part('d', b.parts) }, 36);
    return;
  }
  if (b.label === 'none') return;
  const percent = b.label === 'percent';
  const value = percent ? round((100 * coloured) / b.parts, 1) : round(coloured / b.parts, 3);
  if (b.labelSlot && state.asked.has(b.labelSlot))
    slot(ctx, state, b.labelSlot, x, y, { size: 34, unit: percent ? '%' : '', places: percent ? 0 : 2 });
  else text(ctx, withUnit(value, placesOf(value), percent ? '%' : ''), x, y, { size: 34, weight: 700 });
}

export const paintStrip: Painter<StripModel> = (ctx, m, area: Rect, state) => {
  const first = m.bars[0];
  if (!first) return;
  const over = rowsOf(m.notes.filter((n) => n.side === 'over'));
  const under = rowsOf(m.notes.filter((n) => n.side === 'under'));
  const labelled = m.bars.some((b) => b.label !== 'none');
  const wide = m.bars.some((b) => b.labelSlot !== null && state.asked.has(`${b.labelSlot}.w`));
  const labelW = labelled ? (wide ? 170 : 120) : 0;
  const barW = Math.min(area.w - 48 - labelW, 700);
  const gap = 26;
  const room = area.h - (over.length + under.length) * ROW - (m.bars.length - 1) * gap - 20;
  const barH = Math.max(46, Math.min(m.bars.length > 1 ? 84 : 112, room / m.bars.length));
  const total = (over.length + under.length) * ROW + m.bars.length * barH + (m.bars.length - 1) * gap;
  const x = area.x + (area.w - barW - labelW) / 2;
  let y = area.y + Math.max(8, (area.h - total) / 2) + over.length * ROW;
  const cell = barW / first.parts;

  const paintNote = (n: StripNote, by: number, up: boolean) => {
    const x1 = x + n.from * cell;
    const x2 = x + n.to * cell;
    brace(ctx, x1, x2, by, up);
    const cy = by + (up ? -34 : 34);
    const cx = (x1 + x2) / 2;
    if (n.slot) slot(ctx, state, n.slot, cx, cy, { places: n.places, unit: n.unit, size: 30 });
    else if (n.n !== null) text(ctx, withUnit(n.n, n.places, n.unit), cx, cy, { size: 30, weight: 700 });
  };

  m.bars.forEach((b, i) => {
    if (i === 0)
      over.forEach((row, r) => {
        for (const n of row) paintNote(n, y - 8 - r * ROW, true);
      });
    paintBar(ctx, b, m.look, x, y, barW, barH);
    if (b.label !== 'none') paintLabel(ctx, state, b, x + barW + 16 + labelW / 2, y + barH / 2);
    if (i === 0) {
      under.forEach((row, r) => {
        for (const n of row) paintNote(n, y + barH + 8 + r * ROW, false);
      });
      y += under.length * ROW;
    }
    y += barH + gap;
  });
};
