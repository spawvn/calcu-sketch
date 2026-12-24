/**
 * A number in cards, a digit a card, for the rules of dividing. The cards that decide are yellow, the others
 * grey; a brace gathers the yellow ones, and under it stands the small sum that is left: what they come to,
 * shared by the number, and the rest.
 */
import { fmt } from '../../core/skills/num';
import type { DigitsModel } from '../../core/skills/types';
import { FONT_TALK, roundRectPath } from '../../engine/paper';
import { ASK, brace, FAINT, INK, line, type Painter, slot, text, widthOf } from './kit';

const CARD = '#ffe9a6';
const CARD_OFF = 'rgba(34, 29, 43, 0.05)';

export const paintDigits: Painter<DigitsModel> = (ctx, m, area, state) => {
  const digits = [...String(m.n)];
  const first = digits.length - m.last;
  // the cards, as large as the sheet lets them be
  const gapOf = (i: number, k: number): number => (m.plus && i >= first ? 46 : 12) * k;
  const widthAt = (k: number): number =>
    digits.reduce((w, _, i) => w + 66 * k + (i < digits.length - 1 ? gapOf(i, k) : 0), 0);
  // cards with plus signs between them no longer read as one number: then the number stands over them
  const headed = m.plus;
  const k = Math.max(0.6, Math.min(1.4, (area.w - 90) / widthAt(1), (area.h - 70) / (headed ? 200 : 150)));
  const cardW = 66 * k;
  const cardH = 88 * k;
  const size = 36 * Math.max(0.8, k);
  const head = headed ? 50 * k : 0;
  const total = head + cardH + 30 + size * 1.6;
  const cy = area.y + Math.max(head + cardH / 2 + 12, (area.h - total) / 2 + head + cardH / 2);

  let x = area.x + (area.w - widthAt(k)) / 2;
  if (headed) {
    const cx = area.x + area.w / 2;
    const hy = cy - cardH / 2 - head + 14 * k;
    text(ctx, fmt(m.n), cx, hy, { size: 36 * k, weight: 700 });
    // a little fan from the number down to its cards
    digits.forEach((_, i) => {
      const to = x + digits.slice(0, i).reduce((w, __, j) => w + cardW + gapOf(j, k), 0) + cardW / 2;
      line(ctx, cx + (to - cx) * 0.12, hy + 20 * k, to, cy - cardH / 2 - 5, { width: 2, color: FAINT });
    });
  }
  let x0 = x;
  let x1 = x;
  digits.forEach((d, i) => {
    const counts = i >= first;
    if (i === first) x0 = x;
    ctx.save();
    roundRectPath(ctx, x, cy - cardH / 2, cardW, cardH, 12 * k);
    ctx.fillStyle = counts ? CARD : CARD_OFF;
    ctx.fill();
    ctx.lineWidth = counts ? 3 : 2;
    ctx.strokeStyle = counts ? INK : FAINT;
    ctx.setLineDash(counts ? [] : [6, 6]);
    ctx.stroke();
    ctx.restore();
    text(ctx, d, x + cardW / 2, cy + 2, { size: 52 * k, weight: 700, color: counts ? INK : FAINT });
    x1 = x + cardW;
    if (i < digits.length - 1) {
      if (m.plus && counts) text(ctx, '+', x + cardW + gapOf(i, k) / 2, cy, { size: 34 * k, weight: 700 });
      x += cardW + gapOf(i, k);
    }
  });

  // the small sum under the cards: what they come to, shared by the number, and its rest
  const rest = state.words({ key: 'word.rest' });
  const known = m.first.slot !== null ? state.values[m.first.slot] : (m.first.n ?? 0);
  const firstW = known === undefined ? size * 1.5 : widthOf(ctx, fmt(known), size, 700);
  const by = fmt(m.by);
  const colonW = widthOf(ctx, ':', size, 700);
  const byW = colonW + size * 0.3 + widthOf(ctx, by, size, 700);
  const restW = widthOf(ctx, rest, size * 0.9, 400, FONT_TALK);
  const gap = size * 0.42;
  const after = gap + byW + gap * 1.5 + restW + gap + size * 1.5;
  const mid = (x0 + x1) / 2;
  // the first number stands under the middle of the brace, as long as the whole line stays on the sheet
  const fx = Math.max(area.x + 12 + firstW / 2, Math.min(mid, area.x + area.w - 12 - after - firstW / 2));
  const braceY = cy + cardH / 2 + 10;
  const y = braceY + 12 + 22 + size * 0.7;
  const asking = state.active !== null && (state.active === m.first.slot || state.active === m.rest);
  const color = asking ? ASK : INK;
  brace(ctx, Math.min(x0, mid - 24), Math.max(x1, mid + 24), braceY, false, color);
  line(ctx, mid, braceY + 12, fx, y - size * 0.78, { width: 2.6, color });

  if (m.first.slot !== null) slot(ctx, state, m.first.slot, fx, y, { size });
  else text(ctx, fmt(m.first.n ?? 0), fx, y, { size, weight: 700 });
  let at = fx + firstW / 2 + gap;
  text(ctx, ':', at + colonW / 2, y, { size, weight: 700 });
  text(ctx, by, at + byW - (byW - colonW - size * 0.3) / 2, y, { size, weight: 700 });
  at += byW + gap * 1.5;
  text(ctx, rest, at + restW / 2, y + 1, { size: size * 0.9, weight: 400, font: FONT_TALK });
  at += restW + gap;
  slot(ctx, state, m.rest, at + size * 0.75, y, { size });
};
