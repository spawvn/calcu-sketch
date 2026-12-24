/**
 * Decimals (kommagetallen). They begin as money and measures, and the picture that carries them is the
 * place-value chart: tenths, hundredths and thousandths each have a column of their own. Every number here is
 * a whole number of cents (tenths, thousandths) until the moment it is written, so nothing is ever a float.
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { bar, note, ref, type StepOptions, say, slip, step, strip } from '../kit';
import { dec, euro, fmt, frac, gcd, mixed, placesOf, small, sum, word } from '../num';
import type { Exercise, ExStep, LineModel, Model, PlaceModel, Skill, Slip, WrittenModel } from '../types';

/** A step whose slips are all numbers the box can take. */
function put(tokens: string[], expected: number, o: StepOptions = {}): ExStep {
  const places = o.places ?? placesOf(expected);
  return step(tokens, expected, {
    ...o,
    places,
    slips: (o.slips ?? []).filter((s) => placesOf(s.typed) <= places),
  });
}

/** A whole number that does not end in a zero, so that its last place behind the comma counts. */
function noZero(rng: Rng, min: number, max: number): number {
  for (;;) {
    const n = rng.int(min, max);
    if (n % 10 !== 0) return n;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Pictures

/** The digits of `whole` (counted in its last place) under the columns of a chart; an unused column is empty. */
const digitsOf = (whole: number, places: number, columns: readonly number[]): (number | null)[] =>
  columns.map((c) => {
    const at = c + places;
    if (at < 0 || (c > 0 && whole < 10 ** at)) return null;
    return Math.floor(whole / 10 ** at) % 10;
  });

/** The columns a set of numbers needs: from the highest whole place down to the last place behind the comma. */
function columnsFor(numbers: readonly (readonly [whole: number, places: number])[]): number[] {
  let top = 0;
  let low = 0;
  for (const [whole, places] of numbers) {
    top = Math.max(top, String(whole).length - 1 - places);
    low = Math.max(low, places);
  }
  return Array.from({ length: top + low + 1 }, (_, i) => top - i);
}

/** A place-value chart with the given numbers, and under them an empty row for the typed one. */
const chart = (
  columns: number[],
  given: readonly (readonly [whole: number, places: number])[],
  slot: string | null,
  highlight: number | null = null,
): PlaceModel => ({
  type: 'place',
  columns,
  rows: [
    ...given.map(([whole, places]) => ({ digits: digitsOf(whole, places, columns), slot: null })),
    ...(slot ? [{ digits: columns.map(() => null), slot }] : []),
  ],
  highlight,
});

/** A mark on the line: with its number, or a slot to fill. */
const mark = (at: number, slot: string | null, label: string | null = null): LineModel['marks'][number] => ({
  at,
  slot,
  label,
  frac: null,
});

const line = (o: Partial<LineModel> & Pick<LineModel, 'from' | 'to' | 'minor' | 'major'>): LineModel => ({
  type: 'line',
  places: placesOf(o.minor),
  numbers: 'ends',
  marks: [],
  jumps: [],
  ...o,
});

// ---------------------------------------------------------------------------------------------------------
// What the digits are worth

/** Money: euros and cents, taken apart and put together. The trap is the empty tenth: 5 cents is 0,05. */
function readMoney(see: boolean, rng: Rng): Exercise {
  // from two on: "1 euros" and "1 ten-cent coins" are no language
  const euros = rng.int(2, 20);
  const cents = rng.chance(0.4) ? rng.int(2, 9) : noZero(rng, 11, 99);
  const whole = euros * 100 + cents;
  const amount = fmt(dec(whole, 2), 2);
  const columns = columnsFor([[whole, 2]]);
  if (rng.chance(0.5)) {
    const thing = ref(thingFor(whole, rng).key);
    const centStep = put(
      see
        ? sum('?', word('word.cent'))
        : sum('€', amount, '=', euros, word('word.euro'), '+', '?', word('word.cent')),
      cents,
      {
        ask: say(see ? 'sk.dec.read.cents' : 'sk.dec.read.cents.only'),
        hint: say('sk.dec.read.cents.hint'),
        slips: [slip(cents * 10, 'sk.dec.read.cents.slip')],
      },
    );
    return {
      story: say('sk.dec.read.price', { thing, amount }),
      model: see ? chart(columns, [[whole, 2]], null) : null,
      steps: see
        ? [
            put(sum('?', word('word.euro')), euros, {
              ask: say('sk.dec.read.euros'),
              hint: say('sk.dec.read.euros.hint'),
              slips: [slip(cents, 'sk.dec.read.euros.slip')],
            }),
            centStep,
          ]
        : [centStep],
    };
  }
  return {
    story: null,
    model: see ? chart(columns, [], 'n') : null,
    steps: [
      put(sum(euros, word('word.euro'), '+', cents, word('word.cent'), '=', '€', '?'), dec(whole, 2), {
        places: 2,
        ask: say('sk.dec.read.amount'),
        hint: say('sk.dec.read.amount.hint'),
        slips: cents < 10 ? [slip(dec(euros * 10 + cents, 1), 'sk.dec.read.amount.slip', { cents })] : [],
        slot: see ? 'n' : null,
      }),
    ],
  };
}

const PLACE_WORDS = ['', 'word.tenths', 'word.hundredths', 'word.thousandths'] as const;

const read: Skill = {
  id: 'dec.read',
  domain: 'decimals',
  levels: 3,
  pictured: () => true,
  stepMs: () => 9000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level === 1) return readMoney(see, rng);
    const places = level === 2 ? 2 : 3;
    const columns = columnsFor([[0, places]]);
    const slot = see ? 'n' : null;
    const kind = rng.pick(['worth', 'build', 'count'] as const);

    if (kind === 'worth') {
      // what is the 4 worth in 3,47? Every digit is another one, so there is one 4
      const digits = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, places + 1);
      const whole = Number(digits.join(''));
      const at = rng.int(1, places);
      const digit = digits[at] as number;
      return {
        story: say('sk.dec.read.look', { n: fmt(dec(whole, places)) }),
        model: see ? chart(columns, [[whole, places]], 'n', -at) : null,
        steps: [
          put(sum('?'), dec(digit, at), {
            places: 3,
            ask: say('sk.dec.read.worth', { digit }),
            hint: say(`sk.dec.read.worth.hint.${at}`, { digit }),
            slips: [
              slip(digit, 'sk.dec.read.worth.whole', { digit }),
              ...[1, 2, 3]
                .filter((p) => p !== at)
                .map((p) => slip(dec(digit, p), 'sk.dec.read.worth.place', { digit })),
            ],
            slot,
          }),
        ],
      };
    }

    if (kind === 'build') {
      // 3 + 0,2 + 0,05: now and then a place is left empty (5 + 0,08)
      const parts = [
        rng.int(1, 9),
        ...Array.from({ length: places }, (_, i) => (i < places - 1 && rng.chance(0.35) ? 0 : rng.int(1, 9))),
      ];
      const whole = Number(parts.join(''));
      const terms = parts.map((d, i) => dec(d, i)).filter((n) => n > 0);
      const squeezed = parts.filter((d, i) => i === 0 || d > 0);
      const together = parts.slice(1).reduce((a, b) => a + b, 0);
      return {
        story: null,
        model: see ? chart(columns, [], 'n') : null,
        steps: [
          put(sum(...terms.flatMap((n, i) => (i ? ['+', n] : [n])), '=', '?'), dec(whole, places), {
            places: 3,
            ask: say('sk.dec.read.build'),
            hint: say('sk.dec.read.build.hint'),
            slips: [
              slip(dec(Number(squeezed.join('')), squeezed.length - 1), 'sk.dec.read.build.gap'),
              slip(dec((parts[0] as number) * 10 + together, 1), 'sk.dec.read.build.sum'),
            ],
            slot,
          }),
        ],
      };
    }

    // 168 thousandths = 0,168
    const p = level === 2 && rng.chance(0.3) ? 1 : places;
    const n = p === 1 ? rng.int(2, 9) : noZero(rng, 2, rng.pick(p === 2 ? [9, 99] : [9, 99, 999]));
    return {
      story: null,
      model: see ? chart(columns, [], 'n') : null,
      steps: [
        put(sum(n, word(PLACE_WORDS[p] as string), '=', '?'), dec(n, p), {
          places: 3,
          ask: say('sk.dec.read.count'),
          hint: say(`sk.dec.read.count.hint.${p}`),
          slips: [p - 1, p + 1, p - 2]
            .filter((q) => q >= 0 && q <= 3)
            .map((q) => slip(dec(n, q), `sk.dec.read.count.slip.${p}`)),
          slot,
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// The number line. Reading the line is the question, so the picture stays.

const onLine: Skill = {
  id: 'dec.line',
  domain: 'decimals',
  levels: 3,
  pictured: () => false,
  stepMs: () => 9000,
  make(level: number, _support: Support, rng: Rng): Exercise {
    const kind =
      level === 3
        ? rng.pick(['half', 'half', 'read', 'next'] as const)
        : rng.pick(['read', 'read', 'next'] as const);

    if (kind === 'half') {
      // halfway between 1,5 and 1,6; between 4,32 and 4,33
      const p = rng.pick([1, 2]);
      const a = noZero(rng, p === 1 ? 2 : 11, p === 1 ? 99 : 999);
      const from = dec(a, p);
      const to = dec(a + 1, p);
      return {
        story: say('sk.dec.line.half', { a: fmt(from, p), b: fmt(to, p) }),
        model: line({
          from,
          to,
          minor: dec(1, p + 1),
          major: dec(1, p),
          places: p,
          marks: [mark(dec(a * 10 + 5, p + 1), 'm')],
        }),
        steps: [
          put([fmt(from, p), ';', '?', ';', fmt(to, p)], dec(a * 10 + 5, p + 1), {
            places: 3,
            ask: say('sk.dec.line.half.ask'),
            hint: say('sk.dec.line.half.hint', {
              a: fmt(from, p + 1),
              b: fmt(dec((a + 1) * 10, p + 1), p + 1),
            }),
            slips: [
              slip(from, 'sk.dec.line.half.end'),
              slip(to, 'sk.dec.line.half.end'),
              slip(dec(a * 100 + 5, p + 2), 'sk.dec.line.half.zero'),
            ],
            slot: 'm',
          }),
        ],
      };
    }

    // one small step is a tenth, a hundredth or a thousandth
    const p = level;
    const tens = rng.int(level === 1 ? 0 : 1, level === 1 ? 20 : level === 2 ? 199 : 999);
    const one = dec(1, p);
    if (kind === 'read') {
      const k = rng.int(1, 9);
      return {
        story: say('sk.dec.line.read'),
        model: line({
          from: dec(tens, p - 1),
          to: dec(tens + 1, p - 1),
          minor: one,
          major: dec(5, p),
          places: p - 1,
          marks: [mark(dec(tens * 10 + k, p), 'm')],
        }),
        steps: [
          put(['?'], dec(tens * 10 + k, p), {
            places: Math.min(3, p + 1),
            ask: say('sk.dec.line.read.ask'),
            hint: say('sk.dec.line.read.hint', { one: fmt(one) }),
            slips: [
              slip(dec(tens * 100 + k, p + 1), 'sk.dec.line.read.small', { one: fmt(one) }),
              slip(dec(tens + k, p - 1), 'sk.dec.line.read.big', { one: fmt(one) }),
            ],
            slot: 'm',
          }),
        ],
      };
    }

    // counting on: 2,8 ; 2,9 ; ?  Mostly past the next ten, where 2,10 lies in wait
    const a = tens * 10 + (rng.chance(0.6) ? 8 : rng.int(1, 7));
    const answer = dec(a + 2, p);
    const jump = `+ ${fmt(one)}`;
    return {
      story: say('sk.dec.line.next', { one: fmt(one) }),
      model: line({
        from: dec(tens, p - 1),
        to: dec(tens + 2, p - 1),
        minor: one,
        major: dec(1, p - 1),
        places: p - 1,
        marks: [
          mark(dec(a, p), null, fmt(dec(a, p), p)),
          mark(dec(a + 1, p), null, fmt(dec(a + 1, p), p)),
          mark(answer, 'm'),
        ],
        jumps: [
          { from: dec(a, p), to: dec(a + 1, p), label: jump, slot: null },
          { from: dec(a + 1, p), to: answer, label: jump, slot: null },
        ],
      }),
      steps: [
        put([fmt(dec(a, p), p), ';', fmt(dec(a + 1, p), p), ';', '?'], answer, {
          places: Math.min(3, p + 1),
          ask: say('sk.dec.line.next.ask'),
          hint: say('sk.dec.line.next.hint', { one: fmt(one) }),
          small: [small([dec(a + 1, p), '+', one], answer)],
          slips: [
            // 2,9 and then "2,10", which is 2,1
            ...(a % 10 === 8 ? [slip(dec(tens * 10 + 1, p), 'sk.dec.line.next.ten')] : []),
            slip(dec(a + 11, p), 'sk.dec.line.next.far', { one: fmt(one) }),
          ],
          slot: 'm',
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Comparing: the largest, the smallest, the nearest to a whole number

type CompareKind = 'most' | 'least' | 'near';

interface Three {
  /** Counted in the last place of `places`. */
  values: number[];
  places: number;
  /** How the numbers are written: all with as many places, or each as short as it can be. */
  fixed: boolean;
  /** The whole number to be near to, for `near`. */
  goal: number;
}

function threeNumbers(level: number, kind: CompareKind, rng: Rng): Three {
  const places = level === 1 ? rng.pick([1, 2]) : level;
  const one = 10 ** places;
  const fixed = level === 1;
  const w = rng.int(kind === 'near' ? 2 : 0, 9);
  /** Something behind the comma; from level 2 on it may be a shorter one: 40 of the hundredths is 0,4. */
  const part = (): number => {
    if (fixed) return noZero(rng, 1, one - 1);
    const p = rng.int(1, places);
    return noZero(rng, 1, 10 ** p - 1) * 10 ** (places - p);
  };
  const length = (v: number): number => placesOf(dec(v, places));
  for (;;) {
    const values = [0, 0, 0].map(() =>
      kind === 'near' ? w * one + (rng.chance(0.5) ? 1 : -1) * Math.ceil(part() / 3) : w * one + part(),
    );
    if (new Set(values).size < 3) continue;
    if (fixed && values.some((v) => v % 10 === 0)) continue;
    if (kind === 'near' && new Set(values.map((v) => Math.abs(v - w * one))).size < 3) continue;
    // different lengths is what levels 2 and 3 are about, and at level 3 one of them has all three places
    if (!fixed && new Set(values.map(length)).size < 2) continue;
    if (level === 3 && !values.some((v) => length(v) === 3)) continue;
    return { values, places, fixed, goal: w };
  }
}

const compare: Skill = {
  id: 'dec.compare',
  domain: 'decimals',
  levels: 3,
  pictured: () => true,
  stepMs: () => 9000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const kind = rng.pick(['most', 'most', 'least', 'near'] as const);
    const { values, places, fixed, goal } = threeNumbers(level, kind, rng);
    const one = 10 ** places;
    const [a = 0, b = 0, c = 0] = values;
    const off = (v: number): number => Math.abs(v - goal * one);
    const answer =
      kind === 'most'
        ? Math.max(...values)
        : kind === 'least'
          ? Math.min(...values)
          : values.reduce((x, y) => (off(y) < off(x) ? y : x));
    const text = (v: number): string => fmt(dec(v, places), fixed ? places : undefined);
    const lengthOf = (v: number): number => (fixed ? places : placesOf(dec(v, places)));
    const slips: Slip[] = values
      .filter((v) => v !== answer)
      .map((v) => {
        const typed = dec(v, places);
        if (kind === 'near')
          return slip(typed, 'sk.dec.compare.near.slip', { off: fmt(dec(off(v), places)), goal });
        if (kind === 'most')
          return lengthOf(v) > lengthOf(answer)
            ? slip(typed, 'sk.dec.compare.most.long', { n: text(v) })
            : slip(typed, 'sk.dec.compare.most.slip', { n: text(v) });
        return lengthOf(v) < lengthOf(answer)
          ? slip(typed, 'sk.dec.compare.least.short', { n: text(v) })
          : slip(typed, 'sk.dec.compare.least.slip', { n: text(v) });
      });
    const given = values.map((v): [number, number] => {
      const p = lengthOf(v);
      return [Math.round(v / 10 ** (places - p)), p];
    });
    return {
      story: say(kind !== 'near' && rng.chance(0.4) ? 'sk.dec.compare.walks' : 'sk.dec.compare.numbers', {
        a: text(a),
        b: text(b),
        c: text(c),
      }),
      model: support === 'see' ? chart(columnsFor(given), given, null) : null,
      steps: [
        put(['?'], dec(answer, places), {
          places,
          ask: say(`sk.dec.compare.${kind}`, { goal }),
          hint: say(
            kind === 'near'
              ? 'sk.dec.compare.near.hint'
              : fixed
                ? 'sk.dec.compare.same.hint'
                : 'sk.dec.compare.zeros.hint',
            { goal },
          ),
          slips,
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Adding and taking away

interface Pair {
  /** Both counted in the last place of `places`. */
  a: number;
  b: number;
  places: number;
  op: '+' | '−';
}

const resultOf = ({ a, b, op }: Pair): number => (op === '+' ? a + b : a - b);

/** Taking the smaller digit from the larger one in every column, whichever is on top: 5,50 − 1,75 = 4,25. */
function flipped(a: number, b: number): number {
  let out = 0;
  for (let at = 1; at <= Math.max(a, b); at *= 10)
    out += Math.abs((Math.floor(a / at) % 10) - (Math.floor(b / at) % 10)) * at;
  return out;
}

/**
 * Taking away in the head, with the parts behind the comma the wrong way round: 7,1 − 2,4 = "5,3". From a
 * whole number that is the part put on instead of taken off: 9 − 4,9 = "5,9".
 */
function turned({ a, b, places }: Pair, money: boolean): Slip[] {
  const one = 10 ** places;
  const [pa, pb] = [a % one, b % one];
  if (pa >= pb) return [];
  const typed = a - pa - (b - pb) + (pb - pa);
  // the number the sum began with says nothing about turning round
  if (typed === a) return [];
  const part = money ? `€ ${euro(dec(pb, places))}` : fmt(dec(pb, places));
  return [
    pa === 0
      ? slip(dec(typed, places), 'sk.dec.addsub.added', { part })
      : slip(dec(typed, places), 'sk.dec.addsub.turned'),
  ];
}

/** The slips of a sum in the head, or of one that is written under each other. */
function pairSlips(pair: Pair, how: 'head' | 'money' | 'written'): Slip[] {
  const { a, b, places, op } = pair;
  const one = 10 ** places;
  if (op === '−') {
    if (how !== 'written') return turned(pair, how === 'money');
    const typed = flipped(a, b);
    return typed === a ? [] : [slip(dec(typed, places), 'sk.dec.addsub.flip')];
  }
  const parts = (a % one) + (b % one);
  if (parts < one) return [];
  const wholes = Math.floor(a / one) + Math.floor(b / one);
  return [
    // 2,8 + 4,3 = "6,11": the eleven tenths written behind the comma
    slip(dec(wholes * one * 10 + parts, places + 1), 'sk.dec.addsub.eleven'),
    slip(dec(a + b - one, places), 'sk.dec.addsub.carry'),
  ];
}

/** A sum in the head as jumps on the line: the wholes first, then what is behind the comma. */
function jumping(pair: Pair, money: boolean): { steps: ExStep[]; smalls: SmallStep[]; model: Model } {
  const { a, b, places, op } = pair;
  const one = 10 ** places;
  const sign = op === '+' ? 1 : -1;
  const wholes = Math.floor(b / one) * one;
  const parts = b % one;
  const middle = a + sign * wholes;
  const end = middle + sign * parts;
  const text = (v: number): string => (money ? euro(dec(v, places), true) : fmt(dec(v, places)));
  const euroSign = money ? ['€'] : [];
  const lo = Math.min(a, end);
  const hi = Math.max(a, end);
  const steps: ExStep[] = [];
  const smalls: SmallStep[] = [];
  const marks = [mark(dec(a, places), null, text(a))];
  const jumps: LineModel['jumps'] = [];
  const boxPlaces = 2;
  const leg = (from: number, by: number, to: number, slot: string, key: string, slips: Slip[]): void => {
    if (by === 0) return;
    steps.push(
      put([...euroSign, text(from), op, ...euroSign, text(by), '=', ...euroSign, '?'], dec(to, places), {
        places: boxPlaces,
        ask: say(key),
        hint: say(`${key}.hint`),
        slips,
        slot,
      }),
    );
    smalls.push(small([...euroSign, text(from), op, ...euroSign, text(by)], dec(to, places)));
    marks.push(mark(dec(to, places), slot));
    jumps.push({ from: dec(from, places), to: dec(to, places), label: `${op} ${text(by)}`, slot: null });
  };
  leg(a, wholes, middle, 'm', money ? 'sk.dec.addsub.euros' : 'sk.dec.addsub.wholes', []);
  leg(
    middle,
    parts,
    end,
    'e',
    money ? 'sk.dec.addsub.cents' : 'sk.dec.addsub.parts',
    pairSlips({ a: middle, b: parts, places, op }, money ? 'money' : 'head'),
  );
  return {
    steps,
    smalls,
    model: line({
      // the ends are whole numbers, and neither of them is a number the player types
      from: Math.max(0, Math.ceil(lo / one) - 1),
      to: Math.floor(hi / one) + 1,
      minor: money ? 0.5 : 0.1,
      major: 1,
      places: 0,
      marks,
      jumps,
    }),
  };
}

/** The sum under each other. The shorter number gets its zero, so that the commas and all places line up. */
const under = ({ a, b, places, op }: Pair): WrittenModel => ({
  type: 'written',
  form: 'cijfer',
  op: op === '+' ? '+' : '−',
  rows: [
    { n: dec(a, places), places },
    { n: dec(b, places), places },
  ],
  places,
  width: Math.max(
    ...[a, b, resultOf({ a, b, places, op })].map(
      (n) => fmt(dec(n, places), places).replace(/\D/g, '').length,
    ),
  ),
  // the answer is one number, typed whole
  digits: 0,
  swaps: [],
  lines: [],
  table: [],
  bites: [],
  rest: null,
});

interface Thing {
  key: string;
  from: number;
  to: number;
}

/** Things with a small price, in cents: from and up to. Every price from € 1,05 to € 21 has one, up to € 5,95 two. */
const SMALL_THINGS: readonly Thing[] = [
  { key: 'thing.aneraser', from: 45, to: 125 },
  { key: 'thing.anotebook', from: 125, to: 495 },
  { key: 'thing.apen', from: 85, to: 395 },
  { key: 'thing.abook', from: 595, to: 1495 },
  { key: 'thing.apuzzle', from: 495, to: 1295 },
  { key: 'thing.aball', from: 250, to: 995 },
  { key: 'thing.agame', from: 1295, to: 2100 },
];

/** Something that can cost this much, and is not the thing that was bought already. */
const thingFor = (cents: number, rng: Rng, not?: Thing): Thing =>
  rng.pick(SMALL_THINGS.filter((t) => t !== not && cents >= t.from && cents <= t.to));

const addSub: Skill = {
  id: 'dec.addsub',
  domain: 'decimals',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [9000, 11000, 16000, 18000][level - 1] ?? 16000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    const op = rng.pick(['+', '−'] as const);

    if (level === 1) {
      // 2,8 + 4,3 and 7,1 − 2,4: tenths, about ten at most
      const b = noZero(rng, 11, 49);
      const other = noZero(rng, 11, 79);
      const pair: Pair = { a: op === '+' ? other : other + b, b, places: 1, op };
      const { steps, smalls, model } = jumping(pair, false);
      if (see) return { story: say('sk.dec.addsub.jump'), model, steps };
      return {
        story: null,
        model: null,
        steps: [
          put(sum(dec(pair.a, 1), op, dec(b, 1), '=', '?'), dec(resultOf(pair), 1), {
            places: 2,
            hint: say('sk.dec.addsub.hint'),
            small: smalls,
            slips: pairSlips(pair, 'head'),
          }),
        ],
      };
    }

    if (level === 2) {
      // prices, in steps of five cents
      const cheap = (from: number, to: number): number => rng.int(from / 5, to / 5) * 5;
      // more than a euro and never a round one, so that there is a jump with the euros and one with the cents
      let b = cheap(105, 595);
      while (b % 100 === 0) b = cheap(105, 595);
      const base = cheap(85, 1495);
      const thing = thingFor(base, rng);
      const other = thingFor(b, rng, thing);
      const pair: Pair = { a: op === '+' ? base : base + b, b, places: 2, op };
      const a = dec(pair.a, 2);
      const { steps, smalls, model } = jumping(pair, true);
      const story =
        op === '+'
          ? say('sk.dec.addsub.buy', {
              thing: ref(thing.key),
              other: ref(other.key),
              a: euro(a),
              b: euro(dec(b, 2)),
            })
          : say('sk.dec.addsub.pay', { a: euro(a), b: euro(dec(b, 2)) });
      if (see) return { story, model, steps };
      return {
        story,
        model: null,
        steps: [
          put(['€', euro(a), op, '€', euro(dec(b, 2)), '=', '€', '?'], dec(resultOf(pair), 2), {
            places: 2,
            hint: say('sk.dec.addsub.money.hint'),
            small: smalls,
            slips: pairSlips(pair, 'money'),
          }),
        ],
      };
    }

    // written: as many places in both, then different lengths
    let pair: Pair;
    let shorter = 0;
    let shortPlaces = 0;
    if (level === 3) {
      const b = noZero(rng, 105, 2999);
      const rest = noZero(rng, 105, 4999);
      pair = { a: op === '+' ? rest : rest + b, b, places: 2, op };
    } else {
      const [long, short] = rng.pick([
        [2, 1],
        [2, 1],
        [3, 2],
        [3, 1],
      ] as const);
      const step10 = 10 ** (long - short);
      const top = 10 ** (long + 1);
      for (;;) {
        const x = noZero(rng, 10 ** (long - 1), top - 1);
        const y = noZero(rng, 10 ** (short - 1) + 1, 10 ** (short + 1) - 1) * step10;
        const [a, b] = rng.chance(0.5) ? [x, y] : [y, x];
        // 2,2 − 0,38 as well as 6,53 − 2,9: whichever is the larger goes first
        pair =
          op === '+'
            ? { a, b, places: long, op }
            : { a: Math.max(x, y), b: Math.min(x, y), places: long, op };
        if (x === y || resultOf(pair) < 10 ** (long - 1)) continue;
        shorter = y;
        shortPlaces = short;
        break;
      }
    }
    const { a, b, places } = pair;
    const unit = level === 3 ? rng.pick([[], ['m'], ['kg']] as const) : [];
    const answer = dec(resultOf(pair), places);
    // as many places in both (4,50 − 1,25), until the different lengths are the point
    const text = (v: number): string => fmt(dec(v, places), level === 3 ? places : undefined);
    const slips = pairSlips(pair, 'written');
    if (shorter) {
      // the numbers pushed to the right edge, so that 2,9 is counted as 0,29
      const pushed = shorter / 10 ** (places - shortPlaces);
      const wrong = shorter === b ? { ...pair, b: pushed } : { ...pair, a: pushed };
      if (resultOf(wrong) > 0) slips.unshift(slip(dec(resultOf(wrong), places), 'sk.dec.addsub.edge'));
    }
    return {
      story: null,
      model: see ? under(pair) : null,
      steps: [
        put(sum(text(a), ...unit, op, text(b), ...unit, '=', '?', ...unit), answer, {
          places,
          ask: say(level === 3 ? 'sk.dec.addsub.under' : 'sk.dec.addsub.zeros'),
          hint: say(level === 3 ? 'sk.dec.addsub.under.hint' : 'sk.dec.addsub.zeros.hint'),
          small:
            level === 3
              ? jumping(pair, false).smalls
              : [small([fmt(dec(a, places), places), op, fmt(dec(b, places), places)], answer)],
          slips,
          slot: see ? 'a' : null,
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Times and divided by 10, 100, 1000

const shift: Skill = {
  id: 'dec.shift',
  domain: 'decimals',
  levels: 3,
  pictured: () => true,
  stepMs: () => 9000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    const op = level === 1 ? '×' : level === 2 ? ':' : rng.pick(['×', ':'] as const);
    // how many places the digits move, and how many the number has behind the comma to begin with
    let zeros: number;
    let places: number;
    if (level < 3) {
      zeros = rng.int(1, 2);
      places = op === '×' ? rng.int(1, 2) : rng.int(0, 3 - zeros);
    } else {
      zeros = rng.pick([1, 2, 3, 3]);
      places = op === '×' ? (zeros === 3 ? rng.int(1, 3) : 3) : 3 - zeros;
    }
    const whole = noZero(rng, 2, rng.pick([99, 999]));
    const by = 10 ** zeros;
    const start = dec(whole, places);
    const later = op === '×' ? places - zeros : places + zeros;
    // the answer as a whole number of its last place, and how many places that is
    const result: [number, number] = later >= 0 ? [whole, later] : [whole * 10 ** -later, 0];
    const answer = dec(...result);
    const steps10 = Array.from({ length: zeros }, (_, i) => {
      const at = (n: number): number =>
        op === '×'
          ? places - n >= 0
            ? dec(whole, places - n)
            : whole * 10 ** (n - places)
          : dec(whole, places + n);
      return small([at(i), op, 10], at(i + 1));
    });
    const far =
      op === '×'
        ? places - zeros - 1 >= 0
          ? dec(whole, places - zeros - 1)
          : answer * 10
        : dec(whole, places + zeros + 1);
    const near =
      op === '×'
        ? places - zeros + 1 >= 0
          ? dec(whole, places - zeros + 1)
          : answer / 10
        : dec(whole, places + zeros - 1);
    return {
      story: null,
      model: see ? chart(columnsFor([[whole, places], result]), [[whole, places]], 'r') : null,
      steps: [
        put(sum(start, op, String(by), '=', '?'), answer, {
          places: 3,
          ask: see ? say(op === '×' ? 'sk.dec.shift.up' : 'sk.dec.shift.down', { zeros }) : null,
          hint: say(op === '×' ? 'sk.dec.shift.up.hint' : 'sk.dec.shift.down.hint', {
            zeros,
            by: String(by),
          }),
          // one place is the sum itself: nothing smaller to ask
          small: zeros > 1 ? steps10 : [],
          slips: [
            slip(start, op === '×' ? 'sk.dec.shift.up.same' : 'sk.dec.shift.down.same'),
            slip(near, 'sk.dec.shift.count', { zeros, by: String(by) }),
            slip(far, 'sk.dec.shift.count', { zeros, by: String(by) }),
            slip(
              op === '×' ? dec(whole, places + zeros) : dec(whole * by, places),
              op === '×' ? 'sk.dec.shift.up.wrong' : 'sk.dec.shift.down.wrong',
              { by: String(by) },
            ),
          ],
          slot: see ? 'r' : null,
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Times a decimal

/** A factor with one place that lies close to a whole number on neither edge: 2,9 or 8,1, never 2,5 or 3,0. */
const factor = (rng: Rng, min: number, max: number): number => {
  for (;;) {
    const n = rng.int(min, max);
    if (n % 5 !== 0) return n;
  }
};

/** Decimal × decimal: 29 × 81 = 2349 is given, the estimate says where the comma goes. */
function placeComma(see: boolean, rng: Rng): Exercise {
  const small2 = rng.chance(0.25);
  const a = small2 ? factor(rng, 61, 99) : factor(rng, 11, 99);
  const b = factor(rng, 11, 99);
  const pa = small2 ? 2 : 1;
  const product = a * b;
  const places = pa + 1;
  const answer = dec(product, places);
  const ra = Math.round(a / 10 ** pa);
  const rb = Math.round(b / 10);
  const [ta, tb] = [fmt(dec(a, pa)), fmt(dec(b, 1))];
  const whole = say('sk.dec.times.given', { a, b, product: fmt(product) });
  const estimate = small([ra, '×', rb], ra * rb);
  const comma = put([ta, '×', tb, '=', '?'], answer, {
    places: 3,
    ask: say('sk.dec.times.comma'),
    hint: say('sk.dec.times.comma.hint', { ra, rb }),
    // 2,9 × 8,1 is 29 tenths × 81 tenths: 2349 : 100
    small: see ? [] : [estimate, small([product, ':', String(10 ** places)], answer)],
    slips: [
      slip(product, 'sk.dec.times.comma.none'),
      slip(dec(product, places - 1), 'sk.dec.times.comma.slip', { about: ra * rb }),
      slip(dec(product, places + 1), 'sk.dec.times.comma.slip', { about: ra * rb }),
      slip(dec(product, places - 2), 'sk.dec.times.comma.slip', { about: ra * rb }),
    ],
    slot: see ? 'r' : null,
  });
  if (!see) return { story: whole, model: null, steps: [comma] };
  return {
    story: whole,
    model: chart(
      columnsFor([
        [product, 0],
        [product, places],
      ]),
      [[product, 0]],
      'r',
    ),
    steps: [
      put(sum(ra, '×', rb, '=', '?'), ra * rb, {
        ask: say('sk.dec.times.about', { a: ta, b: tb }),
        hint: say('sk.dec.times.about.hint', { a: ta, b: tb, ra, rb }),
      }),
      comma,
    ],
  };
}

const times: Skill = {
  id: 'dec.times',
  domain: 'decimals',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 14000 : 11000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level === 3) return placeComma(see, rng);
    const money = level === 1;
    const n = rng.int(2, 9);
    const places = money ? 2 : rng.pick([1, 1, 2]);
    const one = 10 ** places;
    const w = rng.int(1, money ? 6 : 12);
    const part = money
      ? rng.int(1, 19) * 5
      : places === 1
        ? rng.int(1, 9)
        : rng.pick([5, 15, 25, 35, 45, 75, 12, 24]);
    const unit = w * one + part;
    const euroSign = money ? ['€'] : [];
    const text = (v: number): string => (money ? euro(dec(v, places), true) : fmt(dec(v, places)));
    const answer = dec(n * unit, places);
    const sums: [string[], number][] = [
      [[String(n), '×', ...euroSign, String(w)], n * w],
      [[String(n), '×', ...euroSign, text(part)], dec(n * part, places)],
      [[...euroSign, String(n * w), '+', ...euroSign, text(n * part)], answer],
    ];
    const boxPlaces = money ? 2 : Math.min(3, places + 1);
    const lastSlips = [
      slip(n * w, 'sk.dec.times.wholes.slip'),
      // 3 × 4,5 = "12,15"
      ...(n * part >= one ? [slip(dec(n * w * one * 10 + n * part, places + 1), 'sk.dec.times.carry')] : []),
      slip(dec(n * w * one + part, places), 'sk.dec.times.once', { n }),
    ];
    const story = money
      ? say('sk.dec.times.price', { thing: ref(thingFor(unit, rng).key), n, price: euro(dec(unit, 2)) })
      : null;
    if (!see)
      return {
        story,
        model: null,
        steps: [
          put(
            [String(n), '×', ...euroSign, money ? euro(dec(unit, 2)) : text(unit), '=', ...euroSign, '?'],
            answer,
            {
              places: boxPlaces,
              hint: say(money ? 'sk.dec.times.money.hint' : 'sk.dec.times.hint'),
              small: sums.map(([tokens, e]) => small(tokens, e)),
              slips: lastSlips,
            },
          ),
        ],
      };
    const label = money ? '€' : 'm';
    const keys = ['sk.dec.times.wholes', 'sk.dec.times.parts', 'sk.dec.times.both'] as const;
    return {
      story: story ?? say('sk.dec.times.strip', { n, unit: text(unit) }),
      model: strip(
        'plain',
        [bar(n, 0)],
        [
          note(0, 1, dec(unit, places), { places, unit: label }),
          note(0, n, 'sum', { side: 'under', places, unit: label }),
        ],
      ),
      steps: sums.map(([tokens, e], i) =>
        put([...tokens, '=', ...euroSign, '?'], e, {
          places: money ? 2 : boxPlaces,
          ask: say(
            money && i === 0
              ? 'sk.dec.times.euros'
              : money && i === 1
                ? 'sk.dec.times.cents'
                : (keys[i] as string),
          ),
          hint: say(`${keys[i]}.hint`),
          slips: i === 2 ? lastSlips : [],
          slot: i === 2 ? 'sum' : null,
        }),
      ),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Dividing a decimal

/** 16,2 : 3 as 15 : 3 and 1,2 : 3; with prices € 40,25 : 5 as 40 : 5 and 0,25 : 5. */
function shareOut(level: number, see: boolean, rng: Rng): Exercise {
  const money = level === 2;
  const places = money ? 2 : 1;
  const one = 10 ** places;
  const n = rng.int(2, 9);
  const w = rng.int(1, 12);
  // in prices the cents are often fewer than ten: 8,05 is where the zero gets lost
  const part = money ? (rng.chance(0.4) ? rng.int(1, 9) : rng.int(2, 19) * 5) : rng.int(1, 9);
  const answer = dec(w * one + part, places);
  const total = n * (w * one + part);
  const euroSign = money ? ['€'] : [];
  const text = (v: number): string => (money ? euro(dec(v, places), true) : fmt(dec(v, places)));
  const sums: [string[], number][] = [
    [[...euroSign, String(n * w), ':', String(n)], w],
    [[...euroSign, text(n * part), ':', String(n)], dec(part, places)],
    [[...euroSign, String(w), '+', ...euroSign, text(part)], answer],
  ];
  const zeroSlip =
    money && part < 10
      ? slip(dec(w * 10 + part, 1), 'sk.dec.div.zero')
      : slip(dec(w * one * 10 + part, places + 1), 'sk.dec.div.deep');
  const slips = [zeroSlip, slip(w, 'sk.dec.div.wholes.slip')];
  const totalText = money ? euro(dec(total, 2)) : text(total);
  const split = { total: totalText, x: String(n * w), y: text(n * part) };
  const story = money
    ? say('sk.dec.div.tickets', { n, total: totalText })
    : say('sk.dec.div.ribbon', { n, total: totalText });
  if (!see)
    return {
      story,
      model: null,
      steps: [
        put([...euroSign, totalText, ':', String(n), '=', ...euroSign, '?'], answer, {
          places: 2,
          hint: say('sk.dec.div.split', split),
          small: sums.map(([tokens, e]) => small(tokens, e)),
          slips,
        }),
      ],
    };
  const unit = money ? '€' : 'm';
  // 4 : 5 has no comma to leave out: there the wholes become tenths (or cents) first
  const change = (n * part) % one === 0 ? (money ? 'sk.dec.div.tocents' : 'sk.dec.div.totenths') : null;
  const partHint = change
    ? say(`${change}.hint`, { y: text(n * part), t: n * part, n })
    : say('sk.dec.div.part.hint');
  const partSlip = slip(dec(part, places - 1), change ? `${change}.slip` : 'sk.dec.div.part.slip');
  return {
    story,
    model: strip(
      money ? 'plain' : 'ribbon',
      [bar(n, 0)],
      [note(0, n, dec(total, places), { places, unit }), note(0, 1, 'one', { side: 'under', places, unit })],
    ),
    steps: sums.map(([tokens, e], i) =>
      put([...tokens, '=', ...euroSign, '?'], e, {
        places: 2,
        ask:
          i === 0
            ? say('sk.dec.div.split', split)
            : i === 1
              ? say('sk.dec.div.part')
              : say('sk.dec.div.both'),
        hint: i === 0 ? say('sk.dec.div.first.hint') : i === 1 ? partHint : say('sk.dec.div.both.hint'),
        slips: i === 1 ? [partSlip] : i === 2 ? slips : [],
        slot: i === 2 ? 'one' : null,
      }),
    ),
  };
}

/** Divisors in hundredths. The first ones fit a whole number of times in 1; the others are made whole first. */
const FITS: readonly number[] = [50, 50, 50, 25, 25, 20, 10];
const GROWN: readonly (readonly [by: number, times: number])[] = [
  [75, 4],
  [125, 4],
  [150, 2],
  [250, 2],
];

/** How many times does it fit: 3,5 : 0,5 through "how many halves are in 1", 5 : 1,25 through 20 : 5. */
function howMany(see: boolean, rng: Rng): Exercise {
  const inOne = rng.chance(0.65);
  const [by, grow] = inOne ? [rng.pick(FITS), 0] : rng.pick(GROWN);
  let n = rng.int(3, inOne ? 20 : 12);
  while (n * by === 100) n = rng.int(3, 20);
  const total = n * by;
  const a = dec(total, 2);
  const b = dec(by, 2);
  const [ta, tb] = [fmt(a), fmt(b)];
  const sums: { tokens: string[]; n: number; key: string }[] = inOne
    ? [
        { tokens: sum(1, ':', b), n: 100 / by, key: 'sk.dec.div.inone' },
        { tokens: sum(a, '×', 100 / by), n, key: 'sk.dec.div.inall' },
      ]
    : [
        { tokens: sum(a, '×', grow), n: (total * grow) / 100, key: 'sk.dec.div.growa' },
        { tokens: sum(b, '×', grow), n: (by * grow) / 100, key: 'sk.dec.div.growb' },
        { tokens: sum((total * grow) / 100, ':', (by * grow) / 100), n, key: 'sk.dec.div.grown' },
      ];
  const params = { a: ta, b: tb, k: inOne ? 100 / by : grow, m: euro(b) };
  const slips = [
    slip(dec(total * by, 4), 'sk.dec.div.smaller', { b: tb }),
    ...(inOne ? [slip(100 / by, 'sk.dec.div.onlyone', { b: tb, a: ta })] : []),
  ];
  const story = say(by <= 50 ? 'sk.dec.div.cups' : 'sk.dec.div.bottles', { a: ta, b: tb });
  if (!see)
    return {
      story,
      model: null,
      steps: [
        put([ta, ':', tb, '=', '?'], n, {
          places: 2,
          hint: say(inOne ? 'sk.dec.div.inone.first' : 'sk.dec.div.grow.first', params),
          small: sums.map((s) => small(s.tokens, s.n)),
          slips,
        }),
      ],
    };
  return {
    story,
    model: line({
      from: 0,
      to: Math.floor(total / 100) + 1,
      minor: b,
      major: inOne ? 1 : 0,
      places: 0,
      marks: [mark(a, null, ta)],
      jumps: [{ from: 0, to: b, label: tb, slot: null }],
    }),
    steps: sums.map((s, i) =>
      put([...s.tokens, '=', '?'], s.n, {
        places: 2,
        ask: say(s.key, params),
        hint: say(`${s.key}.hint`, params),
        slips: i === sums.length - 1 ? slips : [],
      }),
    ),
  };
}

/** 18,88 : 5,9 with 1888 : 59 = 32 given: the estimate says that it is 3,2. */
function commaQuotient(see: boolean, rng: Rng): Exercise {
  for (;;) {
    const b = factor(rng, 19, 99);
    const q = factor(rng, 13, 99);
    const [rb, rq] = [Math.round(b / 10), Math.round(q / 10)];
    const about = rb * rq;
    // the round sum has to look like the real one: 18,88 is about 18
    if (Math.abs(about * 100 - b * q) > 0.12 * b * q) continue;
    const [ta, tb] = [fmt(dec(b * q, 2)), fmt(dec(b, 1))];
    const story = say('sk.dec.div.given', { a: fmt(b * q), b, q });
    const params = { a: ta, b: tb, ra: about, rb };
    const comma = put([ta, ':', tb, '=', '?'], dec(q, 1), {
      places: 3,
      ask: say('sk.dec.div.comma'),
      hint: say('sk.dec.div.comma.hint', params),
      small: see ? [] : [small([about, ':', rb], rq), small([q, ':', 10], dec(q, 1))],
      slips: [
        slip(q, 'sk.dec.div.comma.none'),
        slip(dec(q, 2), 'sk.dec.div.comma.slip', { about: rq }),
        slip(q * 10, 'sk.dec.div.comma.slip', { about: rq }),
      ],
      slot: see ? 'r' : null,
    });
    if (!see) return { story, model: null, steps: [comma] };
    return {
      story,
      model: chart(
        columnsFor([
          [q, 0],
          [q, 1],
        ]),
        [[q, 0]],
        'r',
      ),
      steps: [
        put(sum(about, ':', rb, '=', '?'), rq, {
          ask: say('sk.dec.div.about', params),
          hint: say('sk.dec.div.about.hint', params),
        }),
        comma,
      ],
    };
  }
}

const div: Skill = {
  id: 'dec.div',
  domain: 'decimals',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => (level === 4 ? 14000 : 12000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level <= 2) return shareOut(level, see, rng);
    return level === 3 ? howMany(see, rng) : commaQuotient(see, rng);
  },
};

// ---------------------------------------------------------------------------------------------------------
// Rounding: which neighbour is nearer?

const rounding: Skill = {
  id: 'dec.round',
  domain: 'decimals',
  levels: 3,
  pictured: () => true,
  stepMs: () => 8000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    const to = level - 1;
    const from = Math.min(3, to + rng.int(1, 2));
    const size = 10 ** (from - to);
    let v: number;
    do v = noZero(rng, size + 1, level === 1 ? 100 * size - 1 : 20 * 10 ** from - 1);
    while (
      // a number right in the middle has no nearest neighbour on the line: the rule for it is asked without
      see &&
      (v % size) * 2 === size
    );
    const lo = Math.floor(v / size);
    const up = (v % size) * 2 >= size;
    const answer = dec(up ? lo + 1 : lo, to);
    const text = fmt(dec(v, from));
    const digit = Math.floor((v % size) / (size / 10));
    const [low, high] = [dec(lo, to), dec(lo + 1, to)];
    const last = put([text, '≈', '?'], answer, {
      places: to,
      ask: say(`sk.dec.round.to.${to}`),
      hint: see ? say('sk.dec.round.near.hint') : say(`sk.dec.round.hint.${to}`, { digit }),
      slips: [up ? slip(low, 'sk.dec.round.cut', { digit }) : slip(high, 'sk.dec.round.up', { digit })],
    });
    if (!see) return { story: null, model: null, steps: [last] };
    return {
      story: null,
      model: line({
        from: dec(lo - 1, to),
        to: dec(lo + 2, to),
        minor: dec(1, to + 1),
        major: dec(1, to),
        places: to,
        marks: [mark(low, 'lo'), mark(high, 'hi'), mark(dec(v, from), null, text)],
      }),
      steps: [
        put(['?', '<', text], low, {
          places: to,
          ask: say(`sk.dec.round.below.${to}`, { n: text }),
          hint: say('sk.dec.round.below.hint'),
          slips: [slip(high, 'sk.dec.round.below.slip', { n: text })],
          slot: 'lo',
        }),
        put([text, '<', '?'], high, {
          places: to,
          ask: say(`sk.dec.round.above.${to}`, { n: text }),
          hint: say(`sk.dec.round.above.hint.${to}`),
          slips: [slip(low, 'sk.dec.round.above.slip', { n: text })],
          slot: 'hi',
        }),
        last,
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Fractions and decimals

/** Fractions with a decimal to know by heart, and the ones that take a little work. */
const EASY: readonly (readonly [number, number])[] = [
  [1, 2],
  [1, 4],
  [3, 4],
  [1, 5],
  [2, 5],
  [3, 5],
  [4, 5],
];

/** How a fraction with bottom number d is written: over 10, 100 or 1000. */
const tensOf = (d: number): number => (10 % d === 0 ? 1 : 100 % d === 0 ? 2 : 3);

/** What a fraction becomes when its two numbers are simply put behind a comma. */
const fracSlips = (n: number, d: number, w = 0): Slip[] => [
  ...(d < 10 && n < 10 ? [slip(dec((w * 10 + n) * 10 + d, w ? 2 : 1), 'sk.dec.frac.glue', { n, d })] : []),
  slip(dec(w * 10 ** String(d).length + d, String(d).length), 'sk.dec.frac.bottom', { d }),
  slip(dec(w * 10 ** String(n).length + n, String(n).length), 'sk.dec.frac.top', { n, d }),
];

/** From a fraction to a decimal: first as tenths, hundredths, then with a comma. */
function toDecimal(n: number, d: number, w: number, see: boolean): Exercise {
  const p = tensOf(d);
  const ten = 10 ** p;
  const over = (n * ten) / d;
  const value = dec(over, p);
  const answer = dec(w * ten + over, p);
  const eighths = d === 8;
  const one = dec(ten / d, p);
  const boxPlaces = 3;
  const asked = w ? mixed(w, n, d) : frac(n, d);
  const smalls: SmallStep[] =
    n > 1 || w
      ? [small([1, ':', d], one), ...(n > 1 ? [small([n, '×', one], value)] : [])]
      : // 1 : 8 is the question itself: by way of the quarter, or of the tenths and hundredths
        eighths
        ? [small([1, ':', 4], dec(25, 2)), small([dec(25, 2), ':', 2], value)]
        : [small([ten, ':', d], over), small([over, ':', ten], value)];
  if (w) smalls.push(small([w, '+', value], answer));
  const hint = say(eighths ? 'sk.dec.frac.eighth.hint' : 'sk.dec.frac.hint', { d, ten, by: ten / d });
  if (!see)
    return {
      story: null,
      model: null,
      steps: [
        put([asked, '=', '?'], answer, {
          places: boxPlaces,
          ask: say('sk.dec.frac.ask'),
          hint,
          small: smalls,
          slips: fracSlips(n, d, w),
        }),
      ],
    };
  if (eighths) {
    const notes = [note(0, d, 1), note(0, 1, 'p', { side: 'under', places: 3 })];
    if (n > 1) notes.push(note(0, n, 'sum', { side: 'under', places: 3 }));
    const steps = [
      put(sum(frac(1, d), '=', '?'), one, {
        places: boxPlaces,
        ask: say('sk.dec.frac.eighth'),
        hint,
        slips: fracSlips(1, d),
        slot: 'p',
      }),
    ];
    if (n > 1)
      steps.push(
        put(sum(frac(n, d), '=', '?'), value, {
          places: boxPlaces,
          ask: say('sk.dec.frac.eighths', { n }),
          hint: say('sk.dec.frac.eighths.hint', { n, one: fmt(one) }),
          slips: [slip(one, 'sk.dec.frac.eighths.slip', { n }), ...fracSlips(n, d)],
          slot: 'sum',
        }),
      );
    return { story: null, model: strip('plain', [bar(d, n)], notes), steps };
  }
  const steps: ExStep[] = [
    put(sum(frac(n, d), '=', frac('?', ten)), over, {
      ask: say('sk.dec.frac.over', { ten }),
      hint: say('sk.dec.frac.over.hint', { d, ten, by: ten / d }),
      slips: [slip(n, 'sk.dec.frac.over.slip', { by: ten / d })],
    }),
    put(sum(frac(over, ten), '=', '?'), value, {
      places: boxPlaces,
      ask: say('sk.dec.frac.comma'),
      hint: say(`sk.dec.frac.comma.hint.${p}`),
      slips: [
        slip(dec(over, p === 1 ? 2 : 1), `sk.dec.frac.comma.slip.${p}`),
        slip(over, `sk.dec.frac.comma.slip.${p}`),
      ],
      slot: 's',
    }),
  ];
  if (w)
    steps.push(
      put(sum(asked, '=', '?'), answer, {
        places: boxPlaces,
        ask: say('sk.dec.frac.wholes', { w }),
        hint: say('sk.dec.frac.wholes.hint', { w }),
        slips: [slip(value, 'sk.dec.frac.wholes.slip', { w })],
      }),
    );
  return {
    story: null,
    // fifty pieces are too fine to draw: the chart takes their place
    model:
      d > 25
        ? chart(columnsFor([[0, p]]), [], 's')
        : strip('plain', [bar(d, n, { label: 'decimal', labelSlot: 's' })]),
    steps,
  };
}

/** And back: 0,8 = ?/5 and 2,4 = 2 ?/5, by what one piece is worth. */
function toFraction(n: number, d: number, w: number, see: boolean): Exercise {
  const p = tensOf(d);
  const ten = 10 ** p;
  const one = dec(ten / d, p);
  const part = dec((n * ten) / d, p);
  const all = dec(w * ten + (n * ten) / d, p);
  const params = { d, one: fmt(one), part: fmt(part) };
  const last = put(sum(all, '=', w ? mixed(w, '?', d) : frac('?', d)), n, {
    ask: say('sk.dec.frac.back'),
    hint: say('sk.dec.frac.back.hint', params),
    small: see ? [] : [small([1, ':', d], one), small([part, ':', one], n)],
    slips: [slip((n * ten) / d, 'sk.dec.frac.back.slip', { d })],
  });
  if (!see) return { story: null, model: null, steps: [last] };
  return {
    story: null,
    model: strip('plain', [bar(d, 0)], [note(0, d, 1), note(0, 1, 'p', { side: 'under', places: p })]),
    steps: [
      put(sum(frac(1, d), '=', '?'), one, {
        places: 3,
        ask: say('sk.dec.frac.one', { d }),
        hint: say('sk.dec.frac.one.hint', { d }),
        slips: fracSlips(1, d),
        slot: 'p',
      }),
      last,
    ],
  };
}

const fractions: Skill = {
  id: 'dec.frac',
  domain: 'decimals',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 7000 : 10000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level === 1) {
      const p = rng.pick([1, 2, 2]);
      const ten = 10 ** p;
      const n = p === 1 ? rng.int(1, 9) : rng.chance(0.4) ? rng.int(1, 9) : noZero(rng, 11, 99);
      return {
        story: null,
        model: !see
          ? null
          : p === 1
            ? strip('plain', [bar(10, n, { label: 'decimal', labelSlot: 's' })])
            : chart(columnsFor([[0, 2]]), [], 's'),
        steps: [
          put(sum(frac(n, ten), '=', '?'), dec(n, p), {
            places: 3,
            ask: say('sk.dec.frac.ask'),
            hint: say(`sk.dec.frac.comma.hint.${p}`),
            slips: [
              slip(dec(n, 3 - p), `sk.dec.frac.comma.slip.${p}`),
              slip(n, `sk.dec.frac.comma.slip.${p}`),
            ],
            slot: see ? 's' : null,
          }),
        ],
      };
    }
    if (level === 2) {
      const [n, d] = rng.pick(EASY);
      return toDecimal(n, d, 0, see);
    }
    if (level === 3) {
      const [n, d] = rng.pick(EASY);
      const w = rng.int(1, 9);
      const kind = rng.pick(['back', 'mixed', 'backmixed'] as const);
      if (kind === 'mixed') return toDecimal(n, d, w, see);
      return toFraction(n, d, kind === 'back' ? 0 : w, see);
    }
    const d = rng.pick([8, 8, 20, 20, 25, 50]);
    let n = rng.int(1, d - 1);
    while (gcd(n, d) > 1) n = rng.int(1, d - 1);
    return toDecimal(n, d, 0, see);
  },
};

export const DECIMAL_SKILLS: readonly Skill[] = [
  read,
  onLine,
  compare,
  addSub,
  shift,
  times,
  div,
  rounding,
  fractions,
];
