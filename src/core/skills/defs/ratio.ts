/**
 * Ratios (verhoudingen): the ratio table, "1 in 4", scale, prices, speed and foreign money. The picture is
 * always the ratio table of the workbooks: what happens to one row happens to the other, and the way to a
 * hard column goes through an easy one (1, 10, 100 g, 30 minutes).
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { ref, say, slip, step } from '../kit';
import { dec, euro, fmt, gcd, placesOf, round, small, sum, word } from '../num';
import type { Cell, Exercise, ExStep, Say, Skill, Slip, TableModel } from '../types';

type Arrow = TableModel['arrows'][number];

interface Row {
  label: Say;
  /** Written with every number of the row: "km", "g", "€". Empty when the label says it all. */
  unit: string;
}

const row = (name: string, unit = ''): Row => ({ label: say(`sk.ratio.row.${name}`), unit });
const things = (key: string): Row => ({ label: say('sk.ratio.row.thing', { thing: ref(key) }), unit: '' });

const given = (n: number, places = placesOf(n)): Cell => ({ n, places });
const open = (slot: string, places = 0): Cell => ({ slot, places });
const arrow = (from: number, op: '×' | ':', by: number, slot: string | null = null): Arrow => ({
  from,
  to: from + 1,
  op,
  by,
  slot,
});
const table = (top: Row, bottom: Row, cols: [Cell, Cell][], arrows: Arrow[] = []): TableModel => ({
  type: 'table',
  rows: [top, bottom],
  cols,
  arrows,
});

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

const isMoney = (r: Row): boolean => r.unit === '€';
/** A number of a row as tokens: `€ 7,50`, `240 ml`, `12`. */
const amount = (r: Row, n: number): string[] =>
  isMoney(r) ? ['€', euro(n)] : r.unit ? [fmt(n), r.unit] : [fmt(n)];
/** The number alone, as it stands in the middle of a sum. */
const bareAmount = (r: Row, n: number): string[] => (isMoney(r) ? ['€', euro(n)] : [fmt(n)]);
/** The box with the unit of its row: `€ ?`, `? ml`. */
const box = (r: Row): string[] => (isMoney(r) ? ['€', '?'] : r.unit ? ['?', r.unit] : ['?']);
const inWords = (r: Row, n: number): string => amount(r, n).join(' ');

// ---------------------------------------------------------------------------------------------------------
// Two shapes of the ratio table that nearly every level is made of

interface Via {
  story: Say;
  /** The row whose numbers are known, and the row whose number is asked. */
  known: Row;
  value: Row;
  /** The value row is drawn on top (distance over time, as the workbooks do for speed). */
  valueOnTop?: boolean;
  from: number;
  mid: number;
  to: number;
  /** from : div = mid, and mid × mul = to. 1: that column is left out. */
  div: number;
  mul: number;
  /** What belongs to `mid`, as a whole number of the smallest unit (cents, tenths), and its places. */
  per: number;
  places: number;
  askMid: Say;
  askTo: Say;
  /** The sum without the picture. */
  bare: string[];
  slips?: Slip[];
  /** Lines in place of the usual hints: for the sum without the picture, and for the step to `mid`. */
  hint?: Say;
  hintMid?: Say;
}

/** From a given column through an easy column to the asked one: `: div`, then `× mul`. */
function via(v: Via, support: Support): Exercise {
  const { known, value, places } = v;
  const money = isMoney(value);
  const start = dec(Math.round(v.per * v.div), places);
  const mid = dec(v.per, places);
  const answer = dec(Math.round(v.per * v.mul), places);
  const cellPlaces = (n: number): number => (money ? 2 : placesOf(n));
  const down = [...bareAmount(value, start), ':', fmt(v.div)];
  const up = [fmt(v.mul), '×', ...bareAmount(value, mid)];
  const midWords = inWords(known, v.mid);
  const toWords = inWords(known, v.to);

  const d = Math.abs(v.to - v.from);
  const added = v.to > v.from ? start + d : start - d;
  const slips = [
    ...(v.slips ?? []),
    slip(mid, 'sk.ratio.slip.mid', { mid: midWords, to: toWords }),
    slip(start, 'sk.ratio.slip.start', { from: inWords(known, v.from), to: toWords }),
    // adding on both rows is only a likely mistake with small numbers
    ...(d <= 12 ? [slip(added, v.to > v.from ? 'sk.ratio.slip.add' : 'sk.ratio.slip.sub', { d })] : []),
  ];

  if (support === 'bare') {
    const sums: SmallStep[] = [];
    if (v.div !== 1) sums.push(small(down, mid));
    if (v.mul !== 1) sums.push(small(up, answer));
    const both = v.div !== 1 && v.mul !== 1;
    const usual = both
      ? say('sk.ratio.via.hint', { mid: midWords, i: fmt(v.div), j: fmt(v.mul) })
      : v.div !== 1
        ? say('sk.ratio.down.hint', { i: fmt(v.div) })
        : say('sk.ratio.up.hint', { j: fmt(v.mul) });
    const hint = v.hint ?? usual;
    return {
      story: v.story,
      model: null,
      steps: [asked(v.bare, answer, { places, ask: v.askTo, hint, small: sums, slips })],
    };
  }

  const cols: [Cell, Cell][] = [];
  const arrows: Arrow[] = [];
  const steps: ExStep[] = [];
  const col = (k: number, c: Cell): void => {
    cols.push(v.valueOnTop ? [c, given(k)] : [given(k), c]);
  };
  col(v.from, given(start, cellPlaces(start)));
  if (v.div !== 1) {
    arrows.push(arrow(cols.length - 1, ':', v.div));
    col(v.mid, open('mid', cellPlaces(mid)));
    steps.push(
      asked([...down, '=', ...box(value)], mid, {
        places,
        ask: v.mul === 1 ? v.askTo : v.askMid,
        hint: v.hintMid ?? say('sk.ratio.down.hint', { i: fmt(v.div) }),
        slips: [
          slip(start - v.div, 'sk.ratio.slip.minus', { i: fmt(v.div) }),
          slip(dec(Math.round(v.per * v.div * v.div), places), 'sk.ratio.slip.timesdown', { i: fmt(v.div) }),
        ],
        slot: 'mid',
      }),
    );
  }
  if (v.mul !== 1) {
    arrows.push(arrow(cols.length - 1, '×', v.mul));
    col(v.to, open('to', cellPlaces(answer)));
    steps.push(
      asked([...up, '=', ...box(value)], answer, {
        places,
        ask: v.askTo,
        hint: say('sk.ratio.up.hint', { j: fmt(v.mul) }),
        slips: [slip(mid + v.mul, 'sk.ratio.slip.plus', { j: fmt(v.mul) }), ...slips],
        slot: 'to',
      }),
    );
  }
  const [top, bottom] = v.valueOnTop ? [value, known] : [known, value];
  return { story: v.story, model: table(top, bottom, cols, arrows), steps };
}

interface Tens {
  story: Say;
  /** The row that starts at 1 (litres, euros), and the row that says how much goes with 1. */
  one: Row;
  many: Row;
  /** How much goes with 1, and as text (1,20 for money). */
  rate: number;
  rateText: string;
  /** The number in the first row. With the picture always a round ten. */
  count: number;
  /** True: the first row is asked, the second is known. */
  back: boolean;
  /** What stands behind the numbers of either row in the sum without a picture. */
  bare: string[];
  ask: Say;
}

/** From 1 through 10 to a round ten and further, forwards or back: "1 op 15", an exchange rate. */
function tens(v: Tens, support: Support): Exercise {
  const { one, many, count, rate, back } = v;
  const ten = Math.round(rate * 10);
  const total = Math.round(rate * 10 * count) / 10;
  const m = count / 10;
  const byTens = Number.isInteger(m) && m > 1;
  const places = back && isMoney(one) ? 2 : 0;
  const answer = back ? count : total;
  const wrongWay = back
    ? slip(total * rate, 'sk.ratio.slip.wrongway.back', { r: v.rateText })
    : slip(total / rate / rate, 'sk.ratio.slip.wrongway', { r: v.rateText });
  const zero = [
    // € 0,50 for € 5 is a comma in the wrong place, not a zero that is missing
    ...(answer % 10 === 0 ? [slip(answer / 10, 'sk.ratio.slip.few')] : []),
    slip(answer * 10, 'sk.ratio.slip.many'),
  ];
  const tenSum = [fmt(10), '×', v.rateText];

  if (support === 'bare') {
    const sums = !byTens
      ? [back ? small([total, ':', v.rateText], count) : small([count, '×', v.rateText], total)]
      : back
        ? [small(tenSum, ten), small([total, ':', ten], m), small([m, '×', 10], count)]
        : [small(tenSum, ten), small([m, '×', ten], total)];
    const hint = byTens
      ? say(back ? 'sk.ratio.tens.hint.back' : 'sk.ratio.tens.hint', { r: v.rateText })
      : say(back ? 'sk.ratio.one.hint.back' : 'sk.ratio.one.hint', { r: v.rateText });
    return {
      story: v.story,
      model: null,
      steps: [asked(v.bare, answer, { places, ask: v.ask, hint, small: sums, slips: [wrongWay, ...zero] })],
    };
  }

  const steps = [
    asked([...tenSum, '=', ...box(many)], ten, {
      ask: say('sk.ratio.tens.ten', { x: isMoney(one) ? '€ 10' : inWords(one, 10) }),
      hint: say('sk.ratio.up.hint', { j: 10 }),
      slips: [
        slip(rate + 10, 'sk.ratio.slip.plus', { j: 10 }),
        slip(ten * 10, 'sk.ratio.slip.many'),
        slip(ten / 10, 'sk.ratio.slip.few'),
      ],
      slot: 'ten',
    }),
  ];
  if (back) {
    steps.push(
      asked(sum(total, ':', ten), m, {
        ask: say('sk.ratio.tens.fit', { a: fmt(ten), b: fmt(total) }),
        hint: say('sk.ratio.tens.fit.hint', { a: fmt(ten) }),
        slips: [slip(m * 10, 'sk.ratio.slip.many')],
        slot: 'm',
      }),
      asked([...sum(m, '×', 10), '=', ...box(one)], count, {
        places,
        ask: v.ask,
        hint: say('sk.ratio.up.hint', { j: m }),
        slips: [slip(m, 'sk.ratio.slip.few'), slip(10 + m, 'sk.ratio.slip.plus', { j: m })],
        slot: 'to',
      }),
    );
  } else {
    steps.push(
      asked([...sum(m, '×', ten), '=', ...box(many)], total, {
        ask: v.ask,
        hint: say('sk.ratio.up.hint', { j: m }),
        slips: [
          slip(ten + m, 'sk.ratio.slip.plus', { j: m }),
          slip(ten, 'sk.ratio.slip.mid', { mid: inWords(one, 10), to: inWords(one, count) }),
          ...zero,
        ],
        slot: 'to',
      }),
    );
  }
  const onePlaces = isMoney(one) ? 2 : 0;
  return {
    story: v.story,
    model: table(
      one,
      many,
      [
        [given(1, onePlaces), given(rate, Number.isInteger(rate) ? 0 : 2)],
        [given(10, onePlaces), open('ten')],
        back ? [open('to', onePlaces), given(total)] : [given(count, onePlaces), open('to')],
      ],
      [arrow(0, '×', 10), arrow(1, '×', m, back ? 'm' : null)],
    ),
    steps,
  };
}

// ---------------------------------------------------------------------------------------------------------
// The ratio table

/** What is in what: one, several, and the things inside. */
const PACKS: readonly (readonly [string, string, string])[] = [
  ['thing.pack', 'thing.packs', 'thing.biscuits'],
  ['thing.bag', 'thing.bags', 'thing.rolls'],
  ['thing.box', 'thing.boxes', 'thing.eggs'],
  ['thing.box', 'thing.boxes', 'thing.pencils'],
  ['thing.bag', 'thing.bags', 'thing.marbles'],
];
const SHOP: readonly string[] = ['thing.pens', 'thing.notebooks', 'thing.apples', 'thing.cards'];

/**
 * Recipes: what is made, the unit of what goes in, its story, and how much can really go in one of them
 * (for LITRES in hundredths of the unit).
 */
interface Recipe {
  made: string;
  row: string;
  unit: string;
  key: string;
  each: readonly number[];
}
const RECIPES: readonly Recipe[] = [
  { made: 'thing.pancakes', row: 'milk', unit: 'ml', key: 'sk.ratio.recipe.milk', each: [20, 25, 30, 40] },
  { made: 'thing.biscuits', row: 'flour', unit: 'g', key: 'sk.ratio.recipe.flour', each: [10, 15, 20] },
  { made: 'thing.people', row: 'rice', unit: 'g', key: 'sk.ratio.recipe.rice', each: [50, 60, 75] },
];
const LITRES: readonly Recipe[] = [
  { made: 'thing.people', row: 'soup', unit: 'l', key: 'sk.ratio.recipe.soup', each: [20, 25, 30] },
  { made: 'thing.people', row: 'potatoes', unit: 'kg', key: 'sk.ratio.recipe.potatoes', each: [20, 25, 30] },
];

/** Two numbers that share no factor, neither of them 1: the asked column is not a multiple of the given one. */
function steps2(rng: Rng, max: number): [number, number] {
  const div = rng.int(2, max);
  const mul = rng.pick([2, 3, 4, 5, 6, 7].filter((j) => gcd(j, div) === 1));
  return [div, mul];
}

const ratioTable: Skill = {
  id: 'ratio.table',
  domain: 'ratio',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [8000, 10000, 12000, 15000][level - 1] ?? 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 1) {
      const [pack, packs, inside] = rng.pick(PACKS);
      const from = rng.int(2, 6);
      const to = rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => n !== from && n % from !== 0));
      const per = rng.int(2, 10);
      const names = { packs: ref(packs), things: ref(inside) };
      return via(
        {
          story: say('sk.ratio.pack', { a: from, b: per * from, ...names }),
          known: things(packs),
          value: things(inside),
          from,
          mid: 1,
          to,
          div: from,
          mul: to,
          per,
          places: 0,
          askMid: say('sk.ratio.pack.one', { pack: ref(pack), things: ref(inside) }),
          askTo: say('sk.ratio.pack.to', { x: to, ...names }),
          bare: [fmt(to), word(packs), '=', '?', word(inside)],
        },
        support,
      );
    }
    if (level === 2) return factorTable(support, rng);
    const decimals = level >= 4;
    const r = rng.pick(decimals ? LITRES : RECIPES);
    const [div, mul] = steps2(rng, 5);
    const mid = r.made === 'thing.people' ? rng.int(2, 4) : rng.pick([2, 3, 4, 5, 6]);
    const per = mid * rng.pick(r.each);
    const places = decimals ? 2 : 0;
    const from = mid * div;
    const to = mid * mul;
    return via(
      {
        story: say(r.key, { a: from, b: fmt(dec(per * div, places)) }),
        known: things(r.made),
        value: row(r.row, r.unit),
        from,
        mid,
        to,
        div,
        mul,
        per,
        places,
        askMid: say('sk.ratio.recipe.ask', { x: mid, made: ref(r.made) }),
        askTo: say('sk.ratio.recipe.ask', { x: to, made: ref(r.made) }),
        bare: [fmt(to), word(r.made), '=', '?', r.unit],
      },
      support,
    );
  },
};

/** Level 2: one jump, twice or half as much, with prices. With the picture the jump itself is asked first. */
function factorTable(support: Support, rng: Rng): Exercise {
  const item = rng.pick(SHOP);
  const f = rng.pick([2, 2, 3, 4, 5, 10]);
  const less = rng.int(2, 6);
  const more = less * f;
  // the price of one is whole cents, for who goes by way of 1; nothing costs more than € 60 together
  const one = rng.pick([25, 30, 40, 50, 60, 75, 80, 90, 120, 125, 150].filter((c) => c * more <= 6000));
  const cents = one * less;
  const up = rng.chance(0.6);
  const [from, to] = up ? [less, more] : [more, less];
  const price = dec(up ? cents : cents * f, 2);
  const answer = dec(up ? cents * f : cents, 2);
  const op = up ? '×' : ':';
  const names = { things: ref(item) };
  const priceSum = up ? [fmt(f), '×', '€', euro(price)] : ['€', euro(price), ':', fmt(f)];
  const d = more - less;
  const slips = [
    slip(up ? price + d : price - d, up ? 'sk.ratio.slip.add' : 'sk.ratio.slip.sub', { d }),
    slip(price, 'sk.ratio.slip.start', { from, to }),
    slip(up ? price / f : price * f, up ? 'sk.ratio.slip.shouldgrow' : 'sk.ratio.slip.shouldshrink'),
  ];
  const story = say('sk.ratio.shop', { a: from, price: euro(price), ...names });
  const ask = say('sk.ratio.shop.to', { x: to, ...names });
  const jump = up ? sum(less, '×', '?', '=', more) : sum(more, ':', '?', '=', less);
  if (support === 'bare')
    return {
      story,
      model: null,
      steps: [
        asked([fmt(to), word(item), '=', '€', '?'], answer, {
          places: 2,
          ask,
          hint: say(up ? 'sk.ratio.jump.hint.up' : 'sk.ratio.jump.hint.down', { a: from, b: to }),
          small: [small(jump, f), small(priceSum, answer)],
          slips,
        }),
      ],
    };
  return {
    story,
    model: table(
      things(item),
      row('price', '€'),
      [
        [given(from), given(price, 2)],
        [given(to), open('to', 2)],
      ],
      [arrow(0, op, f, 'f')],
    ),
    steps: [
      asked(jump, f, {
        ask: say(up ? 'sk.ratio.jump.up' : 'sk.ratio.jump.down', { a: from, b: to }),
        hint: say(up ? 'sk.ratio.jump.up.hint' : 'sk.ratio.jump.down.hint', { a: less, b: more }),
        slips: [slip(d, 'sk.ratio.jump.slip', { d })],
        slot: 'f',
      }),
      asked([...priceSum, '=', '€', '?'], answer, {
        places: 2,
        ask,
        hint: say(up ? 'sk.ratio.up.hint' : 'sk.ratio.down.hint', { i: f, j: f }),
        slips,
        slot: 'to',
      }),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------
// "1 in 4", "2 in 5", 1 litre for 15 km

const GROUPS: readonly string[] = ['bike', 'glasses', 'tulips', 'tickets'];

const per: Skill = {
  id: 'ratio.per',
  domain: 'ratio',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 9000 : 12000),
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 3) return fuel(support, rng);
    const d = rng.pick(level === 1 ? [2, 3, 4, 5, 6, 8, 10] : [3, 4, 5, 6, 7, 8, 10]);
    const n = level === 1 ? 1 : rng.pick([2, 3, 4, 5, 6, 7, 9].filter((x) => x < d && gcd(x, d) === 1));
    const k =
      level === 1
        ? rng.pick([6, 8, 10, 12, 15, 20, 25, 30, 40])
        : rng.pick([15, 20, 25, 30, 40, 45, 50, 60, 70, 80, 90, 120, 150]);
    const whole = d * k;
    const answer = n * k;
    const kind = rng.pick(GROUPS);
    const story = say(`sk.ratio.per.${kind}.${n === 1 ? 'one' : 'many'}`, { n, d, whole: fmt(whole) });
    const ask = say(`sk.ratio.per.${kind}.ask`);
    const slips = [
      ...(n > 1 ? [slip(k, 'sk.ratio.per.slip.one', { n, d })] : []),
      slip(whole - answer, 'sk.ratio.per.slip.rest'),
      slip(whole * d, 'sk.ratio.per.slip.times', { d }),
      slip(answer * 10, 'sk.ratio.slip.many'),
      slip(answer / 10, 'sk.ratio.slip.few'),
    ];
    const share = sum(whole, ':', d);
    const take = sum(n, '×', k);
    if (support === 'bare')
      return {
        story,
        model: null,
        steps: [
          asked([fmt(n), word('word.outof'), fmt(d), word('word.of'), fmt(whole)], answer, {
            ask,
            hint: say(n === 1 ? 'sk.ratio.per.hint.one' : 'sk.ratio.per.hint', { n, d }),
            small: n === 1 ? [small(share, k)] : [small(share, k), small(take, answer)],
            slips,
          }),
        ],
      };
    const model = table(
      row(`part.${kind}`),
      row('all'),
      [
        [given(n), given(d)],
        [open('to'), given(whole)],
      ],
      // the jump is the number of groups; for one in so many it is the answer itself, so it is not drawn
      n === 1 ? [] : [arrow(0, '×', k, 'k')],
    );
    if (n === 1)
      return {
        story,
        model,
        steps: [asked(share, k, { ask, hint: say('sk.ratio.per.hint.one', { d }), slips, slot: 'to' })],
      };
    return {
      story,
      model,
      steps: [
        asked(share, k, {
          ask: say('sk.ratio.per.groups', { d, whole: fmt(whole) }),
          hint: say('sk.ratio.per.groups.hint', { d }),
          slips: [
            slip(whole * d, 'sk.ratio.per.groups.slip', { d }),
            slip(k * 10, 'sk.ratio.slip.many'),
            slip(k / 10, 'sk.ratio.slip.few'),
          ],
          slot: 'k',
        }),
        asked(take, answer, {
          ask,
          hint: say('sk.ratio.per.take.hint', { n }),
          slips,
          slot: 'to',
        }),
      ],
    };
  },
};

function fuel(support: Support, rng: Rng): Exercise {
  const [who, rate] = rng.pick([
    ['thing.truck', 4],
    ['thing.truck', 5],
    ['thing.bus', 8],
    ['thing.van', 10],
    ['thing.car', 12],
    ['thing.car', 15],
    ['thing.car', 16],
    ['thing.car', 18],
    ['thing.car', 20],
    ['thing.car', 25],
  ] as const);
  const back = rng.chance(0.6);
  const m = rng.int(2, Math.min(9, Math.floor(150 / rate)));
  const count = support === 'see' || rng.chance(0.5) ? 10 * m : rng.pick([5, 6, 8, 9, 11, 12, 15]);
  const total = rate * count;
  return tens(
    {
      story: say('sk.ratio.fuel', { who: ref(who), r: rate }),
      one: row('fuel', 'l'),
      many: row('distance', 'km'),
      rate,
      rateText: fmt(rate),
      count,
      back,
      bare: back ? [fmt(total), 'km', '=', '?', 'l'] : [fmt(count), 'l', '=', '?', 'km'],
      ask: back ? say('sk.ratio.fuel.litres', { km: fmt(total) }) : say('sk.ratio.fuel.km', { l: count }),
    },
    support,
  );
}

// ---------------------------------------------------------------------------------------------------------
// Scale

const onScale = (n: number): string => `1 : ${fmt(n)}`;

const MAP_BARS: readonly (readonly [number, string])[] = [
  [50, 'm'],
  [100, 'm'],
  [200, 'm'],
  [500, 'm'],
  [1000, 'm'],
  [2, 'km'],
  [5, 'km'],
  [10, 'km'],
  [50, 'km'],
];

/** Things that are drawn small, and scales that suit them. */
const DRAWN: readonly { thing: string; scales: readonly number[] }[] = [
  { thing: 'thing.wall', scales: [50, 80, 100] },
  { thing: 'thing.boat', scales: [50, 80, 100, 200] },
  { thing: 'thing.fence', scales: [100, 200, 500] },
  { thing: 'thing.path', scales: [200, 500, 1000] },
];

const scale: Skill = {
  id: 'ratio.scale',
  domain: 'ratio',
  levels: 5,
  pictured: () => true,
  stepMs: (level) => [8000, 11000, 11000, 13000, 15000][level - 1] ?? 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 1) return scaleLine(support, rng);
    if (level >= 5) return smallScale(support, rng);
    const { thing, scales } = rng.pick(DRAWN);
    const s = rng.pick(level === 4 ? [...scales, 20, 25, 40] : scales);
    // the large scales of level 4 only for lengths that suit a wall or a boat: 2 m and more
    const k = level === 4 ? rng.int(Math.max(2, Math.ceil(200 / s)), 12) : rng.int(2, 12);
    const cm = k * s;
    const m = dec(cm, 2);
    const paper = row('paper', 'cm');
    const real = row('real', 'cm');
    const mPlaces = placesOf(m);
    const mText = fmt(m, mPlaces ? 2 : 0);
    const names = { thing: ref(thing), scale: onScale(s), k, m: mText };
    const toMetres = [fmt(cm), 'cm', '=', '?', 'm'];
    const toCentimetres = [mText, 'm', '=', '?', 'cm'];
    const unitSlips = [
      slip(m * 10, 'sk.ratio.scale.slip.cm'),
      slip(m * 1000, 'sk.ratio.scale.slip.cm'),
      slip(m, 'sk.ratio.scale.slip.cm'),
    ];

    if (level === 2) {
      const cmSlip = slip(cm, 'sk.ratio.scale.slip.notm');
      const wrong = [
        cmSlip,
        slip(cm / 10, 'sk.ratio.scale.slip.m'),
        slip(cm / 1000, 'sk.ratio.scale.slip.m'),
        slip(k, 'sk.ratio.scale.slip.paper', { k }),
      ];
      const story = say('sk.ratio.scale.toreal', names);
      const ask = say('sk.ratio.scale.toreal.ask', names);
      if (support === 'bare')
        return {
          story,
          model: null,
          steps: [
            asked([fmt(k), 'cm', word('word.onpaper'), '=', '?', 'm', word('word.inreal')], m, {
              places: mPlaces,
              ask,
              hint: say('sk.ratio.scale.toreal.hint', { s: fmt(s) }),
              small: [small([k, '×', s], cm), small(toMetres, m)],
              slips: wrong,
            }),
          ],
        };
      return {
        story,
        model: table(
          paper,
          real,
          [
            [given(1), given(s)],
            [given(k), open('real')],
          ],
          [arrow(0, '×', k)],
        ),
        steps: [
          asked([fmt(k), '×', fmt(s), '=', '?', 'cm'], cm, {
            ask: say('sk.ratio.scale.realcm', names),
            hint: say('sk.ratio.scale.one', { s: fmt(s) }),
            slips: [
              slip(s + k, 'sk.ratio.slip.plus', { j: k }),
              slip(cm * 10, 'sk.ratio.slip.many'),
              slip(cm / 10, 'sk.ratio.slip.few'),
            ],
            slot: 'real',
          }),
          asked(toMetres, m, {
            places: mPlaces,
            ask,
            hint: say('sk.ratio.scale.cm.m'),
            slips: wrong,
          }),
        ],
      };
    }

    const cmStep = asked(toCentimetres, cm, {
      ask: say('sk.ratio.scale.incm', { m: mText }),
      hint: say('sk.ratio.scale.m.cm'),
      slips: unitSlips,
      slot: 'real',
    });

    if (level === 3) {
      const story = say('sk.ratio.scale.topaper', names);
      const ask = say('sk.ratio.scale.topaper.ask', names);
      const wrong = [
        slip(cm, 'sk.ratio.scale.slip.notdivided', { s: fmt(s) }),
        slip(k * 10, 'sk.ratio.slip.many'),
        slip(k / 10, 'sk.ratio.slip.few'),
      ];
      const divide = [fmt(cm), ':', fmt(s)];
      if (support === 'bare')
        return {
          story,
          model: null,
          steps: [
            asked([mText, 'm', word('word.inreal'), '=', '?', 'cm', word('word.onpaper')], k, {
              ask,
              hint: say('sk.ratio.scale.topaper.hint', { s: fmt(s) }),
              small: [small(toCentimetres, cm), small(divide, k)],
              slips: wrong,
            }),
          ],
        };
      return {
        story,
        model: table(paper, real, [
          [given(1), given(s)],
          [open('paper'), open('real')],
        ]),
        steps: [
          cmStep,
          asked([...divide, '=', '?', 'cm'], k, {
            ask,
            hint: say('sk.ratio.scale.fit', { s: fmt(s) }),
            slips: wrong,
            slot: 'paper',
          }),
        ],
      };
    }

    // level 4: the scale itself
    const story = say('sk.ratio.scale.find', names);
    const ask = say('sk.ratio.scale.find.ask');
    const divide = [fmt(cm), ':', fmt(k)];
    const wrong = [
      slip(m / k, 'sk.ratio.scale.slip.unit'),
      slip(cm, 'sk.ratio.scale.slip.notone', { k }),
      slip(s * 10, 'sk.ratio.slip.many'),
      slip(s / 10, 'sk.ratio.slip.few'),
    ];
    if (support === 'bare')
      return {
        story,
        model: null,
        steps: [
          asked(['1', ':', '?'], s, {
            ask,
            hint: say('sk.ratio.scale.find.hint', { k }),
            small: [small(toCentimetres, cm), small(divide, s)],
            slips: wrong,
          }),
        ],
      };
    return {
      story,
      model: table(
        paper,
        real,
        [
          [given(k), open('real')],
          [given(1), open('scale')],
        ],
        [arrow(0, ':', k)],
      ),
      steps: [
        cmStep,
        asked(divide, s, { ask, hint: say('sk.ratio.scale.back1', { k }), slips: wrong, slot: 'scale' }),
      ],
    };
  },
};

/** Level 1: "1 cm on the map is 100 m", one road or a route of two pieces. */
function scaleLine(support: Support, rng: Rng): Exercise {
  const [each, unit] = rng.pick(MAP_BARS);
  const k = rng.int(2, 9);
  const legs = k >= 4 && rng.chance(0.4);
  const p = legs ? rng.int(2, k - 2) : k;
  const q = k - p;
  const answer = k * each;
  const story = legs
    ? say('sk.ratio.map.route', { each: fmt(each), unit, p, q })
    : say('sk.ratio.map', { each: fmt(each), unit, k });
  const ask = say('sk.ratio.map.ask', { unit });
  const slips = [
    ...(legs ? [slip(p * each, 'sk.ratio.map.slip.leg'), slip(q * each, 'sk.ratio.map.slip.leg')] : []),
    slip(k, 'sk.ratio.scale.slip.paper', { k }),
    slip(each + k, 'sk.ratio.slip.plus', { j: k }),
    slip(answer * 10, 'sk.ratio.slip.many'),
    slip(answer / 10, 'sk.ratio.slip.few'),
  ];
  const together = sum(p, '+', q);
  const times = sum(k, '×', each);
  if (support === 'bare')
    return {
      story,
      model: null,
      steps: [
        asked(
          [
            ...(legs ? ['(', ...together, ')'] : [fmt(k)]),
            'cm',
            word('word.onmap'),
            '=',
            '?',
            unit,
            word('word.inreal'),
          ],
          answer,
          {
            ask,
            hint: say(legs ? 'sk.ratio.map.route.hint' : 'sk.ratio.map.hint', { each: fmt(each), unit }),
            small: legs ? [small(together, k), small(times, answer)] : [small(times, answer)],
            slips,
          },
        ),
      ],
    };
  const steps: ExStep[] = [];
  if (legs)
    steps.push(
      asked([...together, '=', '?', 'cm'], k, {
        ask: say('sk.ratio.map.legs'),
        hint: say('sk.ratio.map.legs.hint'),
        slips: [slip(p, 'sk.ratio.map.slip.leg'), slip(q, 'sk.ratio.map.slip.leg')],
        slot: 'map',
      }),
    );
  steps.push(
    asked([...times, '=', '?', unit], answer, {
      ask,
      hint: say('sk.ratio.map.hint', { each: fmt(each), unit }),
      slips,
      slot: 'real',
    }),
  );
  return {
    story,
    model: table(
      row('map', 'cm'),
      row('real', unit),
      [
        [given(1), given(each)],
        [legs ? open('map') : given(k), open('real')],
      ],
      // with two pieces the length is still to be found, so the jump is not told
      legs ? [] : [arrow(0, '×', k)],
    ),
    steps,
  };
}

/** Level 5: maps of a region, 1 : 25.000 and smaller, with kilometres. */
function smallScale(support: Support, rng: Rng): Exercise {
  const kind = rng.pick(['toreal', 'topaper', 'find'] as const);
  const map = row('map', 'cm');
  if (kind === 'find') {
    // 6 cm is 24 km: 1 cm is 4 km, and that is 400.000 cm
    const each = rng.pick([2, 3, 4, 5]);
    const k = rng.int(3, 12);
    const km = each * k;
    const s = each * 100000;
    const inCm = [fmt(each), 'km', '=', '?', 'cm'];
    const story = say('sk.ratio.far.find', { k, km });
    const ask = say('sk.ratio.scale.find.ask');
    const slips = [
      slip(each, 'sk.ratio.scale.slip.unit'),
      slip(each * 1000, 'sk.ratio.far.slip.metres'),
      slip(s * 10, 'sk.ratio.slip.many'),
      slip(s / 10, 'sk.ratio.slip.few'),
    ];
    if (support === 'bare')
      return {
        story,
        model: null,
        steps: [
          asked(['1', ':', '?'], s, {
            ask,
            hint: say('sk.ratio.far.find.hint', { k }),
            small: [small([km, ':', k], each), small(inCm, s)],
            slips,
          }),
        ],
      };
    return {
      story,
      model: table(
        map,
        row('real', 'km'),
        [
          [given(k), given(km)],
          [given(1), open('one')],
        ],
        [arrow(0, ':', k)],
      ),
      steps: [
        asked([...sum(km, ':', k), '=', '?', 'km'], each, {
          ask: say('sk.ratio.far.one'),
          hint: say('sk.ratio.down.hint', { i: k }),
          slips: [slip(km - k, 'sk.ratio.slip.minus', { i: k })],
          slot: 'one',
        }),
        asked(inCm, s, {
          ask: say('sk.ratio.far.incm', { km: each }),
          hint: say('sk.ratio.far.km.cm'),
          slips,
        }),
      ],
    };
  }

  const s = rng.pick([25000, 50000, 100000, 200000, 300000, 400000, 500000]);
  // whole kilometres, or a half with it
  const k = rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12].filter((x) => (x * s) % 50000 === 0));
  const cm = k * s;
  const m = cm / 100;
  const km = dec(cm / 1000, 2);
  const real = row('real', 'cm');
  const names = { scale: onScale(s), k, km: fmt(km) };
  if (kind === 'toreal') {
    const story = say('sk.ratio.far.toreal', names);
    const ask = say('sk.ratio.far.toreal.ask', names);
    const places = placesOf(km);
    const mm = [fmt(cm), 'cm', '=', '?', 'm'];
    const kms = [fmt(m), 'm', '=', '?', 'km'];
    const slips = [
      slip(cm, 'sk.ratio.far.slip.notkm'),
      slip(m, 'sk.ratio.far.slip.stillm'),
      slip(km * 10, 'sk.ratio.far.slip.zeros'),
      slip(km * 100, 'sk.ratio.far.slip.zeros'),
      slip(km / 10, 'sk.ratio.far.slip.zeros'),
    ];
    if (support === 'bare')
      return {
        story,
        model: null,
        steps: [
          asked([fmt(k), 'cm', word('word.onmap'), '=', '?', 'km', word('word.inreal')], km, {
            places,
            ask,
            hint: say('sk.ratio.far.toreal.hint', { s: fmt(s) }),
            small: [small([k, '×', s], cm), small(mm, m), small(kms, km)],
            slips,
          }),
        ],
      };
    return {
      story,
      model: table(
        map,
        real,
        [
          [given(1), given(s)],
          [given(k), open('real')],
        ],
        [arrow(0, '×', k)],
      ),
      steps: [
        asked([fmt(k), '×', fmt(s), '=', '?', 'cm'], cm, {
          ask: say('sk.ratio.far.realcm', names),
          hint: say('sk.ratio.far.each', { s: fmt(s) }),
          slips: [slip(cm * 10, 'sk.ratio.slip.many'), slip(cm / 10, 'sk.ratio.slip.few')],
          slot: 'real',
        }),
        asked(mm, m, {
          ask: say('sk.ratio.far.inm'),
          hint: say('sk.ratio.scale.cm.m'),
          slips: [slip(m * 10, 'sk.ratio.scale.slip.m'), slip(m / 10, 'sk.ratio.scale.slip.m')],
        }),
        asked(kms, km, { places, ask, hint: say('sk.ratio.far.m.km'), slips }),
      ],
    };
  }

  const story = say('sk.ratio.far.topaper', names);
  const ask = say('sk.ratio.far.topaper.ask');
  const inM = [fmt(km), 'km', '=', '?', 'm'];
  const inCm = [fmt(m), 'm', '=', '?', 'cm'];
  const divide = [fmt(cm), ':', fmt(s)];
  const slips = [
    slip(k * 10, 'sk.ratio.slip.many'),
    slip(k * 100, 'sk.ratio.slip.many.two'),
    slip(k / 10, 'sk.ratio.slip.few'),
  ];
  if (support === 'bare')
    return {
      story,
      model: null,
      steps: [
        asked([fmt(km), 'km', word('word.inreal'), '=', '?', 'cm', word('word.onmap')], k, {
          ask,
          hint: say('sk.ratio.far.topaper.hint', { s: fmt(s) }),
          small: [small(inM, m), small(inCm, cm), small(divide, k)],
          slips,
        }),
      ],
    };
  return {
    story,
    model: table(map, real, [
      [given(1), given(s)],
      [open('map'), open('real')],
    ]),
    steps: [
      asked(inM, m, {
        ask: say('sk.ratio.far.inm'),
        hint: say('sk.ratio.far.km.m'),
        slips: [slip(m / 10, 'sk.ratio.slip.few'), slip(m * 10, 'sk.ratio.slip.many')],
      }),
      asked(inCm, cm, {
        ask: say('sk.ratio.far.thencm'),
        hint: say('sk.ratio.scale.m.cm'),
        slips: [slip(cm / 10, 'sk.ratio.scale.slip.cm'), slip(cm * 10, 'sk.ratio.scale.slip.cm')],
        slot: 'real',
      }),
      asked([...divide, '=', '?', 'cm'], k, {
        ask,
        hint: say('sk.ratio.far.fit', { s: fmt(s) }),
        slips,
        slot: 'map',
      }),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------
// Prices

const BY_WEIGHT: readonly { thing: string; unit: 'g' | 'ml' }[] = [
  { thing: 'thing.cheese', unit: 'g' },
  { thing: 'thing.nuts', unit: 'g' },
  { thing: 'thing.grapes', unit: 'g' },
  { thing: 'thing.cherries', unit: 'g' },
  { thing: 'thing.juice', unit: 'ml' },
  { thing: 'thing.oil', unit: 'ml' },
];
const BY_PIECE: readonly (readonly [string, string])[] = [
  ['thing.bottle', 'thing.bottles'],
  ['thing.pen', 'thing.pens'],
  ['thing.notebook', 'thing.notebooks'],
  ['thing.card', 'thing.cards'],
];
const weightRow = (unit: 'g' | 'ml'): Row => row(unit === 'g' ? 'weight' : 'volume', unit);
/** 1000 g is said as 1 kg, 1000 ml as 1 l. */
const weigh = (n: number, unit: 'g' | 'ml'): string[] =>
  n === 1000 ? ['1', unit === 'g' ? 'kg' : 'l'] : [fmt(n), unit];

const price: Skill = {
  id: 'ratio.price',
  domain: 'ratio',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => [10000, 12000, 15000, 16000][level - 1] ?? 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    if (level === 1) return halves(support, rng);
    if (level >= 4) return bestBuy(support, rng);
    if (level === 2) {
      const [thing, plural] = rng.pick(BY_PIECE);
      const from = rng.pick([3, 4, 5, 6, 8, 10]);
      // without the picture the question may stop at one piece
      const to =
        support === 'bare' && rng.chance(0.5)
          ? 1
          : rng.pick([2, 3, 5, 6, 7, 9].filter((x) => x !== from && x % from !== 0));
      const cents = 5 * rng.int(9, 70);
      const names = { thing: ref(thing), things: ref(plural) };
      return via(
        {
          story: say('sk.ratio.shop', { a: from, price: euro(dec(cents * from, 2)), ...names }),
          known: things(plural),
          value: row('price', '€'),
          from,
          mid: 1,
          to,
          div: from,
          mul: to,
          per: cents,
          places: 2,
          askMid: say('sk.ratio.shop.one', names),
          askTo: to === 1 ? say('sk.ratio.shop.one', names) : say('sk.ratio.shop.to', { x: to, ...names }),
          bare: [fmt(to), word(to === 1 ? thing : plural), '=', '€', '?'],
        },
        support,
      );
    }
    const { thing, unit } = rng.pick(BY_WEIGHT);
    const from = rng.pick([1000, 1000, 500, 400, 200]);
    const to = rng.pick([150, 200, 250, 300, 350, 400, 600, 700, 800].filter((x) => x !== from));
    // half of 100 g has to be whole cents too
    const cents = 2 * rng.int(20, 95);
    return via(
      {
        story: say('sk.ratio.weigh', {
          x: weigh(from, unit).join(' '),
          thing: ref(thing),
          price: euro(dec((cents * from) / 100, 2)),
        }),
        known: weightRow(unit),
        value: row('price', '€'),
        from,
        mid: 100,
        to,
        div: from / 100,
        mul: to / 100,
        per: cents,
        places: 2,
        askMid: say('sk.ratio.weigh.ask', { x: `100 ${unit}` }),
        askTo: say('sk.ratio.weigh.ask', { x: `${fmt(to)} ${unit}` }),
        bare: [fmt(to), unit, '=', '€', '?'],
      },
      support,
    );
  },
};

/** Level 1: twice as heavy is twice as dear; to a kilo and back by doubling and halving. */
function halves(support: Support, rng: Rng): Exercise {
  const { thing, unit } = rng.pick(BY_WEIGHT);
  const chain = rng.pick([
    [500, 1000],
    [1000, 500],
    [250, 500],
    [250, 500, 1000],
    [1000, 500, 250],
  ] as const);
  const up = (chain[0] as number) < (chain[1] as number);
  const least = Math.min(...chain);
  const cents = 5 * rng.int(15, least === 250 ? 80 : 160);
  const prices = chain.map((g) => dec((cents * g) / least, 2));
  const at = (i: number): number => prices[i] as number;
  const last = chain.length - 1;
  const answer = at(last);
  const target = weigh(chain[last] as number, unit);
  const sums = chain
    .slice(1)
    .map((_, i) => (up ? ['2', '×', '€', euro(at(i))] : ['€', euro(at(i)), ':', '2']));
  /** Slips from column i on the way to column `to`: the next one in the table, the last one without it. */
  const slipsFrom = (i: number, to: number): Slip[] => [
    slip(up ? at(i) / 2 : at(i) * 2, up ? 'sk.ratio.slip.shouldgrow' : 'sk.ratio.slip.shouldshrink'),
    slip(at(i), 'sk.ratio.slip.start', {
      from: weigh(chain[i] as number, unit).join(' '),
      to: weigh(chain[to] as number, unit).join(' '),
    }),
  ];
  const story = say('sk.ratio.weigh', {
    x: weigh(chain[0], unit).join(' '),
    thing: ref(thing),
    price: euro(at(0)),
  });
  const askAt = (i: number): Say =>
    say('sk.ratio.weigh.ask', { x: weigh(chain[i] as number, unit).join(' ') });
  const twice = chain.length === 3;
  if (support === 'bare')
    return {
      story,
      model: null,
      steps: [
        asked([...target, '=', '€', '?'], answer, {
          places: 2,
          ask: askAt(last),
          hint: say(`sk.ratio.halves.${up ? 'up' : 'down'}${twice ? '.twice' : ''}`),
          small: sums.map((s, i) => small(s, at(i + 1))),
          slips: [...(twice ? [slip(at(1), 'sk.ratio.halves.slip.once')] : []), ...slipsFrom(0, last)],
        }),
      ],
    };
  return {
    story,
    model: table(
      weightRow(unit),
      row('price', '€'),
      chain.map((g, i): [Cell, Cell] => [given(g), i === 0 ? given(at(0), 2) : open(`p${i}`, 2)]),
      sums.map((_, i) => arrow(i, up ? '×' : ':', 2)),
    ),
    steps: sums.map((s, i) =>
      asked([...s, '=', '€', '?'], at(i + 1), {
        places: 2,
        ask: askAt(i + 1),
        hint: say(up ? 'sk.ratio.halves.up' : 'sk.ratio.halves.down'),
        slips: slipsFrom(i, i + 1),
        slot: `p${i + 1}`,
      }),
    ),
  };
}

/** Level 4: two offers; both are brought back to one piece, and the lowest price is typed. */
function bestBuy(support: Support, rng: Rng): Exercise {
  const [thing, plural] = rng.pick(BY_PIECE);
  const [na, nb] = rng.shuffle([2, 3, 4, 5, 6, 8, 10]) as [number, number];
  const low = 5 * rng.int(15, 60);
  const high = low + rng.pick([5, 10, 15, 20, 25]);
  const aIsLow = rng.chance(0.5);
  const offers = [
    { n: na, one: aIsLow ? low : high },
    { n: nb, one: aIsLow ? high : low },
  ].map((o) => ({ n: o.n, one: dec(o.one, 2), all: dec(o.one * o.n, 2) }));
  const [a, b] = offers as [(typeof offers)[0], (typeof offers)[0]];
  const [best, other] = aIsLow ? [a, b] : [b, a];
  const names = { thing: ref(thing), things: ref(plural) };
  const story = say('sk.ratio.buy', { a: a.n, pa: euro(a.all), b: b.n, pb: euro(b.all), ...names });
  const divide = (o: typeof a): string[] => ['€', euro(o.all), ':', fmt(o.n)];
  const slips = [
    slip(other.one, 'sk.ratio.buy.slip.dear'),
    slip(best.all, 'sk.ratio.buy.slip.all'),
    slip(other.all, 'sk.ratio.buy.slip.all'),
  ];
  const ask = say('sk.ratio.buy.ask', names);
  if (support === 'bare')
    return {
      story,
      model: null,
      steps: [
        asked(['1', word(thing), '=', '€', '?'], best.one, {
          places: 2,
          ask,
          hint: say('sk.ratio.buy.hint', names),
          small: [small(divide(other), other.one), small(divide(best), best.one)],
          slips,
        }),
      ],
    };
  const one = (o: typeof a, slot: string): ExStep =>
    asked([...divide(o), '=', '€', '?'], o.one, {
      places: 2,
      ask: say('sk.ratio.buy.one', { n: o.n, price: euro(o.all), ...names }),
      hint: say('sk.ratio.down.hint', { i: o.n }),
      slips: [slip(o.all, 'sk.ratio.buy.slip.all')],
      slot,
    });
  return {
    story,
    model: table(
      things(plural),
      row('price', '€'),
      [
        [given(a.n), given(a.all, 2)],
        [given(1), open('a', 2)],
        [given(b.n), given(b.all, 2)],
        [given(1), open('b', 2)],
      ],
      [arrow(0, ':', a.n), arrow(2, ':', b.n)],
    ),
    steps: [
      one(a, 'a'),
      one(b, 'b'),
      asked(['1', word(thing), '=', '€', '?'], best.one, {
        places: 2,
        ask,
        hint: say('sk.ratio.buy.low.hint'),
        slips,
      }),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------
// Speed

const TRAVEL: readonly { who: string; speeds: readonly number[] }[] = [
  { who: 'thing.walker', speeds: [4, 5, 6] },
  { who: 'thing.cyclist', speeds: [12, 15, 16, 18, 20, 24] },
  { who: 'thing.bus', speeds: [30, 40, 45, 50, 60] },
  { who: 'thing.car', speeds: [50, 60, 70, 80, 90, 100, 120] },
  { who: 'thing.train', speeds: [80, 90, 100, 120, 140, 150, 160] },
];

/** Minutes, the easy time on the way there, and how the two fit in an hour. */
const MINUTES: readonly { t: number; mid: number }[] = [
  { t: 10, mid: 10 },
  { t: 15, mid: 15 },
  { t: 20, mid: 20 },
  { t: 30, mid: 30 },
  { t: 40, mid: 20 },
  { t: 45, mid: 15 },
  { t: 50, mid: 10 },
  { t: 75, mid: 15 },
  { t: 90, mid: 30 },
];

/** Someone whose speed divides by `by`, so that every column stays a whole number. */
function traveller(rng: Rng, by: number): { who: string; v: number } {
  const fit = TRAVEL.map((x) => ({ who: x.who, speeds: x.speeds.filter((v) => v % by === 0) })).filter(
    (x) => x.speeds.length > 0,
  );
  const { who, speeds } = rng.pick(fit);
  return { who, v: rng.pick(speeds) };
}

const speed: Skill = {
  id: 'ratio.speed',
  domain: 'ratio',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => [8000, 12000, 14000][level - 1] ?? 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const distance = row('distance', 'km');
    const hours = row('hours');
    const minutes = row('time', 'min');
    if (level === 1) {
      const { who, v } = traveller(rng, 1);
      const h = rng.int(2, who === 'thing.walker' ? 4 : 6);
      const km = v * h;
      const names = { who: ref(who), v, h, km };
      const story = say('sk.ratio.speed', names);
      if (rng.chance(0.6))
        return via(
          {
            story,
            known: hours,
            value: distance,
            valueOnTop: true,
            from: 1,
            mid: 1,
            to: h,
            div: 1,
            mul: h,
            per: v,
            places: 0,
            askMid: say('sk.ratio.speed.far', names),
            askTo: say('sk.ratio.speed.far', names),
            bare: [fmt(h), word('word.hours'), '=', '?', 'km'],
          },
          support,
        );
      // how long: how many times does the distance of one hour fit
      const share = sum(km, ':', v);
      const o: AskOptions = {
        ask: say('sk.ratio.speed.long', names),
        hint: say('sk.ratio.speed.long.hint', { v }),
        slips: [
          slip(km * v, 'sk.ratio.slip.wrongway.back', { r: v }),
          slip(km - v, 'sk.ratio.slip.minus', { i: v }),
          slip(h * 10, 'sk.ratio.slip.many'),
        ],
      };
      if (support === 'bare')
        return {
          story,
          model: null,
          steps: [
            asked([fmt(km), 'km', '=', '?', word('word.hours')], h, { ...o, small: [small(share, h)] }),
          ],
        };
      return {
        story,
        model: table(distance, hours, [
          [given(v), given(1)],
          [given(km), open('to')],
        ]),
        steps: [asked([...share, '=', '?', word('word.hours')], h, { ...o, slot: 'to' })],
      };
    }

    if (level === 2) {
      if (rng.chance(0.4)) {
        const { who, v } = traveller(rng, 1);
        const h = rng.int(2, 5);
        const names = { who: ref(who), km: v * h, h };
        const ask = say('sk.ratio.speed.perhour');
        return via(
          {
            story: say('sk.ratio.speed.in.hours', names),
            known: hours,
            value: distance,
            valueOnTop: true,
            from: h,
            mid: 1,
            to: 1,
            div: h,
            mul: 1,
            per: v,
            places: 0,
            askMid: ask,
            askTo: ask,
            bare: ['1', word('word.hour'), '=', '?', 'km'],
          },
          support,
        );
      }
      const { who, v } = traveller(rng, 2);
      const h = rng.int(1, 3);
      const halvesOfHour = 2 * h + 1;
      const km = (v / 2) * halvesOfHour;
      return speedOf(support, {
        story: say('sk.ratio.speed.in.half', { who: ref(who), km, h }),
        t: 30 * halvesOfHour,
        mid: 30,
        v,
        slips: [slip(km, 'sk.ratio.speed.slip.whole', { h }), slip(km / h, 'sk.ratio.speed.slip.half')],
        // hours and minutes first become minutes, or half hours
        hint: say('sk.ratio.speed.half.hint', { h, t: 30 * halvesOfHour, i: halvesOfHour }),
        hintMid: say('sk.ratio.speed.half.mid', { h, t: 30 * halvesOfHour, i: halvesOfHour }),
      });
    }

    const kind = rng.pick(['far', 'long', 'speed'] as const);
    if (kind === 'long') {
      // v km in 60 minutes; an easy part of it, and then the distance asked
      const div = rng.pick([2, 3, 4, 5, 6]);
      const { who, v } = traveller(rng, div);
      const mid = v / div;
      const mul = rng.pick([1, 2, 3, 4, 5, 6, 7].filter((j) => gcd(j, div) === 1 && (60 / div) * j <= 105));
      const to = mid * mul;
      return via(
        {
          story: say('sk.ratio.speed', { who: ref(who), v }),
          known: distance,
          value: minutes,
          from: v,
          mid,
          to,
          div,
          mul,
          per: 60 / div,
          places: 0,
          askMid: say('sk.ratio.speed.minutes', { km: mid }),
          askTo: say('sk.ratio.speed.minutes', { km: to }),
          bare: [fmt(to), 'km', '=', '?', 'min'],
        },
        support,
      );
    }
    const { t, mid } = rng.pick(MINUTES.filter((x) => kind === 'far' || x.t !== 90));
    const parts = 60 / mid;
    const { who, v } = traveller(rng, parts);
    const km = (v / parts) * (t / mid);
    if (kind === 'speed')
      return speedOf(support, {
        story: say('sk.ratio.speed.in.minutes', { who: ref(who), km, t }),
        t,
        mid,
        v,
        slips: [],
      });
    return via(
      {
        story: say('sk.ratio.speed', { who: ref(who), v }),
        known: minutes,
        value: distance,
        valueOnTop: true,
        from: 60,
        mid,
        to: t,
        div: parts,
        mul: t / mid,
        per: v / parts,
        places: 0,
        askMid: say('sk.ratio.speed.far.minutes', { t: mid }),
        askTo: say('sk.ratio.speed.far.minutes', { t }),
        bare: [fmt(t), 'min', '=', '?', 'km'],
      },
      support,
    );
  },
};

/** Kilometres an hour from a distance and minutes: the trick is to reach 60 minutes. */
function speedOf(
  support: Support,
  o: { story: Say; t: number; mid: number; v: number; slips: Slip[]; hint?: Say; hintMid?: Say },
): Exercise {
  const parts = 60 / o.mid;
  return via(
    {
      story: o.story,
      known: row('time', 'min'),
      value: row('distance', 'km'),
      valueOnTop: true,
      from: o.t,
      mid: o.mid,
      to: 60,
      div: o.t / o.mid,
      mul: parts,
      per: o.v / parts,
      places: 0,
      askMid: say('sk.ratio.speed.howfar', { t: o.mid }),
      askTo: say('sk.ratio.speed.perhour'),
      bare: ['1', word('word.hour'), '=', '?', 'km'],
      slips: o.slips,
      hint: o.hint,
      hintMid: o.hintMid,
    },
    support,
  );
}

// ---------------------------------------------------------------------------------------------------------
// Foreign money: the names and the rates are made up, and the story says so

const COINS: readonly string[] = ['thing.doodles', 'thing.curls', 'thing.sparks'];

const money: Skill = {
  id: 'ratio.money',
  domain: 'ratio',
  levels: 2,
  pictured: () => true,
  stepMs: () => 12000,
  make(level: number, support: Support, rng: Rng): Exercise {
    const coin = rng.pick(COINS);
    const rate = rng.pick([1.1, 1.2, 1.5, 2.5, 0.8, 2, 3, 4, 5, 6, 8, 12]);
    const whole = Number.isInteger(rate);
    const count =
      support === 'bare' && whole && rng.chance(0.4)
        ? rng.pick([5, 6, 7, 8, 9, 12, 15, 25])
        : 10 * rng.int(2, 9);
    const total = Math.round(rate * 10 * count) / 10;
    const rateText = whole ? fmt(rate) : fmt(rate, 2);
    const names = { coins: ref(coin), r: rateText, x: fmt(total), e: count };
    const back = level >= 2;
    return tens(
      {
        story: say('sk.ratio.money', names),
        one: row('euros', '€'),
        many: things(coin),
        rate,
        rateText,
        count,
        back,
        bare: back ? [fmt(total), word(coin), '=', '€', '?'] : ['€', fmt(count), '=', '?', word(coin)],
        ask: say(back ? 'sk.ratio.money.back' : 'sk.ratio.money.to', names),
      },
      support,
    );
  },
};

export const RATIO_SKILLS: readonly Skill[] = [ratioTable, per, scale, price, speed, money];
