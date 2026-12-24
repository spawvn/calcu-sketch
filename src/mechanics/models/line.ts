/**
 * The number line (getallenlijn): ticks and numbers, marks that are given or asked, and jumps over it. Whole
 * numbers, decimals and fractions all live on it. Without numbers it is the empty number line: nothing is
 * measured on it, the jumps are drawn as round hops so that a small one fits inside a large one.
 */
import { fmt, placesOf } from '../../core/skills/num';
import type { LineModel } from '../../core/skills/types';
import {
  ASK,
  arc,
  fraction,
  INK,
  line,
  type Painter,
  type Part,
  rich,
  richWidth,
  slot,
  text,
  token,
  widthOf,
} from './kit';

const EPS = 1e-9;

export const paintLine: Painter<LineModel> = (ctx, m, area, state) => {
  const pad = 58;
  const x0 = area.x + pad;
  const x1 = area.x + area.w - pad;
  const span = m.to - m.from || 1;
  const X = (v: number): number => x0 + ((v - m.from) / span) * (x1 - x0);
  const jumps = m.jumps.length > 0;
  const empty = m.numbers === 'none';
  // the jumps need the room over the line, the marks the room under it
  const y = area.y + Math.max(jumps ? 150 : 70, Math.min(area.h * (jumps ? 0.56 : 0.42), area.h - 170));
  const num = (v: number): string => fmt(v, Math.max(m.places, Math.min(placesOf(v), 3)));

  // the line itself, a little longer than its numbers
  line(ctx, x0 - 22, y, x1 + 22, y, { width: 3.6 });

  if (m.minor > 0) {
    const n = Math.round(span / m.minor);
    // ticks that would run together are left out
    if ((x1 - x0) / n >= 6)
      for (let i = 0; i <= n; i++)
        line(ctx, X(m.from + i * m.minor), y - 7, X(m.from + i * m.minor), y + 7, { width: 2 });
  }
  const marked = (v: number): boolean =>
    m.marks.some((k) => Math.abs(k.at - v) < EPS && (k.label !== null || k.slot !== null));
  const numbered: number[] = [];
  const tick = (v: number, write: boolean) => {
    line(ctx, X(v), y - 14, X(v), y + 14, { width: 3 });
    if (write && !marked(v) && !numbered.some((o) => Math.abs(o - v) < EPS)) {
      numbered.push(v);
      text(ctx, num(v), X(v), y + 36, { size: 24, weight: 600 });
    }
  };
  if (m.major > 0) {
    const first = Math.ceil(m.from / m.major - EPS) * m.major;
    const n = Math.floor((m.to - first) / m.major + EPS);
    // numbers that would run into each other are thinned out: every second, every fifth …
    const gap = (m.major / span) * (x1 - x0);
    const widest = Math.max(widthOf(ctx, num(m.from), 24), widthOf(ctx, num(m.to), 24)) + 14;
    const every = m.numbers === 'major' ? ([1, 2, 5, 10, 20, 50].find((k) => gap * k >= widest) ?? 100) : 0;
    if (n <= 200)
      for (let i = 0; i <= n; i++) {
        const v = first + i * m.major;
        const k = Math.round(v / m.major);
        tick(v, every > 0 && k % every === 0);
      }
  }
  if (!empty) {
    tick(m.from, true);
    tick(m.to, true);
  }

  // the jumps: wider ones go higher, so jumps from the same place sit inside each other
  const room = y - area.y - 46;
  const seen = new Set<string>();
  for (const j of m.jumps) {
    const xa = X(j.from);
    const xb = X(j.to);
    const w = Math.abs(xb - xa);
    const share = Math.min(1, w / (x1 - x0));
    // on the empty line a small hop stays low, under the shoulder of the large one it sits in
    const h = empty
      ? Math.min(room, share < 0.4 ? 44 : room * 0.92)
      : Math.min(room, 24 + (room - 24) * share ** 0.62);
    const top = arc(ctx, xa, xb, y - 6, h, { color: '#3f6fd8', round: empty });
    if (j.slot && state.asked.has(j.slot))
      slot(ctx, state, j.slot, top.x, top.y - 22, { size: 24, format: num });
    else if (j.label) {
      // a row of the same small jumps is named once
      const tight = richWidth(ctx, j.label, 21) > w + 4;
      if (!tight || !seen.has(j.label)) rich(ctx, state, j.label, top.x, top.y - 20, 21, '#2a4fa8');
      seen.add(j.label);
    }
  }

  // the marks, under the line; marks that stand close together go a row lower in turns
  const rows: number[] = [];
  for (const k of [...m.marks].sort((a, b) => a.at - b.at)) {
    const x = X(k.at);
    const asked =
      k.slot !== null &&
      (state.asked.has(k.slot) || ['w', 'n', 'd'].some((p) => state.asked.has(`${k.slot}.${p}`)));
    const fracParts = k.frac && k.slot ? k.frac : null;
    const typed = k.slot !== null ? state.values[k.slot] : undefined;
    const width = fracParts
      ? 64 + (fracParts.w > 0 ? 34 : 0)
      : asked
        ? typed !== undefined
          ? widthOf(ctx, num(typed), 28, 700) + 12
          : 70
        : k.label
          ? widthOf(ctx, k.label.replace(/^f:/, ''), 27, 700) + 12
          : 0;
    let row = rows.findIndex((right) => x - width / 2 > right + 6);
    if (row < 0) row = rows.length;
    rows[row] = x + width / 2;
    const tall = m.marks.some((o) => o.frac !== null || o.label?.startsWith('f:'));
    const cy = y + (tall ? 78 : 66) + row * (tall ? 84 : 48);
    const here =
      asked && k.slot !== null && (state.active === k.slot || state.active?.startsWith(`${k.slot}.`));
    if (k.label !== null || asked) {
      line(ctx, x, y + 14, x, cy - (tall ? 40 : 20), {
        width: 2,
        color: here ? ASK : 'rgba(34, 29, 43, 0.4)',
        dash: [4, 5],
      });
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, here ? 9 : 7, 0, Math.PI * 2);
    ctx.fillStyle = here ? ASK : asked ? '#3f6fd8' : INK;
    ctx.fill();
    ctx.restore();
    if (fracParts && k.slot) {
      const part = (name: string, n: number): Part =>
        state.asked.has(`${k.slot}.${name}`) ? { slot: `${k.slot}.${name}` } : n;
      fraction(
        ctx,
        state,
        x,
        cy,
        {
          w: fracParts.w > 0 || state.asked.has(`${k.slot}.w`) ? part('w', fracParts.w) : undefined,
          n: part('n', fracParts.n),
          d: part('d', fracParts.d),
        },
        32,
      );
    } else if (k.slot && state.asked.has(k.slot)) slot(ctx, state, k.slot, x, cy, { size: 28, format: num });
    else if (k.label) token(ctx, state, k.label, x, cy, 27);
  }
};
