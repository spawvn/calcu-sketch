/**
 * Numbers the way the workbooks write them: a decimal comma, thousands set apart, fractions as their own
 * tokens. And the small arithmetic the skills share. Decimals are kept exact by building them from whole
 * numbers: `dec(375, 2)` is 3,75, the very number a player types.
 */
import type { SmallStep } from '../hints';

/** A decimal from a whole number of tenths, hundredths … : dec(375, 2) = 3.75. */
export const dec = (whole: number, places: number): number => (places <= 0 ? whole : whole / 10 ** places);

/** A number as the nearest decimal with this many places: what a sum of decimals has to be passed through. */
export const round = (n: number, places: number): number => dec(Math.round(n * 10 ** places), places);

/** True when two numbers are the same to a thousandth of a thousandth: typed and worked-out decimals. */
export const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

/** How many places a number needs behind the comma, up to `max`. */
export function placesOf(n: number, max = 4): number {
  for (let p = 0; p < max; p++) if (same(n, round(n, p))) return p;
  return max;
}

/** The thin gap the workbooks leave between thousands: 12.500 in Dutch print. */
const THOUSANDS = '.';

/**
 * A number as text: 1250 → "1.250", 3.5 → "3,5". `places` fixes the digits behind the comma (money: 2);
 * left out, the number is written as short as it can be. Four-digit numbers are written closed (2500).
 */
export function fmt(n: number, places?: number): string {
  const p = places ?? placesOf(n);
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(p);
  const [int = '0', frac] = fixed.split('.');
  const grouped = int.length > 4 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, THOUSANDS) : int;
  return `${neg ? '-' : ''}${grouped}${frac ? `,${frac}` : ''}`;
}

/** Money: always two places, or none for a round amount when `short` is set. */
export const euro = (n: number, short = false): string => fmt(n, short && Number.isInteger(n) ? 0 : 2);

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

/** A fraction in its simplest form. */
export function simplest(n: number, d: number): [number, number] {
  const g = gcd(n, d);
  return [n / g, d / g];
}

// ---------------------------------------------------------------------------------------------------------
// Tokens

/** One side of a fraction token: a number, `?` for the box in hand, `_` for a box that comes later. */
export type Part = number | '?' | '_';

/** A fraction as one token: `f:3/4`. Either side may be the box. */
export const frac = (n: Part, d: Part): string => `f:${n}/${d}`;

/** A mixed number as one token: `f:2&1/4` is two and a quarter. */
export const mixed = (whole: Part, n: Part, d: Part): string => `f:${whole}&${n}/${d}`;

/** A word from src/i18n as a token: `w:word.of` is "van" in Dutch and "of" in English. */
export const word = (key: string): string => `w:${key}`;

export interface FracToken {
  whole: string | null;
  n: string;
  d: string;
}

/** Reads a fraction token, or null for any other token. */
export function readFrac(token: string): FracToken | null {
  const m = /^f:(?:([^&/]+)&)?([^/]+)\/(.+)$/.exec(token);
  if (!m) return null;
  return { whole: m[1] ?? null, n: m[2] as string, d: m[3] as string };
}

/** True when a token holds the box, on its own or inside a fraction. */
export const hasBox = (token: string): boolean =>
  token === '?' || (token.startsWith('f:') && token.includes('?'));

/** A sum as tokens: numbers are written the workbook way, everything else is kept as it is. */
export const sum = (...parts: (string | number)[]): string[] =>
  parts.map((p) => (typeof p === 'number' ? fmt(p) : p));

/** One of Stip's small sums. */
export const small = (tokens: (string | number)[], expected: number): SmallStep => ({
  tokens: sum(...tokens),
  expected,
  against: null,
});
