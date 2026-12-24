/**
 * A sum worked out line by line: the sum on top, and under it what is left of it each time a part has become
 * one number. A number stands right under the part it came from, with a brace between them; the part in hand
 * is marked yellow.
 */
import type { TreeModel } from '../../core/skills/types';
import { roundRectPath } from '../../engine/paper';
import { ASK, ASK_FILL, brace, FAINT, INK, line, type Painter, slot, text, widthOf, withUnit } from './kit';

/** What is written again from the line above: a little lighter than what is new. */
const AGAIN = 'rgba(34, 29, 43, 0.72)';

interface Placed {
  from: number;
  to: number;
  slot: string | null;
  cx: number;
  w: number;
}

export const paintTree: Painter<TreeModel> = (ctx, m, area, state) => {
  const rows = m.lines.length + 1;
  const pad = 34;
  // as large as the sheet lets it be: the sum on one line, and room for a brace between the lines under it
  const gapAfter = (i: number, s: number): number =>
    m.tokens[i] === '(' || m.tokens[i + 1] === ')' ? s * 0.1 : s * 0.38;
  const widthAt = (s: number): number =>
    m.tokens.reduce(
      (w, t, i) => w + widthOf(ctx, t, s, 700) + (i < m.tokens.length - 1 ? gapAfter(i, s) : 0),
      0,
    );
  let size = Math.max(28, Math.min(60, Math.floor((area.h - 36) / (1 + 1.9 * (rows - 1)))));
  while (size > 26 && widthAt(size) > area.w - 2 * pad) size -= 2;
  const rowH = Math.max(58, Math.min(size * 2.2, (area.h - size - 36) / Math.max(1, rows - 1)));
  const top = area.y + Math.max(size * 0.5 + 14, (area.h - (rows - 1) * rowH) / 2 - size * 0.1);

  // the sum itself: where every token stands
  const left: number[] = [];
  const right: number[] = [];
  let x = area.x + (area.w - widthAt(size)) / 2;
  m.tokens.forEach((t, i) => {
    const w = widthOf(ctx, t, size, 700);
    left.push(x);
    right.push(x + w);
    x += w + gapAfter(i, size);
  });

  const numberSize = size * 0.94;
  const widthOfSlot = (it: TreeModel['lines'][number][number]): number => {
    const v = it.slot === null ? undefined : state.values[it.slot];
    return v === undefined
      ? numberSize * 1.5
      : widthOf(ctx, withUnit(v, it.places, it.unit), numberSize, 700);
  };

  // every line, laid out before anything is drawn: the yellow mark goes under what is written on it
  const placed: Placed[][] = [
    m.tokens.map((_, i) => ({
      from: i,
      to: i,
      slot: null,
      cx: ((left[i] as number) + (right[i] as number)) / 2,
      w: (right[i] as number) - (left[i] as number),
    })),
  ];
  for (const items of m.lines)
    placed.push(
      items.map((it) => ({
        from: it.from,
        to: it.to,
        slot: it.slot,
        cx: ((left[it.from] as number) + (right[it.to] as number)) / 2,
        w: it.slot === null ? widthOf(ctx, m.tokens[it.from] as string, size, 600) : widthOfSlot(it),
      })),
    );
  const yOf = (row: number): number => top + row * rowH;
  /** What a number of line `row` came from: the run of the line above that it stands for. */
  const sourceOf = (row: number, p: Placed): { x0: number; x1: number; same: boolean } => {
    const src = (placed[row - 1] ?? []).filter((q) => q.from >= p.from && q.to <= p.to);
    const x0 = Math.min(...src.map((q) => q.cx - q.w / 2));
    const x1 = Math.max(...src.map((q) => q.cx + q.w / 2));
    const mid = (x0 + x1) / 2;
    // a brace needs some width to be one
    const half = Math.max(24, (x1 - x0) / 2 + 6);
    return {
      x0: mid - half,
      x1: mid + half,
      same: src.length === 1 && src[0]?.slot === p.slot && p.slot !== null,
    };
  };

  // the part in hand, marked
  placed.forEach((items, row) => {
    if (row === 0) return;
    for (const p of items) {
      if (p.slot === null || state.active !== p.slot) continue;
      const s = sourceOf(row, p);
      ctx.save();
      roundRectPath(ctx, s.x0 - 4, yOf(row - 1) - size * 0.66, s.x1 - s.x0 + 8, size * 1.32, 14);
      ctx.fillStyle = ASK_FILL;
      ctx.fill();
      ctx.restore();
    }
  });

  m.tokens.forEach((t, i) => {
    text(ctx, t, ((left[i] as number) + (right[i] as number)) / 2, top, { size, weight: 700 });
  });

  m.lines.forEach((items, at) => {
    const row = at + 1;
    const y = yOf(row);
    items.forEach((it, i) => {
      const p = (placed[row] as Placed[])[i] as Placed;
      if (it.slot === null) {
        text(ctx, m.tokens[it.from] as string, p.cx, y, { size, weight: 600, color: AGAIN });
        return;
      }
      const s = sourceOf(row, p);
      // a number that was worked out a line higher is only written again
      if (!s.same) {
        const active = state.active === it.slot;
        const done = state.values[it.slot] !== undefined;
        const color = active ? ASK : done ? INK : FAINT;
        const by = yOf(row - 1) + size * 0.7;
        brace(ctx, s.x0, s.x1, by, false, color);
        line(ctx, (s.x0 + s.x1) / 2, by + 12, p.cx, y - numberSize * 0.78, { width: 2.6, color });
      }
      slot(ctx, state, it.slot, p.cx, y, { size: numberSize, places: it.places, unit: it.unit });
    });
  });
};
