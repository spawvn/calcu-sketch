/**
 * Generators for the problems that have no strength box of their own: tens and hundreds sums, split
 * multiplications, divisions by size, divisions with a rest, ladders. Every generator draws from a pool of
 * valid problems, so it can only ever produce valid ones.
 */
import { cuttingIsOver, tidyRoute } from './cut';
import { ladderId, remId, shareItem, splitId, splitMulId, tensDivId, tensMulId } from './items';
import type { Rng } from './rng';

/** Which kind of division a slot asks for. */
export type DivisionKind =
  /** An answer from 11 to 29: 52 : 4, 104 : 8. */
  | 'small'
  /** A three-digit number with an answer from 30 to 99: 156 : 4. */
  | 'big'
  /** A monster that takes three tidy chunks: 536 : 4, 936 : 4. */
  | 'three'
  /** One chunk and a rest: 26 : 4 = 6 rest 2. */
  | 'remFact'
  /** A small split with a rest: 58 : 4 = 14 rest 2. */
  | 'remSmall'
  /** A big split with a rest: 158 : 4 = 39 rest 2, 826 : 9 = 91 rest 7. */
  | 'remBig';

const pools = new Map<DivisionKind, readonly string[]>();

function buildPool(kind: DivisionKind): string[] {
  const out: string[] = [];
  for (let divisor = 2; divisor <= 9; divisor++) {
    for (let whole = divisor * 2; whole <= 999; whole++) {
      const rest = whole % divisor;
      const quotient = Math.floor(whole / divisor);
      const oneChunk = cuttingIsOver(whole, divisor);
      const chunks = tidyRoute(whole, divisor).length;
      let fits = false;
      switch (kind) {
        case 'small':
          fits = rest === 0 && quotient >= 11 && quotient <= 29 && !oneChunk;
          break;
        case 'big':
          fits = rest === 0 && quotient >= 30 && quotient <= 99 && whole >= 100 && !oneChunk && chunks === 2;
          break;
        case 'three':
          fits = rest === 0 && quotient >= 100 && chunks === 3;
          break;
        case 'remFact':
          fits = rest > 0 && quotient >= 2 && quotient <= 9;
          break;
        case 'remSmall':
          fits = rest > 0 && quotient >= 11 && quotient <= 29 && !oneChunk;
          break;
        case 'remBig':
          fits = rest > 0 && quotient >= 30 && quotient <= 99 && whole >= 100 && !oneChunk && chunks === 2;
          break;
      }
      if (fits) out.push(rest === 0 ? splitId(whole, divisor) : remId(whole, divisor));
    }
  }
  return out;
}

/** Every division of one kind, as item ids. */
export function divisionPool(kind: DivisionKind): readonly string[] {
  let pool = pools.get(kind);
  if (!pool) {
    pool = buildPool(kind);
    pools.set(kind, pool);
  }
  return pool;
}

/** The facts and tens sums a division stands on when it is cut the tidy way: 156 : 4 → 120 : 4 and 36 : 4. */
export function prerequisites(whole: number, divisor: number): string[] {
  const out: string[] = [];
  for (const chunk of tidyRoute(whole, divisor)) {
    const item = shareItem(chunk - (chunk % divisor), divisor);
    if (item) out.push(item);
  }
  return out;
}

export interface PickOptions {
  /** Items not to pick again. */
  avoid?: ReadonlySet<string>;
  /** Scores a candidate; the best of a small random sample is taken. Used to lean on facts the player knows. */
  score?: (item: string) => number;
  /** How many candidates are sampled before the best is taken. */
  sample?: number;
}

function pickFrom(pool: readonly string[], rng: Rng, options: PickOptions = {}): string {
  const { avoid, score, sample = 6 } = options;
  const fresh = avoid && avoid.size > 0 ? pool.filter((id) => !avoid.has(id)) : pool;
  const from = fresh.length > 0 ? fresh : pool;
  let best: string | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  const tries = score ? sample : 1;
  for (let i = 0; i < tries; i++) {
    const candidate = rng.pick(from);
    const value = score ? score(candidate) : 0;
    if (best === null || value > bestScore) {
      best = candidate;
      bestScore = value;
    }
  }
  return best ?? rng.pick(pool);
}

export function genDivision(kind: DivisionKind, rng: Rng, options: PickOptions = {}): string {
  return pickFrom(divisionPool(kind), rng, options);
}

const tensPools = new Map<string, readonly string[]>();

/**
 * Tens (zeros = 1) and hundreds (zeros = 2) sums, each made from a table fact through "the small sum":
 * 4 × 30 from 4 × 3, 3 × 700 from 3 × 7, 120 : 4 from 12 : 4, 4500 : 9 from 45 : 9.
 */
export function tensPool(op: 'mul' | 'div', zeros: 1 | 2): readonly string[] {
  const key = `${op}${zeros}`;
  let pool = tensPools.get(key);
  if (!pool) {
    const out: string[] = [];
    for (let a = 2; a <= 9; a++) {
      for (let digit = 2; digit <= 9; digit++) {
        const round = digit * 10 ** zeros;
        out.push(op === 'mul' ? tensMulId(a, round) : tensDivId(a * round, a));
      }
    }
    pool = out;
    tensPools.set(key, pool);
  }
  return pool;
}

export function genTens(op: 'mul' | 'div', zeros: 1 | 2, rng: Rng, options: PickOptions = {}): string {
  return pickFrom(tensPool(op, zeros), rng, options);
}

const splitMulPools = new Map<string, readonly string[]>();

/** Split multiplications: a single digit times 11 to 19 ('teens', 6 × 14) or times any two-digit number (4 × 67). */
export function splitMulPool(range: 'teens' | 'any'): readonly string[] {
  let pool = splitMulPools.get(range);
  if (!pool) {
    const out: string[] = [];
    for (let a = 2; a <= 9; a++) {
      for (let b = 11; b <= (range === 'teens' ? 19 : 99); b++) {
        if (b % 10 !== 0) out.push(splitMulId(a, b));
      }
    }
    pool = out;
    splitMulPools.set(range, pool);
  }
  return pool;
}

export function genSplitMul(range: 'teens' | 'any', rng: Rng, options: PickOptions = {}): string {
  return pickFrom(splitMulPool(range), rng, options);
}

/** The rungs of a ladder to fill in: 10 × to 50 ×, and 100 × and 200 × when the hundreds are asked. */
export function ladderRungs(hundreds: boolean): number[] {
  return hundreds ? [10, 20, 30, 40, 50, 100, 200] : [10, 20, 30, 40, 50];
}

export function genLadder(hundreds: boolean, rng: Rng, avoid?: ReadonlySet<string>): string {
  let id = ladderId(rng.int(2, 9), hundreds);
  for (let guard = 0; guard < 20 && avoid?.has(id); guard++) id = ladderId(rng.int(2, 9), hundreds);
  return id;
}
