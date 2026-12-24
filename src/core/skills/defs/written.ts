/**
 * Written sums (kolomsgewijs and cijferend rekenen), the way the workbooks lay them out. With the picture a
 * step is one place of the layout: a column, a line, a bite. Without it there is one box for the answer, and
 * the sums of the method are Stip's hint. `add.mental` is the head arithmetic that comes before them.
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { ref, say, slip, step } from '../kit';
import { fmt, small, sum } from '../num';
import type { Exercise, ExStep, LineModel, Skill, Slip, WrittenModel } from '../types';

const MINUS = '−';

// ---------------------------------------------------------------------------------------------------------
// Digits and places

/** The digits of a whole number, the ones first. */
const digitsOf = (n: number): number[] => [...String(n)].reverse().map(Number);

const numberOf = (digits: readonly number[]): number => digits.reduce((n, d, i) => n + d * 10 ** i, 0);

const lengthOf = (n: number): number => String(n).length;

/** "tientallen", the name of column i. */
const placeOf = (i: number): string => ref(`sk.add.place.${i}`);

/** "tiental", one of column i. */
const oneOf = (i: number): string => ref(`sk.add.one.${i}`);

/** Draws until a number fits. What is asked for is always common enough to come up soon. */
function until<T>(draw: () => T, fits: (t: T) => boolean): T {
  for (;;) {
    const t = draw();
    if (fits(t)) return t;
  }
}

/** A number of so many digits, none of them a zero. */
const noZeros = (rng: Rng, length: number): number => numberOf(Array.from({ length }, () => rng.int(1, 9)));

/** A number of so many digits; it may have zeros inside, not at either end. */
const withZeros = (rng: Rng, length: number): number =>
  until(
    () => rng.int(10 ** (length - 1), 10 ** length - 1),
    (n) => n % 10 !== 0,
  );

/** The numbers with a sign between them: 500 + 110 + 15. */
const joined = (parts: readonly number[], sign: string): string[] =>
  sum(...parts.flatMap((p, i) => (i === 0 ? [p] : [sign, p])));

/** Adding a list from the front: 500 + 110, then 610 + 15. A part below zero is taken off. */
function runningSums(parts: readonly number[]): SmallStep[] {
  const out: SmallStep[] = [];
  let total = parts[0] ?? 0;
  for (const p of parts.slice(1)) {
    const next = total + p;
    out.push(small([total, p < 0 ? MINUS : '+', Math.abs(p)], next));
    total = next;
  }
  return out;
}

/** The last of the small sums of a bare written sum: the answer, put together from what the columns gave. */
function together(answer: number, whole: (string | number)[]): SmallStep {
  const parts =
    answer >= 1000
      ? [answer - (answer % 1000), answer % 1000]
      : digitsOf(answer)
          .map((d, i) => d * 10 ** i)
          .reverse();
  const real = parts.filter((p) => p > 0);
  return real.length < 2 ? small(whole, answer) : small(joined(real, '+'), answer);
}

/** a − b in two goes, the largest place of b first; nothing when b is a single round number. */
function minusInParts(a: number, b: number): SmallStep[] {
  const unit = 10 ** (lengthOf(b) - 1);
  const lead = b - (b % unit);
  if (lead === b) return [];
  return [small([a, MINUS, lead], a - lead), small([a - lead, MINUS, b - lead], a - b)];
}

// Answers of the typical mistakes

/** a + b with everything that had to be carried left out. */
function carriesLost(a: number, b: number): number {
  const x = digitsOf(a);
  const y = digitsOf(b);
  const cols = Math.max(x.length, y.length);
  return numberOf(
    Array.from({ length: cols }, (_, i) => {
      const s = (x[i] ?? 0) + (y[i] ?? 0);
      return i === cols - 1 ? s : s % 10;
    }),
  );
}

/** n × m with everything that had to be carried left out. */
const timesCarriesLost = (n: number, m: number): number => {
  const x = digitsOf(n);
  return numberOf(x.map((d, i) => (i === x.length - 1 ? d * m : (d * m) % 10)));
};

/** a − b with the smaller digit taken from the larger in every column, whatever row it is in. */
function flipped(a: number, b: number): number {
  const y = digitsOf(b);
  return numberOf(digitsOf(a).map((d, i) => Math.abs(d - (y[i] ?? 0))));
}

/** a − b with ten put in wherever it was needed, but never taken from the next column. */
function neverPaid(a: number, b: number): number {
  const y = digitsOf(b);
  return numberOf(digitsOf(a).map((d, i) => (d - (y[i] ?? 0) + 10) % 10));
}

const minusSlips = (a: number, b: number): Slip[] => [
  slip(flipped(a, b), 'sk.sub.flip.slip'),
  slip(neverPaid(a, b), 'sk.sub.paid.slip'),
];

// ---------------------------------------------------------------------------------------------------------
// The picture

function written(
  o: Pick<WrittenModel, 'form' | 'op'> & { rows: number[]; widest: number } & Partial<
      Pick<WrittenModel, 'digits' | 'swaps' | 'lines' | 'table' | 'bites' | 'rest'>
    >,
): WrittenModel {
  return {
    type: 'written',
    form: o.form,
    op: o.op,
    rows: o.rows.map((n) => ({ n, places: 0 })),
    places: 0,
    width: Math.max(...o.rows.map(lengthOf), lengthOf(o.widest)),
    digits: o.digits ?? 0,
    swaps: o.swaps ?? [],
    lines: o.lines ?? [],
    table: o.table ?? [],
    bites: o.bites ?? [],
    rest: o.rest ?? null,
  };
}

/** A sum asked without its picture: one box. */
const bare = (...steps: ExStep[]): Exercise => ({ story: null, model: null, steps });

// ---------------------------------------------------------------------------------------------------------
// In the head

/** 486 + 50 and 434 − 70: jumps of tens on the number line, over the hundred when it is passed. */
function tensInTheHead(support: Support, rng: Rng): Exercise {
  const plus = rng.chance(0.5);
  // most of these sums pass a hundred: that is what makes them worth practising
  const passes = rng.chance(0.75);
  const { start, tens } = until(
    () => ({ start: rng.int(1, 9) * 100 + rng.int(0, 9) * 10 + rng.int(1, 9), tens: rng.int(2, 9) * 10 }),
    (d) => {
      const end = plus ? d.start + d.tens : d.start - d.tens;
      return end > 100 && end < 1000 && (Math.floor(end / 100) !== Math.floor(d.start / 100)) === passes;
    },
  );
  const sign = plus ? '+' : MINUS;
  const way = plus ? 1 : -1;
  const end = start + way * tens;
  const onTens = Math.floor((start % 100) / 10);
  // the first jump lands just past the hundred: 486 + 20 = 506, 434 − 40 = 394
  const first = passes ? Math.min(tens, (plus ? 10 - onTens : onTens + 1) * 10) : tens;
  const mid = start + way * first;
  const slips = [
    ...(passes ? [slip(end - way * 100, 'sk.add.tens.hundred.slip')] : []),
    slip(start + (way * tens) / 10, 'sk.add.tens.ones.slip', { n: tens, t: tens / 10 }),
  ];
  const inTwo = first < tens;
  const jumps = inTwo
    ? [small([start, sign, first], mid), small([mid, sign, tens - first], end)]
    : [small([start % 100, sign, tens], (start % 100) + way * tens)];

  if (support !== 'see') {
    const low = start % 100;
    const hundreds = start - low;
    const steps = passes
      ? inTwo
        ? jumps
        : // up to the last ten before the hundred, and then the ten that passes it: 268 + 30, 298 + 10
          [small([start, sign, tens - 10], end - way * 10), small([end - way * 10, sign, 10], end)]
      : [...jumps, small([hundreds, '+', low + way * tens], end)];
    return bare(
      step(sum(start, sign, tens), end, {
        hint: say(inTwo ? 'sk.add.tens.hint.two' : 'sk.add.tens.hint', { n: tens }),
        small: steps,
        slips,
      }),
    );
  }

  const model: LineModel = {
    type: 'line',
    from: Math.floor(Math.min(start, end) / 100) * 100,
    to: Math.ceil(Math.max(start, end) / 100) * 100,
    minor: 10,
    major: 100,
    places: 0,
    numbers: 'ends',
    marks: [
      { at: start, slot: null, label: fmt(start), frac: null },
      ...(inTwo ? [{ at: mid, slot: 'm', label: null, frac: null }] : []),
      { at: end, slot: 's', label: null, frac: null },
    ],
    jumps: [
      { from: start, to: mid, label: `${sign} ${first}`, slot: null },
      ...(inTwo ? [{ from: mid, to: end, label: `${sign} ${tens - first}`, slot: null }] : []),
    ],
  };
  const story = say(plus ? 'sk.add.tens.plus' : 'sk.add.tens.minus', { a: start, n: tens });
  if (!inTwo)
    return {
      story,
      model,
      steps: [
        step(sum(start, sign, tens), end, {
          ask: say('sk.add.tens.land'),
          hint: say('sk.add.tens.hint', { n: tens }),
          slips,
          slot: 's',
        }),
      ],
    };
  return {
    story,
    model,
    steps: [
      step(sum(start, sign, first), mid, {
        ask: say('sk.add.tens.over', { n: first }),
        hint: say('sk.add.tens.hint', { n: first }),
        slips: [slip(mid - way * 100, 'sk.add.tens.hundred.slip')],
        slot: 'm',
      }),
      step(sum(mid, sign, tens - first), end, {
        ask: say('sk.add.tens.then', { n: tens - first }),
        hint: say('sk.add.tens.hint', { n: tens - first }),
        slips: [slip(mid + way * tens, 'sk.add.tens.whole.slip', { n: tens, m: first })],
        slot: 's',
      }),
    ],
  };
}

/** 405 − 397 by filling up: how far is it from the one to the other, with a stop at the hundred. */
function fillingUp(support: Support, rng: Rng): Exercise {
  const via = rng.int(2, 9) * 100;
  const before = rng.int(2, 18);
  const after = rng.int(2, 18);
  const low = via - before;
  const high = via + after;
  const answer = before + after;
  const toVia = small([low, '+', '?', '=', via], before);
  const toHigh = small([via, '+', '?', '=', high], after);
  const both = small([before, '+', after], answer);
  if (support !== 'see')
    return bare(
      step(sum(high, MINUS, low), answer, {
        hint: say('sk.add.fill.hint', { a: low, b: high }),
        small: [toVia, toHigh, both],
        slips: [
          slip(flipped(high, low), 'sk.add.fill.flip.slip', { a: low, b: high }),
          slip(before, 'sk.add.fill.half.slip', { n: via }),
          slip(after, 'sk.add.fill.half.slip', { n: via }),
        ],
      }),
    );
  const half = Math.max(before, after) <= 10 ? 10 : 20;
  return {
    story: say('sk.add.fill', { a: high, b: low }),
    model: {
      type: 'line',
      from: via - half,
      to: via + half,
      minor: 1,
      major: 10,
      places: 0,
      numbers: 'ends',
      marks: [low, via, high].map((at) => ({ at, slot: null, label: fmt(at), frac: null })),
      jumps: [
        { from: low, to: via, label: null, slot: 'j0' },
        { from: via, to: high, label: null, slot: 'j1' },
      ],
    },
    steps: [
      step(toVia.tokens, before, {
        ask: say('sk.add.fill.first', { a: low, b: via }),
        // from 493 the next ten is the hundred itself: no stop on the way
        hint: say(before > 10 ? 'sk.add.fill.first.hint' : 'sk.add.fill.first.hint.near', { b: via }),
        slips: [slip(before + 10, 'sk.add.fill.ten.slip')],
        slot: 'j0',
      }),
      step(toHigh.tokens, after, {
        ask: say('sk.add.fill.then', { a: via, b: high }),
        hint: say('sk.add.fill.then.hint', { a: via }),
        slot: 'j1',
      }),
      step(both.tokens, answer, {
        ask: say('sk.add.fill.both', { a: high, b: low }),
        hint: say('sk.add.fill.both.hint'),
        slips: [
          slip(before, 'sk.add.fill.half.slip', { n: via }),
          slip(after, 'sk.add.fill.half.slip', { n: via }),
        ],
      }),
    ],
  };
}

/**
 * 299 + 146 and 684 − 299: a round number instead, and then put right. The picture is an empty number line:
 * one large jump and a small one back, drawn so that both can be seen (to scale the small one would vanish).
 */
function cleverWay(support: Support, rng: Rng): Exercise {
  const off = rng.int(1, 3);
  const round = rng.int(1, 6) * 100;
  const near = round - off;
  const plus = rng.chance(0.5);
  const other = until(
    () => rng.int(112, 899),
    (n) => n % 10 !== 0 && n % 100 < 96 && (plus ? n + round < 1000 : n - round > 10),
  );
  const answer = plus ? other + near : other - near;
  const rough = plus ? other + round : other - round;
  const sign = plus ? '+' : MINUS;
  const back = plus ? MINUS : '+';
  const tokens = plus && rng.chance(0.5) ? sum(near, '+', other) : sum(other, sign, near);
  const params = { near, round, off };
  if (support === 'see') {
    // where the three numbers stand on the empty line: the start, the round jump, and back again
    const at = plus ? { start: 10, mid: 90, end: 72 } : { start: 90, mid: 10, end: 28 };
    return {
      // the sum itself stands on the sheet: the boxes on the line are only the way to it
      story: say(plus ? 'sk.add.clever.see.plus' : 'sk.add.clever.see.minus', {
        ...params,
        sum: tokens.join(' '),
      }),
      model: {
        type: 'line',
        from: 0,
        to: 100,
        minor: 0,
        major: 0,
        places: 0,
        numbers: 'none',
        marks: [
          { at: at.start, slot: null, label: fmt(other), frac: null },
          { at: at.mid, slot: 'm', label: null, frac: null },
          { at: at.end, slot: 's', label: null, frac: null },
        ],
        jumps: [
          { from: at.start, to: at.mid, label: `${sign} ${round}`, slot: null },
          { from: at.mid, to: at.end, label: `${back} ${off}`, slot: null },
        ],
      },
      steps: [
        step(sum(other, sign, round), rough, {
          ask: say('sk.add.clever.jump', { round }),
          hint: say('sk.add.clever.jump.hint', { round }),
          slips: [slip(answer, 'sk.add.clever.early.slip', { round })],
          slot: 'm',
        }),
        step(sum(rough, back, off), answer, {
          ask: say(plus ? 'sk.add.clever.back.plus' : 'sk.add.clever.back.minus', params),
          hint: say('sk.add.clever.back.hint', { off }),
          slips: [
            slip(
              plus ? rough + off : rough - off,
              plus ? 'sk.add.clever.plus.slip' : 'sk.add.clever.minus.slip',
              params,
            ),
          ],
          slot: 's',
        }),
      ],
    };
  }
  return bare(
    step(tokens, answer, {
      hint: say(plus ? 'sk.add.clever.plus' : 'sk.add.clever.minus', params),
      small: [small([other, sign, round], rough), small([rough, back, off], answer)],
      slips: [
        slip(rough, 'sk.add.clever.rough.slip', params),
        slip(
          plus ? rough + off : rough - off,
          plus ? 'sk.add.clever.plus.slip' : 'sk.add.clever.minus.slip',
          params,
        ),
      ],
    }),
  );
}

const mental: Skill = {
  id: 'add.mental',
  domain: 'addsub',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 13000 : 9000),
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 1) return tensInTheHead(support, rng);
    return level === 2 ? fillingUp(support, rng) : cleverWay(support, rng);
  },
};

// ---------------------------------------------------------------------------------------------------------
// Adding

/** What each column of a + b comes to, the ones first, with what is carried into it. */
function columnsOfPlus(
  a: number,
  b: number,
): { x: number; y: number; under: boolean; carry: number; total: number }[] {
  const xs = digitsOf(a);
  const ys = digitsOf(b);
  let carry = 0;
  return Array.from({ length: Math.max(xs.length, ys.length) }, (_, i) => {
    const x = xs[i] ?? 0;
    const y = ys[i] ?? 0;
    const col = { x, y, under: i < ys.length, carry, total: x + y + carry };
    carry = Math.floor(col.total / 10);
    return col;
  });
}

const carriesOfPlus = (a: number, b: number): number => columnsOfPlus(a, b).filter((c) => c.carry > 0).length;

function numbersToAdd(level: number, rng: Rng): [number, number] {
  const draw = (): [number, number] => {
    if (level < 4) return [noZeros(rng, 3), noZeros(rng, 3)];
    const long = rng.int(4, 5);
    // now and then the number underneath is a place shorter: 16.483 + 8742
    return [withZeros(rng, long), withZeros(rng, rng.chance(0.25) ? long - 1 : long)];
  };
  return until(draw, ([a, b]) => {
    const carries = carriesOfPlus(a, b);
    if (level === 2) return carries === 0 && a + b < 1000;
    return carries >= 1 && a + b < (level < 4 ? 1000 : 100_000);
  });
}

/** The whole amounts of each place, from the left: 300 + 200, 60 + 50, 8 + 7. */
const amountsOf = (n: number): number[] =>
  digitsOf(n)
    .map((d, i) => d * 10 ** i)
    .reverse();

function addKolom(a: number, b: number, see: boolean): Exercise {
  const xs = amountsOf(a);
  const ys = amountsOf(b);
  const parts = xs.map((x, i) => x + (ys[i] ?? 0));
  const lost = slip(carriesLost(a, b), 'sk.add.kolom.lost.slip');
  const put = joined(parts, '+');
  if (!see)
    return bare(
      step(sum(a, '+', b), a + b, {
        hint: say('sk.add.kolom.hint'),
        small: [...parts.map((p, i) => small([xs[i] ?? 0, '+', ys[i] ?? 0], p)), small(put, a + b)],
        slips: [lost, slip(Math.abs(a - b), 'sk.add.minus.slip')],
      }),
    );
  return {
    story: say('sk.add.kolom'),
    model: written({
      form: 'kolom',
      op: '+',
      rows: [a, b],
      widest: a + b,
      lines: parts.map((_, i) => ({ slot: `l${i}`, minus: false, beside: null })),
    }),
    steps: [
      ...parts.map((p, i) => {
        const place = parts.length - 1 - i;
        const unit = 10 ** place;
        const x = xs[i] ?? 0;
        const y = ys[i] ?? 0;
        return step(sum(x, '+', y), p, {
          ask: say('sk.add.line', { place: placeOf(place) }),
          hint:
            place > 0
              ? say('sk.add.line.hint', { place: placeOf(place) })
              : p > 10
                ? say('sk.add.line.hint.ones')
                : say('sk.add.line.hint.small', { x: Math.max(x, y), y: Math.min(x, y) }),
          small: place > 0 ? [small([x / unit, '+', y / unit], p / unit), small([x, '+', y], p)] : [],
          slips: [slip(p / unit, 'sk.add.zeros.slip', { place: placeOf(place) })],
          slot: `l${i}`,
        });
      }),
      step(put, a + b, {
        ask: say('sk.add.total'),
        hint: say('sk.add.total.hint'),
        small: runningSums(parts),
        slips: [lost],
        slot: 'a',
      }),
    ],
  };
}

function addCijfer(a: number, b: number, see: boolean): Exercise {
  const cols = columnsOfPlus(a, b);
  const carried = cols.some((c) => c.carry > 0);
  const tokensOf = (c: (typeof cols)[number]): string[] => {
    if (c.carry === 0) return joined([c.x, c.y], '+');
    return joined(c.under ? [c.x, c.y, c.carry] : [c.x, c.carry], '+');
  };
  if (!see)
    return bare(
      step(sum(a, '+', b), a + b, {
        hint: say(carried ? 'sk.add.cijfer.hint.carry' : 'sk.add.cijfer.hint'),
        small: [...cols.map((c) => small(tokensOf(c), c.total)), together(a + b, [a, '+', b])],
        slips: [
          slip(carriesLost(a, b), 'sk.add.carry.lost.slip'),
          slip(Math.abs(a - b), 'sk.add.minus.slip'),
        ],
      }),
    );
  return {
    story: say('sk.add.cijfer'),
    model: written({ form: 'cijfer', op: '+', rows: [a, b], widest: a + b, digits: cols.length }),
    steps: cols.map((c, i) => {
      const place = placeOf(i);
      const slips: Slip[] = [];
      if (c.carry > 0) slips.push(slip(c.x + c.y, 'sk.add.carry.slip', { n: c.carry }));
      if (c.total >= 10) slips.push(slip(c.total % 10, 'sk.add.digit.slip', { place }));
      if (i > 0 && c.carry === 0) slips.push(slip(c.total + 1, 'sk.add.nocarry.slip'));
      let ask = say(c.carry > 0 ? 'sk.add.col.carry' : 'sk.add.col', { place });
      let hint = say(c.carry > 0 ? 'sk.add.col.carry.hint' : 'sk.add.col.hint', { place });
      if (!c.under) {
        // the number underneath is a place shorter
        ask = say(c.carry > 0 ? 'sk.add.col.alone.carry' : 'sk.add.col.alone', { place });
        hint = say(c.carry > 0 ? 'sk.add.col.alone.carry.hint' : 'sk.sub.col.alone.hint', { x: c.x });
      }
      return step(tokensOf(c), c.total, { ask, hint, slips, slot: `a${i}` });
    }),
  };
}

const add: Skill = {
  id: 'add.written',
  domain: 'addsub',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [9000, 6000, 7000, 8000][level - 1] ?? 8000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const [a, b] = numbersToAdd(level, rng);
    return level === 1 ? addKolom(a, b, support === 'see') : addCijfer(a, b, support === 'see');
  },
};

// ---------------------------------------------------------------------------------------------------------
// Taking away

interface MinusColumn {
  /** The digit as printed, as it stands when the column's turn comes, and after exchanging for it. */
  printed: number;
  before: number;
  top: number;
  bottom: number;
  /** Something stands under the digit. */
  under: boolean;
  /** The column a one is taken from, when this one falls short. */
  from: number | null;
  /** The digits from `from` down to the next column, as one number: the 40 of 402 that becomes 39. */
  group: number;
  now: { col: number; n: number }[];
}

/** The columns of a − b, the ones first, with what is exchanged on the way. */
function columnsOfMinus(a: number, b: number): MinusColumn[] {
  const printed = digitsOf(a);
  const tops = [...printed];
  const bottoms = digitsOf(b);
  return printed.map((p, i) => {
    const before = tops[i] ?? 0;
    const bottom = bottoms[i] ?? 0;
    const col = { printed: p, before, bottom, under: i < bottoms.length };
    if (before >= bottom) return { ...col, top: before, from: null, group: 0, now: [] };
    let from = i + 1;
    while (tops[from] === 0) from++;
    const group = numberOf(tops.slice(i + 1, from + 1));
    for (let k = i + 1; k < from; k++) tops[k] = 9;
    tops[from] = (tops[from] ?? 0) - 1;
    tops[i] = before + 10;
    const now = [];
    for (let k = i; k <= from; k++) now.push({ col: k, n: tops[k] ?? 0 });
    return { ...col, top: before + 10, from, group, now };
  });
}

function numbersToSubtract(level: number, rng: Rng): [number, number] {
  const draw = (): [number, number] => {
    if (level <= 2) return [noZeros(rng, 3), noZeros(rng, 3)];
    if (level === 3)
      return rng.chance(0.65)
        ? [withZeros(rng, 3), withZeros(rng, 3)]
        : [withZeros(rng, 4), withZeros(rng, 3)];
    const long = rng.int(4, 5);
    return [withZeros(rng, long), withZeros(rng, long)];
  };
  return until(draw, ([a, b]) => {
    // the answer keeps every column, so no zero is ever written in front
    if (a <= b || lengthOf(a - b) !== lengthOf(a)) return false;
    const cols = columnsOfMinus(a, b);
    if (level === 1) return isKolomMinus(a, b);
    const swaps = cols.filter((c) => c.from !== null);
    if (level === 2) return swaps.length === 1;
    const overZero = cols.some((c, i) => c.from !== null && c.from > i + 1);
    return level === 3 ? swaps.length === 2 || (swaps.length === 1 && overZero) : swaps.length >= 2;
  });
}

/** Fit for kolomsgewijs: a shortage at the tens or the ones, and no place that comes to nothing. */
function isKolomMinus(a: number, b: number): boolean {
  const ys = digitsOf(b);
  const left = digitsOf(a).map((d, i) => d - (ys[i] ?? 0));
  return left.every((d) => d !== 0) && left.some((d) => d < 0);
}

function minusKolom(a: number, b: number, see: boolean): Exercise {
  const xs = amountsOf(a);
  const ys = amountsOf(b);
  const parts = xs.map((x, i) => x - (ys[i] ?? 0));
  const answer = a - b;
  const put = sum(...parts.flatMap((p, i) => (i === 0 ? [p] : [p < 0 ? MINUS : '+', Math.abs(p)])));
  const lineOf = (i: number): string[] =>
    (parts[i] ?? 0) < 0
      ? sum(xs[i] ?? 0, MINUS, ys[i] ?? 0, '=', MINUS, '?')
      : sum(xs[i] ?? 0, MINUS, ys[i] ?? 0);
  if (!see)
    return bare(
      step(sum(a, MINUS, b), answer, {
        hint: say('sk.sub.kolom.hint'),
        small: [...parts.map((p, i) => small(lineOf(i), Math.abs(p))), small(put, answer)],
        slips: [slip(flipped(a, b), 'sk.sub.flip.slip'), slip(a + b, 'sk.sub.plus.slip')],
      }),
    );
  return {
    story: say('sk.sub.kolom'),
    model: written({
      form: 'kolom',
      op: MINUS,
      rows: [a, b],
      widest: a,
      lines: parts.map((p, i) => ({ slot: `l${i}`, minus: p < 0, beside: null })),
    }),
    steps: [
      ...parts.map((p, i) => {
        const at = parts.length - 1 - i;
        const place = placeOf(at);
        const unit = 10 ** at;
        const x = xs[i] ?? 0;
        const y = ys[i] ?? 0;
        const size = Math.abs(p);
        const short = p < 0;
        return step(lineOf(i), size, {
          ask: say(short ? 'sk.sub.line.short' : 'sk.sub.line', { place, x, y }),
          hint: say(short ? 'sk.sub.line.short.hint' : 'sk.sub.line.hint', { place, x, y }),
          small:
            at > 0 && !short
              ? [small([x / unit, MINUS, y / unit], size / unit), small([x, MINUS, y], size)]
              : [],
          slips: [
            slip(size / unit, 'sk.add.zeros.slip', { place }),
            ...(short ? [slip(10 * unit - size, 'sk.sub.line.swap.slip', { x, y })] : []),
          ],
          slot: `l${i}`,
        });
      }),
      step(put, answer, {
        ask: say('sk.sub.total'),
        hint: say('sk.sub.total.hint'),
        small: runningSums(parts),
        slips: [slip(flipped(a, b), 'sk.sub.total.slip')],
        slot: 'a',
      }),
    ],
  };
}

function minusCijfer(a: number, b: number, see: boolean): Exercise {
  const cols = columnsOfMinus(a, b);
  const answer = a - b;
  const overZero = cols.some((c, i) => c.from !== null && c.from > i + 1);
  if (!see)
    return bare(
      step(sum(a, MINUS, b), answer, {
        hint: say(overZero ? 'sk.sub.cijfer.hint.zero' : 'sk.sub.cijfer.hint'),
        small: [
          ...cols.map((c) => small([c.top, MINUS, c.bottom], c.top - c.bottom)),
          together(answer, [a, MINUS, b]),
        ],
        slips: [...minusSlips(a, b), slip(a + b, 'sk.sub.plus.slip')],
      }),
    );
  return {
    story: say('sk.sub.cijfer'),
    model: written({
      form: 'cijfer',
      op: MINUS,
      rows: [a, b],
      widest: a,
      digits: cols.length,
      swaps: cols.flatMap((c, i) => (c.from === null ? [] : [{ at: i, now: c.now }])),
    }),
    steps: cols.map((c, i) => {
      const digit = c.top - c.bottom;
      const place = placeOf(i);
      const slips: Slip[] = [];
      // an exchange for an earlier column was not looked at: one too many, or nothing left when the old digit
      // is the same as the one under it (6 − 6, where 15 − 6 is asked)
      if (c.before !== c.printed)
        slips.push(
          c.printed === c.bottom ? slip(0, 'sk.sub.old.zero.slip') : slip(digit + 1, 'sk.sub.old.slip'),
        );
      if (c.from !== null)
        slips.push(slip(c.bottom - c.before, 'sk.sub.col.flip.slip', { x: c.before, y: c.bottom }));
      let ask = say('sk.sub.col', { place });
      let hint = say(c.before !== c.printed ? 'sk.sub.col.new.hint' : 'sk.sub.col.hint', {
        x: c.top,
        y: c.bottom,
      });
      if (!c.under) {
        ask = say('sk.sub.col.alone', { place });
        hint = say('sk.sub.col.alone.hint', { x: c.top });
      } else if (c.from !== null) {
        const params = { place, x: c.before, y: c.bottom };
        ask =
          c.from === i + 1
            ? say('sk.sub.col.swap', { ...params, one: oneOf(c.from) })
            : say('sk.sub.col.zero', { ...params, g: c.group, h: c.group - 1 });
        hint = say('sk.sub.col.swap.hint', { place, x: c.top, y: c.bottom });
      }
      return step(sum(c.top, MINUS, c.bottom), digit, { ask, hint, slips, slot: `a${i}` });
    }),
  };
}

const subtract: Skill = {
  id: 'sub.written',
  domain: 'addsub',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [10000, 7000, 8000, 9000][level - 1] ?? 9000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const [a, b] = numbersToSubtract(level, rng);
    return level === 1 ? minusKolom(a, b, support === 'see') : minusCijfer(a, b, support === 'see');
  },
};

// ---------------------------------------------------------------------------------------------------------
// Times

/** What each column of m × n comes to, the ones first, with what is carried into it. */
function columnsOfTimes(m: number, n: number): { d: number; carry: number; total: number }[] {
  let carry = 0;
  return digitsOf(n).map((d) => {
    const col = { d, carry, total: m * d + carry };
    carry = Math.floor(col.total / 10);
    return col;
  });
}

const carriesOfTimes = (m: number, n: number): number =>
  columnsOfTimes(m, n).filter((c) => c.carry > 0).length;

/** The multiplier and the number it multiplies. */
function numbersToMultiply(level: number, rng: Rng): [number, number] {
  switch (level) {
    case 1:
      return until(
        () => [rng.int(3, 9), noZeros(rng, 3)] as [number, number],
        ([m, n]) => carriesOfTimes(m, n) >= 1,
      );
    case 2:
      return until(
        () => [rng.int(2, 4), withZeros(rng, 3)] as [number, number],
        ([m, n]) => carriesOfTimes(m, n) === 0,
      );
    case 3:
      return until(
        () => [rng.int(3, 9), withZeros(rng, 3)] as [number, number],
        ([m, n]) => carriesOfTimes(m, n) >= 1,
      );
    default:
      // both digits of the multiplier have work to do: no 20, and no 21
      return [
        until(
          () => rng.int(12, level === 4 ? 79 : 59),
          (m) => m % 10 >= 2,
        ),
        level === 4 ? noZeros(rng, 2) : withZeros(rng, 3),
      ];
  }
}

/** m × n in parts, m a single digit: 6 × 200, 6 × 80, 6 × 4, and the parts together. */
function timesInParts(m: number, n: number): SmallStep[] {
  const amounts = amountsOf(n).filter((x) => x > 0);
  if (amounts.length < 2) return [];
  const parts = amounts.map((x) => m * x);
  return [...amounts.map((x) => small([m, '×', x], m * x)), small(joined(parts, '+'), m * n)];
}

function timesKolom(m: number, n: number, see: boolean): Exercise {
  const amounts = amountsOf(n);
  const parts = amounts.map((x) => m * x);
  const lost = slip(timesCarriesLost(n, m), 'sk.mul.kolom.lost.slip');
  if (!see)
    return bare(
      step(sum(m, '×', n), m * n, {
        hint: say('sk.mul.kolom.hint', { m }),
        small: timesInParts(m, n),
        slips: [lost, slip(m + n, 'sk.mul.plus.slip')],
      }),
    );
  return {
    story: say('sk.mul.kolom', { m, n }),
    model: written({
      form: 'kolom',
      op: '×',
      rows: [n, m],
      widest: m * n,
      lines: amounts.map((x, i) => ({ slot: `l${i}`, minus: false, beside: sum(m, '×', x) })),
    }),
    steps: [
      ...amounts.map((x, i) => {
        const at = amounts.length - 1 - i;
        const place = placeOf(at);
        const d = x / 10 ** at;
        return step(sum(m, '×', x), m * x, {
          ask: say('sk.mul.line', { place }),
          hint: at > 0 ? say('sk.mul.line.hint', { m, d, x }) : say('sk.mul.line.hint.ones'),
          small: at > 0 ? [small([m, '×', d], m * d), small([m, '×', x], m * x)] : [],
          slips: [slip(m * d, 'sk.mul.zeros.slip', { d, x }), slip(m + x, 'sk.mul.plus.slip')],
          slot: `l${i}`,
        });
      }),
      step(joined(parts, '+'), m * n, {
        ask: say('sk.add.total'),
        hint: say('sk.add.total.hint'),
        small: runningSums(parts),
        slips: [lost],
        slot: 'a',
      }),
    ],
  };
}

function timesCijfer(m: number, n: number, see: boolean): Exercise {
  const cols = columnsOfTimes(m, n);
  const carried = cols.some((c) => c.carry > 0);
  const tokensOf = (c: (typeof cols)[number]): string[] =>
    c.carry > 0 ? sum(m, '×', c.d, '+', c.carry) : sum(m, '×', c.d);
  if (!see)
    return bare(
      step(sum(m, '×', n), m * n, {
        hint: say(carried ? 'sk.mul.cijfer.hint.carry' : 'sk.mul.cijfer.hint', { m }),
        small: [...cols.map((c) => small(tokensOf(c), c.total)), together(m * n, [m, '×', n])],
        slips: [slip(timesCarriesLost(n, m), 'sk.mul.carry.lost.slip'), slip(m + n, 'sk.mul.plus.slip')],
      }),
    );
  return {
    story: say('sk.mul.cijfer', { m, n }),
    model: written({ form: 'cijfer', op: '×', rows: [n, m], widest: m * n, digits: cols.length }),
    steps: cols.map((c, i) => {
      const place = placeOf(i);
      const slips: Slip[] = [];
      if (c.carry > 0) {
        slips.push(slip(m * c.d, 'sk.mul.carry.slip', { n: c.carry }));
        slips.push(slip(m * (c.d + c.carry), 'sk.mul.early.slip', { n: c.carry }));
      }
      if (c.total >= 10) slips.push(slip(c.total % 10, 'sk.add.digit.slip', { place }));
      slips.push(slip(m + c.d + c.carry, 'sk.mul.plus.slip'));
      return step(tokensOf(c), c.total, {
        ask: say(c.carry > 0 ? 'sk.mul.col.carry' : 'sk.mul.col', { place }),
        hint: say(c.carry > 0 ? 'sk.mul.col.carry.hint' : 'sk.mul.col.hint', { m, d: c.d, n: c.carry }),
        slips,
        slot: `a${i}`,
      });
    }),
  };
}

/** 23 × 47: a line for the ones of the multiplier, a line for its tens with the zero first, and the total. */
function timesTwoDigits(m: number, n: number, see: boolean): Exercise {
  const ones = m % 10;
  const tens = m - ones;
  const low = ones * n;
  const high = tens * n;
  const lowSum = small([ones, '×', n], low);
  const highSum = small([tens, '×', n], high);
  const totalSum = small([low, '+', high], m * n);
  const noZero = slip(low + high / 10, 'sk.mul.zero.lost.slip', { t: tens });
  if (!see) {
    const slips = [
      noZero,
      slip(low, 'sk.mul.half.slip', { t: tens }),
      slip(high, 'sk.mul.half.slip', { t: ones }),
    ];
    if (n < 100) slips.push(slip(tens * (n - (n % 10)) + ones * (n % 10), 'sk.mul.cross.slip'));
    return bare(
      step(sum(m, '×', n), m * n, {
        hint: say('sk.mul.two.hint', { o: ones, t: tens, n }),
        small: [lowSum, highSum, totalSum],
        slips,
      }),
    );
  }
  return {
    story: say('sk.mul.two', { m, n }),
    model: written({
      form: 'cijfer',
      op: '×',
      rows: [n, m],
      widest: m * n,
      lines: ['l0', 'l1'].map((slot) => ({ slot, minus: false, beside: null })),
    }),
    steps: [
      step(lowSum.tokens, low, {
        ask: say('sk.mul.two.ones', { o: ones }),
        hint: say('sk.mul.two.ones.hint'),
        small: timesInParts(ones, n),
        slips: [slip(timesCarriesLost(n, ones), 'sk.mul.carry.lost.slip')],
        slot: 'l0',
      }),
      step(highSum.tokens, high, {
        ask: say('sk.mul.two.tens', { t: tens }),
        hint: say('sk.mul.two.tens.hint', { d: tens / 10, n }),
        small: [small([tens / 10, '×', n], high / 10), small([10, '×', high / 10], high)],
        slips: [
          slip(high / 10, 'sk.mul.zero.slip', { d: tens / 10, t: tens }),
          slip(timesCarriesLost(n, tens / 10) * 10, 'sk.mul.carry.lost.slip'),
        ],
        slot: 'l1',
      }),
      step(totalSum.tokens, m * n, {
        ask: say('sk.add.total'),
        hint: say('sk.mul.two.total.hint'),
        slips: [slip(carriesLost(low, high), 'sk.add.carry.lost.slip'), noZero],
        slot: 'a',
      }),
    ],
  };
}

const multiply: Skill = {
  id: 'mul.written',
  domain: 'muldiv',
  levels: 5,
  pictured: () => true,
  stepMs: (level) => [10000, 6000, 8000, 17000, 20000][level - 1] ?? 20000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const [m, n] = numbersToMultiply(level, rng);
    const see = support === 'see';
    if (level === 1) return timesKolom(m, n, see);
    return level <= 3 ? timesCijfer(m, n, see) : timesTwoDigits(m, n, see);
  },
};

// ---------------------------------------------------------------------------------------------------------
// Dividing

interface Division {
  whole: number;
  by: number;
  times: number;
  rest: number;
}

function numbersToDivide(level: number, rng: Rng): Division {
  const long = level === 2 || (level === 3 && rng.chance(0.5));
  const most = level === 1 ? 999 : level === 2 ? 3726 : 5999;
  return until(
    () => {
      const by = rng.int(12, long ? 28 : 34);
      // a quotient with a zero in it (306) has a place to skip: kept for the last level
      const times = long && level === 3 && rng.chance(0.25) ? withZeros(rng, 3) : noZeros(rng, long ? 3 : 2);
      const rest = level === 3 ? rng.int(1, by - 1) : 0;
      return { whole: by * times + rest, by, times, rest };
    },
    (d) => d.by % 10 !== 0 && d.whole <= most && d.whole >= 100,
  );
}

function divide(d: Division, see: boolean): Exercise {
  const { whole, by, times, rest } = d;
  let left = whole;
  const bites = amountsOf(times)
    .filter((t) => t > 0)
    .map((t, i) => {
      const from = left;
      left -= t * by;
      return { times: t, n: t * by, from, left, slot: `r${i}` };
    });
  const add = joined(
    bites.map((b) => b.times),
    '+',
  );
  const lastBite = bites.at(-1)?.times ?? 0;
  const restTokens = sum(whole, ':', by, '=', times, 'w:sk.div.rest', '?');
  const restSlips = [slip(times, 'sk.div.rest.times.slip'), slip(by, 'sk.div.rest.by.slip', { by })];
  if (!see) {
    const first = step(rest > 0 ? sum(whole, ':', by, '=', '?') : sum(whole, ':', by), times, {
      ask: rest > 0 ? say('sk.div.fit', { by }) : null,
      hint: say(times >= 100 ? 'sk.div.hint' : 'sk.div.hint.tens', { by }),
      small: [...bites.map((b) => small([b.from, MINUS, b.n], b.left)), small(add, times)],
      slips: [slip(times - lastBite, 'sk.div.last.slip', { by }), slip(bites.length, 'sk.div.count.slip')],
    });
    if (rest === 0) return bare(first);
    return bare(
      first,
      step(restTokens, rest, {
        ask: say('sk.div.rest.ask', { by }),
        hint: say('sk.div.rest.hint.bare', { q: times, by }),
        small: [small([times, '×', by], whole - rest), small([whole, MINUS, whole - rest], rest)],
        slips: restSlips,
      }),
    );
  }
  const table = [1, 2, 10, 5, ...(times >= 100 ? [100] : [])].map((t) => ({ times: t, n: t * by }));
  const steps = bites.map((b) => {
    // 30 × 28 comes from the 10 × 28 of the helper table
    const unit = 10 ** (lengthOf(b.times) - 1);
    const k = b.times / unit;
    const parts = b.left === 0 ? [] : minusInParts(b.from, b.n);
    const inParts = parts.length > 0 ? 'sk.div.bite.hint' : 'sk.div.bite.hint.round';
    return step(sum(b.from, MINUS, b.n), b.left, {
      ask: say(unit > 1 && k > 1 ? 'sk.div.bite.table' : 'sk.div.bite', { t: b.times, by, n: b.n, k, unit }),
      hint: say(b.left === 0 ? 'sk.div.bite.hint.all' : inParts, { n: b.n }),
      small: parts,
      slips: b.left === 0 ? [] : minusSlips(b.from, b.n),
      slot: b.slot,
    });
  });
  steps.push(
    step(add, times, {
      ask: say('sk.div.total', { by }),
      hint: say('sk.div.total.hint'),
      // with two bites the only small sum would be the question itself
      small: bites.length > 2 ? runningSums(bites.map((b) => b.times)) : [],
      slips: [slip(bites.length, 'sk.div.count.slip'), slip(times - lastBite, 'sk.div.total.slip')],
      slot: 'a',
    }),
  );
  if (rest > 0)
    steps.push(
      step(restTokens, rest, {
        ask: say('sk.div.rest.ask', { by }),
        hint: say('sk.div.rest.hint'),
        slips: restSlips,
        slot: 'rest',
      }),
    );
  return {
    story: say('sk.div.see', { by }),
    model: written({
      form: 'kolom',
      op: ':',
      rows: [whole, by],
      widest: whole,
      table,
      bites: bites.map((b) => ({ times: b.times, n: b.n, slot: b.slot })),
      rest: rest > 0 ? 'rest' : null,
    }),
    steps,
  };
}

const column: Skill = {
  id: 'div.column',
  domain: 'muldiv',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 12000 : 15000),
  make: (level: number, support: Support, rng: Rng): Exercise =>
    divide(numbersToDivide(level, rng), support === 'see'),
};

export const WRITTEN_SKILLS: readonly Skill[] = [mental, add, subtract, multiply, column];
