/**
 * Skills: everything the game asks beyond the table facts and the division method (docs/GROUPS.md).
 * A skill is one line of the school program ("a fraction of an amount", "percentages with the 1% rule"),
 * with levels that grow through the groups. It makes exercises from a level and a seed: a short story, a
 * picture, and one or more typed-number steps. Pure data and pure functions: nothing here knows a learner,
 * a page or a screen.
 */
import type { SmallStep } from '../hints';
import type { Support } from '../items';
import type { Rng } from '../rng';

/** A line for Stip, by its key in src/i18n, with the numbers and words that go into it. */
export interface Say {
  key: string;
  params?: Record<string, string | number>;
}

/** The domains of the school program (the Dutch "domeinen" and their lines). */
export type Domain =
  | 'numbers'
  | 'addsub'
  | 'muldiv'
  | 'fractions'
  | 'decimals'
  | 'percent'
  | 'ratio'
  | 'measure'
  | 'geometry'
  | 'data';

// ---------------------------------------------------------------------------------------------------------
// Pictures. A picture shows the structure of a sum, never its answer (docs/PLAN.md §3.4). Where a typed
// number belongs in the picture it has a slot: the step names the slot, and the number appears there.

/** What a bar is: something to eat on the pages where food is cut, a plain strip elsewhere. */
export type StripLook = 'chocolate' | 'loaf' | 'cake' | 'ribbon' | 'plain';

export interface StripBar {
  /** Equal parts the bar is cut into. 1: not cut. */
  parts: number;
  /** Parts that are coloured, from the left. */
  marked: number;
  /** A second run of coloured parts after the first, in another colour (the second term of a sum). */
  more: number;
  /** The cut lines are drawn. False: the bar is whole until the answer shows them. */
  cuts: boolean;
  /** What is written beside the bar: its fraction, its percentage, its decimal, or nothing. */
  label: 'none' | 'fraction' | 'percent' | 'decimal';
  /**
   * The label is (partly) for the player to fill. For a fraction the slots are `<labelSlot>.n` (top) and
   * `<labelSlot>.d` (bottom); a part no step of the exercise asks for is written from the start. For a
   * percentage or a decimal the slot is `<labelSlot>` itself.
   */
  labelSlot: string | null;
}

/**
 * A number written over or under the first bar, over a run of its parts: the amount the whole bar stands for
 * (from 0 to all its parts), the amount of one piece (0 to 1), the amount of the coloured pieces. Given, or a
 * slot the player fills. With these a bar becomes the double number line of the workbooks: amounts on one
 * side, fractions or percentages on the other.
 */
export interface StripNote {
  side: 'over' | 'under';
  /** The run of parts the number belongs to, counted in parts of the first bar from its left end. */
  from: number;
  to: number;
  /** The number, or null when it is a slot. */
  n: number | null;
  slot: string | null;
  places: number;
  /** Written with the number: "€" goes before it, anything else ("%", "km", "g") behind it. */
  unit: string;
}

/**
 * The strip (strook): one or more bars in equal parts, under each other. One bar names a fraction, two
 * compare them or show that they are equal; with notes a bar shows "3/4 of 60" or a percentage of an amount.
 */
export interface StripModel {
  type: 'strip';
  look: StripLook;
  bars: StripBar[];
  notes: StripNote[];
}

/** One cell of a ratio table: a number that is given, or a slot the player fills (written with `places` digits behind the comma). */
export type Cell = { n: number; places: number } | { slot: string; places: number };

/**
 * The ratio table (verhoudingstabel): two rows that grow together. The arrows over and under it say what
 * happens from one column to the next (× 3, : 4).
 */
export interface TableModel {
  type: 'table';
  rows: [{ label: Say; unit: string }, { label: Say; unit: string }];
  cols: [Cell, Cell][];
  arrows: { from: number; to: number; op: '×' | ':'; by: number; slot: string | null }[];
}

/** The number line: marks with numbers, marks with a slot, and jumps between them. */
export interface LineModel {
  type: 'line';
  from: number;
  to: number;
  /** A small tick every `minor`, a long one with its number every `major` (0: none). */
  minor: number;
  major: number;
  places: number;
  /** Where numbers are written: at both ends only, or at every long tick. */
  numbers: 'ends' | 'major';
  /**
   * Marks on the line. `label` is a token written at the mark: a number as text, or a fraction token.
   * `slot`: the player fills the number in. For a mark that is a fraction, `frac` says which one belongs
   * there and the slots are `<slot>.w` (the whole in front), `<slot>.n` (top) and `<slot>.d` (bottom); a part
   * no step of the exercise asks for is written from the start.
   */
  marks: {
    at: number;
    slot: string | null;
    label: string | null;
    frac: { w: number; n: number; d: number } | null;
  }[];
  /** Jumps drawn as arcs over the line. `label` is text written over the arc ("+ 0,1", "1/6"). */
  jumps: { from: number; to: number; label: string | null; slot: string | null }[];
}

/** The place-value chart (positieschema): one column a place, from millions down to thousandths. */
export interface PlaceModel {
  type: 'place';
  /** Powers of ten, highest first: 3 is the thousands, 0 the ones, -1 the tenths. */
  columns: number[];
  rows: { digits: (number | null)[]; slot: string | null }[];
  highlight: number | null;
}

/**
 * A sum written under each other (cijferen). Rows of digits, lined up on the ones or on the comma; the answer
 * row fills from its slots (`a0` is the rightmost digit), carries from `c1`, `c2` …
 */
export interface WrittenModel {
  type: 'written';
  op: '+' | '-' | '×' | ':';
  rows: string[];
  /** Digits behind the comma in the layout. */
  places: number;
  /** How many answer digits, the comma not counted. */
  width: number;
  /** The whole answer is one slot (`a`), not a digit at a time. */
  whole: boolean;
  /** Extra lines of a multiplication (the partial products) or a long division, each a slot. */
  lines: { slot: string; shift: number }[];
}

/** Squared paper: figures on a grid, with or without the squares showing. */
export interface GridModel {
  type: 'grid';
  cols: number;
  rows: number;
  /** One square is this long, in `unit`. */
  per: number;
  unit: string;
  squares: boolean;
  shapes: { pts: [number, number][]; fill: number; sides: boolean }[];
  /** Side lengths written along a figure: from one corner to the next. */
  lengths: { a: [number, number]; b: [number, number]; text: string | null; slot: string | null }[];
}

/** A box built of cubes, for volume. */
export interface BlocksModel {
  type: 'blocks';
  w: number;
  d: number;
  h: number;
  unit: string;
  /** Only the bottom layer is drawn in full; the rest is an outline. */
  layers: boolean;
}

/** A table, a bar chart, a line graph or a pie chart to read numbers from. */
export interface ChartModel {
  type: 'chart';
  kind: 'bar' | 'line' | 'pie' | 'table';
  title: Say | null;
  labels: Say[];
  values: number[];
  /** The step of the value axis, and its unit. */
  step: number;
  unit: string;
  /** Bars or points whose value is a slot, not drawn at their height until then. */
  slots: (string | null)[];
}

/** Clocks: with hands or with digits. */
export interface ClockModel {
  type: 'clock';
  faces: { h: number; m: number; mode: 'hands' | 'digits'; caption: Say | null }[];
}

/** The staircase of the metric system: one step down is × 10 (or × 100, × 1000). */
export interface StairsModel {
  type: 'stairs';
  units: string[];
  from: number;
  to: number;
  factor: 10 | 100 | 1000;
  value: number;
  places: number;
}

export type Model =
  | StripModel
  | TableModel
  | LineModel
  | PlaceModel
  | WrittenModel
  | GridModel
  | BlocksModel
  | ChartModel
  | ClockModel
  | StairsModel;

// ---------------------------------------------------------------------------------------------------------
// Exercises

/** A wrong number the game can name, and what Stip says about it. */
export interface Slip {
  typed: number;
  say: Say;
}

export interface ExStep {
  /**
   * The sum, as tokens (see tokens.ts): numbers and signs, `?` for the box, `f:3/4` for a fraction,
   * `w:key` for a word. Without a `?` the box follows the sum after an `=`.
   */
  tokens: string[];
  /** The number that completes the step. Decimals are always made with `dec()`, never by floating sums. */
  expected: number;
  /** Digits the box takes behind the comma. 0: a whole number. */
  places: number;
  /** What the step asks, in words, when the sum alone does not say it. */
  ask: Say | null;
  /** Stip's hint: a line, and small sums that lead to the answer. */
  hint: { say: Say | null; steps: SmallStep[] };
  slips: Slip[];
  /** Where the typed number appears in the picture. */
  slot: string | null;
}

export interface Exercise {
  /** The little story of the sum (a context sum), or null for a bare one. */
  story: Say | null;
  /** The picture, or null when the sum stands alone. Left out when the support is 'bare' unless `keep`. */
  model: Model | null;
  steps: ExStep[];
}

export interface Skill {
  id: string;
  domain: Domain;
  /** Levels of difficulty, from 1. */
  levels: number;
  /** Levels that have a picture to lean on. A level without one is only ever asked bare. */
  pictured: (level: number) => boolean;
  /** One exercise. The same level, support and seed always give the same exercise. */
  make: (level: number, support: Support, rng: Rng) => Exercise;
  /** How long an answer of this skill is planned to take at a level, in milliseconds per step. */
  stepMs: (level: number) => number;
}
