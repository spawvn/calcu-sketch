/**
 * Fractions (breuken). The picture is the strip of the workbooks, and on these pages the strip is something
 * to eat: a bar of chocolate or a loaf, cut in equal pieces.
 */
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { bar, note, ref, say, slip, step, strip } from '../kit';
import { dec, fmt, frac, gcd, lcm, mixed, simplest, small, sum, word } from '../num';
import type { Exercise, ExStep, LineModel, Model, Say, Skill, Slip, StripLook } from '../types';

const LOOKS: readonly StripLook[] = ['chocolate', 'loaf', 'cake'];

/** Denominators by level: halves and quarters first, the awkward ones last. */
const NAME_PARTS: readonly (readonly number[])[] = [
  [2, 3, 4],
  [4, 5, 6, 8],
  [6, 8, 10, 12],
];

/**
 * Naming a fraction: in how many equal pieces is it cut, and how many of them are coloured? The bottom number
 * is asked first, because it is the first thing to see.
 */
const name: Skill = {
  id: 'frac.name',
  domain: 'fractions',
  levels: 3,
  pictured: () => false,
  stepMs: () => 7000,
  make(level: number, _support: Support, rng: Rng): Exercise {
    const parts = rng.pick(NAME_PARTS[level - 1] ?? [2, 3, 4]);
    // level 1 begins with one piece; later any number of pieces but all of them
    const marked = level === 1 && rng.chance(0.5) ? 1 : rng.int(1, parts - 1);
    const look = rng.pick(LOOKS);
    const thing = ref(`thing.${look}`);
    return {
      story: say('sk.frac.name', { thing }),
      model: strip(look, [bar(parts, marked, { label: 'fraction', labelSlot: 'f' })]),
      steps: [
        step([frac('_', '?')], parts, {
          ask: say('sk.frac.name.parts', { thing }),
          hint: say('sk.frac.name.parts.hint'),
          slips: [slip(marked, 'sk.frac.name.parts.slip', { n: marked })],
          slot: 'f.d',
        }),
        step([frac('?', parts)], marked, {
          ask: say('sk.frac.name.marked'),
          hint: say('sk.frac.name.marked.hint'),
          slips: [slip(parts - marked, 'sk.frac.name.marked.slip', { n: parts - marked })],
          slot: 'f.n',
        }),
      ],
    };
  },
};

interface Amount {
  n: number;
  d: number;
  whole: number;
  places: number;
}

/** The numbers of "n/d of whole", by level. The whole always divides by the bottom number. */
function amountOf(level: number, rng: Rng): Amount {
  switch (level) {
    case 1: {
      // one piece of a small amount: 1/4 of 20
      const d = rng.pick([2, 3, 4, 5]);
      return { n: 1, d, whole: d * rng.int(2, 10), places: 0 };
    }
    case 2: {
      // several pieces: 3/4 of 20
      const d = rng.pick([3, 4, 5, 6, 8]);
      return { n: rng.int(2, d - 1), d, whole: d * rng.int(2, 10), places: 0 };
    }
    case 3: {
      // bigger amounts: 3/5 of 250, 7/8 of 640
      const d = rng.pick([4, 5, 6, 8, 10]);
      const per = rng.pick([20, 25, 30, 40, 50, 60, 70, 80, 90, 120, 150]);
      return { n: rng.int(2, d - 1), d, whole: d * per, places: 0 };
    }
    default: {
      // money: 3/4 of € 7,20
      const d = rng.pick([2, 4, 5, 8, 10]);
      const cents = rng.pick([15, 25, 35, 45, 60, 75, 90, 120, 125, 150]);
      return { n: d === 2 ? 1 : rng.int(2, d - 1), d, whole: dec(d * cents, 2), places: 2 };
    }
  }
}

/**
 * A fraction of an amount: 3/4 of 60. With the picture it is two sums, one piece first; without it, one box,
 * and the two sums are Stip's hint.
 */
const ofAmount: Skill = {
  id: 'frac.of',
  domain: 'fractions',
  levels: 4,
  pictured: () => true,
  stepMs: (level) => (level >= 3 ? 14000 : 10000),
  make(level: number, support: Support, rng: Rng): Exercise {
    const { n, d, whole, places } = amountOf(level, rng);
    const one = dec(Math.round((whole * 10 ** places) / d), places);
    const answer = dec(Math.round(one * 10 ** places) * n, places);
    const money = places === 2;
    const look = rng.pick(LOOKS);
    const head = money ? ['€', fmt(whole, 2)] : [fmt(whole)];
    const asked = sum(frac(n, d), word('word.of'), ...head);
    const pieceSum = small([...head, ':', d], one);
    const timesSum = small([n, '×', fmt(one, places)], answer);
    const unit = money ? '€' : '';
    // the whole amount over the whole bar, one piece's amount under the first piece, the answer under the coloured ones
    const notes = [note(0, d, whole, { places, unit }), note(0, 1, 'p', { side: 'under', places, unit })];
    if (n > 1) notes.push(note(0, n, 'sum', { side: 'under', places, unit }));
    const model = strip(look, [bar(d, n)], notes);
    const oneSlip = slip(one, 'sk.frac.of.one.slip', { n, d });
    if (support === 'see') {
      const story = say('sk.frac.of.see', { n, d, whole: money ? `€ ${fmt(whole, 2)}` : fmt(whole) });
      const first = step(sum(...head, ':', d), one, {
        places,
        ask: say('sk.frac.of.piece', { d }),
        hint: say('sk.frac.of.piece.hint', { d }),
        slot: 'p',
      });
      if (n === 1) return { story, model, steps: [first] };
      return {
        story,
        model,
        steps: [
          first,
          step(sum(n, '×', fmt(one, places)), answer, {
            places,
            ask: say('sk.frac.of.pieces', { n }),
            hint: say('sk.frac.of.pieces.hint', { n }),
            slips: [oneSlip],
            slot: 'sum',
          }),
        ],
      };
    }
    return {
      story: null,
      model: null,
      steps: [
        step(asked, answer, {
          places,
          hint: say(n === 1 ? 'sk.frac.of.hint.one' : 'sk.frac.of.hint', { n, d }),
          small: n === 1 ? [pieceSum] : [pieceSum, timesSum],
          slips: n === 1 ? [] : [oneSlip],
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------
// Helpers for the skills below

/** A number of the form "w n/d" as one token: 3, 3/4 or 2 1/4. */
const num = (w: number, n: number, d: number): string =>
  n === 0 ? fmt(w) : w === 0 ? frac(n, d) : mixed(w, n, d);

/** The same number inside a sentence. */
const txt = (w: number, n: number, d: number): string =>
  n === 0 ? fmt(w) : w === 0 ? `${n}/${d}` : `${fmt(w)} ${n}/${d}`;

/** The whole numbers from a to b. */
const upTo = (a: number, b: number): number[] =>
  Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

const isLowest = (n: number, d: number): boolean => gcd(n, d) === 1;

type Mark = LineModel['marks'][number];
type Jump = LineModel['jumps'][number];

/** A number line in d-ths with the whole numbers written; the ticks are left out when they would run together. */
const numberLine = (from: number, to: number, d: number, marks: Mark[], jumps: Jump[] = []): LineModel => ({
  type: 'line',
  from,
  to,
  minor: (to - from) * d <= 40 ? 1 / d : 0,
  major: 1,
  places: 0,
  numbers: 'major',
  marks,
  jumps,
});

/** A mark whose number the player fills in: a fraction, a mixed number, or a whole number when n is 0. */
const openMark = (slot: string, w: number, n: number, d: number): Mark => ({
  at: w + n / d,
  slot,
  label: null,
  frac: n === 0 ? null : { w, n, d },
});

const givenMark = (w: number, n: number, d: number): Mark => ({
  at: w + n / d,
  slot: null,
  label: num(w, n, d),
  frac: null,
});

const jump = (from: number, to: number, label: string | null, slot: string | null = null): Jump => ({
  from,
  to,
  label,
  slot,
});

/** a/d = ?/D: the same fraction in smaller pieces. */
const rename = (n: number, d: number, to: number, slot: string | null = null): ExStep =>
  step([frac(n, d), '=', frac('?', to)], (n * to) / d, {
    ask: say('sk.frac.rename', { d: to }),
    hint: say('sk.frac.rename.hint', { d, to, k: to / d }),
    small: n === 1 ? [] : [small([to, ':', d], to / d), small([n, '×', to / d], (n * to) / d)],
    slips: [slip(n, 'sk.frac.rename.slip', { k: to / d }), slip(n + to - d, 'sk.frac.rename.plus')],
    slot,
  });

/** The last step of a sum whose answer can be written smaller: w n/D = w ?/d. */
function simplifyStep(w: number, n: number, d: number): ExStep[] {
  const [sn, sd] = simplest(n, d);
  if (sd === d) return [];
  return [
    step([num(w, n, d), '=', w === 0 ? frac('?', sd) : mixed(w, '?', sd)], sn, {
      ask: say('sk.frac.simplify'),
      hint: say('sk.frac.simplify.hint', { d, to: sd }),
      small: [small([d, ':', sd], d / sd), small([n, ':', d / sd], sn)],
      slips: [slip(n, 'sk.frac.simplify.slip', { d })],
    }),
  ];
}

/** Things to eat or to pour, told in one sentence with numbers. */
interface Context {
  key: string;
  unit: string;
  look: StripLook;
}

// ---------------------------------------------------------------------------------------------------------

const FILL_PARTS: readonly (readonly number[])[] = [
  [2, 3, 4, 5, 6],
  [5, 6, 7, 8, 9, 10],
  [3, 4, 5, 6, 8, 10],
];

const FILL_CONTEXTS: readonly Context[] = [
  { key: 'sk.frac.fill.bottle', unit: 'l', look: 'plain' },
  { key: 'sk.frac.fill.ribbon', unit: 'm', look: 'ribbon' },
];
/** Lemonade is mostly water: only for a third of syrup or less. */
const FILL_SYRUP: Context = { key: 'sk.frac.fill.syrup', unit: 'l', look: 'plain' };

/** Filling up to one whole: 2/7 + ?/7 = 1. With the picture, first how many pieces the whole is. */
const fill: Skill = {
  id: 'frac.fill',
  domain: 'fractions',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 9000 : 7000),
  make(level, support, rng): Exercise {
    const d = rng.pick(FILL_PARTS[level - 1] ?? [4]);
    const n = rng.int(1, d - 1);
    const context =
      level === 3 ? rng.pick(3 * n <= d ? [...FILL_CONTEXTS, FILL_SYRUP] : FILL_CONTEXTS) : null;
    const look = context ? context.look : rng.pick(LOOKS);
    const story = context
      ? say(context.key, { n, d })
      : say('sk.frac.fill', { thing: ref(`thing.${look}`), n, d });
    const unit = context ? [context.unit] : [];
    // the same question from the other side, once the first one is known: 1 − 2/7
    const away = level === 2 && rng.chance(0.4);
    const tokens = away
      ? ['1', '−', frac(n, d), '=', frac('?', d)]
      : [frac(n, d), ...unit, '+', frac('?', d), ...unit, '=', '1', ...unit];
    const rest = step(tokens, d - n, {
      ask: say(context ? 'sk.frac.top' : 'sk.frac.fill.rest'),
      hint: say('sk.frac.fill.rest.hint', { d }),
      small: [small([d, '−', n], d - n)],
      slips: [slip(n, 'sk.frac.fill.rest.slip', { n }), slip(d, 'sk.frac.fill.rest.all', { d })],
      slot: support === 'see' ? 'rest' : null,
    });
    if (support === 'bare') return { story, model: null, steps: [rest] };
    return {
      story,
      model: strip(
        look,
        [bar(d, n)],
        [note(0, d, 'all'), note(0, n, n, { side: 'under' }), note(n, d, 'rest', { side: 'under' })],
      ),
      steps: [
        step(['1', '=', frac('?', d)], d, {
          ask: say('sk.frac.fill.all'),
          hint: say('sk.frac.fill.all.hint'),
          slips: [slip(1, 'sk.frac.fill.all.one'), slip(n, 'sk.frac.fill.all.slip', { n })],
          slot: 'all',
        }),
        rest,
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------

/** A fraction on the number line: which whole number comes before it, in how many pieces, how many along. */
const line: Skill = {
  id: 'frac.line',
  domain: 'fractions',
  levels: 3,
  pictured: () => false,
  stepMs: () => 8000,
  make(level, _support, rng): Exercise {
    const d = rng.pick(level === 1 ? [2, 3, 4, 5, 6, 8] : level === 2 ? [2, 3, 4, 5] : [6, 8, 10, 12]);
    const n = rng.int(1, d - 1);
    const w = level === 1 || (level === 3 && rng.chance(0.4)) ? 0 : rng.int(1, level === 2 ? 4 : 8);
    // sometimes two whole steps of the line are in sight, so that the place has to be found first
    const wide = w > 0 && rng.chance(0.5);
    const from = wide && rng.chance(0.5) ? w - 1 : w;
    const to = wide ? from + 2 : w + 1;
    const part = (a: number | '?' | '_', b: number | '?' | '_'): string =>
      w === 0 ? frac(a, b) : mixed(w, a, b);
    const steps: ExStep[] = [];
    if (w > 0)
      steps.push(
        step([mixed('?', '_', '_')], w, {
          ask: say('sk.frac.line.whole'),
          hint: say('sk.frac.line.whole.hint'),
          slips: [slip(w + 1, 'sk.frac.line.whole.slip', { n: w + 1 })],
          slot: 'm.w',
        }),
      );
    steps.push(
      step([part('_', '?')], d, {
        ask: say('sk.frac.line.parts', { a: w, b: w + 1 }),
        hint: say('sk.frac.line.parts.hint'),
        slips: [
          slip(d - 1, 'sk.frac.line.parts.ticks'),
          slip(d + 1, 'sk.frac.line.parts.ticks'),
          ...(wide ? [slip(2 * d, 'sk.frac.line.parts.wide', { a: w, b: w + 1 })] : []),
        ],
        slot: 'm.d',
      }),
      step([part('?', d)], n, {
        ask: say('sk.frac.line.along', { a: w }),
        hint: say('sk.frac.line.along.hint', { a: w }),
        slips: [
          slip(d - n, 'sk.frac.line.along.back', { a: w, b: w + 1 }),
          slip(n + 1, 'sk.frac.line.along.ticks', { a: w }),
        ],
        slot: 'm.n',
      }),
    );
    return { story: say('sk.frac.line'), model: numberLine(from, to, d, [openMark('m', w, n, d)]), steps };
  },
};

// ---------------------------------------------------------------------------------------------------------

/** Amounts many fractions can be taken of, and the bottom numbers that go into them. */
const HANDY: readonly { whole: number; parts: readonly number[] }[] = [
  { whole: 12, parts: [2, 3, 4, 6] },
  { whole: 20, parts: [2, 4, 5, 10] },
  { whole: 24, parts: [2, 3, 4, 6, 8, 12] },
  { whole: 30, parts: [3, 5, 6, 10] },
  { whole: 40, parts: [4, 5, 8, 10] },
  { whole: 60, parts: [3, 4, 5, 6, 10, 12] },
];

interface Pair {
  a: number;
  b: number;
  c: number;
  d: number;
}

/** Two fractions a/b and c/d that are not equal, both in their smallest form, on two different bottom numbers. */
const handyPairs = HANDY.map(({ whole, parts }) => ({
  whole,
  pairs: parts.flatMap((b) =>
    parts
      .filter((d) => d !== b)
      .flatMap((d) =>
        upTo(1, b - 1)
          .filter((a) => isLowest(a, b))
          .flatMap((a) =>
            upTo(1, d - 1)
              // close to each other: no pair that is settled at a glance
              .filter((c) => isLowest(c, d) && Math.abs(a / b - c / d) <= 0.25)
              .map((c): Pair => ({ a, b, c, d })),
          ),
      ),
  ),
}));

/**
 * Which is more? The answer is the fraction itself, typed. Level 1: the same pieces, so the top number counts.
 * Level 2: the same number of pieces, so the size of a piece counts. Level 3: both of a handy amount.
 */
const compare: Skill = {
  id: 'frac.compare',
  domain: 'fractions',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 12000 : 8000),
  make(level, support, rng): Exercise {
    const look = rng.pick(LOOKS);
    const see = support === 'see';
    if (level === 3) {
      const { whole, pairs } = rng.pick(handyPairs);
      const { a, b, c, d } = rng.pick(pairs);
      const one = (whole / b) * a;
      const two = (whole / d) * c;
      const [n, bottom, other] = one > two ? [a, b, d] : [c, d, b];
      const head = [frac(a, b), word('word.or'), frac(c, d), word('sk.frac.word.most')];
      const amount = (top: number, under: number, answer: number): ExStep =>
        step([frac(top, under), word('word.of'), fmt(whole)], answer, {
          ask: say('sk.frac.cmp.amount', { whole }),
          hint: say(top === 1 ? 'sk.frac.of.hint.one' : 'sk.frac.of.hint', { n: top, d: under }),
          small: [
            small([whole, ':', under], whole / under),
            ...(top > 1 ? [small([top, '×', whole / under], answer)] : []),
          ],
          slips: [slip(whole / under, 'sk.frac.of.one.slip', { n: top, d: under })],
        });
      return {
        story: say(see ? 'sk.frac.cmp.via' : 'sk.frac.cmp.most', { a: `${a}/${b}`, b: `${c}/${d}`, whole }),
        model: see
          ? strip(
              look,
              [bar(b, a, { label: 'fraction' }), bar(d, c, { label: 'fraction' })],
              [note(0, b, whole)],
            )
          : null,
        steps: [
          ...(see ? [amount(a, b, one), amount(c, d, two)] : []),
          step([...head, frac('_', '?')], bottom, {
            ask: say('sk.frac.cmp.bottom'),
            hint: say('sk.frac.cmp.via.hint', { whole }),
            small: see
              ? []
              : [
                  small([frac(a, b), word('word.of'), whole], one),
                  small([frac(c, d), word('word.of'), whole], two),
                  small([...head, frac('_', '?')], bottom),
                ],
            slips: [slip(other, 'sk.frac.cmp.via.slip', { whole })],
          }),
          step([...head, frac('?', bottom)], n, {
            ask: say('sk.frac.top'),
            hint: say('sk.frac.cmp.top.hint', { d: bottom }),
          }),
        ],
      };
    }

    // also asked for the smallest, so that "take the largest number" is not a trick that works
    const least = rng.chance(0.4);
    const joint = word(least ? 'sk.frac.word.least' : 'sk.frac.word.most');
    let pair: Pair;
    let answer: number;
    let last: string;
    let say2: { hint: Say; slips: Slip[] };
    if (level === 1) {
      const d = rng.int(3, 8);
      const [a = 1, c = 2] = rng.shuffle(upTo(1, d - 1));
      pair = { a, b: d, c, d };
      answer = least ? Math.min(a, c) : Math.max(a, c);
      last = frac('?', d);
      say2 = {
        hint: say('sk.frac.cmp.same.hint', { d }),
        slips: [slip(a + c - answer, least ? 'sk.frac.cmp.same.more' : 'sk.frac.cmp.same.less', { d })],
      };
    } else {
      const [b = 2, d = 3] = rng.shuffle([2, 3, 4, 5, 6, 7, 8]);
      const n = rng.int(1, Math.min(b, d, 5) - 1);
      pair = { a: n, b, c: n, d };
      answer = least ? Math.max(b, d) : Math.min(b, d);
      last = frac(n, '?');
      say2 = {
        hint: say(least ? 'sk.frac.cmp.size.hint.least' : 'sk.frac.cmp.size.hint', { n }),
        slips: [slip(b + d - answer, least ? 'sk.frac.cmp.size.more' : 'sk.frac.cmp.size.less')],
      };
    }
    const { a, b, c, d } = pair;
    return {
      story: say(least ? 'sk.frac.cmp.least' : 'sk.frac.cmp.most', { a: `${a}/${b}`, b: `${c}/${d}` }),
      model: see ? strip(look, [bar(b, a, { label: 'fraction' }), bar(d, c, { label: 'fraction' })]) : null,
      steps: [
        step([frac(a, b), word('word.or'), frac(c, d), joint, last], answer, {
          ask: say(level === 1 ? 'sk.frac.top' : 'sk.frac.bottom'),
          ...say2,
        }),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------

const WHOLE_STORIES: readonly { key: string; unit: string }[] = [
  { key: 'sk.frac.whole', unit: '' },
  { key: 'sk.frac.whole.points', unit: '' },
  { key: 'sk.frac.whole.route', unit: 'km' },
];

/** The whole from a part: 3/4 is 60, so one piece is 20 and the whole is 80. */
const wholeOf: Skill = {
  id: 'frac.whole',
  domain: 'fractions',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 3 ? 15000 : level === 2 ? 11000 : 8000),
  make(level, support, rng): Exercise {
    const d =
      level === 1 ? rng.int(2, 10) : level === 2 ? rng.pick([3, 4, 5, 6, 8, 10]) : rng.pick([3, 4, 5, 6, 8]);
    const n = level === 1 ? 1 : rng.pick(upTo(2, d - 1).filter((x) => isLowest(x, d)));
    const one =
      level === 1
        ? rng.int(2, 10)
        : level === 2
          ? rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20])
          : rng.pick([25, 30, 40, 50, 60, 75, 80, 90, 100, 120, 150, 200, 250, 300]);
    const part = n * one;
    const whole = d * one;
    const { key, unit } = rng.pick(WHOLE_STORIES);
    const story = say(key, { n, d, part });
    const wrongWay = Number.isInteger(part / d) ? [slip(part / d, 'sk.frac.whole.small', { part })] : [];
    const all = (tokens: string[], o: { slot: string | null; bare: boolean }): ExStep =>
      step(tokens, whole, {
        ask: say('sk.frac.whole.all'),
        hint: o.bare
          ? say(n === 1 ? 'sk.frac.whole.hint.one' : 'sk.frac.whole.hint', { n, d })
          : say('sk.frac.whole.all.hint', { d }),
        small: o.bare ? [...(n > 1 ? [small([part, ':', n], one)] : []), small([d, '×', one], whole)] : [],
        slips: [
          ...(n > 1 ? [slip(one, 'sk.frac.whole.one', { d })] : []),
          ...(n > 1 ? [slip(part * d, 'sk.frac.whole.times', { n, part })] : []),
          slip(part, 'sk.frac.whole.part', { n, d }),
          ...wrongWay,
        ],
        slot: o.slot,
      });
    if (support === 'bare')
      return {
        story,
        model: null,
        steps: [all([frac(n, d), word('word.of'), '?', '=', fmt(part)], { slot: null, bare: true })],
      };
    const notes = [note(0, d, 'all', { unit }), note(0, n, part, { side: 'under', unit })];
    if (n > 1) notes.push(note(0, 1, 'p', { side: 'under', unit }));
    const steps: ExStep[] = [];
    if (n > 1)
      steps.push(
        step(sum(part, ':', n), one, {
          ask: say('sk.frac.of.piece'),
          hint: say('sk.frac.whole.piece.hint', { n, part }),
          slips: wrongWay.map((s) => slip(s.typed, 'sk.frac.whole.piece.slip', { n, d, part })),
          slot: 'p',
        }),
      );
    steps.push(all(sum(d, '×', one), { slot: 'all', bare: false }));
    return { story, model: strip('plain', [bar(d, n)], notes), steps };
  },
};

// ---------------------------------------------------------------------------------------------------------

/** The whole numbers taken out of n/d, and the pieces that are left: two steps that belong together. */
function outOf(n: number, d: number, slots: { w: string | null; n: string | null }): ExStep[] {
  const w = Math.floor(n / d);
  const r = n % d;
  const wholes = step([frac(n, d), '=', r === 0 ? '?' : mixed('?', '_', d)], w, {
    ask: say('sk.frac.mixed.wholes'),
    hint: say('sk.frac.mixed.wholes.hint', { d }),
    small: [small([w * d, ':', d], w)],
    slips: [
      slip(w + 1, 'sk.frac.mixed.wholes.many', { n, d }),
      slip(w - 1, 'sk.frac.mixed.wholes.few', { d }),
      slip(n, 'sk.frac.mixed.wholes.pieces', { n, d }),
      slip(r, 'sk.frac.mixed.wholes.rest', { d }),
    ],
    slot: slots.w,
  });
  if (r === 0) return [wholes];
  return [
    wholes,
    step([frac(n, d), '=', mixed(w, '?', d)], r, {
      ask: say('sk.frac.mixed.rest'),
      hint: say('sk.frac.mixed.rest.hint', { w, d }),
      small: [small([w, '×', d], w * d), small([n, '−', w * d], r)],
      slips: [
        slip(n, 'sk.frac.mixed.rest.slip', { n }),
        slip(d - r, 'sk.frac.mixed.rest.missing'),
        slip(n - w, 'sk.frac.mixed.rest.minus', { d }),
      ],
      slot: slots.n,
    }),
  ];
}

/** Taking the wholes out of a fraction (17/3 = 5 2/3), and at the last level putting them back in. */
const mixedNumber: Skill = {
  id: 'frac.mixed',
  domain: 'fractions',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 9000 : 12000),
  make(level, support, rng): Exercise {
    const see = support === 'see';
    if (level === 3) {
      const d = rng.pick(see ? [2, 3, 4, 5, 6, 8] : [2, 3, 4, 5, 6, 7, 8, 9, 10]);
      const w = rng.int(1, see ? 5 : 8);
      const r = rng.int(1, d - 1);
      const n = w * d + r;
      const slips = [
        slip(w * d, 'sk.frac.mixed.back.forgot', { d }),
        slip(w + r, 'sk.frac.mixed.back.plus', { d }),
        // 1 × r and w × 1 are more likely a number that was copied
        w > 1 && r > 1
          ? slip(w * r, 'sk.frac.mixed.back.times', { w, r, d })
          : slip(w * r, 'sk.frac.mixed.back.plus', { d }),
      ];
      const story = say('sk.frac.mixed.back', { d });
      if (!see)
        return {
          story,
          model: null,
          steps: [
            step([mixed(w, r, d), '=', frac('?', d)], n, {
              ask: say('sk.frac.top'),
              hint: say('sk.frac.mixed.back.hint', { w, d }),
              small: [small([w, '×', d], w * d), small([w * d, '+', r], n)],
              slips,
            }),
          ],
        };
      return {
        story,
        model: numberLine(w - 1, w + 1, d, [
          { at: w, slot: 'a', label: null, frac: { w: 0, n: w * d, d } },
          { at: w + r / d, slot: 'b', label: null, frac: { w: 0, n, d } },
        ]),
        steps: [
          step([fmt(w), '=', frac('?', d)], w * d, {
            ask: say('sk.frac.mixed.back.wholes', { d }),
            hint: say('sk.frac.mixed.back.wholes.hint', { d }),
            slips: [
              slip(w, 'sk.frac.mixed.back.wholes.slip', { d }),
              slip(d, 'sk.frac.mixed.back.wholes.one', { d }),
            ],
            slot: 'a.n',
          }),
          step([mixed(w, r, d), '=', frac('?', d)], n, {
            ask: say('sk.frac.mixed.back.all'),
            hint: say('sk.frac.mixed.back.all.hint', { n: w * d, r }),
            slips,
            slot: 'b.n',
          }),
        ],
      };
    }
    const d = rng.pick(level === 1 ? [2, 3, 4, 5, 6, 8] : [3, 4, 5, 6, 7, 8, 9, 10]);
    const w = level === 1 ? rng.int(1, see ? 3 : 4) : rng.int(see ? 2 : 4, see ? 6 : 9);
    // now and then the pieces come out even: 30/10 = 3
    const r = level === 2 && !see && rng.chance(0.12) ? 0 : rng.int(1, d - 1);
    const n = w * d + r;
    if (!see) return { story: say('sk.frac.mixed'), model: null, steps: outOf(n, d, { w: null, n: null }) };
    if (level === 1) {
      const bars = upTo(0, w).map((i) =>
        i < w ? bar(d, d) : bar(d, r, { label: 'fraction', labelSlot: 'f' }),
      );
      return {
        story: say('sk.frac.mixed.see', { n, d }),
        model: strip(rng.pick(LOOKS), bars),
        steps: outOf(n, d, { w: 'f.w', n: 'f.n' }),
      };
    }
    return {
      story: say('sk.frac.mixed.jumps', { d }),
      // numbers at the ends only and a last, smaller jump: the wholes are counted, not read off
      model: {
        ...numberLine(
          0,
          w + 1,
          d,
          [openMark('m', w, r, d)],
          [...upTo(0, w - 1).map((i) => jump(i, i + 1, `${d}/${d}`)), jump(w, w + r / d, null)],
        ),
        numbers: 'ends',
      },
      steps: outOf(n, d, { w: 'm.w', n: 'm.n' }),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------

/** Fractions that can be written smaller: [top, bottom], bottom number up to `max`. */
const reducible = (bottoms: readonly number[]): [number, number][] =>
  bottoms.flatMap((d) =>
    upTo(2, d - 1)
      .filter((n) => !isLowest(n, d))
      .map((n): [number, number] => [n, d]),
  );
const REDUCE_SMALL = reducible([4, 6, 8, 9, 10, 12]);
const REDUCE_MORE = reducible([8, 9, 10, 12, 15, 16, 18, 20, 24]);
/** Hundredths and thousandths by their smallest form, whose bottom number is the first of each pair. */
const REDUCE_LARGE: readonly (readonly [number, number])[] = [
  [4, 100],
  [5, 100],
  [10, 100],
  [20, 100],
  [25, 100],
  [4, 1000],
  [5, 1000],
  [8, 1000],
  [8, 1000],
  [20, 1000],
];

/** The number that top and bottom are divided by, when it is right but there is a larger one. */
const commonDivisors = (n: number, d: number): number[] =>
  upTo(2, gcd(n, d) - 1).filter((k) => n % k === 0 && d % k === 0);

/** n/d in its smallest form, bottom number first. */
function smallestForm(n: number, d: number, see: boolean): ExStep[] {
  const by = gcd(n, d);
  const [sn, sd] = simplest(n, d);
  const larger = commonDivisors(n, d);
  const steps: ExStep[] = [];
  if (see)
    steps.push(
      step([word('sk.frac.small.by'), '?'], by, {
        ask: say('sk.frac.small.by.ask', { n, d }),
        hint: say('sk.frac.small.by.hint', { n, d }),
        slips: [
          slip(1, 'sk.frac.small.by.one'),
          ...larger.map((k) => slip(k, 'sk.frac.small.by.slip', { k })),
        ],
      }),
    );
  const bottom = see ? sum(d, ':', by) : [frac(n, d), '=', frac('_', '?')];
  const top = see ? sum(n, ':', by) : [frac(n, d), '=', frac('?', sd)];
  steps.push(
    step(bottom, sd, {
      ask: say('sk.frac.bottom'),
      hint: say(see ? 'sk.frac.small.same.hint' : 'sk.frac.small.hint', { n, d, k: by }),
      small: see ? [] : [small([d, ':', by], sd)],
      slips: [
        ...larger.map((k) => slip(d / k, 'sk.frac.small.more', { d: d / k })),
        slip(by, 'sk.frac.small.divisor', { k: by }),
        slip(d, 'sk.frac.small.not', { n, d }),
      ],
      slot: see ? 'f.d' : null,
    }),
    step(top, sn, {
      ask: say('sk.frac.top'),
      hint: say('sk.frac.small.same.hint', { k: by }),
      small: see ? [] : [small([n, ':', by], sn)],
      slips: [
        slip(n, 'sk.frac.small.top', { d, to: sd }),
        slip(n - (d - sd), 'sk.frac.equal.minus'),
        slip(by, 'sk.frac.small.divisor', { k: by }),
      ],
      slot: see ? 'f.n' : null,
    }),
  );
  return steps;
}

/**
 * Equal fractions. Level 1: the same length in smaller pieces, on two strips. Level 2: a missing number, top
 * or bottom, up or down. Levels 3 and 4: the smallest form.
 */
const equal: Skill = {
  id: 'frac.equal',
  domain: 'fractions',
  levels: 4,
  pictured: (level) => level < 4,
  stepMs: (level) => (level === 1 ? 9000 : level === 4 ? 16000 : 12000),
  make(level, support, rng): Exercise {
    const see = support === 'see' && level < 4;
    const look = rng.pick(LOOKS);
    if (level >= 3) {
      let n: number;
      let d: number;
      if (level === 3) [n, d] = rng.pick(see ? REDUCE_SMALL : REDUCE_MORE);
      else {
        const [sd, whole] = rng.pick(REDUCE_LARGE);
        const sn = rng.pick(upTo(1, sd - 1).filter((x) => isLowest(x, sd)));
        [n, d] = [(sn * whole) / sd, whole];
      }
      const [sn, sd] = simplest(n, d);
      return {
        story: say('sk.frac.simplify'),
        model: see
          ? strip(look, [
              bar(d, n, { label: 'fraction' }),
              bar(sd, sn, { cuts: false, label: 'fraction', labelSlot: 'f' }),
            ])
          : null,
        steps: smallestForm(n, d, see),
      };
    }
    const d = rng.pick(level === 1 ? [2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8]);
    const n = rng.pick(upTo(1, d - 1).filter((x) => isLowest(x, d)));
    const k = rng.int(
      2,
      Math.min(Math.floor((level === 1 || see ? 12 : 40) / d), level === 1 ? 4 : see ? 6 : 8),
    );
    const N = n * k;
    const D = d * k;
    if (level === 1) {
      const answer = step([frac(n, d), '=', frac('?', D)], N, {
        ask: say(see ? 'sk.frac.equal.long' : 'sk.frac.top', { n, d, to: D }),
        hint: say(see ? 'sk.frac.equal.long.hint' : 'sk.frac.rename.hint', { d, to: D, k }),
        small: see ? [] : [small([D, ':', d], k), ...(n > 1 ? [small([n, '×', k], N)] : [])],
        slips: [
          slip(n, 'sk.frac.rename.slip', { k }),
          slip(n + D - d, 'sk.frac.rename.plus'),
          slip(k, 'sk.frac.equal.one', { n, d, k }),
        ],
        slot: see ? 'f.n' : null,
      });
      return {
        story: say('sk.frac.equal'),
        model: see
          ? strip(look, [
              bar(d, n, { label: 'fraction' }),
              // not coloured: the player finds how many of these are as long as the piece above
              bar(D, 0, { label: 'fraction', labelSlot: 'f' }),
            ])
          : null,
        steps: [answer],
      };
    }
    // level 2: from (a, b) to (c, e); one of c and e is the box
    const down = rng.chance(0.4);
    const top = rng.chance(0.5);
    const [a, b, c, e] = down ? [N, D, n, d] : [n, d, N, D];
    const [x, y] = top ? [b, e] : [a, c];
    const [from, to] = top ? [a, c] : [b, e];
    const op = down ? ':' : '×';
    const answer = step([frac(a, b), '=', top ? frac('?', e) : frac(c, '?')], to, {
      ask: say(top ? 'sk.frac.top' : 'sk.frac.bottom'),
      hint: see
        ? say(down ? 'sk.frac.small.same.hint' : 'sk.frac.equal.same.hint', { k })
        : say(down ? 'sk.frac.equal.down.hint' : 'sk.frac.equal.up.hint', { a: x, b: y }),
      small: see ? [] : [small([x, op, '?', '=', y], k), small([from, op, k], to)],
      slips: [
        slip(from, 'sk.frac.equal.copy'),
        slip(from + y - x, down ? 'sk.frac.equal.minus' : 'sk.frac.rename.plus'),
        slip(k, 'sk.frac.equal.factor', { k }),
      ],
      slot: see ? (top ? 'f.n' : 'f.d') : null,
    });
    if (!see) return { story: say('sk.frac.equal'), model: null, steps: [answer] };
    return {
      story: say('sk.frac.equal'),
      model: strip(look, [
        bar(b, a, { label: 'fraction' }),
        bar(e, c, { cuts: false, label: 'fraction', labelSlot: 'f' }),
      ]),
      steps: [
        step(sum(x, op, '?', '=', y), k, {
          ask: say(down ? 'sk.frac.equal.by' : 'sk.frac.equal.times', { a: x, b: y }),
          hint: say(down ? 'sk.frac.equal.by.hint' : 'sk.frac.equal.times.hint', { a: x, b: y }),
          slips: [slip(Math.abs(y - x), 'sk.frac.equal.gap')],
        }),
        answer,
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------

/** a/d1 and b/d2, to be added or taken from each other. */
interface Terms {
  minus: boolean;
  a: number;
  d1: number;
  b: number;
  d2: number;
}

/** Every pair of fractions on these bottom numbers that adds up to less than one, or leaves more than nothing. */
const termsOn = (bottoms: readonly (readonly [number, number])[]): Terms[] =>
  bottoms.flatMap(([d1, d2]) =>
    upTo(1, d1 - 1)
      .filter((a) => isLowest(a, d1))
      .flatMap((a) =>
        upTo(1, d2 - 1)
          .filter((b) => isLowest(b, d2))
          .flatMap((b) => {
            const out: Terms[] = [];
            if (a * d2 + b * d1 < d1 * d2) out.push({ minus: false, a, d1, b, d2 });
            if (a * d2 > b * d1) out.push({ minus: true, a, d1, b, d2 });
            if (a * d2 < b * d1) out.push({ minus: true, a: b, d1: d2, b: a, d2: d1 });
            return out;
          }),
      ),
  );
const FITS: readonly (readonly [number, number])[] = [
  [2, 4],
  [2, 6],
  [2, 8],
  [2, 10],
  [3, 6],
  [3, 9],
  [3, 12],
  [4, 8],
  [4, 12],
  [5, 10],
  [6, 12],
];
const NEW: readonly (readonly [number, number])[] = [
  [2, 3],
  [2, 5],
  [3, 4],
  [3, 5],
  [4, 5],
  [4, 6],
];
const TERMS_FIT = termsOn(FITS);
const TERMS_NEW = termsOn(NEW);

/** Asks for the bottom number both fractions can be written on. */
function commonStep(tokens: string[], d1: number, d2: number, minus: boolean, slot: string | null): ExStep {
  const D = lcm(d1, d2);
  return step(tokens, D, {
    ask: say('sk.frac.common'),
    hint: say(D === d1 || D === d2 ? 'sk.frac.common.fits' : 'sk.frac.common.hint', {
      a: Math.min(d1, d2),
      b: Math.max(d1, d2),
    }),
    slips: [
      // copied from one fraction, before anything else: 8 − 4 is also the 4 of 3/4
      slip(d1, 'sk.frac.common.slip', { d: d1, other: d2 }),
      slip(d2, 'sk.frac.common.slip', { d: d2, other: d1 }),
      slip(minus ? Math.abs(d1 - d2) : d1 + d2, minus ? 'sk.frac.common.minus' : 'sk.frac.common.plus'),
      ...[2, 3, 4].map((k) => slip(k * D, 'sk.frac.common.large', { d: k * D })),
    ],
    slot,
  });
}

/**
 * What goes wrong in the top number of a sum of two fractions A/D and B/D. The terms themselves come first:
 * in 2/6 + 1/6 a typed 1 is the second fraction, not 2 − 1.
 */
const topSlips = (A: number, B: number, minus: boolean): Slip[] => [
  slip(A, 'sk.frac.sum.first'),
  slip(B, 'sk.frac.sum.second'),
  slip(minus ? A + B : Math.abs(A - B), minus ? 'sk.frac.sum.isminus' : 'sk.frac.sum.isplus'),
];

/** The little story of a sum of two fractions: two jugs, or none. */
const sumStory = (minus: boolean, jug: boolean, a: string, b: string): Say =>
  jug
    ? say(minus ? 'sk.frac.sum.pour' : 'sk.frac.sum.jugs', { a, b })
    : say(minus ? 'sk.frac.sum.minus' : 'sk.frac.sum.plus');

function addsubSame(level: number, see: boolean, rng: Rng): Exercise {
  const d = rng.int(level === 1 ? 4 : 3, 10);
  const minus = rng.chance(0.45);
  const jug = d !== 7 && d !== 9 && rng.chance(0.4);
  const unit = jug ? ['l'] : [];
  const look = jug ? 'plain' : rng.pick(LOOKS);
  if (level === 1) {
    // the sum is one whole at most; what is left is something
    const total = rng.int(3, d);
    const small1 = rng.int(1, total - 1);
    const [a, b] = minus ? [total, small1] : [total - small1, small1];
    const answer = minus ? a - b : a + b;
    const last = step(
      [frac(a, d), ...unit, minus ? '−' : '+', frac(b, d), ...unit, '=', frac('?', d), ...unit],
      answer,
      {
        ask: say('sk.frac.top'),
        hint: say(minus ? 'sk.frac.sum.same.minus' : 'sk.frac.sum.same.plus', { d }),
        small: see ? [] : [small([a, minus ? '−' : '+', b], answer)],
        slips: topSlips(a, b, minus),
        slot: see ? 'sum' : null,
      },
    );
    const model = minus
      ? // the pieces that go away are in the second colour
        strip(
          look,
          [bar(d, answer, { more: b })],
          [note(0, a, a), note(answer, a, b, { side: 'under' }), note(0, answer, 'sum', { side: 'under' })],
        )
      : strip(
          look,
          [bar(d, a, { more: b })],
          [note(0, a, a), note(a, answer, b), note(0, answer, 'sum', { side: 'under' })],
        );
    return {
      story: sumStory(minus, jug, `${a}/${d}`, `${b}/${d}`),
      model: see ? model : null,
      steps: [last],
    };
  }
  // past one whole: 1 r/d is d + r pieces
  const r = rng.int(1, d - 2);
  const pieces = d + r;
  if (minus) {
    const b = rng.int(r + 1, d - 1);
    const answer = pieces - b;
    const last = step(
      [mixed(1, r, d), ...unit, '−', frac(b, d), ...unit, '=', frac('?', d), ...unit],
      answer,
      {
        ask: say('sk.frac.top'),
        hint: see ? say('sk.frac.sum.take', { n: pieces, b }) : say('sk.frac.sum.open', { d }),
        small: see
          ? []
          : [small([mixed(1, r, d), '=', frac('?', d)], pieces), small([pieces, '−', b], answer)],
        slips: [slip(b - r, 'sk.frac.sum.turned', { r, b }), ...topSlips(pieces, b, true)],
        slot: see ? 'sum' : null,
      },
    );
    return {
      story: sumStory(true, jug, txt(1, r, d), `${b}/${d}`),
      model: see
        ? strip(
            look,
            [bar(d, answer, { more: d - answer }), bar(d, 0, { more: r })],
            [note(0, answer, 'sum', { side: 'under' })],
          )
        : null,
      steps: see
        ? [
            step([mixed(1, r, d), '=', frac('?', d)], pieces, {
              ask: say('sk.frac.mixed.back.wholes', { d }),
              hint: say('sk.frac.sum.open', { d }),
              slips: [
                slip(r, 'sk.frac.mixed.back.plus', { d }),
                slip(r + 1, 'sk.frac.mixed.back.plus', { d }),
              ],
            }),
            last,
          ]
        : [last],
    };
  }
  const a = rng.int(r + 1, d - 1);
  const b = pieces - a;
  const head = [frac(a, d), ...unit, '+', frac(b, d), ...unit, '='];
  const slotOf = (s: string): string | null => (see ? s : null);
  const model = strip(look, [
    bar(d, a, { more: d - a }),
    bar(d, 0, { more: r, label: 'fraction', labelSlot: 'f' }),
  ]);
  const wholes = step([...(see ? [frac(pieces, d), '='] : head), mixed('?', '_', d)], 1, {
    ask: say('sk.frac.mixed.wholes'),
    hint: say('sk.frac.mixed.wholes.hint', { d }),
    small: see ? [] : [small([a, '+', b], pieces), small([d, ':', d], 1)],
    slips: [slip(pieces, 'sk.frac.mixed.wholes.pieces', { n: pieces, d }), slip(2, 'sk.frac.sum.two', { d })],
    slot: slotOf('f.w'),
  });
  const rest = step([...(see ? [frac(pieces, d), '='] : head), mixed(1, '?', d)], r, {
    ask: say('sk.frac.mixed.rest'),
    hint: say('sk.frac.mixed.rest.hint', { w: 1, d }),
    small: see ? [] : [small([a, '+', b], pieces), small([pieces, '−', d], r)],
    slips: [
      slip(pieces, 'sk.frac.mixed.rest.slip', { n: pieces }),
      slip(d - r, 'sk.frac.mixed.rest.missing'),
    ],
    slot: slotOf('f.n'),
  });
  return {
    story: sumStory(false, jug, `${a}/${d}`, `${b}/${d}`),
    model: see ? model : null,
    steps: see
      ? [
          step([...head, frac('?', d)], pieces, {
            ask: say('sk.frac.top'),
            hint: say('sk.frac.sum.same.plus', { d }),
            slips: topSlips(a, b, false),
          }),
          wholes,
          rest,
        ]
      : [wholes, rest],
  };
}

function addsubOther(level: number, see: boolean, rng: Rng): Exercise {
  const { minus, a, d1, b, d2 } = rng.pick(level === 3 ? TERMS_FIT : TERMS_NEW);
  const D = lcm(d1, d2);
  const A = (a * D) / d1;
  const B = (b * D) / d2;
  const answer = minus ? A - B : A + B;
  const op = minus ? '−' : '+';
  const jug = level === 3 && D !== 9 && rng.chance(0.4);
  const head = [frac(a, d1), op, frac(b, d2), '='];
  const look = jug ? 'plain' : rng.pick(LOOKS);
  const renames = [...(d1 === D ? [] : [rename(a, d1, D)]), ...(d2 === D ? [] : [rename(b, d2, D)])];
  const last = step([...(see ? [frac(A, D), op, frac(B, D), '='] : head), frac('?', D)], answer, {
    ask: say('sk.frac.top'),
    hint: say(
      see ? (minus ? 'sk.frac.sum.same.minus' : 'sk.frac.sum.same.plus') : 'sk.frac.sum.rename.hint',
      { d: D },
    ),
    small: see
      ? []
      : [
          ...renames.map((r) => ({ tokens: r.tokens, expected: r.expected, against: null })),
          small([A, op, B], answer),
        ],
    slips: [
      ...(see ? [] : [slip(minus ? Math.abs(a - b) : a + b, 'sk.frac.sum.raw', { d: D })]),
      ...topSlips(A, B, minus),
    ],
    slot: see ? 'sum.n' : null,
  });
  // the two fractions, and under them one bar with both on it: the second term in its own colour
  const model = strip(look, [
    bar(d1, a, { label: 'fraction' }),
    bar(d2, b, { label: 'fraction' }),
    bar(D, minus ? answer : A, { more: B, cuts: false, label: 'fraction', labelSlot: 'sum' }),
  ]);
  return {
    story: sumStory(minus, jug, `${a}/${d1}`, `${b}/${d2}`),
    model: see ? model : null,
    steps: [
      commonStep([...head, frac('_', '?')], d1, d2, minus, see ? 'sum.d' : null),
      ...(see ? renames : []),
      last,
      ...simplifyStep(0, answer, D),
    ],
  };
}

/** The fraction parts of a sum of mixed numbers. The first may be nothing: 3 − 1 1/3. */
const MIXED_TERMS: readonly Terms[] = [
  ...[3, 4, 5, 6, 8].map((d) => [d, d] as const),
  ...([
    [2, 4],
    [4, 2],
    [2, 6],
    [3, 6],
    [6, 3],
    [4, 8],
    [8, 4],
    [2, 8],
  ] as const),
  ...([
    [2, 3],
    [3, 2],
    [3, 4],
    [4, 3],
    [2, 5],
    [3, 5],
  ] as const),
].flatMap(([d1, d2]) =>
  upTo(0, d1 - 1)
    .filter((a) => a === 0 || isLowest(a, d1))
    .flatMap((a) =>
      upTo(1, d2 - 1)
        .filter((b) => isLowest(b, d2))
        .flatMap((b) =>
          [true, false]
            .filter(
              (minus) =>
                (a > 0 || (minus && d1 === d2)) && (minus ? a * d2 !== b * d1 : a * d2 + b * d1 !== d1 * d2),
            )
            .map((minus): Terms => ({ minus, a, d1, b, d2 })),
        ),
    ),
);

/** Mixed numbers: the wholes and the fractions apart, and one whole more or less when the fractions ask for it. */
function addsubMixed(see: boolean, rng: Rng): Exercise {
  const { minus, a, d1, b, d2 } = rng.pick(MIXED_TERMS);
  const w2 = rng.int(0, 3);
  const w1 = minus ? w2 + rng.int(2, 4) : rng.int(w2 > 0 ? 0 : 1, 5);
  const D = lcm(d1, d2);
  const A = (a * D) / d1;
  const B = (b * D) / d2;
  const op = minus ? '−' : '+';
  const pieces = minus ? A - B : A + B;
  // the fractions make a whole together, or a whole has to be cut for them
  const over = pieces > D ? 1 : pieces < 0 ? -1 : 0;
  const r = pieces - over * D;
  const w = (minus ? w1 - w2 : w1 + w2) + over;
  const head = [num(w1, a, d1), op, num(w2, b, d2), '='];
  const plain = minus ? w1 - w2 : w1 + w2;
  const wholesSmall = [
    ...(over === 1 ? [small([frac(A, D), '+', frac(B, D), '=', frac('?', D)], pieces)] : []),
    ...(w1 > 0 && w2 > 0 ? [small([w1, op, w2], plain)] : []),
    ...(over !== 0 ? [small([plain, over > 0 ? '+' : '−', 1], w)] : []),
  ];
  const renames = [
    ...(d1 === D || a === 0 ? [] : [rename(a, d1, D)]),
    ...(d2 === D ? [] : [rename(b, d2, D)]),
  ];
  const restSmall = [
    ...renames.map((x) => ({ tokens: x.tokens, expected: x.expected, against: null })),
    ...(over === 1
      ? [small([A, '+', B], pieces), small([pieces, '−', D], r)]
      : over === -1
        ? [...(A > 0 ? [small([D, '+', A], D + A)] : []), small([D + A, '−', B], r)]
        : [small([A, op, B], r)]),
  ];
  const steps: ExStep[] = [];
  if (d1 !== d2) steps.push(commonStep([...head, mixed('_', '_', '?')], d1, d2, minus, see ? 'e.d' : null));
  if (see) steps.push(...renames);
  steps.push(
    step([...head, mixed('?', '_', D)], w, {
      ask: say('sk.frac.sum.wholes'),
      hint: say(
        over === 1
          ? 'sk.frac.sum.wholes.over'
          : over === -1
            ? 'sk.frac.sum.wholes.cut'
            : 'sk.frac.sum.wholes.hint',
      ),
      small: wholesSmall,
      slips:
        over === 0
          ? [slip(w + 1, 'sk.frac.sum.wholes.none'), slip(w - 1, 'sk.frac.sum.wholes.none')]
          : [slip(plain, over > 0 ? 'sk.frac.sum.wholes.over' : 'sk.frac.sum.wholes.cut')],
      slot: see ? 'e.w' : null,
    }),
    step([...head, mixed(w, '?', D)], r, {
      ask: say('sk.frac.sum.rest'),
      hint: say(
        over === 1 ? 'sk.frac.sum.rest.over' : over === -1 ? 'sk.frac.sum.rest.cut' : 'sk.frac.sum.rest.hint',
        { d: D },
      ),
      small: restSmall,
      slips: [
        ...(over === 1 ? [slip(pieces, 'sk.frac.mixed.rest.slip', { n: pieces })] : []),
        ...(over === -1 && A > 0 ? [slip(B - A, 'sk.frac.sum.turned', { r: A, b: B })] : []),
        ...(d1 !== d2 ? [slip(minus ? Math.abs(a - b) : a + b, 'sk.frac.sum.raw', { d: D })] : []),
        // 3 − 1 5/8 has no first fraction: the pieces come off a whole
        ...(A === 0 ? [slip(B, 'sk.frac.sum.from.whole', { b: B, d: D })] : topSlips(A, B, minus)),
      ],
      slot: see ? 'e.n' : null,
    }),
    ...simplifyStep(w, r, D),
  );
  const story = say(minus ? 'sk.frac.sum.minus' : 'sk.frac.sum.plus');
  if (!see) return { story, model: null, steps };
  // jumps on the number line: the wholes first, then the fraction
  const start = w1 + a / d1;
  const end = w + r / D;
  const between = minus ? start - w2 : start + w2;
  const jumps = [
    ...(w2 > 0 ? [jump(start, between, `${op} ${w2}`)] : []),
    jump(between, end, `${op} ${b}/${d2}`),
  ];
  const model: Model = numberLine(
    Math.floor(Math.min(start, end)),
    Math.ceil(Math.max(start, end)),
    D,
    [givenMark(w1, a, d1), openMark('e', w, r, D)],
    jumps,
  );
  return { story, model, steps };
}

/** Adding and taking away: the same pieces first, then pieces that have to be made the same. */
const addsub: Skill = {
  id: 'frac.addsub',
  domain: 'fractions',
  levels: 5,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 8000 : level === 2 ? 10000 : level === 5 ? 15000 : 13000),
  make(level, support, rng): Exercise {
    const see = support === 'see';
    if (level <= 2) return addsubSame(level, see, rng);
    return level === 5 ? addsubMixed(see, rng) : addsubOther(level, see, rng);
  },
};

// ---------------------------------------------------------------------------------------------------------

const TIMES_STORIES = ['sk.frac.times.soup', 'sk.frac.times.bow', 'sk.frac.times.plain'] as const;

/** The marks and jumps of k × (w n/d): k equal jumps from 0, with the place where they end. */
function timesLine(k: number, w: number, n: number, d: number): LineModel {
  const one = w * d + n;
  const total = k * one;
  return numberLine(
    0,
    Math.ceil(total / d),
    d,
    [openMark('e', Math.floor(total / d), total % d, d)],
    upTo(0, k - 1).map((i) => jump((i * one) / d, ((i + 1) * one) / d, txt(w, n, d))),
  );
}

function timesPiece(see: boolean, rng: Rng): Exercise {
  const d = rng.int(3, 10);
  const k = rng.int(2, d - 1);
  const look = rng.pick(LOOKS);
  const head = [fmt(k), '×', frac(1, d), '='];
  // 4 × 1/6 made smaller at once is 2/3
  const [, early] = simplest(k, d);
  return {
    story: see
      ? say('sk.frac.times.pieces', { k, d, thing: ref(`thing.${look}`) })
      : say(rng.pick(TIMES_STORIES), { k, b: `1/${d}` }),
    model: see ? strip(look, [bar(d, k, { label: 'fraction', labelSlot: 'f' })]) : null,
    steps: [
      step([...head, frac('_', '?')], d, {
        ask: say('sk.frac.times.bottom'),
        hint: say('sk.frac.times.bottom.hint'),
        slips: [
          slip(k * d, 'sk.frac.times.bottom.slip', { d }),
          slip(k, 'sk.frac.times.bottom.count', { k }),
          slip(early, 'sk.frac.times.bottom.early', { d }),
        ],
        slot: see ? 'f.d' : null,
      }),
      step([...head, frac('?', d)], k, {
        ask: say('sk.frac.top'),
        hint: say('sk.frac.times.top.hint', { d }),
        slips: [slip(1, 'sk.frac.times.top.one', { k }), slip(k + 1, 'sk.frac.times.top.plus', { k })],
        slot: see ? 'f.n' : null,
      }),
    ],
  };
}

function timesFraction(see: boolean, rng: Rng): Exercise {
  const d = rng.pick([3, 4, 5, 6, 8]);
  const n = rng.pick(upTo(2, d - 1).filter((x) => isLowest(x, d)));
  // past one whole, and with the picture not so far that the line gets crowded
  const k = rng.pick(upTo(2, see ? 6 : 9).filter((x) => x * n >= d && x * n <= (see ? 5 : 8) * d));
  const top = k * n;
  const w = Math.floor(top / d);
  const r = top % d;
  const story = say(rng.pick(TIMES_STORIES), { k, b: `${n}/${d}` });
  const head = [fmt(k), '×', frac(n, d), '='];
  if (see)
    return {
      story,
      model: timesLine(k, 0, n, d),
      steps: [
        step([...head, frac('?', d)], top, {
          ask: say('sk.frac.top'),
          hint: say('sk.frac.times.many.hint', { k, n }),
          slips: [slip(k + n, 'sk.frac.times.plus', { k, n }), slip(n, 'sk.frac.times.top.one', { k })],
        }),
        ...outOf(top, d, { w: r === 0 ? 'e' : 'e.w', n: 'e.n' }),
      ],
    };
  const times = small([k, '×', n], top);
  const [wholes, rest] = outOf(top, d, { w: null, n: null });
  const steps: ExStep[] = [];
  if (wholes)
    steps.push({
      ...wholes,
      tokens: [...head, r === 0 ? '?' : mixed('?', '_', d)],
      hint: { say: say('sk.frac.times.many.out', { k, n, d }), steps: [times, ...wholes.hint.steps] },
    });
  if (rest)
    steps.push({
      ...rest,
      tokens: [...head, mixed(w, '?', d)],
      hint: { say: rest.hint.say, steps: [times, ...rest.hint.steps] },
    });
  return { story, model: null, steps };
}

function timesMixed(see: boolean, rng: Rng): Exercise {
  const d = rng.pick([2, 3, 4, 5, 6, 8]);
  const n = rng.pick(upTo(1, d - 1).filter((x) => isLowest(x, d)));
  const w = rng.int(1, see ? 2 : 6);
  const k = rng.int(2, see ? 4 : 6);
  const top = k * n;
  const extra = Math.floor(top / d);
  const r = top % d;
  const total = k * w + extra;
  // nobody ties a bow with 5 2/5 metres of ribbon
  const story = say(w > 2 ? 'sk.frac.times.plain' : rng.pick(TIMES_STORIES), { k, b: txt(w, n, d) });
  const head = [fmt(k), '×', mixed(w, n, d), '='];
  const wholesFirst = small([k, '×', w], k * w);
  const pieces = small([k, '×', frac(n, d), '=', frac('?', d)], top);
  const steps: ExStep[] = [];
  if (see)
    steps.push(
      step(sum(k, '×', w), k * w, {
        ask: say('sk.frac.times.split.wholes'),
        hint: say('sk.frac.times.split.hint', { w, b: `${n}/${d}` }),
      }),
      step(pieces.tokens, top, {
        ask: say('sk.frac.times.split.pieces'),
        hint: say('sk.frac.times.many.hint', { k, n }),
        slips: [slip(n, 'sk.frac.times.split.once', { k }), slip(k + n, 'sk.frac.times.plus', { k, n })],
      }),
    );
  steps.push(
    step([...head, r === 0 ? '?' : mixed('?', '_', d)], total, {
      ask: say(see ? 'sk.frac.times.all.wholes' : 'sk.frac.times.all.total'),
      hint: say(extra > 0 ? 'sk.frac.times.all.hint' : 'sk.frac.times.split.hint', { w, b: `${n}/${d}`, d }),
      small: [
        wholesFirst,
        ...(extra > 0 ? [pieces, small([extra * d, ':', d], extra), small([k * w, '+', extra], total)] : []),
      ],
      slips: [
        ...(extra > 0 ? [slip(k * w, 'sk.frac.times.all.forgot', { d })] : []),
        slip(w, 'sk.frac.times.top.one', { k }),
        slip(k * w + 1, 'sk.frac.times.all.count', { d }),
      ],
      slot: see ? (r === 0 ? 'e' : 'e.w') : null,
    }),
  );
  if (r > 0)
    steps.push(
      step([...head, mixed(total, '?', d)], r, {
        ask: say('sk.frac.mixed.rest'),
        hint: say(extra > 0 ? 'sk.frac.times.rest.out' : 'sk.frac.times.many.hint', { k, n, d }),
        small: extra > 0 ? [pieces, small([top, '−', extra * d], r)] : [small([k, '×', n], top)],
        slips: [slip(n, 'sk.frac.times.split.once', { k }), slip(top, 'sk.frac.mixed.rest.slip', { n: top })],
        slot: see ? 'e.n' : null,
      }),
    );
  return { story, model: see ? timesLine(k, w, n, d) : null, steps };
}

/** p/q × n/d, where the answer that comes out is already as small as it can be. */
interface PartOfPart {
  p: number;
  q: number;
  n: number;
  d: number;
  /** The pieces can be shared as they are (1/3 of 3 pieces); if not, each is cut into q. */
  fits: boolean;
}
const PARTS_OF_PARTS: readonly PartOfPart[] = [2, 3, 4, 5].flatMap((q) =>
  upTo(1, q - 1)
    .filter((p) => isLowest(p, q))
    .flatMap((p) =>
      [2, 3, 4, 5, 8].flatMap((d) =>
        upTo(1, d - 1)
          .filter((n) => isLowest(n, d))
          .flatMap((n): PartOfPart[] => {
            if (n % q === 0 && isLowest((p * n) / q, d)) return [{ p, q, n, d, fits: true }];
            if (isLowest(p * n, q * d) && q * d <= 32) return [{ p, q, n, d, fits: false }];
            return [];
          }),
      ),
    ),
);
const PARTS_FIT = PARTS_OF_PARTS.filter((x) => x.fits);
const PARTS_CUT = PARTS_OF_PARTS.filter((x) => !x.fits);

/** The bottom and the top number of p/q × n/d. With `w` in front, the wholes that are already known. */
function partSteps(x: PartOfPart, head: string[], w: number, see: boolean, slot: string | null): ExStep[] {
  const { p, q, n, d, fits } = x;
  const bottom = fits ? d : q * d;
  const top = fits ? (p * n) / q : p * n;
  const shape = (a: number | '?' | '_', b: number | '?' | '_'): string =>
    w === 0 ? frac(a, b) : mixed(w, a, b);
  return [
    step([...head, shape('_', '?')], bottom, {
      ask: say(fits ? 'sk.frac.part.bottom.fits' : 'sk.frac.part.bottom.cut', { q }),
      hint: say(fits ? 'sk.frac.part.fits.hint' : 'sk.frac.part.cut.hint', { n, d, q }),
      small: fits || see ? [] : [small([q, '×', d], bottom)],
      slips: [
        ...(fits
          ? [slip(q * d, 'sk.frac.part.fits.slip', { n, q })]
          : [slip(d, 'sk.frac.part.cut.slip', { q })]),
        slip(q + d, fits ? 'sk.frac.part.plus.fits' : 'sk.frac.part.plus', { n, q }),
        slip(q, 'sk.frac.part.only', { q }),
      ],
      slot: slot ? `${slot}.d` : null,
    }),
    step([...head, shape('?', bottom)], top, {
      ask: say('sk.frac.top'),
      hint: fits ? say('sk.frac.part.top.fits', { n, q, p }) : say('sk.frac.part.top.cut', { n, q, p }),
      small: fits
        ? [small([n, ':', q], n / q), ...(p > 1 ? [small([p, '×', n / q], top)] : [])]
        : p > 1
          ? [small([p, '×', n], top)]
          : [],
      slips: [
        slip(n, 'sk.frac.part.top.slip', { p, q }),
        ...(fits ? [] : [slip(n * q, 'sk.frac.part.top.all', { p, q })]),
        ...(fits && p > 1 ? [slip(n / q, 'sk.frac.part.top.one', { p, q })] : []),
      ],
      slot: slot ? `${slot}.n` : null,
    }),
  ];
}

function timesPart(see: boolean, rng: Rng): Exercise {
  const x = rng.pick(rng.chance(0.3) ? PARTS_FIT : PARTS_CUT);
  const { p, q, n, d, fits } = x;
  const bottom = fits ? d : q * d;
  const top = fits ? (p * n) / q : p * n;
  return {
    story: say('sk.frac.part.bar', { a: `${n}/${d}`, b: `${p}/${q}` }),
    model: see
      ? strip('chocolate', [
          bar(d, n, { label: 'fraction' }),
          bar(bottom, top, { cuts: false, label: 'fraction', labelSlot: 'f' }),
        ])
      : null,
    steps: partSteps(x, [frac(p, q), '×', frac(n, d), '='], 0, see, see ? 'f' : null),
  };
}

/** Parts of a mixed number: the top number stays one, so that the fraction never grows past a whole. */
const PARTS_OF_MIXED = PARTS_OF_PARTS.filter(
  (x) => (x.p === 1 || (x.p === 2 && x.q === 3)) && x.q * x.d <= 20,
);

function timesMixedPart(see: boolean, rng: Rng): Exercise {
  const x = rng.pick(PARTS_OF_MIXED);
  const { p, q, n, d } = x;
  const each = rng.int(1, see ? Math.max(1, Math.floor(6 / q)) : 4);
  const whole = q * each;
  const w = p * each;
  const head = [frac(p, q), '×', mixed(whole, n, d), '='];
  const size = (whole + n / d) / q;
  const model = see
    ? numberLine(
        0,
        whole + 1,
        1,
        [givenMark(whole, n, d), { at: p * size, slot: 'e', label: null, frac: resultOf(x, w) }],
        // the mixed number shared into q equal jumps
        upTo(0, q - 1).map((i) => jump(i * size, (i + 1) * size, null)),
      )
    : null;
  return {
    story: say('sk.frac.part.mixed', { a: txt(whole, n, d), b: `${p}/${q}` }),
    model,
    steps: [
      step(see ? sum(frac(p, q), '×', whole) : [...head, mixed('?', '_', '_')], w, {
        ask: say(see ? 'sk.frac.part.whole.see' : 'sk.frac.part.whole', { b: `${p}/${q}`, whole }),
        hint: say('sk.frac.part.whole.hint', { w: whole, b: `${n}/${d}` }),
        small: [small([whole, ':', q], each), ...(p > 1 ? [small([p, '×', each], w)] : [])],
        slips: [
          slip(whole, 'sk.frac.part.whole.slip', { b: `${p}/${q}`, whole }),
          ...(p > 1 ? [slip(each, 'sk.frac.part.top.one', { p, q })] : []),
        ],
        slot: see ? 'e.w' : null,
      }),
      ...partSteps(x, see ? [frac(p, q), '×', frac(n, d), '='] : head, see ? 0 : w, see, see ? 'e' : null),
    ],
  };
}

const resultOf = (x: PartOfPart, w: number): { w: number; n: number; d: number } => ({
  w,
  n: x.fits ? (x.p * x.n) / x.q : x.p * x.n,
  d: x.fits ? x.d : x.q * x.d,
});

/** Times a fraction: first as so many pieces, later as a part of a part. */
const times: Skill = {
  id: 'frac.times',
  domain: 'fractions',
  levels: 5,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 8000 : level === 2 ? 11000 : 14000),
  make(level, support, rng): Exercise {
    const see = support === 'see';
    switch (level) {
      case 1:
        return timesPiece(see, rng);
      case 2:
        return timesFraction(see, rng);
      case 3:
        return timesMixed(see, rng);
      case 4:
        return timesPart(see, rng);
      default:
        return timesMixedPart(see, rng);
    }
  },
};

// ---------------------------------------------------------------------------------------------------------

/** a : (p/q) = m, always a whole number of times. */
interface Fit {
  p: number;
  q: number;
  m: number;
}

/** Levels 2: from more than one whole. Divisors up to one whole, and a few mixed ones (10 : 2 1/2). */
const FIT_MIXED: readonly Fit[][] = [
  ...[2, 3, 4, 5, 6, 8, 10].flatMap((q) => upTo(1, q - 1).map((p) => [p, q] as const)),
  ...([
    [3, 2],
    [5, 2],
    [4, 3],
    [5, 4],
  ] as const),
]
  .filter(([p, q]) => isLowest(p, q))
  .map(([p, q]) =>
    upTo(2, 20)
      .filter((m) => m * p > q && m * p <= (p > q ? 10 : 6) * q && !(p === 1 && m % q === 0))
      .map((m): Fit => ({ p, q, m })),
  )
  .filter((list) => list.length > 0);

/** Level 3: from less than one whole. */
const FIT_PARTS: readonly Fit[] = upTo(3, 12)
  .filter((q) => q !== 7 && q !== 11)
  .flatMap((q) =>
    upTo(1, q - 1)
      .filter((p) => isLowest(p, q))
      .flatMap((p) =>
        upTo(2, q)
          .filter((m) => m * p < q)
          .map((m): Fit => ({ p, q, m })),
      ),
  );

const DIV_STORIES = [
  { key: 'sk.frac.div.bottle', count: 'sk.frac.div.bottles', amount: 'sk.frac.div.litres', unit: 'l' },
  { key: 'sk.frac.div.ribbon', count: 'sk.frac.div.bits', amount: 'sk.frac.div.metres', unit: 'm' },
] as const;

function divWhole(see: boolean, rng: Rng): Exercise {
  const d = rng.pick([2, 3, 4, 5, 6, 8, 10, 12]);
  const w = rng.int(2, d <= 6 ? 10 : 6);
  const ctx = rng.pick(DIV_STORIES);
  const last = step([fmt(w), ':', frac(1, d)], w * d, {
    ask: say('sk.frac.div.fit', { a: fmt(w), b: `1/${d}` }),
    hint: say('sk.frac.div.whole.hint', { w, d }),
    small: see ? [] : [small(['1', ':', frac(1, d)], d), small([w, '×', d], w * d)],
    slips: [
      slip(d, 'sk.frac.div.one', { w }),
      slip(w, 'sk.frac.div.whole.slip', { d }),
      slip(w / d, 'sk.frac.div.shared', { d }),
      slip(w + d, 'sk.frac.div.plus', { w, d }),
    ].filter((s) => Number.isInteger(s.typed)),
    slot: see ? 'all' : null,
  });
  const story = say(ctx.key, { a: fmt(w), b: `1/${d}` });
  if (!see) return { story, model: null, steps: [last] };
  return {
    story,
    model: {
      type: 'table',
      rows: [
        { label: say(ctx.count), unit: '' },
        { label: say(ctx.amount), unit: ctx.unit },
      ],
      cols: [
        [
          { slot: 'one', places: 0 },
          { n: 1, places: 0 },
        ],
        [
          { slot: 'all', places: 0 },
          { n: w, places: 0 },
        ],
      ],
      arrows: [{ from: 0, to: 1, op: '×', by: w, slot: null }],
    },
    steps: [
      step(['1', ':', frac(1, d)], d, {
        ask: say('sk.frac.div.fit', { a: '1', b: `1/${d}` }),
        hint: say('sk.frac.div.one.hint', { d }),
        slips: [slip(1, 'sk.frac.div.one.slip', { d })],
        slot: 'one',
      }),
      last,
    ],
  };
}

function divFraction({ p, q, m }: Fit, see: boolean, rng: Rng): Exercise {
  // what is shared out, in q-ths and as it is written: 6/4 is 1 1/2
  const pieces = m * p;
  const w = Math.floor(pieces / q);
  const [n, d] = pieces % q === 0 ? [0, 1] : simplest(pieces % q, q);
  const top = w * d + n;
  const pw = Math.floor(p / q);
  const pn = p % q;
  const ctx = rng.pick(DIV_STORIES);
  const a = txt(w, n, d);
  const b = txt(pw, pn, q);
  const same = d === q;
  const toPieces = small([num(w, n, d), '=', frac('?', q)], pieces);
  // same pieces already (4/5 : 2/5), or to be made the same first (1 1/2 = 6/4)
  const needs = !same || w > 0;
  const share = small([pieces, ':', p], m);
  const last = step([num(w, n, d), ':', num(pw, pn, q)], m, {
    ask: say('sk.frac.div.fit', { a, b }),
    hint: say(p > 1 ? 'sk.frac.div.same' : w > 0 ? 'sk.frac.div.loose' : 'sk.frac.div.count', { q, p }),
    small: [...(needs && (!see || (p === 1 && w === 0)) ? [toPieces] : []), ...(p > 1 ? [share] : [])],
    slips: [
      ...(p > 1 ? [slip(pieces, 'sk.frac.div.pieces', { q, p })] : []),
      ...(w > 0 && p === 1 ? [slip(w * q, 'sk.frac.div.wholes')] : []),
      ...(same ? [] : [slip(top, 'sk.frac.div.raw', { q })]),
      ...(p === 1 ? [slip(q, 'sk.frac.div.just.one')] : []),
    ],
    slot: see ? 'all' : null,
  });
  const story = say(ctx.key, { a, b });
  if (!see) return { story, model: null, steps: [last] };
  const steps: ExStep[] = [];
  // pieces of 1/5 out of 3 2/5: first how many come out of one whole
  const perWhole = p === 1 && w > 0;
  if (perWhole)
    steps.push(
      step(['1', ':', frac(1, q)], q, {
        ask: say('sk.frac.div.fit', { a: '1', b }),
        hint: say('sk.frac.div.one.hint', { d: q }),
        slips: [slip(1, 'sk.frac.div.one.slip', { d: q })],
        slot: 'one',
      }),
    );
  // pieces of 1/12 out of 5/6: counting the pieces is the answer itself, so it is not asked twice
  else if (needs && p > 1)
    steps.push(
      step(toPieces.tokens, pieces, {
        ask: say('sk.frac.div.rename', { q }),
        hint:
          w === 0
            ? say('sk.frac.rename.hint', { d, to: q, k: q / d })
            : say(n === 0 ? 'sk.frac.div.rename.whole' : 'sk.frac.div.rename.hint', { q, w }),
        slips: [
          ...(w > 0 && n > 0 ? [slip(w * q, 'sk.frac.mixed.back.forgot', { d: q })] : []),
          ...(same ? [] : [slip(top, 'sk.frac.div.raw', { q })]),
        ],
      }),
    );
  if (pw > 0)
    steps.push(
      step([num(pw, pn, q), '=', frac('?', q)], p, {
        ask: say('sk.frac.div.rename', { q }),
        hint: say('sk.frac.div.rename.hint', { q }),
        slips: [
          slip(pw * q, 'sk.frac.mixed.back.forgot', { d: q }),
          slip(pn, 'sk.frac.mixed.back.plus', { d: q }),
        ],
      }),
    );
  steps.push(last);
  const total = pieces / q;
  return {
    story,
    // only the first jump is drawn with its size: how many follow is the question
    model: numberLine(0, Math.ceil(total), q, n === 0 ? [] : [givenMark(w, n, d)], [
      jump(0, p / q, b),
      ...(perWhole ? [jump(0, 1, null, 'one')] : []),
      jump(0, total, null, 'all'),
    ]),
    steps,
  };
}

/** How many fit? 3 : 1/6 through one whole and a ratio table, 1 1/2 : 1/4 on the number line. */
const div: Skill = {
  id: 'frac.div',
  domain: 'fractions',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => (level === 1 ? 11000 : 15000),
  make(level, support, rng): Exercise {
    const see = support === 'see';
    if (level === 1) return divWhole(see, rng);
    return divFraction(rng.pick(level === 2 ? rng.pick(FIT_MIXED) : FIT_PARTS), see, rng);
  },
};

export const FRACTION_SKILLS: readonly Skill[] = [
  name,
  fill,
  line,
  compare,
  ofAmount,
  wholeOf,
  mixedNumber,
  equal,
  addsub,
  times,
  div,
];
