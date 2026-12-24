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
 * A sum written under each other on squared paper, one digit a square (no dot for thousands). Three
 * layouts share it:
 *
 * - `cijfer` with `digits` > 0 (+, − and × by one digit): from the right, a column a step. Slot `a<i>` is
 *   column i of the answer row, i = 0 the rightmost. For + and × the typed number is what the column comes
 *   to (12, or 26): the renderer writes its last digit in the answer row and the rest small above column
 *   i + 1; the last column (i = digits − 1) writes all of its digits. For − the typed number is the digit.
 * - lines and a total (`digits` 0, op +, − or ×): the rows, a line, then `lines` from top to bottom, each a
 *   whole number in its own slot (`l0`, `l1` …), a second line, and the total in slot `a`. Used for
 *   `kolom` +, − and ×, and for `cijfer` × by two digits (one line a digit of the multiplier, ones first).
 * - dividing (op `:`, always `kolom`): `table` is the helper table, `bites` are taken off one by one, slot
 *   `r<i>` is what is left after bite i, slot `a` the times together, slot `rest` the rest.
 *
 * Everything is lined up on the rightmost column: the ones, or the last place behind the comma. The sign
 * stands at the right-hand end of the line under the numbers it works on: `op` at the first line, always a
 * `+` at the second (the lines are put together), a `−` under every bite.
 */
export interface WrittenModel {
  type: 'written';
  form: 'kolom' | 'cijfer';
  op: '+' | '−' | '×' | ':';
  /**
   * The numbers of the sum, from top to bottom. × has the number that is multiplied on top and the multiplier
   * under it (6 × 284: 284, then 6). Dividing has the number to divide and the divisor, written in a row:
   * `3732 : 23 =`, with the answer (slot `a`, then "rest" and slot `rest`) behind it once it is typed.
   */
  rows: { n: number; places: number }[];
  /** Digits behind the comma in the layout; every row and the answer line up on that comma. 0: whole numbers. */
  places: number;
  /** Digit columns the layout needs, places behind the comma included, the comma itself and the sign not. */
  width: number;
  /** Answer columns with a slot of their own, `a0` to `a<digits − 1>`. 0: the answer is one number, slot `a`. */
  digits: number;
  /**
   * What is exchanged (inwisselen) in a `cijfer` subtraction. When the step of column `at` begins, the digit
   * in each column of `now` is struck through and `n` written small above it (in place of an earlier one):
   * 432 − 263 has `{ at: 0, now: [0 → 12, 1 → 2] }` and `{ at: 1, now: [1 → 12, 2 → 3] }`.
   */
  swaps: { at: number; now: { col: number; n: number }[] }[];
  /**
   * The lines between the rows and the total. `minus`: a shortage; the typed number is positive and the
   * renderer writes a − before it. `beside`: the small sum written to the left of the line (`6 × 200`), as
   * tokens, or null.
   */
  lines: { slot: string; minus: boolean; beside: string[] | null }[];
  /** The helper table of a division: `times` over `n`, in the order of the workbooks (1, 2, 10, 5, 100). */
  table: { times: number; n: number }[];
  /**
   * The bites of a division. A bite is written when what is left before it is known (the first one at once):
   * `n` under the number, `times ×` at the right, a line, and then what is left in `slot`. Under the last one
   * the times are added up on the right.
   */
  bites: { times: number; n: number; slot: string }[];
  /** The slot of the rest behind the answer, or null when the division comes out exactly. */
  rest: string | null;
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
