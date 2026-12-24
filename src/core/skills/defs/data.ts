/**
 * Data (tabellen en grafieken) and the average. In the reading exercises the graph is the question, so it is
 * there on every rung; every value lies on a line of the axis or exactly halfway between two.
 */
import type { SmallStep } from '../../hints';
import type { Support } from '../../items';
import type { Rng } from '../../rng';
import { say, slip } from '../kit';
import { dec, fmt, round, small, sum, word } from '../num';
import type { ChartModel, Exercise, ExStep, Say, Skill } from '../types';
import { boxStep } from './measure';

const label = (name: string, params?: Record<string, string | number>): Say =>
  say(`sk.data.label.${name}`, params);
/** A label as a word inside another line. */
const named = (l: Say): string => `@${l.key}`;

interface Theme {
  name: string;
  labels: readonly string[];
}

/** What a class was asked: neutral things, each with more answers than a graph shows. */
const SURVEYS: readonly Theme[] = [
  { name: 'pets', labels: ['dog', 'cat', 'rabbit', 'hamster', 'fish', 'horse'] },
  { name: 'sports', labels: ['football', 'swimming', 'gymnastics', 'hockey', 'judo', 'tennis'] },
  { name: 'fruit', labels: ['apple', 'banana', 'pear', 'grapes', 'strawberry', 'orange'] },
];
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const chart = (
  kind: ChartModel['kind'],
  title: Say,
  labels: Say[],
  values: number[],
  o: Partial<ChartModel> = {},
): ChartModel => ({
  type: 'chart',
  kind,
  title,
  axis: say('sk.data.axis.children'),
  labels,
  values,
  step: 1,
  max: Math.max(...values),
  unit: '',
  written: false,
  picture: null,
  slots: values.map(() => null),
  hidden: [],
  mean: null,
  ...o,
});

/** The end of an axis: the first numbered line above the highest value. */
const topOf = (values: readonly number[], every: number): number =>
  (Math.floor(Math.max(...values) / every) + 1) * every;

/** Different values from `min` to `max`, each a whole number of times `grain`. */
function distinct(n: number, min: number, max: number, grain: number, rng: Rng): number[] {
  const all: number[] = [];
  for (let k = min; k <= max; k++) all.push(k * grain);
  return rng.shuffle(all).slice(0, n);
}

/** An axis by its step, and how fine it can be read: halfway where that is a whole number. */
const AXES = [
  { step: 2, grain: 1, max: 16 },
  { step: 5, grain: 5, max: 8 },
  { step: 10, grain: 5, max: 16 },
  { step: 20, grain: 10, max: 14 },
  { step: 100, grain: 50, max: 14 },
] as const;

/** A survey as bars or as a table, its values all different. */
function survey(rng: Rng, axes: readonly (typeof AXES)[number][], count: number, table: number) {
  const theme = rng.pick(SURVEYS);
  const labels = rng
    .shuffle(theme.labels)
    .slice(0, count)
    .map((l) => label(l));
  const title = say(`sk.data.title.${theme.name}`);
  if (rng.chance(table)) {
    const values = distinct(count, 3, 48, 1, rng);
    return { labels, values, step: 0, model: chart('table', title, labels, values, { written: true }) };
  }
  const axis = rng.pick(axes);
  const values = distinct(count, 1, axis.max, axis.grain, rng);
  const model = chart('bar', title, labels, values, { step: axis.step, max: topOf(values, axis.step) });
  return { labels, values, step: axis.step, model };
}

/** The box a value is read into: the number is then written at its bar, point or row. */
const slotAt = (model: ChartModel, i: number): string => {
  const name = `v${i}`;
  model.slots[i] = name;
  return name;
};

/** Halfway between two lines is a whole number; on an axis in fives every value is on a line. */
const halfway = (every: number): boolean => every > 0 && every % 2 === 0;

/** Reading one value: which mistakes there are depends on the axis. */
function readSlips(values: readonly number[], i: number, every: number) {
  const v = values[i]!;
  const half = halfway(every) ? [v - every / 2, v + every / 2] : [];
  const near = every > 0 ? [...half, v - every, v + every] : [];
  const line = halfway(every) ? 'sk.data.slip.line' : 'sk.data.slip.whole';
  return [
    ...near.map((x) => slip(x, line, { n: every })),
    ...values.filter((_, j) => j !== i).map((x) => slip(x, 'sk.data.slip.other')),
  ];
}

function readValue(rng: Rng): Exercise {
  const { labels, values, step, model } = survey(rng, AXES, rng.int(4, 5), 0.2);
  const [i, j] = rng.shuffle(values.map((_, n) => n)) as [number, number];
  const barHint = halfway(step) ? 'sk.data.read.bar.hint' : 'sk.data.read.bar.whole.hint';
  const ask = (n: number): ExStep =>
    boxStep(['?'], values[n]!, {
      ask: say('sk.data.read', { name: named(labels[n]!) }),
      hint: step > 0 ? say(barHint, { n: step }) : say('sk.data.read.table.hint'),
      slips: readSlips(values, n, step),
      // a cell of a table with a slot is an empty box: the number to read would be gone
      slot: step > 0 ? slotAt(model, n) : null,
    });
  return {
    story: say(step > 0 ? 'sk.data.story.bar' : 'sk.data.story.table'),
    model,
    steps: [ask(i), ask(j)],
  };
}

/** Adding a row of numbers, two at a time. */
function addUp(values: readonly number[]): SmallStep[] {
  const out: SmallStep[] = [];
  let all = values[0] ?? 0;
  for (const v of values.slice(1)) {
    out.push(small([all, '+', v], all + v));
    all += v;
  }
  return out;
}

const total = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** The two places of a list with the larger value first. */
function largerFirst(values: readonly number[], rng: Rng): [number, number] {
  const [i, j] = rng.shuffle(values.map((_, n) => n)) as [number, number];
  return values[i]! > values[j]! ? [i, j] : [j, i];
}

function differenceStep(labels: readonly Say[], values: readonly number[], a: number, b: number): ExStep {
  const [x, y] = [values[a]!, values[b]!];
  return boxStep(['?'], x - y, {
    ask: say('sk.data.more', { a: named(labels[a]!), b: named(labels[b]!) }),
    hint: say('sk.data.more.hint'),
    small: [small([x, '−', y], x - y)],
    slips: [
      slip(x + y, 'sk.data.more.slip.sum'),
      slip(x, 'sk.data.more.slip.one'),
      slip(y, 'sk.data.more.slip.one'),
    ],
  });
}

function calculate(rng: Rng): Exercise {
  const { labels, values, step, model } = survey(rng, AXES, 4, 0.25);
  const [a, b] = largerFirst(values, rng);
  const all = total(values);
  return {
    story: say(step > 0 ? 'sk.data.story.bar' : 'sk.data.story.table'),
    model,
    steps: [
      differenceStep(labels, values, a, b),
      boxStep(['?'], all, {
        ask: say('sk.data.total'),
        hint: say('sk.data.total.hint'),
        small: addUp(values),
        slips: values.map((v) => slip(all - v, 'sk.data.total.slip')),
      }),
    ],
  };
}

/** A picture graph: one picture stands for several, half a picture for half of that. */
function pictures(rng: Rng): Exercise {
  const icon = rng.pick(['book', 'bike', 'apple'] as const);
  const per = rng.pick([4, 10, 20, 50, 100, 1000]);
  const names = icon === 'book' ? ['comics', 'fairy', 'animal', 'puzzle', 'cook'] : DAYS.slice(0, 5);
  const labels = (icon === 'book' ? rng.shuffle(names) : names).slice(0, 4).map((l) => label(l));
  const halves = distinct(4, 1, 11, 1, rng);
  // at least one row ends in half a picture: that is the new thing here
  if (halves.every((h) => h % 2 === 0)) halves[rng.int(0, 3)]! += 1;
  const values = halves.map((h) => (h * per) / 2);
  const model = chart('picture', say(`sk.data.title.${icon}`), labels, values, {
    axis: say(`sk.data.axis.${icon}`),
    step: per,
    max: topOf(values, per),
    picture: { icon, per },
  });
  const odd = rng.pick(halves.map((_, i) => i).filter((i) => halves[i]! % 2 === 1));
  const h = halves[odd]!;
  const v = values[odd]!;
  const wholes = (h - 1) / 2;
  const half = small([per, ':', 2], per / 2);
  const [a, b] = largerFirst(values, rng);
  return {
    story: say('sk.data.story.picture', { n: per }),
    model,
    steps: [
      boxStep(['?'], v, {
        ask: say(`sk.data.read.${icon}`, { name: named(labels[odd]!) }),
        hint: say('sk.data.picture.hint', { n: per }),
        small:
          wholes > 0
            ? [small([wholes, '×', per], wholes * per), half, small([wholes * per, '+', per / 2], v)]
            : [half],
        slips: [
          // with only half a picture, 0 is the half one left out
          ...(wholes > 0 ? [slip(wholes, 'sk.data.picture.slip.count', { n: per })] : []),
          slip(wholes + 1, 'sk.data.picture.slip.count', { n: per }),
          slip((wholes + 1) * per, 'sk.data.picture.slip.half'),
          slip(wholes * per, 'sk.data.picture.slip.nohalf'),
          ...values.filter((x) => x !== v).map((x) => slip(x, 'sk.data.slip.other')),
        ],
        slot: slotAt(model, odd),
      }),
      boxStep(['?'], values[a]! - values[b]!, {
        ask: say(`sk.data.more.${icon}`, { a: named(labels[a]!), b: named(labels[b]!) }),
        hint: say('sk.data.picture.more.hint', { n: per }),
        small: [small([values[a]!, '−', values[b]!], values[a]! - values[b]!)],
        slips: [
          slip((halves[a]! - halves[b]!) / 2, 'sk.data.picture.slip.count', { n: per }),
          slip(values[a]! + values[b]!, 'sk.data.more.slip.sum'),
          slip(values[a]!, 'sk.data.more.slip.one'),
          slip(values[b]!, 'sk.data.more.slip.one'),
        ],
      }),
    ],
  };
}

/** A line graph of the week: temperatures, or visitors. */
function weekLine(rng: Rng): Exercise {
  const warm = rng.chance(0.5);
  const n = rng.int(5, 7);
  const labels = DAYS.slice(0, n).map((d) => label(d));
  const every = warm ? 2 : rng.pick([20, 50, 100]);
  const grain = every / 2;
  // up and down a few half lines a day, as weather does
  const ks = [rng.int(5, 11)];
  while (ks.length < n) {
    const k = ks[ks.length - 1]! + rng.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
    if (k >= 1 && k <= 16) ks.push(k);
  }
  const values = ks.map((k) => k * grain);
  const unit = warm ? '°C' : '';
  const key = warm ? 'warm' : 'pool';
  const model = chart('line', say(`sk.data.title.${key}`), labels, values, {
    axis: say(`sk.data.axis.${key}`),
    step: every,
    max: topOf(values, every),
    unit,
  });
  const i = rng.int(0, n - 1);
  const high = Math.max(...values);
  const low = Math.min(...values);
  const box = warm ? ['?', unit] : ['?'];
  return {
    story: say(`sk.data.story.${key}`),
    model,
    steps: [
      boxStep(box, values[i]!, {
        ask: say(`sk.data.read.${key}`, { name: named(labels[i]!) }),
        hint: say('sk.data.read.line.hint', { n: every }),
        slips: readSlips(values, i, every),
        slot: slotAt(model, i),
      }),
      boxStep(box, high - low, {
        ask: say(`sk.data.range.${key}`),
        hint: say('sk.data.range.hint'),
        small: [small([high, '−', low], high - low)],
        slips: [
          slip(high, 'sk.data.range.slip.high'),
          slip(low, 'sk.data.range.slip.low'),
          slip(high + low, 'sk.data.more.slip.sum'),
        ],
      }),
    ],
  };
}

const clockText = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Time and distance: a flat piece is a stop. */
function journey(rng: Rng): Exercise {
  const every = rng.pick([10, 15, 20, 30]);
  const begin = rng.int(9, 14) * 60;
  const n = 6;
  const stop = rng.int(2, 4);
  const long = rng.chance(0.4) && stop < 4 ? 2 : 1;
  const values = [0];
  for (let i = 1; i < n; i++) {
    const still = i >= stop && i < stop + long;
    values.push(values[i - 1]! + (still ? 0 : rng.int(1, 4)));
  }
  const times = values.map((_, i) => clockText(begin + i * every));
  const labels = times.map((t) => label('time', { t }));
  const model = chart('line', say('sk.data.title.ride'), labels, values, {
    axis: say('sk.data.axis.ride'),
    step: 2,
    max: topOf(values, 2),
    unit: 'km',
  });
  const first = boxStep(['?', 'km'], values[n - 1]!, {
    ask: say('sk.data.read.ride', { t: times[n - 1]! }),
    hint: say('sk.data.read.line.hint', { n: 2 }),
    slips: readSlips(values, n - 1, 2),
    slot: slotAt(model, n - 1),
  });
  const pause = long * every;
  if (rng.chance(0.6))
    return {
      story: say('sk.data.story.ride'),
      model,
      steps: [
        first,
        boxStep(['?', word('word.minutes')], pause, {
          ask: say('sk.data.stop'),
          hint: say('sk.data.stop.hint'),
          small: long === 2 ? [small([2, '×', every], pause)] : [],
          slips: [
            slip(values[stop]!, 'sk.data.stop.slip.km'),
            slip(long, 'sk.data.stop.slip.count', { n: every }),
            slip(long === 2 ? every : every * 2, 'sk.data.stop.slip.length'),
          ],
        }),
      ],
    };
  // how far between two times, one of them after the stop
  const a = rng.int(1, stop - 1);
  const b = rng.int(stop + long, n - 1);
  const [x, y] = [values[b]!, values[a]!];
  return {
    story: say('sk.data.story.ride'),
    model,
    steps: [
      first,
      boxStep(['?', 'km'], x - y, {
        ask: say('sk.data.between', { a: times[a]!, b: times[b]! }),
        hint: say('sk.data.between.hint'),
        small: [small([x, '−', y], x - y)],
        slips: [slip(x, 'sk.data.between.slip'), slip(x + y, 'sk.data.more.slip.sum')],
      }),
    ],
  };
}

const PARTS: readonly (readonly number[])[] = [
  [50, 25, 15, 10],
  [40, 30, 20, 10],
  [45, 25, 20, 10],
  [35, 30, 20, 15],
  [40, 25, 20, 15],
  [50, 20, 15, 15],
  [30, 25, 25, 20],
  [35, 25, 25, 15],
  [60, 20, 15, 5],
  [55, 20, 15, 10],
  [30, 20, 20, 15, 15],
  [25, 25, 20, 20, 10],
];

/** A percentage of an amount by the parts everyone knows: a half, a quarter, a fifth, and tens and fives. */
function percentSmall(p: number, all: number): SmallStep[] {
  const by: Record<number, number> = { 50: 2, 25: 4, 20: 5, 10: 10 };
  const d = by[p];
  if (d) return [small([all, ':', d], all / d)];
  const ten = all / 10;
  const out = [small([all, ':', 10], ten)];
  const tens = Math.floor(p / 10);
  if (tens > 1) out.push(small([tens, '×', ten], tens * ten));
  if (p % 10 === 5) {
    out.push(small([ten, ':', 2], ten / 2));
    if (tens > 0) out.push(small([tens * ten, '+', ten / 2], (all * p) / 100));
  }
  return out;
}

/** What to do with 10% depends on the percentage: a number of times, half of it, or both. */
function tenSlip(p: number, all: number) {
  if (p === 5) return slip(all / 10, 'sk.data.pie.slip.ten.half');
  if (p % 10 === 5) return slip(all / 10, 'sk.data.pie.slip.ten.five', { p });
  return slip(all / 10, 'sk.data.pie.slip.ten');
}

/** A circle graph in percentages of a group. */
function circle(rng: Rng): Exercise {
  const theme = rng.pick(SURVEYS);
  const parts = rng.pick(PARTS);
  const values = [...parts];
  const labels = rng
    .shuffle(theme.labels)
    .slice(0, parts.length)
    .map((l) => label(l));
  const all = rng.pick([40, 60, 80, 120, 200, 240, 300, 400, 500, 600]);
  const model = chart('pie', say(`sk.data.title.${theme.name}`), labels, values, {
    unit: '%',
    written: true,
    max: 100,
  });
  const amount = (i: number): ExStep => {
    const p = values[i]!;
    const answer = (all * p) / 100;
    return boxStep(['?'], answer, {
      ask: say('sk.data.read', { name: named(labels[i]!) }),
      hint: say('sk.data.pie.hint', { p, n: all }),
      small: percentSmall(p, all),
      slips: [
        slip(p, 'sk.data.pie.slip.percent'),
        slip(all - answer, 'sk.data.pie.slip.others'),
        slip(all / p, 'sk.data.pie.slip.divide'),
        ...(p === 10 ? [] : [tenSlip(p, all)]),
      ],
    });
  };
  const order = rng.shuffle(values.map((_, n) => n));
  const i = order[0]!;
  // a slice of another size: two equal slices would be the same sum twice
  const j = order.find((n) => values[n] !== values[i])!;
  const story = say('sk.data.story.pie', { n: all });
  if (rng.chance(0.5)) return { story, model, steps: [amount(i), amount(j)] };
  const others = values.filter((_, n) => n !== i);
  const known = total(others);
  return {
    story,
    model,
    steps: [
      boxStep(['?', '%'], values[i]!, {
        ask: say('sk.data.pie.missing', { name: named(labels[i]!) }),
        hint: say('sk.data.pie.missing.hint'),
        small: [...addUp(others), small([100, '−', known], values[i]!)],
        slips: [slip(known, 'sk.data.pie.missing.slip')],
        slot: slotAt(model, i),
      }),
      amount(i),
    ],
  };
}

const read: Skill = {
  id: 'data.read',
  domain: 'data',
  levels: 5,
  // the graph is the question itself, with or without help
  pictured: () => false,
  stepMs: (level) => [8000, 13000, 13000, 12000, 15000][level - 1] ?? 12000,
  make(level: number, _support: Support, rng: Rng): Exercise {
    switch (level) {
      case 1:
        return readValue(rng);
      case 2:
        return calculate(rng);
      case 3:
        return pictures(rng);
      case 4:
        return rng.chance(0.5) ? weekLine(rng) : journey(rng);
      default:
        return circle(rng);
    }
  },
};

// ---------------------------------------------------------------------------------------------------------
// The average

/**
 * Whole numbers with a whole average: `m` and the distances from it, which even out. With `lastOff` the last
 * number is not the average itself.
 */
function around(m: number, n: number, spread: number, grain: number, rng: Rng, lastOff = false): number[] {
  for (;;) {
    const off: number[] = [];
    for (let i = 1; i < n; i++) off.push(rng.int(-spread, spread) * grain);
    off.push(-total(off));
    const last = off[n - 1]!;
    if (Math.abs(last) > spread * grain || off.every((x) => x === 0)) continue;
    if (lastOff && last === 0) continue;
    return off.map((x) => m + x);
  }
}

interface MeanSum {
  /** What was measured: the story, the title and the unit go with it. */
  kind: 'ride' | 'points' | 'grades' | 'money' | 'pool';
  values: number[];
  places: number;
}

const MEAN_UNIT: Record<MeanSum['kind'], string> = {
  ride: 'km',
  points: '',
  grades: '',
  money: '€',
  pool: '',
};

function meanSum(level: number, rng: Rng): MeanSum {
  const kind = rng.pick(['ride', 'points'] as const);
  if (level === 1) return { kind, values: around(rng.int(6, 25), 3, 5, 1, rng), places: 0 };
  if (level === 2) {
    const which = rng.pick(['small', 'grades', 'money', 'pool'] as const);
    // report marks: 7, 8, 7, 6 and 9 is 7,4 on average
    if (which === 'grades') {
      const values = [0, 0, 0, 0, 0].map(() => rng.int(5, 10));
      if (values.every((v) => v === values[0])) values[0] = values[0] === 10 ? 9 : values[0]! + 1;
      return { kind: 'grades', values, places: 1 };
    }
    if (which === 'money')
      return { kind: 'money', values: around(rng.int(40, 90), rng.int(4, 5), 25, 1, rng), places: 0 };
    if (which === 'pool')
      return { kind: 'pool', values: around(rng.int(30, 60) * 5, rng.int(4, 5), 12, 5, rng), places: 0 };
    return { kind, values: around(rng.int(9, 25), rng.int(4, 6), 7, 1, rng), places: 0 };
  }
  // the last one is the number to find: copying the average must not be right
  if (rng.chance(0.4))
    return { kind: 'grades', values: around(rng.int(6, 8), 4, 2, 1, rng, true), places: 0 };
  return { kind, values: around(rng.int(8, 25), rng.int(3, 5), 6, 1, rng, true), places: 0 };
}

/** The step of an axis that keeps a graph to ten lines or fewer. */
const axisStep = (values: readonly number[]): number =>
  [1, 2, 5, 10, 20, 50, 100].find((s) => Math.max(...values) / s < 10) ?? 100;

const amountTokens = (unit: string, value: string): string[] =>
  unit === '€' ? ['€', value] : unit ? [value, unit] : [value];

function makeMean(level: number, support: Support, rng: Rng): Exercise {
  const { kind, values, places } = meanSum(level, rng);
  const unit = MEAN_UNIT[kind];
  const n = values.length;
  const all = total(values);
  const mean = round(all / n, 1);
  const every = axisStep(values);
  const model = chart(
    'bar',
    say(`sk.data.title.mean.${kind}`),
    values.map((_, i) => label('nth', { n: i + 1 })),
    values,
    {
      axis: say(`sk.data.axis.mean.${kind}`),
      step: every,
      max: topOf(values, every),
      unit,
      written: true,
      mean: { n: null, slot: 'mean', places },
    },
  );
  const box = amountTokens(unit, '?');
  const row = (list: readonly number[]) => list.flatMap((v, i) => (i ? ['+', v] : [v]));
  if (level < 3) {
    const slips = [
      slip(all, 'sk.data.mean.slip.total', { n }),
      slip(dec(all, 1), 'sk.data.mean.slip.count', { n }),
      slip(all / (n - 1), 'sk.data.mean.slip.count', { n }),
      slip(all / (n + 1), 'sk.data.mean.slip.count', { n }),
      ...(n === 2 ? [] : [slip(all / 2, 'sk.data.mean.slip.half', { n })]),
    ];
    const share = small([all, ':', n], mean);
    if (support === 'bare')
      return {
        story: say(`sk.data.story.mean.${kind}`, { list: values.map((v) => fmt(v)).join(', ') }),
        model: null,
        steps: [
          boxStep([word('word.mean'), '=', ...box], mean, {
            places,
            ask: say('sk.data.mean.ask'),
            hint: say('sk.data.mean.hint', { n }),
            small: [...addUp(values), share],
            slips,
          }),
        ],
      };
    return {
      story: say(`sk.data.story.mean.see.${kind}`),
      model,
      steps: [
        boxStep(sum(...row(values), '=', ...box), all, {
          ask: say('sk.data.mean.total'),
          hint: say('sk.data.mean.total.hint'),
          small: addUp(values),
          slips: values.map((v) => slip(all - v, 'sk.data.total.slip')),
        }),
        boxStep(sum(all, ':', n, '=', ...box), mean, {
          places,
          ask: say('sk.data.mean.ask'),
          hint: say('sk.data.mean.share.hint', { n }),
          slips,
          slot: 'mean',
        }),
      ],
    };
  }
  // the missing number: what all of them must be together, less the ones that are known
  const last = values[n - 1]!;
  const known = values.slice(0, n - 1);
  const sofar = total(known);
  const slips = [
    slip(mean, 'sk.data.missing.slip.mean'),
    slip(all, 'sk.data.missing.slip.all'),
    slip(sofar, 'sk.data.missing.slip.known'),
    slip(sofar / (n - 1), 'sk.data.missing.slip.known'),
  ];
  const allSmall = small([n, '×', mean], all);
  const rest = small([all, '−', sofar], last);
  if (support === 'bare')
    return {
      story: say(`sk.data.story.missing.${kind}`, {
        n,
        m: mean,
        k: n - 1,
        list: known.map((v) => fmt(v)).join(', '),
      }),
      model: null,
      steps: [
        boxStep(box, last, {
          ask: say('sk.data.missing.ask'),
          hint: say('sk.data.missing.hint', { n, m: mean }),
          small: [allSmall, ...addUp(known), rest],
          slips,
        }),
      ],
    };
  const slot = slotAt(model, n - 1);
  // the axis leaves room above the mean, so its height says nothing about the hidden bar
  const top = [...known, kind === 'grades' ? 10 : mean * 2];
  model.step = axisStep(top);
  model.max = topOf(top, model.step);
  model.hidden = [n - 1];
  model.mean = { n: mean, slot: null, places: 0 };
  return {
    story: say('sk.data.story.missing.see', { m: mean, n }),
    model,
    steps: [
      boxStep(sum(n, '×', mean, '=', ...box), all, {
        ask: say('sk.data.missing.all', { n }),
        hint: say('sk.data.missing.all.hint', { n, m: mean }),
        slips: [slip(sofar, 'sk.data.missing.slip.known')],
      }),
      boxStep(sum(...row(known), '=', ...box), sofar, {
        ask: say('sk.data.missing.known'),
        hint: say('sk.data.mean.total.hint'),
        small: addUp(known),
      }),
      boxStep(sum(all, '−', sofar, '=', ...box), last, {
        ask: say('sk.data.missing.ask'),
        hint: say('sk.data.missing.last.hint'),
        slips,
        slot,
      }),
    ],
  };
}

const mean: Skill = {
  id: 'data.mean',
  domain: 'data',
  levels: 3,
  pictured: () => true,
  stepMs: (level) => [12000, 18000, 18000][level - 1] ?? 15000,
  make: makeMean,
};

export const DATA_SKILLS: readonly Skill[] = [read, mean];
