/**
 * Fractions (breuken). The picture is the strip of the workbooks, and on these pages the strip is something
 * to eat: a bar of chocolate or a loaf, cut in equal pieces.
 */
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { bar, note, ref, say, slip, step, strip } from '../kit';
import { dec, fmt, frac, small, sum, word } from '../num';
import type { Exercise, Skill, StripLook } from '../types';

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
      const first = step(sum(...head, ':', d), one, {
        places,
        ask: say('sk.frac.of.piece', { d }),
        hint: say('sk.frac.of.piece.hint', { d }),
        slot: 'p',
      });
      if (n === 1) return { story: say('sk.frac.of.see', { d }), model, steps: [first] };
      return {
        story: say('sk.frac.of.see', { d }),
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

export const FRACTION_SKILLS: readonly Skill[] = [name, ofAmount];
