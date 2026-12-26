/**
 * Measuring (meten): lengths, weights and litres on the staircase of the metric system, the clock, perimeter
 * and area on squared paper, and the volume of a box. Everything is worked out in whole numbers of the
 * smallest unit in play and turned into a decimal only at the end, so an answer is exactly what is typed.
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { ref, type StepOptions, say, slip, step } from '../kit';
import { dec, fmt, mixed, placesOf, round, same, small, sum, word } from '../num';
import type {
  BlocksModel,
  ClockModel,
  Exercise,
  ExStep,
  GridModel,
  Model,
  Say,
  Skill,
  StairsModel,
} from '../types';

/** A sum of decimals or a quotient as the very number a player types for it. */
const exact = (n: number): number => round(n, 6);

/** A step that only names slips its box can take: 3,5 is no slip where only whole numbers can be typed. */
export function boxStep(tokens: string[], expected: number, o: StepOptions = {}): ExStep {
  const places = o.places ?? placesOf(expected);
  const slips = (o.slips ?? [])
    .map((s) => ({ ...s, typed: exact(s.typed) }))
    .filter((s) => same(s.typed, round(s.typed, places)) && s.typed < 1e9);
  return step(tokens, expected, { ...o, places, slips });
}

const oneBox = (story: Say | null, st: ExStep, model: Model | null = null): Exercise => ({
  story,
  model,
  steps: [st],
});

// ---------------------------------------------------------------------------------------------------------
// The staircase

interface Stair {
  units: readonly string[];
  also?: readonly (string | null)[];
  factor: 10 | 60 | 100 | 1000;
}

const LENGTH: Stair = { units: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'], factor: 10 };
const WEIGHT: Stair = { units: ['kg', 'hg', 'dag', 'g'], factor: 10 };
/** The weights that are used: from the ton down, each is a thousand of the next. */
const WEIGHT_BIG: Stair = { units: ['ton', 'kg', 'g', 'mg'], factor: 1000 };
const VOLUME: Stair = { units: ['l', 'dl', 'cl', 'ml'], factor: 10 };
const CUBIC: Stair = { units: ['m³', 'dm³', 'cm³'], also: [null, 'l', 'ml'], factor: 1000 };
const AREA: Stair = { units: ['m²', 'dm²', 'cm²'], factor: 100 };
const LAND: Stair = { units: ['km²', 'hm²', 'dam²', 'm²'], also: [null, 'ha', 'are', null], factor: 100 };
const HOUR = word('word.hr');
const MIN = word('word.min');
const SEC = word('word.sec');
const CLOCK = word('word.clock');
const TIME: Stair = { units: [HOUR, MIN, SEC], factor: 60 };

function stepOf(s: Stair, unit: string): number {
  const i = s.units.indexOf(unit);
  return i >= 0 ? i : (s.also ?? []).indexOf(unit);
}

/** How a sum goes from one unit to another. */
interface Move {
  from: number;
  to: number;
  steps: number;
  down: boolean;
  /** One of the larger unit is this many of the smaller. */
  by: number;
}

function moveOf(s: Stair, a: string, b: string): Move {
  const from = stepOf(s, a);
  const to = stepOf(s, b);
  const steps = Math.abs(from - to);
  return { from, to, steps, down: to >= from, by: s.factor ** steps };
}

/** An amount in another unit. */
const inUnit = (v: number, m: Move): number => exact(m.down ? v * m.by : v / m.by);

const opOf = (m: Move): string => (m.down ? '×' : ':');

function stairs(s: Stair, m: Move, v: number, arrowSlot: string | null, places: number): StairsModel {
  const values: StairsModel['values'] = [{ at: m.from, n: v, slot: null, places: placesOf(v) }];
  // on the same step (1 dm³ is 1 l) the number stands there already
  if (m.steps > 0) values.push({ at: m.to, n: null, slot: 'to', places });
  return {
    type: 'stairs',
    units: [...s.units],
    also: s.units.map((_, i) => s.also?.[i] ?? null),
    factor: s.factor,
    values,
    arrow: m.steps > 0 ? { from: m.from, to: m.to, by: m.by, slot: arrowSlot } : null,
  };
}

function moveHint(s: Stair, m: Move, a: string, b: string): Say {
  if (m.steps === 0) return say('sk.meas.conv.same.hint', { a, b });
  const dir = m.down ? 'down' : 'up';
  return m.steps === 1
    ? say(`sk.meas.conv.${dir}.one`, { a, b, f: s.factor })
    : say(`sk.meas.conv.${dir}`, { a, b, k: m.steps, f: s.factor });
}

/** The usual mistakes when a number goes to another unit. */
function moveSlips(s: Stair, m: Move, v: number, a: string, b: string) {
  if (m.steps === 0)
    return [10, 100, 1000].flatMap((f) => [
      slip(v * f, 'sk.meas.conv.slip.same', { a, b }),
      slip(v / f, 'sk.meas.conv.slip.same', { a, b }),
    ]);
  const go = (by: number) => (m.down ? v * by : v / by);
  const dir = m.down ? 'down' : 'up';
  const out = [
    slip(v, 'sk.meas.conv.slip.none', { a, b }),
    slip(m.down ? v / m.by : v * m.by, `sk.meas.conv.slip.${dir}`, { a, b }),
  ];
  if (s.factor === 100) out.push(slip(go(10 ** m.steps), 'sk.meas.conv.slip.area'));
  if (s === CUBIC) {
    out.push(slip(go(10 ** m.steps), 'sk.meas.conv.slip.cubic'));
    out.push(slip(go(100 ** m.steps), 'sk.meas.conv.slip.cubic'));
  }
  if (s.factor === 10) {
    out.push(slip(go(m.by / 10), 'sk.meas.conv.slip.few'), slip(go(m.by * 10), 'sk.meas.conv.slip.many'));
  } else {
    out.push(slip(go(m.by / 10), 'sk.meas.conv.slip.zeros', { f: s.factor }));
    out.push(slip(go(m.by * 10), 'sk.meas.conv.slip.zeros', { f: s.factor }));
  }
  return out;
}

/** The small sums from one unit to another: first the steps together, then the number. */
function moveSmall(s: Stair, m: Move, v: number): SmallStep[] {
  const last = small([v, opOf(m), m.by], inUnit(v, m));
  if (m.steps < 2) return m.steps === 0 ? [] : [last];
  const chain: (string | number)[] = [s.factor];
  for (let i = 1; i < m.steps; i++) chain.push('×', s.factor);
  return [small(chain, m.by), last];
}

/** With the picture: how many of the small unit go into one of the large. */
function factorStep(s: Stair, m: Move, a: string, b: string): ExStep {
  const [big, little] = m.down ? [a, b] : [b, a];
  return boxStep(sum(1, big, '=', '?', little), m.by, {
    ask: say('sk.meas.conv.factor', { big, little }),
    hint:
      m.steps === 1
        ? say('sk.meas.conv.factor.one', { f: s.factor })
        : say('sk.meas.conv.factor.hint', { k: m.steps, f: s.factor }),
    small: m.steps === 1 ? [] : moveSmall(s, m, 1).slice(0, 1),
    slips: [
      slip(m.steps, 'sk.meas.conv.factor.slip.steps', { f: s.factor }),
      ...(s.factor === 100 ? [slip(10 ** m.steps, 'sk.meas.conv.slip.area')] : []),
      ...(s === CUBIC ? [slip(10 ** m.steps, 'sk.meas.conv.slip.cubic')] : []),
      ...(s.factor === 10
        ? [slip(m.by / 10, 'sk.meas.conv.slip.few'), slip(m.by * 10, 'sk.meas.conv.slip.many')]
        : [
            slip(m.by / 10, 'sk.meas.conv.slip.zeros', { f: s.factor }),
            slip(m.by * 10, 'sk.meas.conv.slip.zeros', { f: s.factor }),
          ]),
    ],
    slot: 'by',
  });
}

/** One amount in another unit: 3,5 km = ? m. */
function convert(s: Stair, a: string, b: string, v: number, story: Say | null, support: Support): Exercise {
  const m = moveOf(s, a, b);
  const answer = inUnit(v, m);
  const whole = boxStep(sum(v, a, '=', '?', b), answer, {
    ask: say('sk.meas.conv.ask', { b }),
    hint: moveHint(s, m, a, b),
    small: moveSmall(s, m, v),
    slips: moveSlips(s, m, v, a, b),
  });
  if (support === 'bare') return oneBox(story, whole);
  const model = stairs(s, m, v, 'by', placesOf(answer));
  if (m.steps === 0) return oneBox(story, whole, model);
  return {
    story,
    model,
    steps: [
      factorStep(s, m, a, b),
      boxStep(sum(v, opOf(m), m.by, '=', '?', b), answer, {
        ask: say('sk.meas.conv.ask', { b }),
        hint: say(m.down ? 'sk.meas.conv.times' : 'sk.meas.conv.divide', { f: fmt(m.by) }),
        slips: moveSlips(s, m, v, a, b),
        slot: 'to',
      }),
    ],
  };
}

/** Two units side by side in one amount: 2 m 5 cm = ? m, or = ? cm. */
function together(
  s: Stair,
  big: string,
  little: string,
  n: number,
  r: number,
  to: 'big' | 'little',
  story: Say | null,
  support: Support,
): Exercise {
  const m = to === 'big' ? moveOf(s, little, big) : moveOf(s, big, little);
  const target = to === 'big' ? big : little;
  const [moved, movedUnit, kept] = to === 'big' ? [r, little, n] : [n, big, r];
  const part = inUnit(moved, m);
  const answer = exact(part + kept);
  const addTokens = to === 'big' ? [kept, '+', part] : [part, '+', kept];
  // 2 m 5 cm written as 2,5 m or as 25 cm: the digits put side by side
  const glued = to === 'big' ? n + dec(r, String(r).length) : Number(`${n}${r}`);
  const slips = [
    slip(glued, to === 'big' ? 'sk.meas.both.slip.big' : 'sk.meas.both.slip.little', { r, little, big }),
    slip(part, 'sk.meas.both.slip.part'),
    slip(n + r, 'sk.meas.sum.slip.units'),
  ];
  const partSum = small([moved, opOf(m), m.by], part);
  if (support === 'bare')
    return oneBox(
      story,
      boxStep(sum(n, big, r, little, '=', '?', target), answer, {
        ask: say('sk.meas.conv.ask', { b: target }),
        hint: say('sk.meas.both.hint', { a: movedUnit, b: target }),
        small: [partSum, small(addTokens, answer)],
        slips,
      }),
    );
  const model = stairs(s, m, moved, null, placesOf(part));
  return {
    story,
    model,
    steps: [
      boxStep(sum(moved, movedUnit, '=', '?', target), part, {
        ask: say('sk.meas.both.part', { a: movedUnit, b: target }),
        hint: moveHint(s, m, movedUnit, target),
        small: [partSum],
        slips: moveSlips(s, m, moved, movedUnit, target),
        slot: 'to',
      }),
      boxStep(sum(...addTokens, '=', '?', target), answer, {
        ask: say('sk.meas.both.sum'),
        hint: say('sk.meas.both.sum.hint'),
        slips,
      }),
    ],
  };
}

/** Adding or taking away with two units: 3,8 km + 1025 m = ? m. One of the two is in the asked unit already. */
function mixedSum(
  s: Stair,
  first: [number, string],
  op: '+' | '−',
  second: [number, string],
  target: string,
  story: string,
  support: Support,
): Exercise {
  // both amounts are in the story: with the picture only one of them is in the first sum
  const told = say(`sk.meas.story.${story}`, {
    v1: fmt(first[0]),
    u1: first[1],
    v2: fmt(second[0]),
    u2: second[1],
  });
  const movesFirst = first[1] !== target;
  const [v, unit] = movesFirst ? first : second;
  const m = moveOf(s, unit, target);
  const part = inUnit(v, m);
  const x = movesFirst ? part : first[0];
  const y = movesFirst ? second[0] : part;
  const work = (a: number, b: number) => exact(op === '+' ? a + b : a - b);
  const answer = work(x, y);
  const off = (by: number) => {
    const p = m.down ? v * by : v / by;
    return movesFirst ? work(p, y) : work(x, p);
  };
  const slips = [
    slip(work(first[0], second[0]), 'sk.meas.sum.slip.units'),
    slip(part, 'sk.meas.sum.slip.part'),
    slip(off(m.by / 10), 'sk.meas.sum.slip.steps', { a: unit, b: target }),
    slip(off(m.by * 10), 'sk.meas.sum.slip.steps', { a: unit, b: target }),
  ];
  const partSum = small([v, opOf(m), m.by], part);
  const lastTokens = [x, op, y];
  if (support === 'bare')
    return oneBox(
      told,
      boxStep(sum(first[0], first[1], op, second[0], second[1], '=', '?', target), answer, {
        ask: say('sk.meas.conv.ask', { b: target }),
        hint: say('sk.meas.sum.hint', { a: unit, b: target }),
        small: [partSum, small(lastTokens, answer)],
        slips,
      }),
    );
  return {
    story: told,
    model: stairs(s, m, v, null, placesOf(part)),
    steps: [
      boxStep(sum(v, unit, '=', '?', target), part, {
        ask: say('sk.meas.sum.part', { b: target }),
        hint: moveHint(s, m, unit, target),
        small: [partSum],
        slips: moveSlips(s, m, v, unit, target),
        slot: 'to',
      }),
      boxStep(sum(...lastTokens, '=', '?', target), answer, {
        ask: say(op === '+' ? 'sk.meas.sum.plus' : 'sk.meas.sum.minus'),
        hint: say('sk.meas.sum.last.hint', { b: target }),
        slips,
      }),
    ],
  };
}

/**
 * A line of a level: from unit, to unit, and the numbers: whole numbers from `min` to `max` times `mult`, read
 * with `places` digits behind the comma. [ 'km', 'm', 5, 95, 1, 1 ] is 0,5 km to 9,5 km in metres.
 */
type Row = readonly [a: string, b: string, min: number, max: number, mult: number, places: number];

/** A number of a row. When the row can have a comma, in the number or in its answer, it has one. */
function amountOf(s: Stair, row: Row, rng: Rng): number {
  const [a, b, min, max, mult, places] = row;
  let n = rng.int(min, max);
  if (places > 0 && n % 10 === 0) n = n < max ? n + 1 : n - 1;
  const m = moveOf(s, a, b);
  const size = max - min + 1;
  for (let i = 0; i < size; i++) {
    const v = dec((min + ((n - min + i) % size)) * mult, places);
    if (!Number.isInteger(v) || !Number.isInteger(inUnit(v, m))) return v;
  }
  // a row of whole numbers only
  return dec(n * mult, places);
}

const storyOf = (kind: string, v: number, u: string): Say => say(`sk.meas.story.${kind}`, { v: fmt(v), u });

/** What is that long? A trip from 1 km, a path below that, and things you can hold for the small units. */
function lengthStory(a: string, b: string, v: number, rng: Rng): Say {
  const far = ['km', 'hm', 'dam'];
  const metres = inUnit(v, moveOf(LENGTH, a, 'm'));
  if (far.includes(a) || far.includes(b))
    return storyOf(rng.pick(metres >= 1000 ? ['walk', 'ride', 'path'] : ['path', 'fence']), v, a);
  if (a === 'mm' || b === 'mm')
    return storyOf(rng.pick(metres <= 1 ? ['ribbon', 'stick'] : ['ribbon']), v, a);
  return storyOf(rng.pick(metres >= 1 ? ['rope', 'ribbon', 'fence'] : ['rope', 'ribbon']), v, a);
}

const LENGTH_ROWS: readonly (readonly Row[])[] = [
  [
    ['km', 'm', 2, 12, 1, 0],
    ['m', 'km', 2, 12, 1000, 0],
    ['m', 'cm', 2, 20, 1, 0],
    ['cm', 'm', 2, 20, 100, 0],
  ],
  [
    ['cm', 'mm', 2, 30, 1, 0],
    ['mm', 'cm', 2, 30, 10, 0],
    ['dm', 'cm', 2, 20, 1, 0],
    ['cm', 'dm', 2, 20, 10, 0],
    ['m', 'dm', 2, 20, 1, 0],
    ['dm', 'm', 2, 12, 10, 0],
    ['km', 'hm', 2, 12, 1, 0],
    ['hm', 'km', 2, 9, 10, 0],
    ['hm', 'm', 2, 12, 1, 0],
    ['m', 'hm', 2, 12, 100, 0],
    ['dm', 'mm', 2, 9, 1, 0],
  ],
  [
    ['m', 'cm', 105, 995, 1, 2],
    ['cm', 'm', 105, 995, 1, 0],
    ['km', 'm', 5, 95, 1, 1],
    ['m', 'km', 5, 95, 100, 0],
    ['hm', 'm', 5, 45, 1, 1],
    ['cm', 'mm', 5, 95, 1, 1],
    ['mm', 'cm', 5, 95, 1, 0],
  ],
  [
    ['km', 'm', 101, 1999, 1, 2],
    ['m', 'km', 45, 950, 10, 0],
    ['dam', 'm', 11, 95, 1, 1],
    ['mm', 'm', 105, 495, 10, 0],
    ['mm', 'dm', 12, 99, 10, 0],
  ],
];

const length: Skill = {
  id: 'meas.length',
  domain: 'measure',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [8000, 9000, 12000, 15000][level - 1] ?? 12000,
  make(level, support, rng) {
    if (level === 3 && rng.chance(0.4)) {
      const n = rng.int(1, 9);
      // the trap of the books: 1 m 5 cm is 1,05 m
      const r = rng.chance(0.45) ? rng.int(1, 9) : rng.int(11, 95);
      const to = rng.chance(0.7) ? 'big' : 'little';
      const story = say(`sk.meas.story.${rng.pick(['rope', 'fence'])}.both`, {
        n,
        big: 'm',
        r,
        little: 'cm',
      });
      return together(LENGTH, 'm', 'cm', n, r, to, story, support);
    }
    if (level === 4 && rng.chance(0.7)) {
      switch (rng.int(1, 5)) {
        case 1: {
          const v = dec(rng.int(12, 85), 1);
          return mixedSum(LENGTH, [v, 'km'], '+', [rng.int(20, 79) * 25, 'm'], 'm', 'trip', support);
        }
        case 2: {
          const v = dec(rng.int(12, 85), 1);
          return mixedSum(LENGTH, [v, 'km'], '+', [rng.int(5, 39) * 100, 'm'], 'km', 'trip', support);
        }
        case 3: {
          const v = dec(rng.int(12, 95), 1);
          return mixedSum(LENGTH, [v, 'm'], '+', [rng.int(3, 19) * 5, 'cm'], 'cm', 'ropes', support);
        }
        case 4: {
          const v = dec(rng.int(12, 95), 1);
          return mixedSum(LENGTH, [v, 'dam'], '+', [rng.int(4, 54) * 10, 'm'], 'm', 'path.longer', support);
        }
        default: {
          const v = dec(rng.int(12, 60), 1);
          return mixedSum(LENGTH, [v, 'm'], '−', [rng.int(3, 19) * 5, 'cm'], 'cm', 'cut', support);
        }
      }
    }
    const row = rng.pick(LENGTH_ROWS[level - 1] ?? LENGTH_ROWS[0]!);
    const v = amountOf(LENGTH, row, rng);
    return convert(LENGTH, row[0], row[1], v, lengthStory(row[0], row[1], v, rng), support);
  },
};

const WEIGHT_ROWS: readonly (readonly Row[])[] = [
  [
    ['kg', 'g', 2, 12, 1, 0],
    ['g', 'kg', 2, 12, 1000, 0],
  ],
  [
    ['kg', 'g', 5, 95, 1, 1],
    ['kg', 'g', 105, 495, 1, 2],
    ['g', 'kg', 5, 95, 50, 0],
    ['g', 'kg', 11, 95, 100, 0],
  ],
  [
    ['ton', 'kg', 2, 9, 1, 0],
    ['ton', 'kg', 11, 95, 1, 1],
    ['kg', 'ton', 5, 95, 100, 0],
    ['g', 'mg', 5, 95, 1, 1],
    ['mg', 'g', 5, 95, 100, 0],
    ['kg', 'g', 1005, 9995, 1, 3],
    ['g', 'kg', 5, 95, 1, 0],
  ],
];

function weightStory(a: string, b: string, v: number, rng: Rng): Say {
  if (a === 'ton' || b === 'ton') return storyOf(rng.pick(['truck', 'boat']), v, a);
  if (a === 'mg' || b === 'mg') return storyOf(rng.pick(['salt', 'feather']), v, a);
  if (a === 'g' && v < 100) return storyOf(rng.pick(['letter', 'cookie']), v, a);
  const grams = a === 'kg' ? v * 1000 : v;
  return storyOf(rng.pick(grams >= 1000 ? ['apples', 'flour', 'parcel'] : ['flour', 'parcel']), v, a);
}

const weight: Skill = {
  id: 'meas.weight',
  domain: 'measure',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => [8000, 11000, 13000][level - 1] ?? 11000,
  make(level, support, rng) {
    if (level === 1 && rng.chance(0.3))
      return mixedSum(WEIGHT, [rng.int(1, 3), 'kg'], '−', [rng.int(2, 18) * 50, 'g'], 'g', 'used', support);
    const s = level === 3 ? WEIGHT_BIG : WEIGHT;
    if (rng.chance(level === 3 ? 0.15 : 0.3)) {
      const n = rng.int(1, 6);
      // thousandths are for level 3
      const r =
        level === 1
          ? rng.int(2, 19) * 50
          : rng.pick(level === 2 ? [50, 100, 250, 350, 450, 500, 750] : [25, 75, 125]);
      const story = say('sk.meas.story.parcel.both', { n, big: 'kg', r, little: 'g' });
      return together(s, 'kg', 'g', n, r, level === 1 ? 'little' : 'big', story, support);
    }
    const row = rng.pick(WEIGHT_ROWS[level - 1] ?? WEIGHT_ROWS[0]!);
    const v = amountOf(s, row, rng);
    return convert(s, row[0], row[1], v, weightStory(row[0], row[1], v, rng), support);
  },
};

const VOLUME_ROWS: readonly (readonly Row[])[] = [
  [
    ['l', 'dl', 2, 12, 1, 0],
    ['l', 'cl', 2, 9, 1, 0],
    ['l', 'ml', 2, 5, 1, 0],
    ['dl', 'cl', 2, 12, 1, 0],
    ['dl', 'ml', 2, 9, 1, 0],
    ['cl', 'ml', 2, 30, 1, 0],
    ['dl', 'l', 2, 9, 10, 0],
    ['cl', 'l', 2, 9, 100, 0],
    ['ml', 'l', 2, 5, 1000, 0],
    ['cl', 'dl', 2, 12, 10, 0],
    ['ml', 'dl', 2, 9, 100, 0],
    ['ml', 'cl', 2, 30, 10, 0],
  ],
  [
    ['l', 'dl', 2, 45, 1, 1],
    ['l', 'cl', 2, 45, 1, 1],
    ['l', 'ml', 2, 45, 1, 1],
    ['l', 'ml', 105, 295, 1, 2],
    ['dl', 'l', 2, 45, 1, 0],
    ['cl', 'l', 5, 39, 5, 0],
    ['ml', 'l', 5, 59, 50, 0],
    ['cl', 'dl', 5, 95, 1, 0],
  ],
  [
    ['dm³', 'cm³', 2, 95, 1, 1],
    ['cm³', 'dm³', 5, 95, 100, 0],
    ['m³', 'dm³', 2, 9, 1, 0],
    ['m³', 'l', 2, 60, 1, 0],
    ['m³', 'l', 2, 45, 1, 1],
    ['l', 'm³', 2, 60, 1000, 0],
    ['l', 'cm³', 2, 45, 1, 1],
    ['cm³', 'l', 5, 59, 50, 0],
    ['dm³', 'l', 12, 395, 1, 0],
    ['cm³', 'ml', 12, 95, 5, 0],
  ],
];

const volume: Skill = {
  id: 'meas.volume',
  domain: 'measure',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => [8000, 12000, 13000][level - 1] ?? 12000,
  make(level, support, rng) {
    if (level === 2 && rng.chance(0.3)) return cups(support, rng);
    const row = rng.pick(VOLUME_ROWS[level - 1] ?? VOLUME_ROWS[0]!);
    const s = level === 3 ? CUBIC : VOLUME;
    const v = amountOf(s, row, rng);
    const large = row[0] === 'm³' || row[1] === 'm³';
    const inLitres = inUnit(v, moveOf(s, row[0], 'l'));
    const kind = large
      ? rng.pick(['pool', 'pond'])
      : inLitres <= 2
        ? rng.pick(['bottle', 'jug'])
        : rng.pick(['bucket', 'tank']);
    return convert(s, row[0], row[1], v, storyOf(kind, v, row[0]), support);
  },
};

/** How many glasses go out of a jug: 1,5 l in cups of 250 ml. Both in one unit first. */
function cups(support: Support, rng: Rng): Exercise {
  const [cup, unit] = rng.pick([
    [100, 'ml'],
    [150, 'ml'],
    [200, 'ml'],
    [250, 'ml'],
    [20, 'cl'],
    [25, 'cl'],
  ] as const);
  const m = moveOf(VOLUME, 'l', unit);
  const n = rng.int(3, 12);
  const all = cup * n;
  const litres = exact(all / m.by);
  const story = say('sk.meas.story.cups', { v: fmt(litres), cup, u: unit });
  const partSum = small([litres, '×', m.by], all);
  const slips = [
    slip(all, 'sk.meas.cups.slip.all', { u: unit }),
    slip(n * 10, 'sk.meas.cups.slip.ten', { u: unit }),
    slip(n / 10, 'sk.meas.cups.slip.ten', { u: unit }),
  ];
  if (support === 'bare')
    return oneBox(
      story,
      boxStep(sum(litres, 'l', ':', cup, unit, '=', '?'), n, {
        ask: say('sk.meas.cups.ask'),
        hint: say('sk.meas.cups.hint', { u: unit }),
        small: [partSum, small([all, ':', cup], n)],
        slips,
      }),
    );
  return {
    story,
    model: stairs(VOLUME, m, litres, null, 0),
    steps: [
      boxStep(sum(litres, 'l', '=', '?', unit), all, {
        ask: say('sk.meas.conv.ask', { b: unit }),
        hint: moveHint(VOLUME, m, 'l', unit),
        small: [partSum],
        slips: moveSlips(VOLUME, m, litres, 'l', unit),
        slot: 'to',
      }),
      boxStep(sum(all, ':', cup, '=', '?'), n, {
        ask: say('sk.meas.cups.ask'),
        hint: say('sk.meas.cups.last.hint', { cup, all }),
        slips,
      }),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------
// Time

const two = (n: number): string => String(n).padStart(2, '0');
/** A time as a digital clock shows it. Hours past midnight begin again at 0. */
const at = (h: number, m: number): string => `${two(((h % 24) + 24) % 24)}:${two(m)}`;

type Face = ClockModel['faces'][number];
const NO_SLOTS = { h: null, m: null };
const digits = (h: number, m: number, caption: Say | null, slots: Face['slots'] = NO_SLOTS): Face => ({
  h: h % 24,
  m,
  mode: 'digits',
  caption,
  slots,
});
const clocks = (faces: Face[], between: ClockModel['between'] = null): ClockModel => ({
  type: 'clock',
  faces,
  between,
});
const caption = (name: string): Say => say(`sk.meas.time.cap.${name}`);

const partOfDay = (h: number): string =>
  ref(h < 12 ? 'sk.meas.time.morning' : h < 18 ? 'sk.meas.time.afternoon' : 'sk.meas.time.evening');

/** The clock to the minute: from hands, or from the words, to a digital clock. */
function readClock(rng: Rng): Exercise {
  const h = rng.pick([7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
  const fromHands = rng.chance(0.6);
  // in words the quarters and the half hour come up more often than by chance
  const m = !fromHands && rng.chance(0.3) ? rng.pick([15, 30, 45]) : rng.int(1, 59);
  const h12 = h > 12 ? h - 12 : h;
  const pm = h > 12;
  const part = partOfDay(h);
  const blank = digits(h, m, null, { h: 'h', m: 'm' });
  const after = (n: number) => (pm ? n + 12 : n);
  const pmSlips = pm
    ? [slip(h12, 'sk.meas.time.slip.pm', { part }), slip(h12 + 1, 'sk.meas.time.slip.pm', { part })]
    : [];
  if (fromHands) {
    return {
      story: say('sk.meas.time.hands', { part }),
      model: clocks([{ h: h12, m, mode: 'hands', caption: null, slots: NO_SLOTS }, blank]),
      steps: [
        boxStep(['?', ':', '…'], h, {
          ask: say('sk.meas.time.hands.h'),
          hint: say(pm ? 'sk.meas.time.hands.h.hint.pm' : 'sk.meas.time.hands.h.hint'),
          slips: [slip(after(h12 + 1), 'sk.meas.time.hands.h.slip'), ...pmSlips],
          slot: 'h',
        }),
        boxStep([two(h), ':', '?'], m, {
          ask: say('sk.meas.time.hands.m'),
          hint: say('sk.meas.time.hands.m.hint'),
          slips: [
            m < 5
              ? slip(12, 'sk.meas.time.hands.m.slip.top')
              : slip(Math.floor(m / 5), 'sk.meas.time.hands.m.slip'),
            slip(60 - m, 'sk.meas.time.hands.m.slip.back'),
          ],
          slot: 'm',
        }),
      ],
    };
  }
  // the Dutch way of saying it: from the whole hour or from the half hour
  const next = (h12 % 12) + 1;
  const [key, n, named] =
    m === 15
      ? ['quarterpast', 15, h12]
      : m === 45
        ? ['quarterto', 15, next]
        : m === 30
          ? ['half', 0, next]
          : m < 15
            ? ['past', m, h12]
            : m < 30
              ? ['beforehalf', 30 - m, next]
              : m < 45
                ? ['pasthalf', m - 30, next]
                : ['to', 60 - m, next];
  const minuteSlips = [n, 60 - n, 30 - n, 30 + n].map((x) =>
    slip(x, m >= 16 && m < 45 ? 'sk.meas.time.say.m.slip.half' : 'sk.meas.time.say.m.slip'),
  );
  return {
    story: say(`sk.meas.time.say.${key}${n === 1 && key.endsWith('half') ? '.one' : ''}`, {
      n,
      h: named,
      part,
    }),
    model: clocks([blank]),
    steps: [
      boxStep(['?', ':', '…'], h, {
        ask: say('sk.meas.time.say.h'),
        hint: say(m < 16 ? 'sk.meas.time.say.h.hint' : 'sk.meas.time.say.h.hint.before', { h: named }),
        slips: [
          slip(after(named), m >= 16 ? 'sk.meas.time.say.h.slip' : 'sk.meas.time.slip.pm', {
            part,
            h: named,
          }),
          ...pmSlips,
        ],
        slot: 'h',
      }),
      boxStep([two(h), ':', '?'], m, {
        ask: say('sk.meas.time.say.m'),
        hint: say(
          m >= 16 && m < 45
            ? 'sk.meas.time.say.m.hint.half'
            : m >= 45
              ? 'sk.meas.time.say.m.hint.to'
              : 'sk.meas.time.say.m.hint',
        ),
        slips: minuteSlips,
        slot: 'm',
      }),
    ],
  };
}

const EVENTS = ['film', 'party', 'ride', 'lesson'] as const;

/** How long from one time to another, by way of the whole hour. Past midnight when the end is earlier. */
function howLong(
  h1: number,
  m1: number,
  h2: number,
  m2: number,
  story: Say,
  faces: Face[],
  support: Support,
): Exercise {
  const night = h2 < h1;
  const end = night ? h2 + 24 : h2;
  const borrow = m2 < m1;
  const hours = end - h1 - (borrow ? 1 : 0);
  const rest = 60 - m1;
  const minutes = borrow ? rest + m2 : m2 - m1;
  // from here the whole hours are counted: the next whole hour, or the time itself
  const start = borrow ? h1 + 1 : h1;
  const [a, b] = [at(h1, m1), at(h2, m2)];
  const to = word('word.until');
  const hourSmall: SmallStep[] = !night
    ? [small([end, '−', start], hours)]
    : start < 24
      ? [small([24, '−', start], 24 - start), small([24 - start, '+', h2], hours)]
      : [];
  const nightSlips = night ? [slip(h1 - h2, 'sk.meas.time.long.slip.night')] : [];
  const minuteSlips = [
    ...(borrow ? [slip(100 - m1 + m2, 'sk.meas.time.slip.hundred')] : []),
    slip(Math.abs(m1 - m2), 'sk.meas.time.long.slip.back'),
    // the way past a whole hour is only there when the end has fewer minutes than the begin
    borrow
      ? slip(rest, 'sk.meas.time.long.slip.rest', { m2 })
      : slip(m2, 'sk.meas.time.long.slip.from', { m1 }),
  ];
  const minuteSmall = borrow
    ? [small([60, '−', m1], rest), small([rest, '+', m2], minutes)]
    : [small([m2, '−', m1], minutes)];
  const steps: ExStep[] = [];
  if (support === 'bare') {
    if (hours > 0)
      steps.push(
        boxStep([a, to, b, '=', '?', HOUR], hours, {
          ask: say('sk.meas.time.long.h'),
          hint: say(
            borrow
              ? night
                ? 'sk.meas.time.long.h.hint.both'
                : 'sk.meas.time.long.h.hint'
              : night
                ? 'sk.meas.time.long.h.hint.night'
                : 'sk.meas.time.long.whole.hint',
          ),
          small: hourSmall,
          slips: [slip(end - h1, 'sk.meas.time.long.slip.hour'), ...nightSlips],
        }),
      );
    if (minutes > 0)
      steps.push(
        boxStep([a, to, b, '=', ...(hours > 0 ? [String(hours), HOUR] : []), '?', MIN], minutes, {
          ask: say(hours > 0 ? 'sk.meas.time.long.m' : 'sk.meas.time.long.only'),
          hint: say(borrow ? 'sk.meas.time.long.m.hint' : 'sk.meas.time.long.m.hint.plain'),
          small: minuteSmall,
          slips: minuteSlips,
        }),
      );
    return { story, model: null, steps };
  }
  const model = clocks(faces, {
    h: hours,
    m: minutes,
    slots: { h: hours > 0 ? 'h' : null, m: minutes > 0 ? 'm' : null },
  });
  if (borrow)
    steps.push(
      boxStep([a, to, at(start, 0), '=', '?', MIN], rest, {
        ask: say('sk.meas.time.jump'),
        hint: say('sk.meas.time.jump.hint'),
        small: [small([60, '−', m1], rest)],
        slips: [slip(100 - m1, 'sk.meas.time.slip.hundred'), slip(m1, 'sk.meas.time.jump.slip', { m1 })],
      }),
    );
  const [from, till] = borrow ? [at(start, 0), at(h2, 0)] : [a, at(h2, m1)];
  if (hours > 0)
    steps.push(
      boxStep([from, to, till, '=', '?', HOUR], hours, {
        ask: say('sk.meas.time.long.whole'),
        hint: say(night ? 'sk.meas.time.long.h.hint.night' : 'sk.meas.time.long.whole.hint'),
        small: hourSmall,
        slips: [slip(hours + 1, 'sk.meas.time.long.slip.jump'), ...nightSlips],
        slot: 'h',
      }),
    );
  if (minutes > 0)
    steps.push(
      borrow
        ? boxStep(sum(rest, '+', m2, '=', '?', MIN), minutes, {
            ask: say('sk.meas.time.long.add'),
            hint: say('sk.meas.time.long.add.hint', { rest, m2 }),
            slips: minuteSlips,
            slot: 'm',
          })
        : boxStep([till, to, b, '=', '?', MIN], minutes, {
            ask: say('sk.meas.time.long.more'),
            hint: say('sk.meas.time.long.m.hint.plain'),
            small: minuteSmall,
            slips: minuteSlips,
            slot: 'm',
          }),
    );
  return { story, model, steps };
}

/** What time it is so much later (`sign` 1) or earlier (−1). */
function shifted(
  h1: number,
  m1: number,
  dh: number,
  dm: number,
  sign: 1 | -1,
  story: Say,
  support: Support,
): Exercise {
  const later = sign === 1;
  const raw = m1 + sign * dm;
  const carry = later ? raw >= 60 : raw < 0;
  const mid = h1 + sign * dh;
  const h = mid + (carry ? sign : 0);
  const m = later ? raw % 60 : (raw + 60) % 60;
  const op = later ? '+' : '−';
  const time = at(h1, m1);
  const hourSmall = small([h1, op, dh], mid);
  const carrySmall = small([mid, op, 1], h);
  // back over the hour: first to the whole hour, then what is left from 60
  const left = dm - m1;
  const minuteSmall: SmallStep[] = !carry
    ? [small([m1, op, dm], m)]
    : later
      ? [small([m1, '+', dm], raw), small([raw, '−', 60], m)]
      : [small([dm, '−', m1], left), small([60, '−', left], m)];
  const minuteHint = say(
    carry
      ? later
        ? 'sk.meas.time.end.m.hint'
        : 'sk.meas.time.begin.m.hint'
      : later
        ? 'sk.meas.time.end.m.plain'
        : 'sk.meas.time.begin.m.plain',
  );
  const hSlips = [
    slip(
      carry ? mid : mid + sign,
      carry ? 'sk.meas.time.shift.slip.carry' : 'sk.meas.time.shift.slip.nocarry',
    ),
  ];
  const mSlips = [
    ...(carry && later
      ? [slip(raw, 'sk.meas.time.shift.slip.sixty'), slip(raw % 100, 'sk.meas.time.slip.hundred')]
      : []),
    ...(carry && !later
      ? [slip(100 - left, 'sk.meas.time.slip.hundred'), slip(left, 'sk.meas.time.shift.slip.back')]
      : []),
    slip(dm, 'sk.meas.time.shift.slip.only'),
  ];
  if (support === 'bare') {
    const head = [time, op, String(dh), HOUR, String(dm), MIN, '='];
    return {
      story,
      model: null,
      steps: [
        boxStep([...head, '?', ':', '…'], h, {
          ask: say(later ? 'sk.meas.time.end.h' : 'sk.meas.time.begin.h'),
          hint: say(later ? 'sk.meas.time.end.h.hint' : 'sk.meas.time.begin.h.hint'),
          small: carry ? [hourSmall, carrySmall] : [hourSmall],
          slips: hSlips,
        }),
        boxStep([...head, two(h), ':', '?'], m, {
          ask: say('sk.meas.time.min'),
          hint: minuteHint,
          small: minuteSmall,
          slips: mSlips,
        }),
      ],
    };
  }
  const known = digits(h1, m1, caption(later ? 'start' : 'end'));
  const asked = digits(h, m, caption(later ? 'end' : 'start'), { h: 'h', m: 'm' });
  const model = clocks(later ? [known, asked] : [asked, known], { h: dh, m: dm, slots: NO_SLOTS });
  const first = boxStep([time, op, String(dh), HOUR, '=', '?', ':', '…'], mid, {
    ask: say(later ? 'sk.meas.time.end.whole' : 'sk.meas.time.begin.whole'),
    hint: say('sk.meas.time.shift.whole.hint'),
    small: [hourSmall],
    slot: carry ? null : 'h',
  });
  if (!carry)
    return {
      story,
      model,
      steps: [
        first,
        boxStep(sum(m1, op, dm, '=', '?', MIN), m, {
          ask: say('sk.meas.time.min'),
          hint: minuteHint,
          slips: mSlips,
          slot: 'm',
        }),
      ],
    };
  const [ask1, hint1, tokens1, value1] = later
    ? (['sk.meas.time.end.add', 'sk.meas.time.end.add.hint', sum(m1, '+', dm, '=', '?', MIN), raw] as const)
    : ([
        'sk.meas.time.begin.left',
        m1 === 1 ? 'sk.meas.time.begin.left.hint.one' : 'sk.meas.time.begin.left.hint',
        sum(dm, '−', m1, '=', '?', MIN),
        left,
      ] as const);
  return {
    story,
    model,
    steps: [
      first,
      boxStep([...tokens1], value1, { ask: say(ask1), hint: say(hint1, { m1 }) }),
      boxStep(sum(mid, op, 1, '=', '?', CLOCK), h, {
        ask: say(later ? 'sk.meas.time.end.h' : 'sk.meas.time.begin.h'),
        hint: say(later ? 'sk.meas.time.end.carry.hint' : 'sk.meas.time.begin.carry.hint'),
        slips: hSlips,
        slot: 'h',
      }),
      boxStep(sum(...(later ? [raw, '−', 60] : [60, '−', left]), '=', '?', MIN), m, {
        ask: say('sk.meas.time.min'),
        hint: say(later ? 'sk.meas.time.end.sixty.hint' : 'sk.meas.time.begin.sixty.hint'),
        slips: mSlips.slice(0, 2),
        slot: 'm',
      }),
    ],
  };
}

/** A begin and an end on the same day: one or two whole hours are passed. `grain`: minutes in fives or ones. */
function durationOf(grain: number, rng: Rng): { dh: number; dm: number; m1: number } {
  const dm = rng.int(2, 60 / grain - 2) * grain;
  // often past the whole hour: that is what there is to learn
  const m1 = rng.chance(0.7)
    ? 60 - rng.int(1, dm / grain - 1) * grain
    : rng.int(1, (60 - dm) / grain - 1) * grain;
  const carry = m1 + dm >= 60;
  return { dh: rng.int(carry ? 0 : 1, 3), dm, m1 };
}

function eventTimes(rng: Rng, support: Support): Exercise {
  const { dh, dm, m1 } = durationOf(5, rng);
  const h1 = rng.int(8, 18);
  // no film or party is over within the hour
  const thing = ref(`sk.meas.event.${rng.pick(dh > 0 ? EVENTS : (['ride', 'lesson'] as const))}`);
  if (rng.chance(0.4) && dh > 0) {
    const story = say('sk.meas.time.story.end', { thing, a: at(h1, m1), h: dh, m: dm });
    return shifted(h1, m1, dh, dm, 1, story, support);
  }
  const all = h1 * 60 + m1 + dh * 60 + dm;
  const h2 = Math.floor(all / 60);
  const m2 = all % 60;
  const story = say('sk.meas.time.story.long', { thing, a: at(h1, m1), b: at(h2, m2) });
  const faces = [digits(h1, m1, caption('start')), digits(h2, m2, caption('end'))];
  return howLong(h1, m1, h2, m2, story, faces, support);
}

/** Hours, minutes and seconds: each step is × 60. */
function sixties(rng: Rng, support: Support): Exercise {
  const [big, little] = rng.chance(0.5) ? [HOUR, MIN] : [MIN, SEC];
  const unit = big === HOUR ? 'hour' : 'min';
  const m = moveOf(TIME, big, little);
  const n = rng.int(2, 5);
  const hint = say(`sk.meas.sixty.${unit}`);
  const kind = rng.pick(['whole', 'both', 'both', 'back', 'back', 'half']);
  const factor = boxStep([...sum(1, big, '=', '?', little)], 60, {
    ask: say(`sk.meas.sixty.factor.${unit}`),
    hint,
    slips: [slip(100, 'sk.meas.time.slip.hundred')],
    slot: 'by',
  });
  if (kind === 'whole') {
    const v = rng.int(2, 10);
    const answer = v * 60;
    const slips = [slip(v * 100, 'sk.meas.time.slip.hundred'), slip(v * 10, 'sk.meas.sixty.slip.ten')];
    const story = say(`sk.meas.sixty.story.${unit}`, { n: v });
    if (support === 'bare')
      return oneBox(
        story,
        boxStep(sum(v, big, '=', '?', little), answer, {
          hint,
          small: [small([v, '×', 60], answer)],
          slips,
        }),
      );
    return {
      story,
      model: stairs(TIME, m, v, 'by', 0),
      steps: [
        factor,
        boxStep(sum(v, '×', 60, '=', '?', little), answer, {
          ask: say('sk.meas.sixty.ask'),
          hint: say('sk.meas.sixty.times', { n: v }),
          small: [small([v, '×', 6], v * 6), small([v * 6, '×', 10], answer)],
          slips,
          slot: 'to',
        }),
      ],
    };
  }
  if (kind === 'both' || kind === 'half') {
    const half = kind === 'half';
    const w = half ? rng.int(1, 5) : n;
    const r = half ? 30 : rng.int(1, 11) * 5;
    const answer = w * 60 + r;
    const story = half
      ? say(`sk.meas.sixty.story.${unit}`, { n: `${w}½` })
      : say(`sk.meas.sixty.story.${unit}.both`, { n: w, r });
    const slips = [
      slip(w * 100 + (half ? 50 : r), 'sk.meas.time.slip.hundred'),
      slip(w * 60, `sk.meas.sixty.slip.rest.${unit}`),
      ...(half ? [slip(w * 60 + 50, 'sk.meas.sixty.slip.half')] : []),
    ];
    const bits = [
      ...(half ? [small([60, ':', 2], 30)] : []),
      small([w, '×', 60], w * 60),
      small([w * 60, '+', r], answer),
    ];
    const head = half ? [mixed(w, 1, 2), big] : sum(w, big, r, little);
    if (support === 'bare')
      return oneBox(
        story,
        boxStep([...head, '=', '?', little], answer, {
          hint: half ? say(`sk.meas.sixty.half.${unit}`) : hint,
          small: bits,
          slips,
        }),
      );
    return {
      story,
      model: stairs(TIME, m, half ? exact(w + 0.5) : w, null, 0),
      steps: [
        boxStep(sum(w, '×', 60, '=', '?', little), w * 60, {
          ask: say(`sk.meas.sixty.wholes.${unit}`),
          hint,
          slips: [slip(w * 100, 'sk.meas.time.slip.hundred')],
          // 5 min × 60 is 300 sec; the loose seconds are not on the stairs
          slot: half ? null : 'to',
        }),
        ...(half
          ? [
              boxStep(sum(60, ':', 2, '=', '?', little), 30, {
                ask: say(`sk.meas.sixty.half.ask.${unit}`),
                hint: say(`sk.meas.sixty.half.${unit}`),
                slips: [slip(50, 'sk.meas.sixty.slip.half')],
              }),
            ]
          : []),
        boxStep(sum(w * 60, '+', r, '=', '?', little), answer, {
          ask: say('sk.meas.sixty.all'),
          hint: say('sk.meas.sixty.all.hint'),
          slips,
          slot: half ? 'to' : null,
        }),
      ],
    };
  }
  // back: 150 minutes is 2 hours and 30 minutes
  const w = rng.int(1, 5);
  const r = rng.int(1, 11) * 5;
  const v = w * 60 + r;
  const story = say(`sk.meas.sixty.story.${unit}.back`, { v });
  const wholes = (slot: string | null) =>
    boxStep(sum(v, little, '=', '?', big, '…', little), w, {
      ask: say(`sk.meas.sixty.back.${unit}`),
      hint: say('sk.meas.sixty.back.hint', { v }),
      slips: [
        slip(w + 1, 'sk.meas.sixty.back.slip.many', { v }),
        slip(Math.floor(v / 100), 'sk.meas.time.slip.hundred'),
      ],
      slot,
    });
  const restSlips = [
    ...(v >= 100 ? [slip(v % 100, 'sk.meas.time.slip.hundred')] : []),
    slip(w * 60, `sk.meas.sixty.back.slip.used.${unit}`),
    slip(v, 'sk.meas.sixty.back.slip.all'),
  ];
  const used = small([w, '×', 60], w * 60);
  const rest = small([v, '−', w * 60], r);
  if (support === 'bare')
    return {
      story,
      model: null,
      steps: [
        wholes(null),
        boxStep(sum(v, little, '=', w, big, '?', little), r, {
          ask: say('sk.meas.sixty.back.rest'),
          hint: say('sk.meas.sixty.back.rest.hint'),
          small: [used, rest],
          slips: restSlips,
        }),
      ],
    };
  // the stairs go down from the whole ones: 80 : 60 is not 1, but 1 × 60 is 60
  const model: StairsModel = {
    ...stairs(TIME, m, w, null, 0),
    values: [
      { at: m.from, n: null, slot: 'whole', places: 0 },
      { at: m.to, n: null, slot: 'to', places: 0 },
    ],
  };
  return {
    story,
    model,
    steps: [
      wholes('whole'),
      boxStep(sum(w, '×', 60, '=', '?', little), w * 60, {
        ask: say('sk.meas.sixty.back.used'),
        hint,
        slips: [slip(w * 100, 'sk.meas.time.slip.hundred')],
        slot: 'to',
      }),
      boxStep(sum(v, '−', w * 60, '=', '?', little), r, {
        ask: say('sk.meas.sixty.back.rest'),
        hint: say('sk.meas.sixty.back.rest.hint'),
        slips: restSlips,
      }),
    ],
  };
}

/** A timetable: a bus that goes every so many minutes. How long is the wait? */
function timetable(rng: Rng, support: Support): Exercise {
  const every = rng.pick([10, 12, 15, 20, 30]);
  const h = rng.int(7, 21);
  const first = rng.int(1, Math.min(every, 60 - every) - 1);
  const rides = Math.floor((59 - first) / every);
  const next = first + every * rng.int(1, rides);
  const wait = rng.int(2, every - 1);
  const now = next - wait;
  const story = say('sk.meas.time.story.bus', { a: at(h, first), n: every, b: at(h, now) });
  const waitSlips = [
    slip(now - (next - every), 'sk.meas.time.bus.slip.gone'),
    slip(every, 'sk.meas.time.bus.slip.every'),
  ];
  const waitSmall = small([next, '−', now], wait);
  const chain: SmallStep[] = [];
  for (let t = first + every; t <= next; t += every) chain.push(small([t - every, '+', every], t));
  if (support === 'bare')
    return oneBox(
      story,
      boxStep(['?', MIN], wait, {
        ask: say('sk.meas.time.bus.wait'),
        hint: say('sk.meas.time.bus.hint', { n: every }),
        small: [...chain.slice(-2), waitSmall],
        slips: [slip(next, 'sk.meas.time.bus.slip.next'), ...waitSlips],
      }),
    );
  return {
    story,
    model: clocks([
      digits(h, first, caption('first')),
      digits(h, now, caption('now')),
      digits(h, next, caption('next'), { h: null, m: 'm' }),
    ]),
    steps: [
      boxStep([two(h), ':', '?'], next, {
        ask: say('sk.meas.time.bus.next'),
        hint: say('sk.meas.time.bus.next.hint', { n: every }),
        small: chain.slice(-3),
        slips: [
          slip(next - every, 'sk.meas.time.bus.slip.before'),
          slip(next + every, 'sk.meas.time.bus.slip.after'),
        ],
        slot: 'm',
      }),
      boxStep(sum(next, '−', now, '=', '?', MIN), wait, {
        ask: say('sk.meas.time.bus.wait'),
        hint: say('sk.meas.time.bus.wait.hint'),
        slips: waitSlips,
      }),
    ],
  };
}

function overMidnight(rng: Rng, support: Support): Exercise {
  const h1 = rng.int(18, 23);
  const h2 = rng.int(1, 8);
  const m1 = rng.int(0, 59);
  let m2 = rng.int(1, 59);
  if (m2 === m1) m2 = m1 > 30 ? m1 - 7 : m1 + 7;
  const key = rng.pick(['party', 'train', 'boat']);
  const story = say(`sk.meas.time.story.${key}`, { a: at(h1, m1), b: at(h2, m2) });
  const faces = [digits(h1, m1, caption('start')), digits(h2, m2, caption('end'))];
  return howLong(h1, m1, h2, m2, story, faces, support);
}

function beginTime(rng: Rng, support: Support): Exercise {
  const { dh, dm, m1 } = durationOf(1, rng);
  const hours = Math.max(1, dh);
  // the end, seen from a begin at h0:m1
  const all = rng.int(8, 18) * 60 + m1 + hours * 60 + dm;
  const [h, m] = [Math.floor(all / 60), all % 60];
  const thing = ref(`sk.meas.event.${rng.pick(EVENTS)}`);
  const story = say('sk.meas.time.story.begin', { thing, b: at(h, m), h: hours, m: dm });
  return shifted(h, m, hours, dm, -1, story, support);
}

/** The time in a land far away. The difference is always given: it is not something to know. */
function timeZone(rng: Rng, support: Support): Exercise {
  const later = rng.chance(0.55);
  const n = rng.int(2, 11);
  const m = rng.int(1, 11) * 5;
  const h = rng.chance(0.65)
    ? later
      ? rng.int(24 - n, 23) // past midnight
      : rng.int(0, n - 1) // back before midnight
    : later
      ? rng.int(6, 23 - n)
      : rng.int(n, 22);
  const op = later ? '+' : '−';
  const raw = later ? h + n : h - n;
  const there = (raw + 24) % 24;
  const over = later ? raw >= 24 : raw < 0;
  const story = say(later ? 'sk.meas.zone.later' : 'sk.meas.zone.earlier', { n, a: at(h, m) });
  const slips = [
    slip(
      later ? (h - n + 24) % 24 : (h + n) % 24,
      later ? 'sk.meas.zone.slip.later' : 'sk.meas.zone.slip.earlier',
    ),
    ...(over ? [slip(later ? raw : n - h, 'sk.meas.zone.slip.day')] : []),
  ];
  const helper = later ? small([h, '+', n], raw) : small([h, '+', 24], h + 24);
  const last = !over
    ? small([h, op, n], there)
    : later
      ? small([raw, '−', 24], there)
      : small([h + 24, '−', n], there);
  const minute = (tokens: string[], slot: string | null) =>
    boxStep(tokens, m, {
      ask: say('sk.meas.time.min'),
      hint: say('sk.meas.zone.min.hint'),
      slot,
    });
  const hint = say(over ? 'sk.meas.zone.hint.over' : 'sk.meas.zone.hint', { n });
  if (support === 'bare') {
    const head = [at(h, m), op, String(n), HOUR, '='];
    return {
      story,
      model: null,
      steps: [
        boxStep([...head, '?', ':', '…'], there, {
          ask: say('sk.meas.zone.h'),
          hint,
          small: over ? [helper, last] : [last],
          slips,
        }),
        minute([...head, two(there), ':', '?'], null),
      ],
    };
  }
  const steps: ExStep[] = [];
  if (over)
    steps.push(
      boxStep([...helper.tokens, '=', '?'], helper.expected, {
        ask: say(later ? 'sk.meas.zone.add' : 'sk.meas.zone.day'),
        hint: say(later ? 'sk.meas.zone.add.hint' : 'sk.meas.zone.day.hint'),
      }),
    );
  steps.push(
    boxStep([...last.tokens, '=', '?', CLOCK], there, {
      ask: say('sk.meas.zone.h'),
      hint: say(over ? (later ? 'sk.meas.zone.full.hint' : 'sk.meas.zone.back.hint') : 'sk.meas.zone.hint', {
        n,
      }),
      slips,
      slot: 'h',
    }),
    minute([two(there), ':', '?'], 'm'),
  );
  return {
    story,
    model: clocks([digits(h, m, caption('here')), digits(there, m, caption('there'), { h: 'h', m: 'm' })]),
    steps,
  };
}

const time: Skill = {
  id: 'meas.time',
  domain: 'measure',
  levels: 5,
  // at level 1 the clock is the question itself
  pictured: (level) => level > 1,
  stepMs: (level) => [10000, 12000, 10000, 15000, 13000][level - 1] ?? 12000,
  make(level, support, rng) {
    switch (level) {
      case 1:
        return readClock(rng);
      case 2:
        return eventTimes(rng, support);
      case 3:
        return sixties(rng, support);
      case 4: {
        const kind = rng.pick([overMidnight, beginTime, timetable]);
        return kind(rng, support);
      }
      default:
        return timeZone(rng, support);
    }
  },
};

// ---------------------------------------------------------------------------------------------------------
// Perimeter and area

type Pt = [number, number];
type Length = GridModel['lengths'][number];

const side = (a: Pt, b: Pt, value: number | string, unit: string): Length => ({
  a,
  b,
  text: typeof value === 'number' ? `${fmt(value)} ${unit}` : null,
  slot: typeof value === 'string' ? value : null,
  places: 0,
});

const areaSlot = (at: Pt, slot: string, unit: string): GridModel['areas'][number] => ({
  at,
  text: null,
  slot,
  places: 0,
  unit: `${unit}²`,
});

/** A sheet round a figure of w by h squares, whose corners begin at (1, 1). */
const sheet = (w: number, h: number, unit: string, o: Partial<GridModel>): GridModel => ({
  type: 'grid',
  cols: w + 2,
  rows: h + 2,
  per: 1,
  unit,
  squares: true,
  shapes: [],
  cuts: [],
  lengths: [],
  areas: [],
  ...o,
});

const rectangle = (w: number, h: number): Pt[] => [
  [1, 1],
  [w + 1, 1],
  [w + 1, h + 1],
  [1, h + 1],
];

/** An L: a rectangle of w by h without a corner of nw by nh, top right. */
const ell = (w: number, h: number, nw: number, nh: number): Pt[] => [
  [1, 1],
  [w - nw + 1, 1],
  [w - nw + 1, nh + 1],
  [w + 1, nh + 1],
  [w + 1, h + 1],
  [1, h + 1],
];

/** Things of a size in m or cm. */
const PLACES: Record<string, readonly string[]> = {
  m: ['garden', 'terrace', 'room'],
  cm: ['card', 'photo'],
};
const thingOf = (unit: string, rng: Rng): string =>
  ref(`sk.meas.thing.${rng.pick(PLACES[unit] ?? ['card'])}`);

function perimeter(support: Support, rng: Rng): Exercise {
  const unit = rng.pick(['cm', 'm']);
  const thing = thingOf(unit, rng);
  if (support === 'see' && rng.chance(0.4)) {
    // an L with one side that is not written
    const w = rng.int(5, 10);
    const h = rng.int(4, 8);
    const nw = rng.int(2, w - 2);
    const nh = rng.int(1, h - 2);
    const p = ell(w, h, nw, nh);
    const sides = [w - nw, nh, nw, h - nh, w, h];
    const all = sides.reduce((a, b) => a + b, 0);
    return {
      story: say('sk.meas.area.ell', { thing }),
      model: sheet(w, h, unit, {
        shapes: [{ pts: p, fill: 1, sides: true }],
        lengths: sides.map((n, i) => side(p[i]!, p[(i + 1) % 6]!, i === 2 ? 'side' : n, unit)),
      }),
      steps: [
        boxStep(sum(w, '−', w - nw, '=', '?', unit), nw, {
          ask: say('sk.meas.per.missing'),
          hint: say('sk.meas.per.missing.hint', { a: w, b: w - nw }),
          slips: [slip(w, 'sk.meas.per.missing.slip')],
          slot: 'side',
        }),
        boxStep([...sum(...sides.flatMap((n, i) => (i ? ['+', n] : [n]))), '=', '?', unit], all, {
          ask: say('sk.meas.per.ask'),
          hint: say('sk.meas.per.hint'),
          slips: [slip(all - nw, 'sk.meas.per.slip.forgot'), slip(w * h - nw * nh, 'sk.meas.per.slip.area')],
        }),
      ],
    };
  }
  if (support === 'bare' && rng.chance(0.2)) {
    const a = rng.int(3, 20);
    return oneBox(
      say('sk.meas.per.square', { thing, a, u: unit }),
      boxStep([word('word.perimeter'), '=', '?', unit], 4 * a, {
        ask: say('sk.meas.per.ask'),
        hint: say('sk.meas.per.square.hint'),
        small: [small([4, '×', a], 4 * a)],
        slips: [slip(2 * a, 'sk.meas.per.slip.half'), slip(a * a, 'sk.meas.per.slip.area')],
      }),
    );
  }
  const l = rng.int(4, support === 'see' ? 12 : 20);
  const b = rng.int(2, Math.min(l - 1, 9));
  const all = 2 * (l + b);
  const slips = [slip(l + b, 'sk.meas.per.slip.half'), slip(l * b, 'sk.meas.per.slip.area')];
  const story = say('sk.meas.area.rect', { thing, l, b, u: unit });
  const halfSum = small([l, '+', b], l + b);
  const twice = small([2, '×', l + b], all);
  if (support === 'bare')
    return oneBox(
      story,
      boxStep([word('word.perimeter'), '=', '?', unit], all, {
        ask: say('sk.meas.per.ask'),
        hint: say('sk.meas.per.rect.hint'),
        small: [halfSum, twice],
        slips,
      }),
    );
  const p = rectangle(l, b);
  return {
    story,
    model: sheet(l, b, unit, {
      shapes: [{ pts: p, fill: 1, sides: true }],
      lengths: [side(p[2]!, p[3]!, l, unit), side(p[3]!, p[0]!, b, unit)],
    }),
    steps: [
      boxStep(sum(l, '+', b, '=', '?', unit), l + b, {
        ask: say('sk.meas.per.two'),
        hint: say('sk.meas.per.two.hint'),
        slips: [slip(l * b, 'sk.meas.per.slip.area')],
      }),
      boxStep(sum(2, '×', l + b, '=', '?', unit), all, {
        ask: say('sk.meas.per.ask'),
        hint: say('sk.meas.per.twice.hint'),
        slips,
      }),
    ],
  };
}

function rectArea(support: Support, rng: Rng): Exercise {
  const unit = rng.pick(['cm', 'm']);
  const thing = thingOf(unit, rng);
  const long = support === 'bare' && rng.chance(0.25);
  const l = long ? rng.int(11, 20) : rng.int(3, 10);
  const b = long ? rng.int(2, 6) : rng.int(2, Math.min(l, 9));
  const all = l * b;
  const u2 = `${unit}²`;
  const slips = [slip(2 * (l + b), 'sk.meas.area.slip.per'), slip(l + b, 'sk.meas.area.slip.add')];
  if (support === 'bare')
    return oneBox(
      say('sk.meas.area.rect', { thing, l, b, u: unit }),
      boxStep([word('word.area'), '=', '?', u2], all, {
        ask: say('sk.meas.area.ask'),
        hint: say('sk.meas.area.hint'),
        small: [small([l, '×', b], all)],
        slips,
      }),
    );
  const p = rectangle(l, b);
  return {
    story: say('sk.meas.area.squares', { u: u2 }),
    model: sheet(l, b, unit, {
      shapes: [{ pts: p, fill: 1, sides: true }],
      lengths: [side(p[2]!, p[3]!, 'l', unit), side(p[3]!, p[0]!, 'b', unit)],
      areas: [areaSlot([1 + l / 2, 1 + b / 2], 'area', unit)],
    }),
    steps: [
      boxStep(['?', word('word.squares')], l, {
        ask: say('sk.meas.area.row'),
        hint: say('sk.meas.area.row.hint'),
        slips: [slip(b, 'sk.meas.area.row.slip')],
        slot: 'l',
      }),
      boxStep(['?', word('word.rows')], b, {
        ask: say('sk.meas.area.rows'),
        hint: say('sk.meas.area.rows.hint'),
        slips: [slip(l, 'sk.meas.area.rows.slip')],
        slot: 'b',
      }),
      boxStep(sum(l, '×', b, '=', '?', u2), all, {
        ask: say('sk.meas.area.ask'),
        hint: say('sk.meas.area.all.hint', { l, b }),
        slips,
        slot: 'area',
      }),
    ],
  };
}

const AREA_ROWS: readonly Row[] = [
  ['m²', 'dm²', 2, 12, 1, 0],
  ['dm²', 'cm²', 2, 40, 1, 0],
  ['dm²', 'm²', 2, 12, 100, 0],
  ['cm²', 'dm²', 2, 40, 100, 0],
  ['m²', 'dm²', 5, 45, 1, 1],
  ['m²', 'cm²', 1, 6, 1, 0],
  ['cm²', 'm²', 1, 6, 10000, 0],
];

function triangle(support: Support, rng: Rng): Exercise {
  const unit = rng.pick(['cm', 'dm', 'm']);
  const l = rng.int(4, support === 'see' ? 14 : 20);
  let b = rng.int(3, 10);
  if ((l * b) % 2) b = b < 10 ? b + 1 : b - 1;
  if (l === b) b = b > 4 ? b - 2 : b + 2;
  const box = l * b;
  const u2 = `${unit}²`;
  const slips = [
    slip(box, 'sk.meas.tri.slip.half'),
    slip(box * 2, 'sk.meas.tri.slip.double'),
    slip(l + b, 'sk.meas.area.slip.add'),
  ];
  const story = say('sk.meas.tri.story', { l, b, u: unit });
  if (support === 'bare')
    return oneBox(
      story,
      boxStep([word('word.area'), '=', '?', u2], box / 2, {
        ask: say('sk.meas.tri.ask'),
        hint: say('sk.meas.tri.hint'),
        small: [small([l, '×', b], box), small([box, ':', 2], box / 2)],
        slips,
      }),
    );
  const p = rectangle(l, b);
  // the corner that is left out: the right angle is opposite it
  const out = rng.int(0, 3);
  const pts = p.filter((_, i) => i !== out);
  const right = p[(out + 2) % 4]!;
  const middle: Pt = [1 + l / 2 + (right[0] - 1 - l / 2) / 3, 1 + b / 2 + (right[1] - 1 - b / 2) / 3].map(
    (x) => round(x, 3),
  ) as Pt;
  // the two straight sides meet in the right angle
  const across = p.find((q) => q[1] === right[1] && q[0] !== right[0])!;
  const up = p.find((q) => q[0] === right[0] && q[1] !== right[1])!;
  return {
    story,
    model: sheet(l, b, unit, {
      shapes: [
        { pts: p, fill: 0, sides: false },
        { pts, fill: 1, sides: true },
      ],
      lengths: [side(right, across, l, unit), side(right, up, b, unit)],
      areas: [areaSlot(middle, 'area', unit)],
    }),
    steps: [
      boxStep(sum(l, '×', b, '=', '?', u2), box, {
        ask: say('sk.meas.tri.box'),
        hint: say('sk.meas.area.hint'),
        slips: [slip(2 * (l + b), 'sk.meas.area.slip.per'), slip(l + b, 'sk.meas.area.slip.add')],
      }),
      boxStep(sum(box, ':', 2, '=', '?', u2), box / 2, {
        ask: say('sk.meas.tri.ask'),
        hint: say('sk.meas.tri.half.hint'),
        slips,
        slot: 'area',
      }),
    ],
  };
}

/** Two parts that make one figure: work out each and add. */
function twoParts(support: Support, rng: Rng): Exercise {
  const unit = rng.pick(['cm', 'dm', 'm']);
  const u2 = `${unit}²`;
  const isEll = rng.chance(0.55);
  const w1 = rng.int(3, 8);
  const h1 = rng.int(3, 8);
  let w2 = rng.int(2, 6);
  let h2 = rng.int(1, isEll ? h1 - 1 : 4);
  if (!isEll) {
    // a triangle on top of the rectangle, just as wide
    w2 = w1;
    if ((w2 * h2) % 2) h2 += 1;
  }
  const a1 = w1 * h1;
  const a2 = isEll ? w2 * h2 : (w2 * h2) / 2;
  const all = a1 + a2;
  const key = isEll ? 'ell' : 'roof';
  const secondSum: SmallStep[] = isEll
    ? [small([w2, '×', h2], a2)]
    : [small([w2, '×', h2], w2 * h2), small([w2 * h2, ':', 2], a2)];
  const slips = [
    slip(a1, 'sk.meas.parts.slip.first'),
    slip(isEll ? (w1 + w2) * h1 : a1 + w2 * h2, isEll ? 'sk.meas.parts.slip.whole' : 'sk.meas.tri.slip.half'),
    slip(a1 * a2, 'sk.meas.parts.slip.times'),
  ];
  const params = { w1, h1, w2, h2, u: unit };
  if (support === 'bare')
    return oneBox(
      say(`sk.meas.parts.${key}`, params),
      boxStep([word('word.area'), '=', '?', u2], all, {
        ask: say('sk.meas.area.ask'),
        hint: say(`sk.meas.parts.${key}.hint`),
        small: [small([w1, '×', h1], a1), ...secondSum, small([a1, '+', a2], all)],
        slips,
      }),
    );
  const pts: Pt[] = isEll
    ? ell(w1 + w2, h1, w2, h1 - h2)
    : [
        [1, 1],
        [w1 + 1, h2 + 1],
        [w1 + 1, h2 + h1 + 1],
        [1, h2 + h1 + 1],
      ];
  const model = isEll
    ? sheet(w1 + w2, h1, unit, {
        shapes: [{ pts, fill: 1, sides: true }],
        cuts: [
          {
            a: [w1 + 1, h1 - h2 + 1],
            b: [w1 + 1, h1 + 1],
          },
        ],
        lengths: [
          side([1, 1], [w1 + 1, 1], w1, unit),
          side([1, h1 + 1], [1, 1], h1, unit),
          side([w1 + 1, h1 - h2 + 1], [w1 + w2 + 1, h1 - h2 + 1], w2, unit),
          side([w1 + w2 + 1, h1 - h2 + 1], [w1 + w2 + 1, h1 + 1], h2, unit),
        ],
        areas: [
          areaSlot([1 + w1 / 2, 1 + h1 / 2], 'a1', unit),
          areaSlot([1 + w1 + w2 / 2, 1 + h1 - h2 / 2], 'a2', unit),
        ],
      })
    : sheet(w1, h1 + h2, unit, {
        shapes: [{ pts, fill: 1, sides: true }],
        cuts: [
          {
            a: [1, h2 + 1],
            b: [w1 + 1, h2 + 1],
          },
        ],
        lengths: [
          side([w1 + 1, h2 + h1 + 1], [1, h2 + h1 + 1], w1, unit),
          side([w1 + 1, h2 + 1], [w1 + 1, h2 + h1 + 1], h1, unit),
          side([1, h2 + 1], [1, 1], h2, unit),
        ],
        areas: [
          areaSlot([1 + w1 / 2, 1 + h2 + h1 / 2], 'a1', unit),
          areaSlot([round(1 + w1 / 3, 3), round(1 + (2 * h2) / 3, 3)], 'a2', unit),
        ],
      });
  return {
    story: say('sk.meas.parts.see'),
    model,
    steps: [
      boxStep(sum(w1, '×', h1, '=', '?', u2), a1, {
        ask: say(isEll ? 'sk.meas.parts.left' : 'sk.meas.parts.under'),
        hint: say('sk.meas.area.hint'),
        slips: [slip(2 * (w1 + h1), 'sk.meas.area.slip.per')],
        slot: 'a1',
      }),
      boxStep(sum(w2, '×', h2, ...(isEll ? [] : [':', 2]), '=', '?', u2), a2, {
        ask: say(isEll ? 'sk.meas.parts.second' : 'sk.meas.parts.triangle'),
        hint: say(isEll ? 'sk.meas.area.hint' : 'sk.meas.tri.hint'),
        small: secondSum,
        slips: isEll
          ? [slip(2 * (w2 + h2), 'sk.meas.area.slip.per')]
          : [slip(w2 * h2, 'sk.meas.tri.slip.half')],
        slot: 'a2',
      }),
      boxStep(sum(a1, '+', a2, '=', '?', u2), all, {
        ask: say('sk.meas.parts.all'),
        hint: say('sk.meas.parts.all.hint'),
        slips,
      }),
    ],
  };
}

const LAND_ROWS: readonly Row[] = [
  ['ha', 'm²', 2, 12, 1, 0],
  ['m²', 'ha', 2, 12, 10000, 0],
  ['km²', 'ha', 2, 9, 1, 0],
  ['ha', 'km²', 2, 9, 100, 0],
  ['are', 'm²', 2, 30, 1, 0],
  ['m²', 'are', 2, 30, 100, 0],
  ['ha', 'm²', 5, 45, 1, 1],
];

/** Fields that are a whole number of hectares, in metres. */
const FIELDS: readonly (readonly [number, number])[] = [
  [200, 50],
  [200, 100],
  [300, 100],
  [400, 50],
  [400, 100],
  [500, 200],
  [300, 200],
  [400, 150],
  [600, 50],
  [500, 100],
  [250, 200],
  [600, 100],
  [350, 200],
];

function field(support: Support, rng: Rng): Exercise {
  const [l, b] = rng.pick(FIELDS);
  const all = l * b;
  const ha = all / 10000;
  const story = say('sk.meas.area.rect', { thing: ref('sk.meas.thing.field'), l, b, u: 'm' });
  const areaSum = small([l, '×', b], all);
  const slips = [
    slip(all, 'sk.meas.land.slip.m2'),
    slip(ha * 10, 'sk.meas.land.slip'),
    slip(ha * 100, 'sk.meas.land.slip'),
  ];
  const ask = say('sk.meas.land.ask');
  if (support === 'bare')
    return oneBox(
      story,
      boxStep(sum(l, 'm', '×', b, 'm', '=', '?', 'ha'), ha, {
        ask,
        hint: say('sk.meas.land.hint'),
        small: [areaSum, small([all, ':', 10000], ha)],
        slips,
      }),
    );
  const [w, h] = [l / 50, b / 50];
  const p = rectangle(w, h);
  return {
    story,
    model: sheet(w, h, 'm', {
      per: 50,
      squares: false,
      shapes: [{ pts: p, fill: 1, sides: true }],
      lengths: [side(p[2]!, p[3]!, l, 'm'), side(p[3]!, p[0]!, b, 'm')],
      areas: [areaSlot([1 + w / 2, 1 + h / 2], 'area', 'm')],
    }),
    steps: [
      boxStep(sum(l, '×', b, '=', '?', 'm²'), all, {
        ask: say('sk.meas.area.ask'),
        hint: say('sk.meas.land.zeros.hint'),
        slips: [slip(all / 10, 'sk.meas.land.slip.zeros'), slip(all * 10, 'sk.meas.land.slip.zeros')],
        slot: 'area',
      }),
      boxStep(sum(all, 'm²', '=', '?', 'ha'), ha, {
        ask,
        hint: say('sk.meas.land.hint.last'),
        small: [small([all, ':', 10000], ha)],
        slips,
      }),
    ],
  };
}

const area: Skill = {
  id: 'meas.area',
  domain: 'geometry',
  levels: 5,
  pictured: () => true,
  stepMs: (level) => [10000, 10000, 10000, 13000, 15000][level - 1] ?? 12000,
  make(level, support, rng) {
    switch (level) {
      case 1:
        return perimeter(support, rng);
      case 2:
        return rectArea(support, rng);
      case 3: {
        const row = rng.pick(AREA_ROWS);
        const v = amountOf(AREA, row, rng);
        const large = inUnit(v, moveOf(AREA, row[0], 'm²')) >= 1;
        const story = storyOf(rng.pick(large ? ['floor', 'cloth'] : ['tile']), v, row[0]);
        return convert(AREA, row[0], row[1], v, story, support);
      }
      case 4:
        return triangle(support, rng);
      default: {
        if (rng.chance(0.65)) return twoParts(support, rng);
        if (rng.chance(0.5)) return field(support, rng);
        const row = rng.pick(LAND_ROWS);
        const v = amountOf(LAND, row, rng);
        const plot = row[0] === 'are' || row[1] === 'are';
        const story = storyOf(rng.pick(plot ? ['garden'] : ['forest', 'park']), v, row[0]);
        return convert(LAND, row[0], row[1], v, story, support);
      }
    }
  },
};

// ---------------------------------------------------------------------------------------------------------
// The volume of a box

function boxModel(
  l: number,
  b: number,
  h: number,
  unit: string,
  cubes: BlocksModel['cubes'],
  notes: BlocksModel['notes'],
): BlocksModel {
  const edge = (e: 'w' | 'd' | 'h', n: number) => ({ edge: e, text: `${fmt(n)} ${unit}`, slot: null });
  return {
    type: 'blocks',
    w: l,
    d: b,
    h,
    unit,
    cubes,
    edges: [edge('w', l), edge('d', b), edge('h', h)],
    notes,
  };
}

/** Level 1: the cubes of one layer, then the layers. */
function layers(support: Support, rng: Rng): Exercise {
  const l = rng.int(3, 6);
  const b = rng.int(2, Math.min(l, 5));
  const h = rng.int(2, 6);
  const layer = l * b;
  const all = layer * h;
  const slips = [
    slip(layer, 'sk.meas.box.slip.layer', { h }),
    slip(layer + h, 'sk.meas.box.slip.plus', { h }),
    slip(l + b + h, 'sk.meas.box.slip.add'),
  ];
  const layerSum = small([l, '×', b], layer);
  const allSum = small([h, '×', layer], all);
  if (support === 'bare')
    return oneBox(
      say('sk.meas.box.layers', { l, b, h }),
      boxStep(['?', word('word.cubes')], all, {
        ask: say('sk.meas.box.count'),
        hint: say('sk.meas.box.layers.hint'),
        small: [layerSum, allSum],
        slips,
      }),
    );
  const model = boxModel(l, b, h, 'dm', 'layer', [
    { at: 'layer', slot: 'layer', places: 0, unit: '' },
    { at: 'total', slot: 'total', places: 0, unit: 'dm³' },
  ]);
  return {
    story: say('sk.meas.box.see'),
    model,
    steps: [
      boxStep(sum(l, '×', b, '=', '?'), layer, {
        ask: say('sk.meas.box.layer'),
        hint: say('sk.meas.box.layer.hint', { l, b }),
        slips: [slip(l + b, 'sk.meas.box.slip.row', { l, b })],
        slot: 'layer',
      }),
      boxStep(sum(h, '×', layer, '=', '?'), all, {
        ask: say('sk.meas.box.all'),
        hint: say('sk.meas.box.all.hint', { h, n: layer }),
        slips,
        slot: 'total',
      }),
    ],
  };
}

/** Edges of a box: whole numbers, at times one half (8 × 2,5 × 3) that an even edge makes whole again. */
function edgesOf(rng: Rng, halves: boolean): [number, number, number] {
  if (halves && rng.chance(0.3)) return [rng.int(3, 5) * 2, dec(rng.int(1, 4) * 10 + 5, 1), rng.int(2, 6)];
  const l = rng.int(3, 10);
  return [l, rng.int(2, Math.min(l, 7)), rng.int(2, 8)];
}

const BOX_THINGS: Record<string, readonly string[]> = {
  m: ['shed', 'container'],
  dm: ['tank', 'crate'],
  cm: ['box', 'tin'],
};
const boxThing = (unit: string, rng: Rng): string =>
  ref(`sk.meas.thing.${rng.pick(BOX_THINGS[unit] ?? ['box'])}`);

function times(support: Support, rng: Rng): Exercise {
  const unit = rng.pick(['dm', 'dm', 'cm', 'm']);
  let [l, b, h] = edgesOf(rng, true);
  // a shed or a container is not as high as a house
  if (unit === 'm') h = rng.int(2, 3);
  const floor = exact(l * b);
  const all = exact(floor * h);
  const u3 = `${unit}³`;
  const story = say('sk.meas.box.story', {
    thing: boxThing(unit, rng),
    l: fmt(l),
    b: fmt(b),
    h: fmt(h),
    u: unit,
  });
  const slips = [
    slip(floor, 'sk.meas.box.slip.floor'),
    slip(l + b + h, 'sk.meas.box.slip.add'),
    slip(floor + h, 'sk.meas.box.slip.plus', { h: fmt(h) }),
  ];
  if (support === 'bare')
    return oneBox(
      story,
      boxStep([word('word.volume'), '=', '?', u3], all, {
        ask: say('sk.meas.box.ask'),
        hint: say('sk.meas.box.hint'),
        small: [small([l, '×', b], floor), small([floor, '×', h], all)],
        slips,
      }),
    );
  const whole = Number.isInteger(b);
  const w = Math.floor(b);
  return {
    story,
    model: boxModel(l, b, h, unit, whole ? 'layer' : 'none', [
      { at: 'layer', slot: 'layer', places: 0, unit: '' },
      { at: 'total', slot: 'total', places: 0, unit: u3 },
    ]),
    steps: [
      boxStep(sum(l, '×', b, '=', '?'), floor, {
        ask: say('sk.meas.box.lb'),
        hint: whole ? say('sk.meas.box.lb.hint') : say('sk.meas.box.lb.hint.half', { l, w }),
        small: whole
          ? []
          : [small([l, '×', w], l * w), small([l, ':', 2], l / 2), small([l * w, '+', l / 2], floor)],
        slips: [
          whole ? slip(l + b, 'sk.meas.box.slip.row', { l, b }) : slip(l + b, 'sk.meas.box.slip.bottom'),
        ],
        slot: 'layer',
      }),
      boxStep(sum(floor, '×', h, '=', '?', u3), all, {
        ask: say('sk.meas.box.ask'),
        hint: say('sk.meas.box.lbh.hint', { h: fmt(h) }),
        slips,
        slot: 'total',
      }),
    ],
  };
}

/** Level 3: how many litres go in. */
function litres(support: Support, rng: Rng): Exercise {
  const unit = rng.pick(['dm', 'dm', 'cm', 'cm', 'm']);
  let [l, b, h] = edgesOf(rng, unit === 'm');
  // tens of centimetres, so that the litres come out whole
  if (unit === 'cm') [l, b, h] = [rng.int(3, 8) * 10, rng.int(1, 3) * 10, rng.int(1, 5) * 10];
  if (unit === 'm') h = rng.int(2, 3);
  const floor = exact(l * b);
  const all = exact(floor * h);
  const u3 = `${unit}³`;
  const answer = unit === 'dm' ? all : unit === 'cm' ? all / 1000 : all * 1000;
  // a pool is deep, not high
  const pool = unit === 'm';
  const thing = ref(`sk.meas.thing.${pool ? 'pool' : 'tank'}`);
  const floorSlip = slip(floor, pool ? 'sk.meas.box.slip.floor.pool' : 'sk.meas.box.slip.floor');
  const story = say(pool ? 'sk.meas.box.story.pool' : 'sk.meas.box.story', {
    thing,
    l: fmt(l),
    b: fmt(b),
    h: fmt(h),
    u: unit,
  });
  const toLitres: SmallStep[] = unit === 'dm' ? [] : [small([all, unit === 'cm' ? ':' : '×', 1000], answer)];
  const hint = say(`sk.meas.litres.${unit}`);
  const slips = [
    ...(unit === 'dm'
      ? [slip(all * 10, 'sk.meas.litres.slip.dm'), slip(all * 1000, 'sk.meas.litres.slip.dm')]
      : [slip(all, `sk.meas.litres.slip.${unit}`)]),
    ...(unit === 'dm'
      ? []
      : [slip(answer * 10, 'sk.meas.litres.slip.zeros'), slip(answer / 10, 'sk.meas.litres.slip.zeros')]),
  ];
  const allSmall = [small([l, '×', b], floor), small([floor, '×', h], all)];
  if (support === 'bare')
    return oneBox(
      story,
      boxStep([word('word.volume'), '=', '?', 'l'], answer, {
        ask: say('sk.meas.litres.ask'),
        hint: pool ? say('sk.meas.litres.pool') : hint,
        small: [...allSmall, ...toLitres],
        slips: [...slips, floorSlip],
      }),
    );
  return {
    story,
    model: boxModel(l, b, h, unit, 'none', [
      { at: 'total', slot: 'total', places: 0, unit: u3 },
      { at: 'litres', slot: 'litres', places: 0, unit: 'l' },
    ]),
    steps: [
      boxStep(sum(l, '×', b, '×', h, '=', '?', u3), all, {
        ask: say('sk.meas.box.ask'),
        hint: say(pool ? 'sk.meas.box.hint.pool' : 'sk.meas.box.hint'),
        small: allSmall,
        slips: [floorSlip, slip(l + b + h, 'sk.meas.box.slip.add')],
        slot: 'total',
      }),
      boxStep(sum(all, u3, '=', '?', 'l'), answer, {
        ask: say('sk.meas.litres.ask'),
        hint,
        small: toLitres,
        slips,
        slot: 'litres',
      }),
    ],
  };
}

const box: Skill = {
  id: 'meas.box',
  domain: 'geometry',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => [9000, 14000, 16000][level - 1] ?? 14000,
  make: (level, support, rng) =>
    level === 1 ? layers(support, rng) : level === 2 ? times(support, rng) : litres(support, rng),
};

export const MEASURE_SKILLS: readonly Skill[] = [length, weight, volume, time, area, box];
