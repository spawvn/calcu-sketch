/**
 * Numbers (getallen): what digits are worth, the number row, rounding, sums with zeros, estimating, the
 * order of operations and divisibility. The pictures are the place-value chart, the number line, the sum
 * worked out line by line and the number in cards.
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { ref, say, slip, step, type TreePart, tree } from '../kit';
import { dec, euro, fmt, placesOf, round, small, sum, word } from '../num';
import type { DigitsModel, Exercise, ExStep, LineModel, PlaceModel, Say, Skill, Slip } from '../types';

interface AskOptions {
  ask?: Say | null;
  hint: Say;
  small?: SmallStep[];
  slips?: Slip[];
  slot?: string | null;
  places?: number;
}

/** A step whose slips are numbers the box can really take: a comma only where the answer may have one. */
function asked(tokens: string[], expected: number, o: AskOptions): ExStep {
  const places = o.places ?? placesOf(expected);
  const slips = (o.slips ?? [])
    .filter((s) => placesOf(s.typed) <= places)
    .map((s) => ({ ...s, typed: round(s.typed, places) }));
  return step(tokens, expected, { ...o, places, slips });
}

const zeroSlips = (n: number): Slip[] => [slip(n / 10, 'sk.num.slip.few'), slip(n * 10, 'sk.num.slip.many')];

/** The names of the places, by their power of ten: ones, tens, hundreds … */
const placeName = (power: number): string => ref(`sk.num.unit.${power}`);
const unitName = (unit: number): string => placeName(Math.round(Math.log10(unit)));

const digitsOf = (n: number): number[] => [...String(n)].map(Number);
/** The columns of a chart from this power down to the ones. */
const columns = (top: number): number[] => Array.from({ length: top + 1 }, (_, i) => top - i);
/** A number in a chart: nothing in front of its first digit. */
function inChart(n: number, top: number): (number | null)[] {
  const digits = digitsOf(n);
  return [...Array<null>(top + 1 - digits.length).fill(null), ...digits];
}
const emptyRow = (top: number, slot: string): PlaceModel['rows'][number] => ({
  digits: columns(top).map(() => null),
  slot,
});
const givenRow = (n: number, top: number): PlaceModel['rows'][number] => ({
  digits: inChart(n, top),
  slot: null,
});
const chart = (top: number, rows: PlaceModel['rows'], highlight: number | null = null): PlaceModel => ({
  type: 'place',
  columns: columns(top),
  rows,
  highlight,
});

// ---------------------------------------------------------------------------------------------------------
// Place value

/** A number with this many digits, no digit twice but the zero, and now and then a zero inside. */
function digitNumber(length: number, rng: Rng): number[] {
  const digits = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, length);
  for (let i = 1; i < length; i++) if (rng.chance(length > 5 ? 0.35 : 0.2)) digits[i] = 0;
  return digits;
}

const place: Skill = {
  id: 'num.place',
  domain: 'numbers',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [8000, 10000, 11000, 12000][level - 1] ?? 10000,
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level >= 4) return bigWords(support, rng);
    const length = level === 1 ? 4 : level === 2 ? 5 : rng.pick([6, 6, 7]);
    const top = length - 1;
    // never 7000, where the 7 is worth the number itself: at least two digits are more than zero
    let digits = digitNumber(length, rng);
    while (digits.filter((x) => x > 0).length < 2) digits = digitNumber(length, rng);
    const n = Number(digits.join(''));
    const parts = digits.map((d, i) => d * 10 ** (top - i));
    const filled = digits.map((d, i) => ({ d, power: top - i })).filter((x) => x.d > 0);
    const kinds = ['worth', 'build', 'gap'] as const;
    const kind = rng.pick(filled.length > 2 ? kinds : (['worth'] as const));
    // the ones are worth just themselves: they are not asked
    const { d, power } = rng.pick(filled.filter((x) => x.power > 0));
    const worth = d * 10 ** power;

    if (kind === 'worth') {
      return {
        story: null,
        model: support === 'see' ? chart(top, [{ digits, slot: null }, emptyRow(top, 'worth')], power) : null,
        steps: [
          asked([fmt(d), word('word.within'), fmt(n), '=', '?'], worth, {
            ask: say('sk.num.place.worth', { d, n: fmt(n) }),
            hint: say('sk.num.place.worth.hint', { d, place: placeName(power) }),
            slips: [slip(d, 'sk.num.place.slip.digit', { d }), ...zeroSlips(worth)],
            slot: support === 'see' ? 'worth' : null,
          }),
        ],
      };
    }
    if (kind === 'build') {
      const loose = rng.shuffle(parts.filter((p) => p > 0));
      const closedUp = Number(
        digits
          .filter((x) => x > 0)
          .map(String)
          .join(''),
      );
      return {
        story: null,
        model: support === 'see' ? chart(top, [emptyRow(top, 'n')]) : null,
        steps: [
          asked(
            loose.flatMap((p, i) => (i ? ['+', fmt(p)] : [fmt(p)])),
            n,
            {
              ask: say('sk.num.place.build'),
              hint: say('sk.num.place.build.hint'),
              slips: [
                slip(closedUp, 'sk.num.place.slip.zero'),
                slip(Number(loose.map((p) => String(p)[0]).join('')), 'sk.num.place.slip.order'),
                slip(n - Math.min(...loose), 'sk.num.place.slip.missed'),
              ],
              slot: support === 'see' ? 'n' : null,
            },
          ),
        ],
      };
    }
    // one part is missing: 3624 = 3000 + ? + 20 + 4
    const row = filled.flatMap((x, i) => {
      const token = x.power === power ? '?' : fmt(x.d * 10 ** x.power);
      return i ? ['+', token] : [token];
    });
    return {
      story: null,
      model: support === 'see' ? chart(top, [{ digits, slot: null }, emptyRow(top, 'part')]) : null,
      steps: [
        asked([fmt(n), '=', ...row], worth, {
          ask: say('sk.num.place.gap', { n: fmt(n) }),
          hint: say(digits.includes(0) ? 'sk.num.place.gap.hint.zero' : 'sk.num.place.gap.hint', {
            n: fmt(n),
          }),
          slips: [slip(d, 'sk.num.place.slip.digit', { d }), ...zeroSlips(worth)],
          slot: support === 'see' ? 'part' : null,
        }),
      ],
    };
  },
};

/** Level 4: "5,2 miljoen" in digits and back, and the miljard. */
function bigWords(support: Support, rng: Rng): Exercise {
  const million = word('word.million');
  const tenths = rng.chance(0.55);
  const whole = rng.int(1, 9);
  const behind = tenths ? 10 * rng.int(1, 9) : 10 * rng.int(0, 9) + rng.int(1, 9);
  const m = dec(whole * 100 + behind, 2);
  const mText = fmt(m);
  const n = (whole * 100 + behind) * 10000;
  const back = rng.chance(0.4);
  const inMillionsHint = say(
    tenths ? 'sk.num.place.inmillions.hint' : 'sk.num.place.inmillions.hint.hundredths',
  );
  const backSlips = [
    // 8.010.000 is not 8,1 million
    ...(behind < 10 ? [slip(dec(whole * 10 + behind, 1), 'sk.num.place.slip.zero')] : []),
    ...millionSlips(m),
  ];

  if (support === 'see') {
    if (back)
      return {
        story: null,
        model: chart(6, [givenRow(n, 6)], 6),
        steps: [
          asked([fmt(n), '=', '?', million], m, {
            places: 2,
            ask: say('sk.num.place.inmillions'),
            hint: inMillionsHint,
            slips: backSlips,
          }),
        ],
      };
    const a = whole * 1000000;
    const b = behind * 10000;
    return {
      story: null,
      model: chart(6, [emptyRow(6, 'a'), emptyRow(6, 'b'), emptyRow(6, 'n')]),
      steps: [
        asked([fmt(whole), million, '=', '?'], a, {
          ask: say('sk.num.place.indigits'),
          hint: say('sk.num.place.million.hint'),
          slips: [...zeroSlips(a), slip(whole * 1000, 'sk.num.place.slip.thousand')],
          slot: 'a',
        }),
        asked([fmt(dec(behind, 2)), million, '=', '?'], b, {
          ask: say('sk.num.place.indigits'),
          hint: say(tenths ? 'sk.num.place.tenth.hint' : 'sk.num.place.hundredth.hint'),
          slips: zeroSlips(b),
          slot: 'b',
        }),
        asked(sum(a, '+', b), n, {
          ask: say('sk.num.place.together', { m: mText }),
          hint: say('sk.num.place.together.hint'),
          slips: zeroSlips(n),
          slot: 'n',
        }),
      ],
    };
  }

  // the miljard has too many zeros to type: it is asked in millions, or in front of the word
  if (rng.chance(0.35)) {
    const milliard = word('word.milliard');
    if (back)
      return {
        story: null,
        model: null,
        steps: [
          asked([fmt(n * 1000), '=', '?', milliard], m, {
            places: 2,
            ask: say('sk.num.place.inmilliards'),
            hint: say('sk.num.place.inmilliards.hint'),
            slips: backSlips,
          }),
        ],
      };
    const millions = whole * 1000 + behind * 10;
    return {
      story: null,
      model: null,
      steps: [
        asked([mText, milliard, '=', '?', million], millions, {
          ask: say('sk.num.place.milliard'),
          hint: say('sk.num.place.milliard.hint'),
          small: [small([whole, '×', 1000], whole * 1000), small([whole * 1000, '+', behind * 10], millions)],
          slips: zeroSlips(millions),
        }),
      ],
    };
  }
  if (back)
    return {
      story: null,
      model: null,
      steps: [
        asked([fmt(n), '=', '?', million], m, {
          places: 2,
          ask: say('sk.num.place.inmillions'),
          hint: inMillionsHint,
          slips: backSlips,
        }),
      ],
    };
  return {
    story: null,
    model: null,
    steps: [
      asked([mText, million, '=', '?'], n, {
        ask: say('sk.num.place.indigits'),
        hint: say(tenths ? 'sk.num.place.words.hint.tenths' : 'sk.num.place.words.hint'),
        small: [
          small([whole, '×', 1000000], whole * 1000000),
          small([whole * 1000000, '+', behind * 10000], n),
        ],
        slips: [
          // a million has six zeros, but not after the digits behind the comma
          slip(Number(mText.replace(',', '')) * 1000000, 'sk.num.place.slip.sixzeros'),
          ...zeroSlips(n),
        ],
      }),
    ],
  };
}

const millionSlips = (m: number): Slip[] => [
  slip(m * 10, 'sk.num.place.slip.comma'),
  slip(m * 100, 'sk.num.place.slip.comma'),
  slip(m / 10, 'sk.num.place.slip.comma'),
];

// ---------------------------------------------------------------------------------------------------------
// The number row

const line = (from: number, to: number, o: Partial<LineModel>): LineModel => ({
  type: 'line',
  from,
  to,
  minor: 0,
  major: 0,
  places: 0,
  numbers: 'ends',
  marks: [],
  jumps: [],
  ...o,
});
const mark = (at: number, slot: string | null, label: string | null = null): LineModel['marks'][number] => ({
  at,
  slot,
  label,
  frac: null,
});

/** The size of the stretches and jumps by level, and the largest number. */
const ROWS: readonly { spans: readonly number[]; jumps: readonly number[]; max: number }[] = [
  { spans: [100, 200, 1000, 2000], jumps: [10, 100, 1000], max: 10000 },
  { spans: [1000, 2000, 5000, 10000, 20000], jumps: [100, 1000, 10000], max: 100000 },
  { spans: [100000, 200000, 1000000, 2000000], jumps: [1000, 10000, 100000], max: 10000000 },
];

/** The picture is the question here, so it stays: there is only one way of asking. */
const row: Skill = {
  id: 'num.line',
  domain: 'numbers',
  levels: 3,
  pictured: () => false,
  stepMs: (level) => [9000, 10000, 12000][level - 1] ?? 10000,
  make(level: number, _support: Support, rng: Rng): Exercise {
    const { spans, jumps, max } = ROWS[level - 1] ?? (ROWS[0] as (typeof ROWS)[0]);
    const kind = rng.pick(['count', 'half', 'read'] as const);
    if (kind === 'count') {
      const jump = rng.pick(jumps);
      const up = rng.chance(0.65);
      // the row passes a round number on its way: 6980, 6990, 7000
      const least = level === 1 ? 10 : level === 2 ? 100 : 1000;
      const bigger = jump * 10;
      const room = Math.min(max, level === 3 && jump === 1000 ? 1000000 : max);
      const turns = Math.floor((room - 4 * jump) / bigger);
      const extra = jump > least ? least * rng.int(1, jump / least - 1) : 0;
      const low =
        extra +
        (turns > 0 ? bigger * rng.int(1, turns) - rng.int(1, 2) * jump : jump * rng.int(0, room / jump - 5));
      const high = low + 4 * jump;
      const at = (i: number): number => (up ? low + i * jump : high - i * jump);
      const sign = up ? '+' : '−';
      const label = `${sign} ${fmt(jump)}`;
      return {
        story: say(up ? 'sk.num.line.count' : 'sk.num.line.countback', { jump: fmt(jump) }),
        model: line(low, high, {
          minor: jump,
          marks: [mark(at(1), 'm1'), mark(at(2), 'm2'), mark(at(3), 'm3')],
          jumps: [0, 1, 2].map((i) => ({ from: at(i), to: at(i + 1), label, slot: null })),
        }),
        steps: [1, 2, 3].map((i) =>
          asked([fmt(at(i - 1)), sign, fmt(jump)], at(i), {
            ask: say('sk.num.line.count.ask'),
            hint: say('sk.num.line.count.hint', {
              jump: fmt(jump),
              place: unitName(jump),
            }),
            slips: [
              slip(up ? at(i - 1) - jump : at(i - 1) + jump, 'sk.num.line.slip.way'),
              slip(at(i) + (up ? 9 : -9) * jump, 'sk.num.line.slip.jump', { jump: fmt(jump) }),
              slip(at(i - 1) + ((up ? 1 : -1) * jump) / 10, 'sk.num.line.slip.jump', { jump: fmt(jump) }),
            ],
            slot: `m${i}`,
          }),
        ),
      };
    }

    const span = rng.pick(spans);
    const from = span * rng.int(0, Math.floor(max / span) - 1);
    const to = from + span;
    if (kind === 'half') {
      const half = span / 2;
      const middle = from + half;
      return {
        story: say('sk.num.line.half', { a: fmt(from), b: fmt(to) }),
        model: line(from, to, { marks: [mark(middle, 'mid')] }),
        steps: [
          asked(['?'], middle, {
            ask: say('sk.num.line.half.ask'),
            hint: say('sk.num.line.half.hint'),
            small: [
              ...(from ? [small([to, '−', from], span)] : []),
              small([span, ':', 2], half),
              ...(from ? [small([from, '+', half], middle)] : []),
            ],
            slips: [
              slip(half, 'sk.num.line.half.slip.half', { a: fmt(from) }),
              slip(span, 'sk.num.line.half.slip.span'),
              slip(from + span / 10, 'sk.num.line.half.slip.near'),
            ],
            slot: 'mid',
          }),
        ],
      };
    }
    const tick = span / 10;
    const k = rng.pick([1, 2, 3, 4, 6, 7, 8, 9]);
    const at = from + k * tick;
    return {
      story: say('sk.num.line.read', { a: fmt(from), b: fmt(to) }),
      model: line(from, to, { minor: tick, major: span / 2, marks: [mark(at, 'at')] }),
      steps: [
        asked(sum(span, ':', 10), tick, {
          ask: say('sk.num.line.tick'),
          hint: say('sk.num.line.tick.hint', { span: fmt(span) }),
          slips: zeroSlips(tick),
        }),
        asked(['?'], at, {
          ask: say('sk.num.line.read.ask'),
          hint: say('sk.num.line.read.hint', { a: fmt(from), tick: fmt(tick) }),
          small: [small([k, '×', tick], k * tick), ...(from ? [small([from, '+', k * tick], at)] : [])],
          slips: [
            slip(k * tick, 'sk.num.line.read.slip.from', { a: fmt(from) }),
            slip(from + k, 'sk.num.line.read.slip.tick', { tick: fmt(tick) }),
            slip(to - k * tick, 'sk.num.line.read.slip.side', { a: fmt(from) }),
            slip(at + tick, 'sk.num.line.read.slip.count'),
            slip(at - tick, 'sk.num.line.read.slip.count'),
          ],
          slot: 'at',
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Rounding

/** Rounds by the rule: five or more goes up. */
const roundTo = (n: number, unit: number): number => Math.floor(n / unit + 0.5) * unit;

/** By level: the unit, the steps the number is made in, and the lowest and highest number. */
const ROUND: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [
    [10, 1, 120, 9900],
    [100, 1, 1100, 9800],
    [100, 10, 1100, 9800],
  ],
  [
    [1000, 1, 2100, 9800],
    [1000, 10, 11000, 98000],
    [1000, 100, 11000, 98000],
  ],
  [
    [10000, 1000, 110000, 980000],
    [10000, 1, 110000, 980000],
    [100000, 1000, 1100000, 9800000],
    [100000, 1000, 210000, 980000],
  ],
  [
    [1000000, 10000, 2100000, 98000000],
    [100000, 10000, 1100000, 400000000],
    [1000, 1, 21000, 980000],
    [10, 1, 11000, 98000],
  ],
];

/** A number that is not round yet, and the unit it is rounded to. */
function roundable(level: number, rng: Rng): { n: number; unit: number } {
  const [unit, fine, lowest, highest] = rng.pick(ROUND[level - 1] ?? (ROUND[0] as (typeof ROUND)[0]));
  const steps = unit / fine;
  const base = unit * rng.int(Math.ceil(lowest / unit), Math.floor(highest / unit) - 1);
  // by the rule: half goes up, and that is asked from the big numbers on
  const half = level >= 3 && steps >= 10 && rng.chance(0.2);
  let rest = half ? steps / 2 : rng.int(1, steps - 1);
  if (!half && rest * 2 === steps) rest += 1;
  return { n: base + rest * fine, unit };
}

const rounding: Skill = {
  id: 'num.round',
  domain: 'numbers',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [8000, 9000, 11000, 12000][level - 1] ?? 10000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const { n, unit } = roundable(level, rng);
    // "347.270.000 is about 347,3 million"
    const inMillions = level >= 4 && unit === 100000 && rng.chance(0.6);
    const lo = Math.floor(n / unit) * unit;
    const hi = lo + unit;
    const answer = roundTo(n, unit);
    const isHalf = n - lo === hi - n;
    const names = { n: fmt(n), unit: unitName(unit), a: fmt(lo), b: fmt(hi) };
    const hint = say(isHalf ? 'sk.num.round.hint.half' : 'sk.num.round.hint', names);
    const ask = say(inMillions ? 'sk.num.round.ask.millions' : 'sk.num.round.ask', names);
    const other = answer === lo ? hi : lo;
    const tokens = [fmt(n), '≈', '?'];
    const slips = [
      slip(other, isHalf ? 'sk.num.round.slip.half' : 'sk.num.round.slip.way', names),
      slip(answer / unit, 'sk.num.round.slip.zeros'),
      slip(roundTo(n, unit * 10), 'sk.num.round.slip.rough', names),
      ...(unit > 10 ? [slip(roundTo(n, unit / 10), 'sk.num.round.slip.fine', names)] : []),
    ];
    const last = inMillions
      ? asked([...tokens, word('word.million')], dec(answer / 100000, 1), {
          places: 1,
          ask,
          hint,
          slips: [
            slip(dec(other / 100000, 1), isHalf ? 'sk.num.round.slip.half' : 'sk.num.round.slip.way', names),
            slip(Math.round(n / 1000000), 'sk.num.round.slip.rough', names),
            slip(answer / 100000, 'sk.num.place.slip.comma'),
          ],
        })
      : asked(tokens, answer, { ask, hint, slips });

    if (support === 'bare') {
      // with small numbers the two distances can be worked out; with large ones looking at one digit is enough
      const far = [small([n, '−', lo], n - lo), small([hi, '−', n], hi - n)];
      const go = answer === hi ? small([n, '+', hi - n], hi) : small([n, '−', n - lo], lo);
      const st = level <= 2 ? { ...last, hint: { ...last.hint, steps: [...far, go] } } : last;
      return { story: null, model: null, steps: [st] };
    }
    const between = { n: names.n, unit: names.unit };
    // 66.500 is round too, but not to thousands
    const finer = unit / 10;
    return {
      story: say('sk.num.round.see', { n: names.n }),
      // the ends are one round number further out, so that neither neighbour is written before it is typed
      model: line(lo - unit, hi + unit, {
        minor: unit / 10,
        major: unit,
        marks: [mark(lo, 'lo'), mark(hi, 'hi'), mark(n, null, fmt(n))],
      }),
      steps: [
        asked(['?'], lo, {
          ask: say('sk.num.round.below', between),
          hint: say('sk.num.round.below.hint', { place: unitName(unit) }),
          slips: [
            slip(hi, 'sk.num.round.below.slip', between),
            ...(unit > 10 ? [slip(Math.floor(n / finer) * finer, 'sk.num.round.slip.fine', between)] : []),
            slip(lo - unit, 'sk.num.round.slip.further', between),
            slip(lo / unit, 'sk.num.round.slip.zeros'),
          ],
          slot: 'lo',
        }),
        asked(['?'], hi, {
          ask: say('sk.num.round.above', between),
          hint: say('sk.num.round.above.hint', { step: fmt(unit), a: fmt(lo) }),
          slips: [
            ...(unit > 10 ? [slip(Math.ceil(n / finer) * finer, 'sk.num.round.slip.fine', between)] : []),
            slip(hi + unit, 'sk.num.round.slip.further', between),
            slip(lo + unit * 10, 'sk.num.line.slip.jump', { jump: fmt(unit) }),
            slip(hi / unit, 'sk.num.round.slip.zeros'),
          ],
          slot: 'hi',
        }),
        last,
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Sums with zeros: the small sum (kleine som)

const HARD: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9];
const TINY: readonly (readonly [number, number])[] = [
  [2, 2],
  [2, 3],
  [3, 2],
  [2, 4],
  [4, 2],
  [3, 3],
];

const zeros: Skill = {
  id: 'num.zeros',
  domain: 'numbers',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [8000, 8000, 10000, 12000][level - 1] ?? 9000,
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 1) {
      const plus = rng.chance(0.5);
      const x = rng.int(12, 69);
      const y = rng.int(5, plus ? 95 - x : x - 5);
      const [a, b] = [x * 100, y * 100];
      const little = plus ? x + y : x - y;
      const answer = little * 100;
      const sign = plus ? '+' : '−';
      return smallSum(support, {
        rows: [a, b],
        first: sum(x, sign, y),
        little,
        firstHint: say('sk.num.zeros.hundreds.hint', { a: fmt(a), x }),
        middle: null,
        tokens: sum(a, sign, b),
        answer,
        hint: say('sk.num.zeros.addsub.hint', { a: x, b: y, sign }),
        zeros: 2,
        slips: [slip(plus ? a + y * 10 : a - y * 10, 'sk.num.zeros.slip.place')],
      });
    }

    const times = rng.chance(0.55);
    // group 6 stays under 10.000, so thousands only go with the smallest tables: 4 × 2000
    const thousands = level === 2 && rng.chance(0.25);
    const [x, y] = thousands ? rng.pick(TINY) : [rng.pick(HARD), rng.pick(HARD)];
    if (times) {
      // how many zeros stand behind each of the two
      const [p, q] =
        level === 2
          ? ([0, thousands ? 3 : 2] as const)
          : level === 3
            ? rng.pick([
                [1, 1],
                [1, 2],
                [2, 1],
              ] as const)
            : rng.pick([
                [1, 3],
                [2, 2],
                [2, 3],
                [1, 4],
              ] as const);
      const a = x * 10 ** p;
      const b = y * 10 ** q;
      const little = x * y;
      return smallSum(support, {
        rows: [a, b],
        first: sum(x, '×', y),
        little,
        firstHint: say('sk.num.zeros.table.hint'),
        middle: p ? { tokens: sum(x, '×', b), n: x * b, hint: say('sk.num.zeros.one.hint') } : null,
        tokens: sum(a, '×', b),
        answer: a * b,
        hint: say('sk.num.zeros.times.hint', { a: x, b: y, z: p + q }),
        zeros: p + q,
        // 5 × 500: the zero of 25 … 40 is not one of the zeros that are put back
        slips: little % 10 === 0 ? [slip((a * b) / 10, 'sk.num.zeros.slip.ownzero', { a: x, b: y })] : [],
      });
    }
    const [p, q] =
      level === 2
        ? ([thousands ? 3 : rng.pick([1, 2, 2]), 0] as const)
        : level === 3
          ? rng.pick([
              [2, 1],
              [1, 1],
              [3, 1],
            ] as const)
          : rng.pick([
              [3, 2],
              [4, 2],
              [4, 1],
              [5, 2],
            ] as const);
    const little = x * y;
    const a = little * 10 ** p;
    const b = x * 10 ** q;
    const rest = p - q;
    return smallSum(support, {
      rows: [a, b],
      first: sum(little, ':', x),
      little: y,
      firstHint: say('sk.num.zeros.table.hint'),
      middle:
        q && rest
          ? { tokens: sum(a / 10 ** q, ':', x), n: y * 10 ** rest, hint: say('sk.num.zeros.strike.hint') }
          : null,
      tokens: sum(a, ':', b),
      answer: a / b,
      hint: q
        ? say('sk.num.zeros.divide.hint', { a: fmt(a / 10 ** q), b: x })
        : p === 1
          ? say('sk.num.zeros.one.divide.hint.single', { a: little, b: x })
          : say('sk.num.zeros.one.divide.hint', { a: little, b: x, z: p }),
      zeros: rest,
      slips: q ? [slip(y * 10 ** p, 'sk.num.zeros.slip.strike')] : [],
    });
  },
};

interface SmallSum {
  /** The two numbers of the sum, for the chart. */
  rows: [number, number];
  first: string[];
  little: number;
  firstHint: Say;
  middle: { tokens: string[]; n: number; hint: Say } | null;
  tokens: string[];
  answer: number;
  hint: Say;
  /** Zeros that go back behind the small sum. */
  zeros: number;
  slips: Slip[];
}

function smallSum(support: Support, o: SmallSum): Exercise {
  const slips = [
    ...o.slips,
    ...(o.zeros ? [slip(o.little, 'sk.num.zeros.slip.back')] : []),
    ...zeroSlips(o.answer),
  ];
  if (support === 'bare') {
    const sums = [small(o.first, o.little)];
    if (o.middle && o.middle.n !== o.little) sums.push(small(o.middle.tokens, o.middle.n));
    // the small sum may already be the answer (810 : 90); otherwise the zeros go back
    const sofar = sums.at(-1)?.expected ?? o.little;
    if (o.answer !== sofar) sums.push(small([sofar, '×', o.answer / sofar], o.answer));
    return {
      story: null,
      model: null,
      steps: [asked(o.tokens, o.answer, { hint: o.hint, small: sums, slips })],
    };
  }
  const top = digitsOf(Math.max(o.answer, ...o.rows)).length - 1;
  const steps = [
    asked(o.first, o.little, {
      ask: say('sk.num.zeros.first'),
      hint: o.firstHint,
      slips: zeroSlips(o.little),
    }),
  ];
  if (o.middle)
    steps.push(asked(o.middle.tokens, o.middle.n, { hint: o.middle.hint, slips: zeroSlips(o.middle.n) }));
  steps.push(asked(o.tokens, o.answer, { hint: o.hint, slips, slot: 'n' }));
  return {
    story: null,
    model: chart(top, [givenRow(o.rows[0], top), givenRow(o.rows[1], top), emptyRow(top, 'n')]),
    steps,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Estimating

/** A number close to a round one: never exactly round, never near the middle. */
const near = (roundNumber: number, unit: number, fine: number, rng: Rng): number => {
  const far = Math.max(1, Math.floor((unit * 0.3) / fine));
  return roundNumber + (rng.chance(0.5) ? 1 : -1) * rng.int(1, far) * fine;
};

const estimate: Skill = {
  id: 'num.estimate',
  domain: 'numbers',
  levels: 3,
  // level 1 rounds on the number line; from there on the sum is written out: the round numbers under it
  pictured: () => true,
  stepMs: (level) => [10000, 12000, 14000][level - 1] ?? 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 1) return roundThenAdd(support, 1000, 9, rng, true);
    if (level === 2) {
      if (rng.chance(0.4)) return prices(support, rng);
      const [ta, ub] = rng.pick([
        [10, 10],
        [10, 100],
        [1, 100],
      ] as const);
      const ra = ta * rng.int(2, 9);
      const rb = ub * rng.int(2, 9);
      const a = ta === 1 ? ra : near(ra, ta, 1, rng);
      return timesAbout(support, a, ra, ta, near(rb, ub, 1, rng), rb, ub);
    }
    const kind = rng.pick(['add', 'times', 'divide'] as const);
    if (kind === 'add') return roundThenAdd(support, rng.pick([10000, 100000]), 9, rng, false);
    if (kind === 'times') {
      const ub = rng.pick([100, 1000]);
      const ra = 10 * rng.int(2, 9);
      const rb = ub * rng.int(2, 9);
      return timesAbout(support, near(ra, 10, 1, rng), ra, 10, near(rb, ub, ub / 100, rng), rb, ub);
    }
    // 7198 : 82 is about 7200 : 80
    const rb = 10 * rng.int(3, 9);
    const q = 10 * rng.int(2, 9);
    const ra = rb * q;
    const a = near(ra, 100, 1, rng);
    const b = near(rb, 10, 1, rng);
    return about(support, [fmt(a), ':', fmt(b)], q, {
      a: [a, ra, 100],
      b: [b, rb, 10],
      last: [ra, ':', rb],
      slips: zeroSlips(q),
    });
  },
};

interface About {
  /** Number, what it is rounded to, and the unit (0: it stays as it is). */
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  last: (string | number)[];
  slips: Slip[];
}

/** A number of a sum made round: the step that asks for it, with the two usual mistakes. */
function roundStep(n: number, r: number, unit: number, slot: string): ExStep {
  const names = { unit: unitName(unit) };
  return asked([fmt(n), '≈', '?'], r, {
    ask: say('sk.num.round.ask', { n: fmt(n), ...names }),
    hint: say('sk.num.estimate.round.hint', names),
    slips: [
      slip(n > r ? r + unit : r - unit, 'sk.num.round.slip.way', { n: fmt(n), ...names }),
      slip(r / unit, 'sk.num.round.slip.zeros'),
    ],
    slot,
  });
}

/**
 * Round both numbers first, then the easy sum. Bare: one box. With its picture the sum is written out: the
 * round numbers stand under the numbers they come from, and the easy sum under those.
 */
function about(support: Support, tokens: string[], answer: number, o: About): Exercise {
  const [a, ra, ua] = o.a;
  const [b, rb, ub] = o.b;
  if (support === 'see') {
    const parts: TreePart[] = [];
    const steps: ExStep[] = [];
    if (ua) {
      parts.push({ from: 0, to: 0, slot: 'ra' });
      steps.push(roundStep(a, ra, ua, 'ra'));
    }
    if (ub) {
      parts.push({ from: 2, to: 2, slot: 'rb' });
      steps.push(roundStep(b, rb, ub, 'rb'));
    }
    parts.push({ from: 0, to: 2, slot: 'a' });
    steps.push(
      asked(sum(...o.last), answer, {
        ask: say('sk.num.estimate.easy'),
        hint: say('sk.num.estimate.easy.hint'),
        slips: o.slips,
        slot: 'a',
      }),
    );
    return { story: null, model: tree(tokens, parts), steps };
  }
  const rounded: SmallStep[] = [];
  if (ua) rounded.push(small([a, '≈', '?'], ra));
  if (ub) rounded.push(small([b, '≈', '?'], rb));
  const ask =
    ua && ub
      ? ua === ub
        ? say('sk.num.estimate.same', { unit: unitName(ua) })
        : say('sk.num.estimate.two', { a: fmt(a), ua: unitName(ua), b: fmt(b), ub: unitName(ub) })
      : say('sk.num.estimate.one', { b: fmt(b), ub: unitName(ub) });
  return {
    story: null,
    model: null,
    steps: [
      asked([...tokens, '≈', '?'], answer, {
        ask,
        hint: say('sk.num.estimate.hint'),
        small: [...rounded, small(o.last, answer)],
        slips: o.slips,
      }),
    ],
  };
}

function timesAbout(
  support: Support,
  a: number,
  ra: number,
  ua: number,
  b: number,
  rb: number,
  ub: number,
): Exercise {
  const answer = ra * rb;
  const down = Math.floor(a / ua) * ua * Math.floor(b / ub) * ub;
  return about(support, [fmt(a), '×', fmt(b)], answer, {
    a: [a, ra, ua === 1 ? 0 : ua],
    b: [b, rb, ub],
    last: [ra, '×', rb],
    slips: [
      slip(a * b, 'sk.num.estimate.slip.exact'),
      ...zeroSlips(answer),
      slip(down, 'sk.num.estimate.slip.down'),
    ],
  });
}

/** 4 × € 2,95 is about 4 × € 3; 4 × € 489 is about 4 × € 500. */
function prices(support: Support, rng: Rng): Exercise {
  const n = rng.int(3, 9);
  const large = rng.chance(0.4);
  const rounded = large ? 100 * rng.int(2, 9) : rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20]);
  const cents = large
    ? 100 * (rounded - rng.int(2, 25))
    : 100 * rounded + rng.pick([-20, -15, -10, -5, -2, -1, 5, 10, 15]);
  const one = dec(cents, 2);
  const text = large ? fmt(one) : euro(one);
  const answer = n * rounded;
  const exact = slip(dec(cents * n, 2), 'sk.num.estimate.slip.exact');
  if (support === 'see') {
    const unit = large ? 100 : 1;
    return {
      story: null,
      model: tree(
        [fmt(n), '×', '€', text],
        [
          { from: 2, to: 3, slot: 'r', unit: '€' },
          { from: 0, to: 3, slot: 'a', unit: '€' },
        ],
      ),
      steps: [
        asked(['€', text, '≈', '€', '?'], rounded, {
          ask: say(large ? 'sk.num.estimate.see.hundreds' : 'sk.num.estimate.see.euros', { price: text }),
          hint: say(large ? 'sk.num.estimate.see.hundreds.hint' : 'sk.num.estimate.see.euros.hint'),
          slips: [
            slip(one > rounded ? rounded + unit : rounded - unit, 'sk.num.round.slip.way', { n: text }),
            ...(large ? [slip(rounded / 100, 'sk.num.round.slip.zeros')] : []),
          ],
          slot: 'r',
        }),
        asked([fmt(n), '×', '€', fmt(rounded), '=', '€', '?'], answer, {
          ask: say('sk.num.estimate.easy'),
          hint: say('sk.num.estimate.easy.hint'),
          slips: [
            exact,
            slip(rounded, 'sk.num.estimate.slip.one', { n }),
            ...(large ? zeroSlips(answer) : []),
          ],
          slot: 'a',
        }),
      ],
    };
  }
  return {
    story: null,
    model: null,
    steps: [
      asked([fmt(n), '×', '€', text, '≈', '€', '?'], answer, {
        places: 2,
        ask: say(large ? 'sk.num.estimate.price.hundreds' : 'sk.num.estimate.price', { price: text }),
        hint: say('sk.num.estimate.hint'),
        small: [small(['€', text, '≈', '€', '?'], rounded), small([n, '×', '€', rounded], answer)],
        slips: [
          exact,
          slip(rounded, 'sk.num.estimate.slip.one', { n }),
          ...(large ? zeroSlips(answer) : [slip(n * Math.floor(one), 'sk.num.estimate.slip.down')]),
        ],
      }),
    ],
  };
}

/**
 * Adding and taking away with round numbers: 3180 + 4199 is about 3000 + 4000. With its picture the numbers
 * are rounded on a number line (`onLine`), or, where they are too large to tell apart on one, under the sum.
 */
function roundThenAdd(support: Support, unit: number, max: number, rng: Rng, onLine: boolean): Exercise {
  const plus = rng.chance(0.55);
  // two different round numbers, and an answer within the row
  const x = rng.int(plus ? 1 : 4, plus ? 7 : max);
  const y = rng.pick([1, 2, 3, 4, 5, 6, 7, 8].filter((v) => v !== x && (plus ? x + v <= max : v <= x - 2)));
  const [ra, rb] = [x * unit, y * unit];
  const fine = unit === 1000 ? 1 : unit / 100;
  const a = near(ra, unit, fine, rng);
  const b = near(rb, unit, fine, rng);
  const sign = plus ? '+' : '−';
  const answer = plus ? ra + rb : ra - rb;
  const [fa, fb] = [Math.floor(a / unit) * unit, Math.floor(b / unit) * unit];
  const slips = [
    slip(plus ? a + b : a - b, 'sk.num.estimate.slip.exact'),
    slip(plus ? fa + fb : fa - fb, 'sk.num.estimate.slip.down'),
    slip(plus ? ra - rb : ra + rb, plus ? 'sk.num.estimate.slip.plus' : 'sk.num.estimate.slip.minus'),
    ...zeroSlips(answer),
  ];
  if (support === 'bare' || !onLine)
    return about(support, [fmt(a), sign, fmt(b)], answer, {
      a: [a, ra, unit],
      b: [b, rb, unit],
      last: [ra, sign, rb],
      slips,
    });
  const names = { unit: unitName(unit) };
  const nearest = (n: number, r: number, slot: string): ExStep =>
    asked([fmt(n), '≈', '?'], r, {
      ask: say('sk.num.round.ask', { n: fmt(n), ...names }),
      hint: say('sk.num.estimate.nearest', names),
      slips: [
        slip(n > r ? r + unit : r - unit, 'sk.num.round.slip.way', { n: fmt(n), ...names }),
        slip(r / unit, 'sk.num.round.slip.zeros'),
      ],
      slot,
    });
  return {
    story: say('sk.num.estimate.see', { a: fmt(a), sign, b: fmt(b) }),
    model: line(0, unit * 10, {
      major: unit,
      minor: unit / 10,
      marks: [mark(a, null, fmt(a)), mark(b, null, fmt(b)), mark(ra, 'a'), mark(rb, 'b')],
    }),
    steps: [
      nearest(a, ra, 'a'),
      nearest(b, rb, 'b'),
      asked(sum(ra, sign, rb), answer, {
        ask: say('sk.num.estimate.easy'),
        hint: say('sk.num.zeros.addsub.hint', { a: x, b: y, sign }),
        slips,
      }),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------
// The order of operations

interface Order {
  tokens: (string | number)[];
  small: SmallStep[];
  /** The part of the sum each small sum works out, as its first and last token. */
  spans: [number, number][];
  /** What comes out when the player just goes from left to right, or skips the brackets. */
  slips: Slip[];
  hint: string;
}

const LEFT = 'sk.num.order.slip.left';
const BRACKETS = 'sk.num.order.slip.brackets';

function orderOf(level: number, rng: Rng): Order {
  const a = rng.int(2, 9);
  const b = rng.int(2, 9);
  const c = rng.int(2, 9);
  const more = rng.int(1, 30);
  if (level === 1) {
    const p = b * c;
    const big = p + more;
    switch (rng.int(0, 3)) {
      case 0:
        return {
          tokens: [more, '+', b, '×', c],
          small: [small([b, '×', c], p), small([more, '+', p], more + p)],
          spans: [
            [2, 4],
            [0, 4],
          ],
          slips: [slip((more + b) * c, LEFT)],
          hint: 'sk.num.order.hint.times',
        };
      case 1:
        return {
          tokens: [big, '−', b, '×', c],
          small: [small([b, '×', c], p), small([big, '−', p], more)],
          spans: [
            [2, 4],
            [0, 4],
          ],
          slips: [slip((big - b) * c, LEFT)],
          hint: 'sk.num.order.hint.times.minus',
        };
      case 2: {
        const d = rng.int(2, 9);
        return {
          tokens: [a, '×', b, '+', c, '×', d],
          small: [
            small([a, '×', b], a * b),
            small([c, '×', d], c * d),
            small([a * b, '+', c * d], a * b + c * d),
          ],
          spans: [
            [0, 2],
            [4, 6],
            [0, 6],
          ],
          slips: [slip((a * b + c) * d, LEFT)],
          hint: 'sk.num.order.hint.times',
        };
      }
      default:
        return {
          tokens: [a, '+', b, '×', c, '+', more],
          small: [small([b, '×', c], p), small([a, '+', p, '+', more], a + p + more)],
          spans: [
            [2, 4],
            [0, 6],
          ],
          slips: [slip((a + b) * c + more, LEFT)],
          hint: 'sk.num.order.hint.times',
        };
    }
  }
  if (level === 2) {
    const s = b + c;
    switch (rng.int(0, 3)) {
      case 0: {
        const big = s + rng.int(3, 40);
        return {
          tokens: [big, '−', '(', b, '+', c, ')'],
          small: [small([b, '+', c], s), small([big, '−', s], big - s)],
          spans: [
            [2, 6],
            [0, 6],
          ],
          slips: [slip(big - b + c, BRACKETS)],
          hint: 'sk.num.order.hint.brackets',
        };
      }
      case 1:
        return {
          tokens: ['(', b, '+', c, ')', '×', a],
          small: [small([b, '+', c], s), small([s, '×', a], s * a)],
          spans: [
            [0, 4],
            [0, 6],
          ],
          slips: [slip(b + c * a, BRACKETS)],
          hint: 'sk.num.order.hint.brackets',
        };
      case 2:
        return {
          tokens: [a, '×', '(', s, '−', b, ')'],
          small: [small([s, '−', b], c), small([a, '×', c], a * c)],
          spans: [
            [2, 6],
            [0, 6],
          ],
          slips: [slip(a * s - b, BRACKETS)],
          hint: 'sk.num.order.hint.brackets',
        };
      default: {
        const big = a * s + more;
        return {
          tokens: [big, '−', a, '×', '(', b, '+', c, ')'],
          small: [small([b, '+', c], s), small([a, '×', s], a * s), small([big, '−', a * s], more)],
          spans: [
            [4, 8],
            [2, 8],
            [0, 8],
          ],
          slips: [slip(big - a * b + c, BRACKETS), slip((big - a) * s, LEFT)],
          hint: 'sk.num.order.hint.all',
        };
      }
    }
  }
  const p = b * c;
  switch (rng.int(0, 4)) {
    case 0:
      // 4 + 24 : 4
      return {
        tokens: [a, '+', p, ':', b],
        small: [small([p, ':', b], c), small([a, '+', c], a + c)],
        spans: [
          [2, 4],
          [0, 4],
        ],
        slips: [slip((a + p) / b, LEFT)],
        hint: 'sk.num.order.hint.divide.plus',
      };
    case 1: {
      // (4 + 24) : 4
      const first = rng.int(1, p - 1);
      return {
        tokens: ['(', first, '+', p - first, ')', ':', b],
        small: [small([first, '+', p - first], p), small([p, ':', b], c)],
        spans: [
          [0, 4],
          [0, 6],
        ],
        slips: [slip(first + (p - first) / b, BRACKETS)],
        hint: 'sk.num.order.hint.brackets',
      };
    }
    case 2: {
      // 2 × 6 + 21 : 3
      const d = rng.int(2, 9);
      return {
        tokens: [a, '×', d, '+', p, ':', b],
        small: [small([a, '×', d], a * d), small([p, ':', b], c), small([a * d, '+', c], a * d + c)],
        spans: [
          [0, 2],
          [4, 6],
          [0, 6],
        ],
        slips: [slip((a * d + p) / b, LEFT)],
        hint: 'sk.num.order.hint.divide',
      };
    }
    case 3: {
      const big = c + more;
      return {
        tokens: [big, '−', p, ':', b],
        small: [small([p, ':', b], c), small([big, '−', c], more)],
        spans: [
          [2, 4],
          [0, 4],
        ],
        slips: [slip((big - p) / b, LEFT)],
        hint: 'sk.num.order.hint.divide.minus',
      };
    }
    default: {
      // 56 − 32 : (4 − 2)
      const less = rng.int(1, 9);
      const big = c + more;
      return {
        tokens: [big, '−', p, ':', '(', b + less, '−', less, ')'],
        small: [small([b + less, '−', less], b), small([p, ':', b], c), small([big, '−', c], more)],
        spans: [
          [4, 8],
          [2, 8],
          [0, 8],
        ],
        slips: [slip((big - p) / b, LEFT), slip(big - p / (b + less) - less, BRACKETS)],
        hint: 'sk.num.order.hint.all',
      };
    }
  }
}

/** A small sum of two numbers, read with another sign: what comes out when the sign is not looked at. */
function otherSign(sm: SmallStep): Slip[] {
  if (sm.tokens.length !== 3) return [];
  const [x, sign, y] = [readNumber(sm.tokens[0]), sm.tokens[1], readNumber(sm.tokens[2])];
  const others = sign === '×' ? [x + y] : sign === ':' ? [x - y, x * y] : sign === '+' ? [x * y] : [x + y];
  return others.map((n) => slip(n, 'sk.num.order.see.slip.sign'));
}

/** A whole number as the workbooks write it, read back. */
const readNumber = (token: string | undefined): number => Number((token ?? '').replaceAll('.', ''));

const order: Skill = {
  id: 'num.order',
  domain: 'numbers',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => [10000, 11000, 13000][level - 1] ?? 11000,
  make(level: number, support: Support, rng: Rng): Exercise {
    // a sum whose first step already gives the answer (6 − 24 : 8) shows nothing about the order
    let o = orderOf(level, rng);
    while (o.small[0]?.expected === o.small.at(-1)?.expected) o = orderOf(level, rng);
    const answer = o.small.at(-1)?.expected ?? 0;
    const whole = [...o.slips, slip(o.small[0]?.expected ?? 0, 'sk.num.order.slip.first')];
    if (support === 'see') {
      // the sum written out: every part that goes first becomes one number on the line under it
      const steps = o.small.map((sm, i) => {
        const lastOne = i === o.small.length - 1;
        return asked(sm.tokens, sm.expected, {
          ask: say(i === 0 ? o.hint : lastOne ? 'sk.num.order.see.last' : 'sk.num.order.see.next'),
          hint: say(lastOne ? 'sk.num.order.see.last.hint' : 'sk.num.order.see.hint'),
          slips: lastOne ? whole : [slip(answer, 'sk.num.order.see.slip.whole'), ...otherSign(sm)],
          slot: `s${i}`,
        });
      });
      // every step can name a mistake: a sum where one cannot is drawn again
      if (steps.every((st) => st.slips.length > 0))
        return {
          story: null,
          model: tree(
            sum(...o.tokens),
            o.spans.map(([from, to], i) => ({ from, to, slot: `s${i}` })),
          ),
          steps,
        };
      return order.make(level, support, rng);
    }
    return {
      story: null,
      model: null,
      steps: [
        asked(sum(...o.tokens), answer, {
          ask: say('sk.num.order.ask'),
          hint: say(o.hint),
          small: o.small,
          slips: whole,
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Divisibility

const digitSum = (n: number): number => digitsOf(n).reduce((a, d) => a + d, 0);

/** The short way to the rest: the last digit, the last two digits, or all digits added up. */
function shortCut(n: number, d: number): SmallStep[] {
  const rest = (x: number): SmallStep => small([x, ':', d, word('word.rest'), '?'], x % d);
  if (d === 3 || d === 9) {
    const digits = digitsOf(n).filter((x) => x > 0);
    const added = digits.flatMap((x, i) => (i ? ['+', x] : [x]));
    return digits.length > 1 ? [small(added, digitSum(n)), rest(digitSum(n))] : [rest(digitSum(n))];
  }
  return [rest(n % (d === 4 ? 100 : 10))];
}

/**
 * The number in cards: the cards that decide are coloured, and under them stands what they come to, shared
 * by d. For 3 and 9 the player adds the digits up first (when there is more than one to add).
 */
function cards(n: number, d: number): { model: DigitsModel; add: ExStep | null } {
  const digits = digitsOf(n);
  const plus = d === 3 || d === 9;
  const adding = plus && digits.filter((x) => x > 0).length > 1;
  const first = plus ? digitSum(n) : n % (d === 4 ? 100 : 10);
  const model: DigitsModel = {
    type: 'digits',
    n,
    last: plus ? digits.length : d === 4 ? 2 : 1,
    plus,
    first: adding ? { n: null, slot: 'sum' } : { n: first, slot: null },
    by: d,
    rest: 'rest',
  };
  if (!adding) return { model, add: null };
  const add = asked(
    digits.flatMap((x, i) => (i ? ['+', fmt(x)] : [fmt(x)])),
    first,
    {
      ask: say('sk.num.divis.see.add', { d }),
      hint: say(`sk.num.divis.hint.${d}`),
      slips: [slip(n, 'sk.num.divis.see.slip.itself'), slip(first % d, 'sk.num.divis.see.slip.early', { d })],
      slot: 'sum',
    },
  );
  return { model, add };
}

const divis: Skill = {
  id: 'num.divis',
  domain: 'numbers',
  levels: 2,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 9000 : 14000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const d = rng.pick(level === 1 ? [2, 5, 5, 10] : [3, 4, 9]);
    const kind = rng.pick(['rest', 'below', 'above'] as const);
    const size = level === 1 ? rng.pick([100, 1000, 10000]) : rng.pick([100, 1000]);
    let n = rng.int(level === 1 ? 41 : 25, size - 1);
    if (n < size / 10) n += size / 10;
    // for the nearest number there has to be something left over
    if (kind !== 'rest' && n % d === 0) n += 1;
    const rest = n % d;
    const names = { n: fmt(n), d };
    const hint = say(`sk.num.divis.hint.${d}`);
    const see = support === 'see' ? cards(n, d) : null;
    /** The rest of n : d. With the picture it lands under the cards, and what was added up is not asked again. */
    const restStep = (ask: Say): ExStep =>
      asked([fmt(n), ':', fmt(d), word('word.rest'), '?'], rest, {
        ask,
        hint,
        small: see?.add ? shortCut(n, d).slice(-1) : shortCut(n, d),
        slips: [
          slip(Math.floor(n / d), 'sk.num.divis.slip.quotient'),
          // 55 : 10: every other mistake comes to 5 as well, but this one never does
          ...(rest ? [slip(0, 'sk.num.divis.slip.none', names)] : []),
          ...(rest ? [slip(d - rest, 'sk.num.divis.slip.short', { d })] : []),
          ...(d === 3 || d === 9 ? [slip(digitSum(n), 'sk.num.divis.slip.sum', { d })] : []),
          ...(d === 3 || d === 9
            ? [slip((n % 10) % d, 'sk.num.divis.slip.lastdigit', { d })]
            : // the last digit alone says nothing about the rest by 4
              [slip(n % 10, d === 4 ? 'sk.num.divis.slip.lasttwo' : 'sk.num.divis.slip.last', { d })]),
        ],
        slot: see ? 'rest' : null,
      });
    const first = see?.add ? [see.add] : [];
    if (kind === 'rest')
      return {
        story: null,
        model: see?.model ?? null,
        steps: [...first, restStep(say('sk.num.divis.rest', names))],
      };
    const below = n - rest;
    const above = below + d;
    const down = kind === 'below';
    const go = down ? small([n, '−', rest], below) : small([n, '+', d - rest], above);
    const missing = small([d, '−', rest], d - rest);
    const question = say(down ? 'sk.num.divis.below' : 'sk.num.divis.above', names);
    const way = down ? [go] : [missing, go];
    return {
      // with the picture the question is on the sheet from the start: the rest is only the way to it
      story: see ? question : null,
      model: see?.model ?? null,
      steps: [
        ...first,
        ...(see ? [restStep(say('sk.num.divis.see.first', names))] : []),
        asked(['?', ':', fmt(d), word('word.rest'), '0'], down ? below : above, {
          ask: see
            ? say(down ? 'sk.num.divis.see.below' : 'sk.num.divis.see.above', { ...names, rest })
            : question,
          hint: see ? say(down ? 'sk.num.divis.see.below.hint' : 'sk.num.divis.see.above.hint', { d }) : hint,
          small: see ? way : [...shortCut(n, d), ...way],
          slips: [
            slip(down ? above : below, down ? 'sk.num.divis.slip.over' : 'sk.num.divis.slip.under', names),
            slip(n, 'sk.num.divis.slip.itself', names),
            slip(down ? below - d : above + d, 'sk.num.divis.slip.nearer', names),
          ],
        }),
      ],
    };
  },
};

export const NUMBER_SKILLS: readonly Skill[] = [place, row, rounding, zeros, estimate, order, divis];
