/**
 * How Stip breaks a sum into small steps (docs/PLAN.md §4.4).
 * Fact hints go through an anchor fact (×1, ×2, ×5, ×10): one more row, one row less, double, half.
 * Division facts go through the multiplication, tens and hundreds through the small sum.
 *
 * Tokens: a sum is a list of tokens. Without a '?' the box follows the sum (['5', '×', '7'] is 5 × 7 = ▢);
 * with one, the '?' is the box (['120', '+', '?', '=', '150']).
 */
import { tidyCut } from './cut';
import { mulId, roundParts } from './items';

export type HintMove =
  | 'double'
  | 'oneMore'
  | 'twoMore'
  | 'oneLess'
  | 'twoLess'
  | 'half'
  | 'timesBack'
  | 'smallSum'
  | 'rungs'
  | 'countUp'
  | 'inParts'
  | 'none';

export interface SmallStep {
  tokens: string[];
  expected: number;
  /** A tracked fact that a miss on this step counts against (the small sum of a tens sum). */
  against: string | null;
}

export interface Hint {
  move: HintMove;
  steps: SmallStep[];
}

const NONE: Hint = { move: 'none', steps: [] };
const s = (n: number): string => String(n);
const step = (tokens: (string | number)[], expected: number, against: string | null = null): SmallStep => ({
  tokens: tokens.map(String),
  expected,
  against,
});

/** a × b, read as a rows of b. */
export function hintForProduct(a: number, b: number): Hint {
  switch (a) {
    case 2:
      return { move: 'double', steps: [step([b, '+', b], 2 * b)] };
    case 3:
      return { move: 'oneMore', steps: [step([2, '×', b], 2 * b), step([2 * b, '+', b], 3 * b)] };
    case 4:
      return { move: 'double', steps: [step([2, '×', b], 2 * b), step([2 * b, '+', 2 * b], 4 * b)] };
    case 5:
      return { move: 'half', steps: [step([10, '×', b], 10 * b), step([10 * b, ':', 2], 5 * b)] };
    case 6:
      return { move: 'oneMore', steps: [step([5, '×', b], 5 * b), step([5 * b, '+', b], 6 * b)] };
    case 7:
      return {
        move: 'twoMore',
        steps: [step([5, '×', b], 5 * b), step([2, '×', b], 2 * b), step([5 * b, '+', 2 * b], 7 * b)],
      };
    case 8:
      return {
        move: 'twoLess',
        steps: [step([10, '×', b], 10 * b), step([2, '×', b], 2 * b), step([10 * b, '−', 2 * b], 8 * b)],
      };
    case 9:
      return { move: 'oneLess', steps: [step([10, '×', b], 10 * b), step([10 * b, '−', b], 9 * b)] };
    default:
      return NONE;
  }
}

/** dividend : divisor, through the multiplication: the nearest of 2 ×, 5 × and 10 × the divisor, then the gap. */
export function hintForQuotient(dividend: number, divisor: number): Hint {
  const q = dividend / divisor;
  if (!Number.isInteger(q) || q < 2 || q > 10) return NONE;
  const anchor = q <= 3 ? 2 : q <= 7 ? 5 : 10;
  const steps = [step([anchor, '×', divisor], anchor * divisor)];
  if (anchor * divisor < dividend)
    steps.push(step([dividend, '−', anchor * divisor], dividend - anchor * divisor));
  if (anchor * divisor > dividend)
    steps.push(step([anchor * divisor, '−', dividend], anchor * divisor - dividend));
  return { move: 'timesBack', steps };
}

/** 4 × 30 through 4 × 3. */
export function hintForTensMul(a: number, round: number): Hint {
  const parts = roundParts(round);
  if (!parts || parts.digit === 1) return NONE;
  const tracked = a >= 2 && a <= 9 && parts.digit >= 2;
  return {
    move: 'smallSum',
    steps: [step([a, '×', parts.digit], a * parts.digit, tracked ? mulId(a, parts.digit) : null)],
  };
}

/** 120 : 4 through 12 : 4. */
export function hintForTensDiv(dividend: number, divisor: number): Hint {
  const parts = roundParts(dividend / divisor);
  if (!parts || parts.digit === 1) return NONE;
  const small = divisor * parts.digit;
  const tracked = divisor >= 2 && divisor <= 9 && parts.digit >= 2;
  return {
    move: 'smallSum',
    steps: [step([small, ':', divisor], parts.digit, tracked ? `d:${small}:${divisor}` : null)],
  };
}

/** The cut, through the ladder: the first rung, then the rung of the tidy cut. */
export function hintForCut(left: number, divisor: number): Hint {
  const tidy = tidyCut(left, divisor);
  if (tidy === null) return NONE;
  const times = tidy / divisor;
  const first = times >= 100 ? 100 : 10;
  const steps = [step([first, '×', divisor], first * divisor)];
  if (times !== first) steps.push(step([times, '×', divisor], tidy));
  return { move: 'rungs', steps };
}

/** What is left after a cut, counted up from the chunk to the whole by way of a round number. */
export function hintForLeft(whole: number, chunk: number): Hint {
  const byHundred = Math.floor(whole / 100) * 100;
  const byTen = Math.floor(whole / 10) * 10;
  const via =
    byHundred > chunk && byHundred < whole ? byHundred : byTen > chunk && byTen < whole ? byTen : null;
  if (via === null) return NONE;
  return {
    move: 'countUp',
    steps: [step([chunk, '+', '?', '=', via], via - chunk), step([via, '+', '?', '=', whole], whole - via)],
  };
}

/** Adding the shares in parts: two at a time, or the tens of the second number first. */
export function hintForTotal(shares: readonly number[]): Hint {
  if (shares.length >= 3) {
    const steps: SmallStep[] = [];
    let sum = shares[0] ?? 0;
    for (let i = 1; i < shares.length - 1; i++) {
      const next = shares[i] ?? 0;
      steps.push(step([sum, '+', next], sum + next));
      sum += next;
    }
    return { move: 'inParts', steps };
  }
  const [first, second] = shares;
  if (first === undefined || second === undefined) return NONE;
  const tens = second - (second % 10);
  if (tens === 0 || tens === second) return NONE;
  return { move: 'inParts', steps: [step([first, '+', tens], first + tens)] };
}

/** A division with a rest, through the multiplication that fits: 26 : 4 → 6 × 4 = 24, then 26 − 24. */
export function hintForRest(whole: number, divisor: number): Hint {
  const q = Math.floor(whole / divisor);
  return {
    move: 'timesBack',
    steps: [step([q, '×', divisor], q * divisor), step([whole, '−', q * divisor], whole - q * divisor)],
  };
}

export const tokensOf = (...parts: (string | number)[]): string[] =>
  parts.map((p) => (typeof p === 'number' ? s(p) : p));
