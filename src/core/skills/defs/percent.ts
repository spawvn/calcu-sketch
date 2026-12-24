/**
 * Percentages (procenten). The picture is the strip of the workbooks: amounts over it, percentages under it,
 * the whole strip 100%. It is cut in as many pieces as the percentage needs, so that 25% is one piece of four
 * and 15% is three of twenty. Only where the textbooks go through 1%, or back to the whole, is it a ratio
 * table. Money is counted in cents until it is written.
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { bar, note, ref, type StepOptions, say, slip, step, strip } from '../kit';
import { dec, euro, fmt, frac, gcd, placesOf, small, word } from '../num';
import type { Cell, Exercise, ExStep, Model, Skill, Slip, StripNote, TableModel } from '../types';

/** A step whose slips are all numbers the box can take. */
function put(tokens: string[], expected: number, o: StepOptions = {}): ExStep {
  const places = o.places ?? placesOf(expected);
  return step(tokens, expected, {
    ...o,
    places,
    slips: (o.slips ?? []).filter((s) => placesOf(s.typed) <= places),
  });
}

/** An amount in cents, as euros: as a number, and as text (whole euros without their zeros). */
const eur = (cents: number): number => dec(cents, 2);
const euroText = (cents: number): string => euro(eur(cents), true);

/** A percentage as n pieces of a strip cut in `parts`: 15% is 3 of 20. */
function cutOf(pct: number): { parts: number; n: number; each: number } {
  const each = gcd(pct, 100);
  return { parts: 100 / each, n: pct / each, each };
}

/** Notes under the strip say the percentages, notes over it the amounts. */
const pctNote = (from: number, to: number, value: number | string, places = 0): StripNote =>
  note(from, to, value, {
    side: 'under',
    unit: '%',
    places: typeof value === 'number' ? placesOf(value) : places,
  });

const cell = (n: number): Cell => ({ n, places: placesOf(n) });
const open = (slot: string, places: number): Cell => ({ slot, places });

/** The ratio table: percentages over amounts, with the arrows that go from one column to the next. */
const table = (
  unit: string,
  cols: [Cell, Cell][],
  arrows: [from: number, to: number, op: '×' | ':', by: number][],
  label = unit === '€' ? 'sk.pct.row.money' : 'sk.pct.row.amount',
): TableModel => ({
  type: 'table',
  rows: [
    { label: say('sk.pct.row.percent'), unit: '%' },
    { label: say(label), unit },
  ],
  cols,
  arrows: arrows
    .filter(([, , , by]) => by > 1)
    .map(([from, to, op, by]) => ({ from, to, op, by, slot: null })),
});

/** What one piece may be, without a whole of 100: there the percentage itself would be the answer. */
const notHundred = (parts: number, pieces: readonly number[]): number[] =>
  pieces.filter((one) => parts * one !== 100);

/** Things with a price, for sales. */
const GOODS = ['thing.ajacket', 'thing.askateboard', 'thing.ahelmet', 'thing.atent', 'thing.alamp'] as const;

/** What one piece of a price may be, so that the whole price is one such a thing could have. */
const shopPieces = (parts: number, pieces: readonly number[]): number[] =>
  pieces.filter((one) => parts * one >= 20 && parts * one <= 600);

// ---------------------------------------------------------------------------------------------------------
// Reading the strip. The strip is the question, so it always stays.

const read: Skill = {
  id: 'pct.read',
  domain: 'percent',
  levels: 2,
  pictured: () => false,
  stepMs: () => 8000,
  make(level: number, _support: Support, rng: Rng): Exercise {
    if (level === 1) {
      // a battery bar: what is one piece, and how full is it?
      const parts = rng.pick([2, 4, 5, 10, 10]);
      const marked = rng.int(1, parts - 1);
      const each = 100 / parts;
      const steps = [
        put(['100', '%', ':', String(parts), '=', '?', '%'], each, {
          ask: say('sk.pct.read.piece'),
          hint: say('sk.pct.read.piece.hint', { parts }),
          slips: [slip(parts, 'sk.pct.read.piece.slip', { parts })],
          slot: marked > 1 ? 'one' : 'p',
        }),
      ];
      if (marked > 1)
        steps.push(
          put(['?', '%'], marked * each, {
            ask: say('sk.pct.read.full'),
            hint: say('sk.pct.read.full.hint', { each, n: marked }),
            slips: [
              slip(marked, 'sk.pct.read.full.pieces', { each }),
              slip(100 - marked * each, 'sk.pct.read.full.rest'),
            ],
            slot: 'p',
          }),
        );
      return {
        story: say('sk.pct.read.battery'),
        model: strip(
          'plain',
          [bar(parts, marked, { label: 'percent', labelSlot: 'p' })],
          [pctNote(0, parts, 100), ...(marked > 1 ? [pctNote(0, 1, 'one')] : [])],
        ),
        steps,
      };
    }
    // filling up: 25% + 60% + ? = 100%
    const a = rng.int(1, 12) * 5;
    const b = rng.chance(0.75) ? rng.int(1, 18 - a / 5) * 5 : 0;
    const rest = 100 - a - b;
    const known = b ? ['%', '+', String(b), '%'] : ['%'];
    const [pa, pb] = [a / 5, b / 5];
    return {
      story: say(b ? 'sk.pct.read.three' : 'sk.pct.read.two', { a, b }),
      model: strip(
        'plain',
        [bar(20, pa, { more: pb })],
        [pctNote(0, pa, a), ...(b ? [pctNote(pa, pa + pb, b)] : []), pctNote(pa + pb, 20, 'r')],
      ),
      steps: [
        put([String(a), ...known, '+', '?', '%', '=', '100', '%'], rest, {
          ask: say('sk.pct.read.rest'),
          hint: say('sk.pct.read.rest.hint'),
          small: b
            ? [small([a, '+', b], a + b), small([100, '−', a + b], rest)]
            : [small([100, '−', a], rest)],
          slips: [
            slip(a + b, 'sk.pct.read.rest.slip'),
            ...(b ? [slip(100 - a, 'sk.pct.read.rest.one'), slip(100 - b, 'sk.pct.read.rest.one')] : []),
            slip(rest + 10, 'sk.pct.read.rest.ten'),
          ],
          slot: 'r',
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// A percentage of an amount

/** "15% of 400" as tokens, up to the box. */
const pctOf = (pct: number, unit: string[], amount: string): string[] => [
  fmt(pct),
  '%',
  word('word.of'),
  ...unit,
  amount,
];

/** Through 1%: 1% of € 580 is € 5,80, and 4% is four of those. */
function throughOne(see: boolean, rng: Rng): Exercise {
  const pct = rng.pick([2, 3, 4, 6, 7, 8, 9, 12, 13]);
  const money = rng.chance(0.4);
  // money: tens of euros, so that 1% has cents in it; else round hundreds, from 200
  const one = money ? rng.int(12, 98) * 10 : rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 12, 15, 20, 25, 30]);
  const places = money ? 2 : 0;
  const unit = money ? ['€'] : [];
  const text = (v: number): string => (money ? euroText(v) : fmt(v));
  const whole = text(one * 100);
  const answer = dec(one * pct, places);
  const slips = [
    slip(dec(one, places), 'sk.pct.of.one.slip', { pct }),
    slip(dec(one * 10 * pct, places), 'sk.pct.of.ten.slip'),
    slip(dec(Math.round((one * 100) / pct), places), 'sk.pct.of.divided', { pct }),
  ];
  if (!see)
    return {
      story: null,
      model: null,
      steps: [
        put([...pctOf(pct, unit, whole), '=', ...unit, '?'], answer, {
          places,
          hint: say('sk.pct.of.through', { pct }),
          small: [
            small([...unit, whole, ':', 100], dec(one, places)),
            small([pct, '×', ...unit, text(one)], answer),
          ],
          slips,
        }),
      ],
    };
  return {
    story: say('sk.pct.of.story', { pct, amount: [...unit, whole].join(' ') }),
    model: table(
      money ? '€' : '',
      [
        [cell(100), { n: dec(one * 100, places), places: 0 }],
        [cell(1), open('one', places)],
        [cell(pct), open('sum', places)],
      ],
      [
        [0, 1, ':', 100],
        [1, 2, '×', pct],
      ],
    ),
    steps: [
      put([...pctOf(1, unit, whole), '=', ...unit, '?'], dec(one, places), {
        places,
        ask: say('sk.pct.of.one'),
        hint: say('sk.pct.of.one.hint'),
        slips: [slip(dec(one * 10, places), 'sk.pct.of.one.ten')],
        slot: 'one',
      }),
      put([String(pct), '×', ...unit, text(one), '=', ...unit, '?'], answer, {
        places,
        ask: say('sk.pct.of.times', { pct }),
        hint: say('sk.pct.of.times.hint', { pct }),
        slips: slips.slice(0, 2),
        slot: 'sum',
      }),
    ],
  };
}

interface Leg {
  pct: number;
  tokens: string[];
  value: number;
  hint: string;
}

/** The odd ones by a clever way round: 12,5% is half of 25%, 2,5% a quarter of 10%, 49% is 50% less 1%. */
function clever(see: boolean, rng: Rng): Exercise {
  const pct = rng.pick([2.5, 2.5, 12.5, 12.5, 49, 51]);
  let whole: number;
  let legs: Leg[];
  let arrows: [number, number, '×' | ':', number][];
  let slips: Slip[];
  if (pct === 2.5) {
    whole = 40 * rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 25, 30]);
    legs = [
      { pct: 10, tokens: [fmt(whole), ':', '10'], value: whole / 10, hint: 'sk.pct.of.clever.10' },
      { pct, tokens: [fmt(whole / 10), ':', '4'], value: whole / 40, hint: 'sk.pct.of.clever.2' },
    ];
    arrows = [
      [0, 1, ':', 10],
      [1, 2, ':', 4],
    ];
    slips = [
      slip(whole / 4, 'sk.pct.of.clever.comma'),
      slip(whole / 10, 'sk.pct.of.clever.stop', { pct: 10 }),
    ];
  } else if (pct === 12.5) {
    whole = 8 * rng.pick([5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90]);
    legs = [
      { pct: 25, tokens: [fmt(whole), ':', '4'], value: whole / 4, hint: 'sk.pct.of.clever.25' },
      { pct, tokens: [fmt(whole / 4), ':', '2'], value: whole / 8, hint: 'sk.pct.of.clever.12' },
    ];
    arrows = [
      [0, 1, ':', 4],
      [1, 2, ':', 2],
    ];
    slips = [slip(whole / 4, 'sk.pct.of.clever.stop', { pct: 25 })];
  } else {
    const one = rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
    whole = 100 * one;
    const op = pct === 49 ? '−' : '+';
    legs = [
      { pct: 50, tokens: [fmt(whole), ':', '2'], value: 50 * one, hint: 'sk.pct.of.clever.50' },
      { pct: 1, tokens: [fmt(whole), ':', '100'], value: one, hint: 'sk.pct.of.one.hint' },
      { pct, tokens: [fmt(50 * one), op, fmt(one)], value: pct * one, hint: `sk.pct.of.clever.${pct}` },
    ];
    arrows = [[0, 1, ':', 2]];
    slips = [
      slip(50 * one, 'sk.pct.of.clever.stop', { pct: 50 }),
      slip((100 - pct) * one, 'sk.pct.of.clever.side'),
      slip(pct === 49 ? 50 * one - 1 : 50 * one + 1, 'sk.pct.of.clever.onepct'),
    ];
  }
  const answer = legs[legs.length - 1]?.value ?? 0;
  if (!see)
    return {
      story: null,
      model: null,
      steps: [
        put([...pctOf(pct, [], fmt(whole)), '=', '?'], answer, {
          places: 0,
          hint: say(`sk.pct.of.clever.way.${Math.floor(pct)}`),
          small: legs.map((l) => small(l.tokens, l.value)),
          slips,
        }),
      ],
    };
  return {
    story: say('sk.pct.of.story', { pct: fmt(pct), amount: fmt(whole) }),
    model: table(
      '',
      [[cell(100), cell(whole)], ...legs.map((l, i): [Cell, Cell] => [cell(l.pct), open(`v${i}`, 0)])],
      arrows,
    ),
    steps: legs.map((l, i) =>
      put([...pctOf(l.pct, [], fmt(whole)), '=', '?'], l.value, {
        places: 0,
        ask: say('sk.pct.of.leg', { pct: fmt(l.pct) }),
        hint: say(l.hint),
        small: [small(l.tokens, l.value)],
        slips: i === legs.length - 1 ? slips : [],
        slot: `v${i}`,
      }),
    ),
  };
}

const ofAmount: Skill = {
  id: 'pct.of',
  domain: 'percent',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => (level >= 3 ? 12000 : 10000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level === 3) return throughOne(see, rng);
    if (level === 4) return clever(see, rng);
    const pct = level === 1 ? rng.pick([50, 25, 10]) : rng.pick([20, 75, 30, 40, 60, 70, 80, 90, 5, 15]);
    const { parts, n, each } = cutOf(pct);
    const one = rng.pick(
      notHundred(
        parts,
        parts >= 10
          ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50]
          : [5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100],
      ),
    );
    const whole = parts * one;
    const answer = n * one;
    const pieceSmall = small([fmt(whole), ':', parts], one);
    const slips = [
      ...(n > 1 ? [slip(one, 'sk.pct.of.piece.slip', { each, pct })] : []),
      slip(Math.round((whole / pct) * 1000) / 1000, 'sk.pct.of.divided', { pct }),
      slip(whole - answer, 'sk.pct.of.rest'),
      ...(whole > pct ? [slip(whole - pct, 'sk.pct.of.minus', { pct })] : []),
    ];
    if (!see)
      return {
        story: null,
        model: null,
        steps: [
          put([...pctOf(pct, [], fmt(whole)), '=', '?'], answer, {
            hint: say(n === 1 ? 'sk.pct.of.hint.one' : 'sk.pct.of.hint', { pct, parts, each, n }),
            small: n === 1 ? [pieceSmall] : [pieceSmall, small([n, '×', one], answer)],
            slips,
          }),
        ],
      };
    const steps = [
      put([...pctOf(each, [], fmt(whole)), '=', '?'], one, {
        ask: say('sk.pct.of.piece', { each, parts }),
        hint: say('sk.pct.of.piece.hint', { parts }),
        slips: [slip(Math.round((whole / each) * 1000) / 1000, 'sk.pct.of.divided', { pct: each })],
        slot: 'p',
      }),
    ];
    if (n > 1)
      steps.push(
        put([...pctOf(pct, [], fmt(whole)), '=', '?'], answer, {
          ask: say('sk.pct.of.pieces', { each, pct, n }),
          hint: say('sk.pct.of.pieces.hint', { n }),
          small: [small([n, '×', one], answer)],
          slips: slips.slice(0, 1),
          slot: 'sum',
        }),
      );
    return {
      story: say('sk.pct.of.story', { pct, amount: fmt(whole) }),
      model: strip(
        'plain',
        [bar(parts, n)],
        [
          note(0, parts, whole),
          note(0, 1, 'p'),
          ...(n > 1 ? [note(0, n, 'sum')] : []),
          pctNote(0, parts, 100),
          pctNote(0, 1, each),
          ...(n > 1 ? [pctNote(0, n, pct)] : []),
        ],
      ),
      steps,
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// A part as a percentage

const part: Skill = {
  id: 'pct.part',
  domain: 'percent',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 12000 : 10000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    const d = rng.pick(
      level === 1 ? [2, 4, 4, 10, 10] : level === 2 ? [5, 5, 5, 20, 25, see ? 10 : 50] : [5, 5, 8, 8, 20, 25],
    );
    let n = rng.int(1, d - 1);
    while (gcd(n, d) > 1 || (d === 50 && n > 9)) n = rng.int(1, d - 1);
    // "2 op de 5", a fraction, or a part of a group: 14 van de 35
    const form =
      level === 1
        ? 'of'
        : level === 2
          ? d === 5 && rng.chance(0.5)
            ? 'of'
            : 'in'
          : d === 8 && rng.chance(0.6)
            ? 'frac'
            : 'of';
    const times = (): number =>
      d >= 20 ? rng.int(1, 4) : rng.int(level === 3 ? 3 : 2, level === 3 ? 18 : 12);
    let k = form === 'of' ? times() : 1;
    // out of 100 the answer would stand in the story
    while (d * k === 100) k = times();
    const [piece, whole] = [n * k, d * k];
    const each = dec(d === 8 ? 125 : (100 / d) * 10, 1);
    const answer = dec(d === 8 ? 125 * n : (100 / d) * n * 10, 1);
    const places = d === 8 ? 1 : 0;
    const asked =
      form === 'frac'
        ? [frac(n, d)]
        : [String(piece), word(form === 'in' ? 'word.inevery' : 'word.outofthe'), String(whole)];
    // "1 op de 5 is", "2 op de 5 zijn"
    const story = say(`sk.pct.part.${form}${form !== 'frac' && piece === 1 ? '.one' : ''}`, {
      part: piece,
      whole,
    });
    const number = form === 'frac' ? 'sk.pct.part.number.frac' : 'sk.pct.part.number';
    const slips = [
      slip(piece, number, { whole }),
      slip(dec(1000 - answer * 10, 1), 'sk.pct.part.rest'),
      ...(n > 1 ? [slip(each, 'sk.pct.part.one', { n })] : []),
      slip(whole, number, { whole }),
    ];
    if (!see)
      return {
        story,
        model: null,
        steps: [
          put([...asked, '=', '?', '%'], answer, {
            places,
            hint: say(
              k > 1 ? 'sk.pct.part.hint' : n > 1 ? 'sk.pct.part.hint.pieces' : 'sk.pct.part.piece.hint',
              { n, d, part: piece, whole },
            ),
            small: [small([100, ':', d], each), ...(n > 1 ? [small([n, '×', each], answer)] : [])],
            slips,
          }),
        ],
      };
    const steps = [
      put(['100', '%', ':', String(d), '=', '?', '%'], each, {
        places,
        ask: say('sk.pct.part.piece', { d }),
        hint: say(d === 8 ? 'sk.pct.part.piece.eighth' : 'sk.pct.part.piece.hint', { d }),
        slips: [slip(d, 'sk.pct.part.piece.slip', { d })],
        slot: 'one',
      }),
    ];
    if (n > 1)
      steps.push(
        put([...asked, '=', '?', '%'], answer, {
          places,
          ask: say('sk.pct.part.pieces', { n }),
          hint: say('sk.pct.part.pieces.hint', { n, each: fmt(each) }),
          small: [small([n, '×', each], answer)],
          slips,
          slot: 'sum',
        }),
      );
    return {
      story,
      model: strip(
        'plain',
        [bar(d, n)],
        [
          note(0, d, whole),
          note(0, n, piece),
          pctNote(0, d, 100),
          pctNote(0, 1, 'one', places),
          ...(n > 1 ? [pctNote(0, n, 'sum', places)] : []),
        ],
      ),
      steps,
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// The new price after a discount

/** An old price in cents that the discount leaves exact: whole euros first, and at level 3 with cents. */
function priceFor(level: number, pct: number, rng: Rng): number {
  const { parts } = cutOf(pct);
  for (;;) {
    const cents = level === 3 ? rng.int(30, 240) * 50 : parts * rng.int(1, 80) * 100;
    if (level < 3 && (cents < 2000 || cents > 40000 || cents % 500 !== 0)) continue;
    const off = (cents * pct) / 100;
    if (!Number.isInteger(off)) continue;
    if (level === 3 && (cents - off) % 100 === 0) continue;
    return cents;
  }
}

const price: Skill = {
  id: 'pct.price',
  domain: 'percent',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 15000 : 12000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    const pct = rng.pick(
      level === 1 ? [10, 20, 25, 50] : level === 2 ? [5, 15, 15, 30, 30] : [5, 10, 15, 20, 25, 50],
    );
    const { parts, n } = cutOf(pct);
    const old = priceFor(level, pct, rng);
    const off = (old * pct) / 100;
    const now = old - off;
    const ten = old / 10;
    // 5, 15 and 30% go through 10%; the others are one piece of the strip
    const viaTen = pct === 5 || pct === 15 || pct === 30;
    const thing = ref(rng.pick(GOODS));
    const tenSmall = small(['€', euroText(old), ':', 10], eur(ten));
    const offSmalls: SmallStep[] =
      pct === 5
        ? [tenSmall, small(['€', euroText(ten), ':', 2], eur(off))]
        : pct === 15
          ? [
              tenSmall,
              small(['€', euroText(ten), ':', 2], eur(ten / 2)),
              small(['€', euroText(ten), '+', '€', euroText(ten / 2)], eur(off)),
            ]
          : pct === 30
            ? [tenSmall, small([3, '×', '€', euroText(ten)], eur(off))]
            : [small(['€', euroText(old), ':', parts], eur(off))];
    const last = small(['€', euroText(old), '−', '€', euroText(off)], eur(now));
    const slips = [
      slip(eur(off), 'sk.pct.price.discount'),
      ...(old > pct * 100 ? [slip(eur(old - pct * 100), 'sk.pct.price.euros', { pct })] : []),
      slip(eur(old + off), 'sk.pct.price.more'),
    ];
    const story = say('sk.pct.price', { thing, old: euroText(old), pct });
    if (!see)
      return {
        story,
        model: null,
        steps: [
          put(['€', euroText(old), '−', String(pct), '%', word('word.discount'), '=', '€', '?'], eur(now), {
            places: 2,
            ask: say('sk.pct.price.new'),
            hint: say('sk.pct.price.hint', { pct }),
            small: [...offSmalls, last],
            slips,
          }),
        ],
      };
    const money = { places: 2, unit: '€' };
    const tenParts = parts / 10;
    const steps: ExStep[] = [];
    if (viaTen)
      steps.push(
        put([...pctOf(10, ['€'], euroText(old)), '=', '€', '?'], eur(ten), {
          places: 2,
          ask: say('sk.pct.price.ten'),
          hint: say('sk.pct.price.ten.hint'),
          slot: 'ten',
        }),
      );
    steps.push(
      put([...pctOf(pct, ['€'], euroText(old)), '=', '€', '?'], eur(off), {
        places: 2,
        ask: say('sk.pct.price.off', { pct }),
        hint: say(viaTen ? `sk.pct.price.off.${pct}` : 'sk.pct.of.hint.one', { pct, parts }),
        small: viaTen ? offSmalls.slice(1) : offSmalls,
        slips: viaTen ? [slip(eur(ten), 'sk.pct.of.clever.stop', { pct: 10 })] : [],
        slot: 'off',
      }),
      put(['€', euroText(old), '−', '€', euroText(off), '=', '€', '?'], eur(now), {
        places: 2,
        ask: say('sk.pct.price.new'),
        hint: say('sk.pct.price.new.hint'),
        slips,
        slot: 'now',
      }),
    );
    return {
      story,
      model: strip(
        'plain',
        [bar(parts, n)],
        [
          note(0, parts, eur(old), { unit: '€', places: Number.isInteger(eur(old)) ? 0 : 2 }),
          ...(viaTen ? [note(0, tenParts, 'ten', money)] : []),
          note(0, n, 'off', money),
          note(n, parts, 'now', money),
          pctNote(0, parts, 100),
          ...(viaTen ? [pctNote(0, tenParts, 10)] : []),
          pctNote(0, n, pct),
        ],
      ),
      steps,
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Which percentage: from the old and the new

const rate: Skill = {
  id: 'pct.rate',
  domain: 'percent',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 11000 : 14000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    const rise = level === 3;
    const pct = rng.pick(
      level === 1 ? [10, 20, 25, 50] : level === 2 ? [15, 30, 35, 40, 45, 60] : [10, 20, 25, 50, 100, 30, 40],
    );
    const { parts, n, each } = cutOf(pct);
    const one = rng.pick(
      notHundred(
        parts,
        shopPieces(parts, [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 22, 25, 30, 40, 50, 60, 80, 100]),
      ),
    );
    const old = parts * one;
    const diff = n * one;
    const now = rise ? old + diff : old - diff;
    // a discount is always money; a rise is money or a number of visitors
    const money = !rise || rng.chance(0.5);
    const unit = money ? ['€'] : [];
    const places = money ? 2 : 0;
    // what the old and the new number are called: a price, or a number of people
    const what = money ? 'price' : 'count';
    const names = { old: ref(`sk.pct.rate.old.${what}`), new: ref(`sk.pct.rate.new.${what}`) };
    const diffTokens = rise
      ? [...unit, String(now), '−', ...unit, String(old)]
      : [...unit, String(old), '−', ...unit, String(now)];
    const smalls: SmallStep[] =
      n === 1
        ? parts === 1
          ? [small([diff, ':', old], 1), small([1, '×', 100], pct)]
          : [small([old, ':', diff], parts), small([100, ':', parts], pct)]
        : [small([old, ':', parts], one), small([diff, ':', one], n), small([n, '×', each], pct)];
    const slips = [
      slip(diff, 'sk.pct.rate.euros', names),
      slip(Math.round((diff / now) * 100000) / 1000, 'sk.pct.rate.new', names),
      slip(rise ? 100 + pct : 100 - pct, rise ? 'sk.pct.rate.all' : 'sk.pct.rate.left', names),
    ];
    const story = say(rise ? (money ? 'sk.pct.rate.up' : 'sk.pct.rate.visitors') : 'sk.pct.rate.down', {
      thing: ref(rng.pick(GOODS)),
      old: fmt(old),
      now: fmt(now),
    });
    const ask = say(
      rise ? (money ? 'sk.pct.rate.ask.up' : 'sk.pct.rate.ask.visitors') : 'sk.pct.rate.ask.down',
    );
    if (!see)
      return {
        story,
        model: null,
        steps: [
          put(
            [
              ...unit,
              fmt(old),
              '→',
              ...unit,
              fmt(now),
              '=',
              '?',
              '%',
              word(rise ? 'word.increase' : 'word.discount'),
            ],
            pct,
            {
              ask,
              hint: say('sk.pct.rate.hint', names),
              small: [small(diffTokens, diff), ...smalls],
              slips,
            },
          ),
        ],
      };
    const steps = [
      put([...diffTokens, '=', ...unit, '?'], diff, {
        places,
        ask: say(rise ? 'sk.pct.rate.diff.up' : 'sk.pct.rate.diff.down'),
        hint: say('sk.pct.rate.diff.hint'),
        slot: 'diff',
      }),
    ];
    if (n > 1)
      steps.push(
        put([...pctOf(each, unit, fmt(old)), '=', ...unit, '?'], one, {
          places,
          ask: say('sk.pct.rate.piece', { each, ...names }),
          hint: say('sk.pct.of.piece.hint', { parts }),
          slot: 'one',
        }),
      );
    steps.push(
      put([...unit, String(diff), word('word.of'), ...unit, fmt(old), '=', '?', '%'], pct, {
        ask,
        hint: n > 1 ? say('sk.pct.rate.pieces.hint', { each }) : say('sk.pct.rate.part.hint', names),
        small: n > 1 ? smalls.slice(1) : smalls,
        slips,
        slot: 'pct',
      }),
    );
    // a discount lies inside the old price, a rise comes after it: a strip longer than 100%
    const total = rise ? parts + n : parts;
    const at: [number, number] = rise ? [parts, total] : [0, n];
    const o = { places, unit: money ? '€' : '' };
    return {
      story,
      model: strip(
        'plain',
        [rise ? bar(total, parts, { more: n }) : bar(parts, n)],
        [
          note(0, parts, old, { ...o, places: 0 }),
          note(at[0], at[1], 'diff', o),
          ...(n > 1 ? [note(0, 1, 'one', o)] : []),
          pctNote(0, parts, 100),
          ...(n > 1 ? [pctNote(0, 1, each)] : []),
          pctNote(at[0], at[1], 'pct'),
        ],
      ),
      steps,
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Above 100%

/** A rise: the strip of the old amount, and the piece that is added behind it. */
function growth(level: number, see: boolean, rng: Rng): Exercise {
  const packet = level === 1 && rng.chance(0.6);
  const pct = rng.pick(level === 1 ? [10, 20, 25, 50] : [100, 150, 200, 300]);
  const { parts, n } = cutOf(pct);
  const one = packet
    ? rng.pick([10, 20, 25, 30, 40, 50, 60])
    : rng.pick(
        level === 1
          ? shopPieces(parts, [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60])
          : [20, 30, 40, 50, 60, 75, 80, 100, 120, 150, 200, 250, 300, 350],
      );
  const old = parts * one;
  const extra = n * one;
  const now = old + extra;
  const before = packet ? [] : ['€'];
  const after = packet ? ['g'] : [];
  const places = packet ? 0 : 2;
  const box = ['=', ...before, '?', ...after];
  const amount = (v: number): string[] => [...before, fmt(v), ...after];
  const extraSmalls: SmallStep[] = [
    small([...amount(old), ':', parts], one),
    ...(n > 1 ? [small([n, '×', ...amount(one)], extra)] : []),
  ].filter(() => pct % 100 !== 0);
  // 100% is the old amount itself: nothing to work out
  if (pct % 100 === 0 && pct > 100) extraSmalls.push(small([pct / 100, '×', ...amount(old)], extra));
  const slips = [
    slip(extra, 'sk.pct.over.extra'),
    slip(old + pct, 'sk.pct.over.number', { pct }),
    ...(old > extra ? [slip(old - extra, 'sk.pct.over.less')] : []),
  ];
  const story = say(packet ? 'sk.pct.over.packet' : level === 1 ? 'sk.pct.over.price' : 'sk.pct.over.worth', {
    old: fmt(old),
    pct,
    thing: ref(rng.pick(GOODS)),
  });
  const last = say(packet ? 'sk.pct.over.new.packet' : 'sk.pct.over.new');
  if (!see)
    return {
      story,
      model: null,
      steps: [
        put([...amount(old), '+', String(pct), '%', ...box], now, {
          places,
          ask: last,
          hint: say('sk.pct.over.hint', { pct }),
          small: [...extraSmalls, small([...amount(old), '+', ...amount(extra)], now)],
          slips,
        }),
      ],
    };
  const o = { places, unit: packet ? 'g' : '€' };
  return {
    story,
    model: strip(
      'plain',
      [bar(parts + n, parts, { more: n })],
      [
        note(0, parts, old, { ...o, places: 0 }),
        note(parts, parts + n, 'extra', o),
        note(0, parts + n, 'all', o),
        pctNote(0, parts, 100),
        pctNote(parts, parts + n, pct),
      ],
    ),
    steps: [
      put([String(pct), '%', word('word.of'), ...amount(old), ...box], extra, {
        places,
        ask: say('sk.pct.over.extra.ask', { pct }),
        hint: say(
          pct === 100
            ? 'sk.pct.over.extra.same'
            : pct > 100
              ? 'sk.pct.over.extra.hint'
              : 'sk.pct.of.hint.one',
          { pct, parts },
        ),
        small: extraSmalls,
        slot: 'extra',
      }),
      put([...amount(old), '+', ...amount(extra), ...box], now, {
        places,
        ask: last,
        hint: say('sk.pct.over.new.hint'),
        slips,
        slot: 'all',
      }),
    ],
  };
}

const over: Skill = {
  id: 'pct.over',
  domain: 'percent',
  levels: 3,
  pictured: () => true,
  stepMs: () => 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level !== 2) return growth(level, see, rng);
    // 150% of 40: the whole and a half more
    const pct = rng.pick([110, 120, 125, 150, 150, 200, 200, 250, 300]);
    const { parts, n, each } = cutOf(pct);
    const one = rng.pick(
      notHundred(
        parts,
        parts === 10 ? [2, 3, 4, 5, 6, 8, 10, 20, 30] : [5, 6, 7, 8, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60],
      ),
    );
    const whole = parts * one;
    const answer = n * one;
    const slips = [
      slip(answer - whole, 'sk.pct.over.first', { pct }),
      slip(whole + pct, 'sk.pct.over.number.of', { pct }),
      ...(parts > 1 ? [slip(one, 'sk.pct.of.piece.slip', { each, pct })] : []),
      slip(whole, 'sk.pct.over.whole', { pct }),
    ];
    const times = small([n, '×', one], answer);
    const pieceSmall = small([whole, ':', parts], one);
    const tokens = [...pctOf(pct, [], fmt(whole)), '=', '?'];
    if (!see)
      return {
        story: null,
        model: null,
        steps: [
          put(tokens, answer, {
            hint: say(parts > 1 ? 'sk.pct.over.of.hint' : 'sk.pct.over.times.hint', { pct, each }),
            small: parts > 1 ? [pieceSmall, times] : [times],
            slips,
          }),
        ],
      };
    const steps: ExStep[] = [];
    if (parts > 1)
      steps.push(
        put([...pctOf(each, [], fmt(whole)), '=', '?'], one, {
          ask: say('sk.pct.of.leg', { pct: each }),
          hint: say('sk.pct.over.piece.hint', { parts }),
          small: [pieceSmall],
          slot: 'one',
        }),
      );
    steps.push(
      put(tokens, answer, {
        ask: say('sk.pct.of.leg', { pct }),
        hint: say(parts > 1 ? 'sk.pct.over.of.hint' : 'sk.pct.over.times.hint', { pct, each }),
        small: [times],
        slips,
        slot: 'all',
      }),
    );
    return {
      story: say('sk.pct.over.long'),
      model: strip(
        'plain',
        [bar(n, parts, { more: n - parts })],
        [
          note(0, parts, whole),
          ...(parts > 1 ? [note(0, 1, 'one')] : []),
          note(0, n, 'all'),
          pctNote(0, parts, 100),
          ...(parts > 1 ? [pctNote(0, 1, each)] : []),
          pctNote(0, n, pct),
        ],
      ),
      steps,
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Back to the whole

/** 25% off, now € 30: that is 75%, so 25% is € 10 and the old price € 40. */
function oldPrice(see: boolean, rng: Rng): Exercise {
  const pct = rng.pick([10, 20, 25, 30, 40, 50]);
  const { parts, n: left, each } = cutOf(100 - pct);
  const one = rng.pick(shopPieces(parts, [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 100, 120]));
  const now = left * one;
  const old = parts * one;
  const wrong = (now * pct) / 100;
  const slips = [
    slip(now + wrong, 'sk.pct.total.ofnew', { rest: 100 - pct }),
    slip(wrong, 'sk.pct.total.ofnew', { rest: 100 - pct }),
    ...(left > 1 ? [slip(one, 'sk.pct.total.stop', { each })] : []),
    slip(now + pct, 'sk.pct.total.euros', { pct }),
  ];
  const story = say('sk.pct.total.old', { thing: ref(rng.pick(GOODS)), pct, now: fmt(now) });
  const restSmall = small([100, '−', pct], 100 - pct);
  const pieceSmall = small(['€', fmt(now), ':', left], one);
  const wholeSmall = small([parts, '×', '€', fmt(one)], old);
  if (!see)
    return {
      story,
      model: null,
      steps: [
        put(['€', '?', '−', String(pct), '%', word('word.discount'), '=', '€', fmt(now)], old, {
          places: 2,
          ask: say('sk.pct.total.old.ask'),
          hint: say('sk.pct.total.old.hint'),
          small: [restSmall, ...(left > 1 ? [pieceSmall] : []), wholeSmall],
          slips,
        }),
      ],
    };
  const cols: [Cell, Cell][] = [[open('rest', 0), cell(now)]];
  if (left > 1) cols.push([cell(each), open('one', 2)]);
  cols.push([cell(100), open('all', 2)]);
  const steps = [
    put(['100', '%', '−', String(pct), '%', '=', '?', '%'], 100 - pct, {
      ask: say('sk.pct.total.rest'),
      hint: say('sk.pct.total.rest.hint', { pct }),
      slips: [slip(pct, 'sk.pct.total.rest.slip')],
      slot: 'rest',
    }),
  ];
  if (left > 1)
    steps.push(
      put(['€', fmt(now), ':', String(left), '=', '€', '?'], one, {
        places: 2,
        ask: say('sk.pct.of.leg', { pct: each }),
        hint: say('sk.pct.total.unit.hint', { pct: 100 - pct, unit: each, by: left }),
        slot: 'one',
      }),
    );
  steps.push(
    put([String(parts), '×', '€', fmt(one), '=', '€', '?'], old, {
      places: 2,
      ask: say('sk.pct.total.old.ask'),
      hint: say('sk.pct.total.all.hint', { unit: each, by: parts }),
      slips,
      slot: 'all',
    }),
  );
  return {
    story,
    model: table(
      '€',
      cols,
      left > 1
        ? [
            [0, 1, ':', left],
            [1, 2, '×', parts],
          ]
        : [[0, 1, '×', parts]],
      'sk.pct.row.price',
    ),
    steps,
  };
}

const total: Skill = {
  id: 'pct.total',
  domain: 'percent',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 10000 : 13000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const see = support === 'see';
    if (level === 3) return oldPrice(see, rng);
    const pct = rng.pick(level === 1 ? [50, 25, 20, 20, 10] : [15, 35, 45, 30, 60, 70, 40, 3, 4, 6, 8, 12]);
    // level 2 goes down to 10, 5 or 1% first
    const unit = level === 1 ? pct : pct < 10 || pct === 12 ? 1 : pct % 10 === 0 ? 10 : 5;
    const down = pct / unit;
    const up = 100 / unit;
    const one = rng.pick(
      unit === 1
        ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20]
        : unit === 5
          ? [2, 3, 4, 5, 6, 8, 10, 15, 20, 50]
          : [5, 6, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75],
    );
    const known = down * one;
    const whole = up * one;
    const wrong = Math.round(known * pct * 10) / 1000;
    const slips = [
      slip(wrong, 'sk.pct.total.part', { pct }),
      ...(down > 1 ? [slip(one, 'sk.pct.total.stop', { each: unit })] : []),
      slip(known + 100 - pct, 'sk.pct.total.added', { pct }),
      ...(down > 1 ? [slip(known * up, 'sk.pct.total.skipped', { pct, unit })] : []),
    ];
    const story = say('sk.pct.total', { pct, part: fmt(known) });
    const downSmall = small(['€', fmt(known), ':', down], one);
    const upSmall = small([up, '×', '€', fmt(one)], whole);
    const upStep = put([String(up), '×', '€', fmt(one), '=', '€', '?'], whole, {
      places: 2,
      ask: say('sk.pct.total.ask'),
      hint: say('sk.pct.total.all.hint', { unit, by: up }),
      slips,
      slot: 'all',
    });
    if (!see)
      return {
        story,
        model: null,
        steps: [
          put([String(pct), '%', '=', '€', fmt(known), '→', '100', '%', '=', '€', '?'], whole, {
            places: 2,
            ask: say('sk.pct.total.ask'),
            hint: down > 1 ? say('sk.pct.total.via', { unit }) : say('sk.pct.total.fits', { pct }),
            small: down > 1 ? [downSmall, upSmall] : [upSmall],
            slips,
          }),
        ],
      };
    if (down === 1)
      return {
        story,
        model: strip(
          'plain',
          [bar(up, 1)],
          [
            note(0, 1, known, { unit: '€' }),
            note(0, up, 'all', { places: 2, unit: '€' }),
            pctNote(0, 1, pct),
            pctNote(0, up, 100),
          ],
        ),
        steps: [upStep],
      };
    return {
      story,
      model: table(
        '€',
        [
          [cell(pct), cell(known)],
          [cell(unit), open('one', 2)],
          [cell(100), open('all', 2)],
        ],
        [
          [0, 1, ':', down],
          [1, 2, '×', up],
        ],
      ),
      steps: [
        put(['€', fmt(known), ':', String(down), '=', '€', '?'], one, {
          places: 2,
          ask: say('sk.pct.of.leg', { pct: unit }),
          hint: say('sk.pct.total.unit.hint', { pct, unit, by: down }),
          slot: 'one',
        }),
        upStep,
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Offers

interface Offer {
  /** "take 4, pay 3", "3 + 2 free", "the second for half the price". */
  kind: 'pay' | 'free' | 'half';
  /** Pieces of one offer, and how many of them are paid. */
  take: number;
  paid: number;
}

const OFFERS: readonly Offer[] = [
  { kind: 'pay', take: 4, paid: 3 },
  { kind: 'pay', take: 5, paid: 4 },
  { kind: 'pay', take: 5, paid: 3 },
  { kind: 'pay', take: 10, paid: 9 },
  { kind: 'pay', take: 10, paid: 7 },
  { kind: 'pay', take: 2, paid: 1 },
  { kind: 'free', take: 4, paid: 3 },
  { kind: 'free', take: 5, paid: 4 },
  { kind: 'free', take: 5, paid: 3 },
  { kind: 'free', take: 2, paid: 1 },
  { kind: 'free', take: 10, paid: 8 },
  { kind: 'half', take: 2, paid: 1.5 },
];

/** Things bought by the packet, with prices in cents. */
const PACKETS = ['thing.packets', 'thing.tins', 'thing.juicebottles', 'thing.jars'] as const;

const offerSay = (o: Offer, thing: string): ReturnType<typeof say> =>
  say(`sk.pct.offer.${o.kind}`, { thing, take: o.take, paid: o.paid, free: o.take - o.paid });

const offerTokens = (o: Offer): string[] =>
  o.kind === 'half'
    ? [word('word.secondhalf')]
    : o.kind === 'pay'
      ? [String(o.take), word('word.take'), String(o.paid), word('word.pay')]
      : [String(o.paid), '+', String(o.take - o.paid), word('word.free')];

function whichDiscount(see: boolean, rng: Rng): Exercise {
  const o = rng.pick(OFFERS);
  const thing = ref(rng.pick(PACKETS));
  // the second for half the price: two packets are four halves, and one half is free
  const parts = o.kind === 'half' ? 4 : o.take;
  const free = o.kind === 'half' ? 1 : o.take - o.paid;
  const each = 100 / parts;
  const pct = free * each;
  const story = offerSay(o, thing);
  const slips = [
    slip(100 - pct, 'sk.pct.offer.paid'),
    ...(free > 1 ? [slip(each, 'sk.pct.offer.one', { free })] : []),
    ...(o.kind === 'half' ? [slip(50, 'sk.pct.offer.both')] : []),
    ...(o.kind === 'free'
      ? [slip(Math.round((free / o.paid) * 100000) / 1000, 'sk.pct.offer.all', { take: o.take })]
      : []),
  ];
  const pieceHint = say(o.kind === 'half' ? 'sk.pct.offer.halves' : 'sk.pct.offer.piece.hint', { parts });
  const smalls = [small([100, ':', parts], each), ...(free > 1 ? [small([free, '×', each], pct)] : [])];
  const asked = [...offerTokens(o), '=', '?', '%', word('word.discount')];
  if (!see)
    return {
      story,
      model: null,
      steps: [put(asked, pct, { ask: say('sk.pct.offer.ask'), hint: pieceHint, small: smalls, slips })],
    };
  const steps = [
    put(['100', '%', ':', String(parts), '=', '?', '%'], each, {
      ask: say(
        o.kind === 'half'
          ? 'sk.pct.offer.piece.half'
          : free > 1
            ? 'sk.pct.offer.piece'
            : 'sk.pct.offer.piece.free',
      ),
      hint: pieceHint,
      slips: free > 1 ? [slip(parts, 'sk.pct.read.piece.slip', { parts })] : slips,
      slot: 'one',
    }),
  ];
  if (free > 1)
    steps.push(
      put(asked, pct, {
        ask: say('sk.pct.offer.ask'),
        hint: say('sk.pct.offer.pieces.hint', { free, each }),
        small: smalls.slice(1),
        slips,
        slot: 'pct',
      }),
    );
  return {
    story,
    model: strip(
      'plain',
      [bar(parts, free)],
      [pctNote(0, parts, 100), pctNote(0, 1, 'one'), ...(free > 1 ? [pctNote(0, free, 'pct')] : [])],
    ),
    steps,
  };
}

/** 8 tins of € 2,10, take 4 and pay 3: one offer is € 6,30, and there are two of them. */
function whatYouPay(see: boolean, rng: Rng): Exercise {
  const o = rng.pick(OFFERS.filter((x) => x.take <= 5));
  const groups = rng.int(2, o.take === 2 ? 4 : 3);
  const count = groups * o.take;
  const each = o.kind === 'half' ? rng.int(3, 15) * 20 : rng.int(12, 60) * 5;
  const group = Math.round(o.paid * each);
  const pay = groups * group;
  const thing = ref(rng.pick(PACKETS));
  const groupSmalls: SmallStep[] =
    o.kind === 'half'
      ? [
          small(['€', euroText(each), ':', 2], eur(each / 2)),
          small(['€', euroText(each), '+', '€', euroText(each / 2)], eur(group)),
        ]
      : o.paid === 1
        ? []
        : [small([o.paid, '×', '€', euroText(each)], eur(group))];
  const slips = [
    slip(eur(count * each), 'sk.pct.offer.full'),
    slip(eur(group), 'sk.pct.offer.group', { take: o.take, count }),
    slip(eur(count * each - group * groups), 'sk.pct.offer.saved'),
  ];
  const story = say(`sk.pct.offer.buy.${o.kind}`, {
    count,
    thing,
    price: euro(eur(each)),
    take: o.take,
    paid: o.paid,
    free: o.take - o.paid,
  });
  const all: string[] = [String(groups), '×', '€', euroText(group)];
  if (!see)
    return {
      story,
      model: null,
      steps: [
        put(['€', '?'], eur(pay), {
          places: 2,
          ask: say('sk.pct.offer.pay.ask', { count }),
          hint: say('sk.pct.offer.pay.hint', { take: o.take, count }),
          small: [...groupSmalls, small([count, ':', o.take], groups), small(all, eur(pay))],
          slips,
        }),
      ],
    };
  const model: Model = {
    ...table(
      '€',
      [
        [cell(o.take), open('group', 2)],
        [cell(count), open('all', 2)],
      ],
      [[0, 1, '×', groups]],
    ),
    rows: [
      { label: say('sk.pct.row.pieces'), unit: '' },
      { label: say('sk.pct.row.price'), unit: '€' },
    ],
  };
  const groupAsk = say('sk.pct.offer.group.ask', { take: o.take });
  return {
    story,
    model,
    steps: [
      put(['€', '?'], eur(group), {
        places: 2,
        ask: groupAsk,
        hint: say(`sk.pct.offer.group.${o.kind}`, { take: o.take, paid: o.paid }),
        small: groupSmalls,
        slips: [slip(eur(o.take * each), 'sk.pct.offer.full')],
        slot: 'group',
      }),
      put([...all, '=', '€', '?'], eur(pay), {
        places: 2,
        ask: say('sk.pct.offer.pay.ask', { count }),
        hint: say('sk.pct.offer.groups.hint', { take: o.take, count }),
        slips,
        slot: 'all',
      }),
    ],
  };
}

const offer: Skill = {
  id: 'pct.offer',
  domain: 'percent',
  levels: 2,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 11000 : 15000),
  make: (level: number, support: Support, rng: Rng): Exercise =>
    level === 1 ? whichDiscount(support === 'see', rng) : whatYouPay(support === 'see', rng),
};

export const PERCENT_SKILLS: readonly Skill[] = [read, ofAmount, part, price, rate, over, total, offer];
