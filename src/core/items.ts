/**
 * What the game asks, by id. Two kinds of item carry a strength box: the 36 multiplication facts
 * (`m:a:b`, a ≤ b, both from 2 to 9; a fact and its turn-around are one item) and the 64 division facts
 * (`d:dividend:divisor`). Everything else is a generated problem with a skill of its own (docs/PLAN.md §4.3).
 */

/** Picture support for a fact, from most to least help. */
export type Support = 'see' | 'half' | 'bare';
export const SUPPORTS: readonly Support[] = ['see', 'half', 'bare'];

/** How far the division method is carried by the player (docs/PLAN.md §3.3). */
export type MethodLevel = 1 | 2 | 3 | 4 | 5;

/** Divisions are graded by the size of the answer: 11 to 29 is small, 30 and up is big. */
export type SplitSize = 'small' | 'big';

export const mulId = (a: number, b: number): string => (a <= b ? `m:${a}:${b}` : `m:${b}:${a}`);
export const divId = (dividend: number, divisor: number): string => `d:${dividend}:${divisor}`;
/** A single digit times a round number: 4 × 30, 3 × 700. */
export const tensMulId = (a: number, round: number): string => `tm:${a}:${round}`;
/** A round answer: 120 : 4, 800 : 4, 4500 : 9. */
export const tensDivId = (dividend: number, divisor: number): string => `td:${dividend}:${divisor}`;
export const splitMulId = (a: number, b: number): string => `sm:${a}:${b}`;
export const splitId = (whole: number, divisor: number): string => `sp:${whole}:${divisor}`;
export const remId = (whole: number, divisor: number): string => `rd:${whole}:${divisor}`;
export const ladderId = (divisor: number, hundreds: boolean): string =>
  `ld:${divisor}${hundreds ? ':h' : ''}`;

export type Item =
  | { kind: 'mul'; id: string; a: number; b: number; product: number; tracked: boolean }
  | { kind: 'div'; id: string; dividend: number; divisor: number; quotient: number; tracked: boolean }
  | {
      kind: 'tensMul';
      id: string;
      a: number;
      round: number;
      product: number;
      /** The digit in front of the zeros: 3 in 30, 7 in 700. */
      digit: number;
      zeros: number;
      /** The small sum (4 × 3 for 4 × 30), when it is a tracked fact. */
      fact: string | null;
    }
  | {
      kind: 'tensDiv';
      id: string;
      dividend: number;
      divisor: number;
      quotient: number;
      digit: number;
      zeros: number;
      /** The small sum (12 : 4 for 120 : 4), when it is a tracked fact. */
      fact: string | null;
    }
  | { kind: 'splitMul'; id: string; a: number; b: number; tens: number; ones: number; product: number }
  | { kind: 'split'; id: string; whole: number; divisor: number; quotient: number; size: SplitSize }
  | { kind: 'rem'; id: string; whole: number; divisor: number; quotient: number; rest: number }
  | { kind: 'ladder'; id: string; divisor: number; hundreds: boolean };

const inTable = (n: number): boolean => Number.isInteger(n) && n >= 2 && n <= 9;

/** The 36 multiplication facts with both factors from 2 to 9. */
export const MUL_FACTS: readonly string[] = (() => {
  const out: string[] = [];
  for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) out.push(mulId(a, b));
  return out;
})();

/** The 64 division facts that belong to them: 42 : 7 and 42 : 6 are two items. */
export const DIV_FACTS: readonly string[] = (() => {
  const out: string[] = [];
  for (let divisor = 2; divisor <= 9; divisor++)
    for (let quotient = 2; quotient <= 9; quotient++) out.push(divId(divisor * quotient, divisor));
  return out;
})();

const TRACKED = new Set<string>([...MUL_FACTS, ...DIV_FACTS]);

/** True for the 100 facts that carry a strength box. */
export const isTrackedFact = (id: string): boolean => TRACKED.has(id);

/** Splits a round number into its leading digit and its zeros: 700 → 7 and 2. Null when it is not round. */
export function roundParts(n: number): { digit: number; zeros: number } | null {
  if (!Number.isInteger(n) || n < 10) return null;
  let digit = n;
  let zeros = 0;
  while (digit % 10 === 0) {
    digit /= 10;
    zeros++;
  }
  return digit >= 1 && digit <= 9 ? { digit, zeros } : null;
}

/** Small splits have an answer from 11 to 29; anything from 30 up is a big split. */
export function splitSizeOf(quotient: number): SplitSize {
  return quotient < 30 ? 'small' : 'big';
}

const cache = new Map<string, Item>();

/** Reads an item id. Throws on anything that is not a valid item. */
export function parseItem(id: string): Item {
  const hit = cache.get(id);
  if (hit) return hit;
  const item = parseUncached(id);
  cache.set(id, item);
  return item;
}

function parseUncached(id: string): Item {
  const parts = id.split(':');
  const tag = parts[0];
  const x = Number(parts[1]);
  const y = Number(parts[2]);
  const whole = (n: number) => Number.isInteger(n) && n > 0;
  const fail = (): never => {
    throw new Error(`Not an item id: ${id}`);
  };
  switch (tag) {
    case 'm': {
      if (!whole(x) || !whole(y) || x > y) return fail();
      return { kind: 'mul', id, a: x, b: y, product: x * y, tracked: inTable(x) && inTable(y) };
    }
    case 'd': {
      if (!whole(x) || !whole(y) || x % y !== 0) return fail();
      const quotient = x / y;
      return { kind: 'div', id, dividend: x, divisor: y, quotient, tracked: inTable(y) && inTable(quotient) };
    }
    case 'tm': {
      const r = roundParts(y);
      if (!whole(x) || !r) return fail();
      const fact = inTable(x) && inTable(r.digit) ? mulId(x, r.digit) : null;
      return { kind: 'tensMul', id, a: x, round: y, product: x * y, digit: r.digit, zeros: r.zeros, fact };
    }
    case 'td': {
      if (!whole(x) || !whole(y) || x % y !== 0) return fail();
      const quotient = x / y;
      const r = roundParts(quotient);
      if (!r) return fail();
      const fact = inTable(y) && inTable(r.digit) ? divId(y * r.digit, y) : null;
      return { kind: 'tensDiv', id, dividend: x, divisor: y, quotient, digit: r.digit, zeros: r.zeros, fact };
    }
    case 'sm': {
      if (!whole(x) || !whole(y) || y < 11 || y > 99 || y % 10 === 0) return fail();
      return { kind: 'splitMul', id, a: x, b: y, tens: y - (y % 10), ones: y % 10, product: x * y };
    }
    case 'sp': {
      if (!whole(x) || !whole(y) || x % y !== 0 || x / y < 11) return fail();
      return { kind: 'split', id, whole: x, divisor: y, quotient: x / y, size: splitSizeOf(x / y) };
    }
    case 'rd': {
      if (!whole(x) || !whole(y) || x % y === 0 || x < y) return fail();
      return { kind: 'rem', id, whole: x, divisor: y, quotient: Math.floor(x / y), rest: x % y };
    }
    case 'ld': {
      if (!whole(x) || (parts[2] !== undefined && parts[2] !== 'h')) return fail();
      return { kind: 'ladder', id, divisor: x, hundreds: parts[2] === 'h' };
    }
    default:
      return fail();
  }
}

/** The multiplication fact a division fact stands on: 42 : 7 → 6 × 7. */
export function mulOfDiv(divFact: string): string {
  const item = parseItem(divFact);
  if (item.kind !== 'div') throw new Error(`Not a division fact: ${divFact}`);
  return mulId(item.quotient, item.divisor);
}

/** The division facts of a multiplication fact: 6 × 7 → 42 : 7 and 42 : 6. A square has one. */
export function divsOfMul(mulFact: string): string[] {
  const item = parseItem(mulFact);
  if (item.kind !== 'mul') throw new Error(`Not a multiplication fact: ${mulFact}`);
  const first = divId(item.product, item.b);
  return item.a === item.b ? [first] : [first, divId(item.product, item.a)];
}

/** The tracked multiplication facts of one table (every fact with that factor), smallest partner first. */
export function mulTable(table: number): string[] {
  const out: string[] = [];
  for (let other = 2; other <= 9; other++) out.push(mulId(table, other));
  return out;
}

/** The tracked division facts of one division table (that divisor), smallest answer first. */
export function divTable(divisor: number): string[] {
  const out: string[] = [];
  for (let quotient = 2; quotient <= 9; quotient++) out.push(divId(divisor * quotient, divisor));
  return out;
}

/** The fact a share step is evidence for: 36 : 4 → the division fact, 120 : 4 → the tens sum, else null. */
export function shareItem(chunk: number, divisor: number): string | null {
  if (chunk % divisor !== 0) return null;
  const quotient = chunk / divisor;
  if (quotient <= 10) return divId(chunk, divisor);
  return roundParts(quotient) ? tensDivId(chunk, divisor) : null;
}

/** How many digits a whole number has. */
export const digitsOf = (n: number): number => String(Math.abs(Math.trunc(n))).length;
