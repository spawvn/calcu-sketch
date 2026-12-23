import { describe, expect, it } from 'vitest';
import {
  hintForCut,
  hintForLeft,
  hintForProduct,
  hintForQuotient,
  hintForRest,
  hintForTensDiv,
  hintForTensMul,
  hintForTotal,
} from '../../src/core/hints';

const sums = (steps: { tokens: string[]; expected: number }[]): string[] =>
  steps.map((s) => `${s.tokens.join(' ')} → ${s.expected}`);

describe('hints', () => {
  it('every table fact goes through an anchor fact: × 1, × 2, × 5 or × 10', () => {
    for (let a = 2; a <= 9; a++) {
      for (let b = 2; b <= 9; b++) {
        const hint = hintForProduct(a, b);
        expect(hint.steps.length, `${a} × ${b}`).toBeGreaterThan(0);
        const last = hint.steps[hint.steps.length - 1];
        expect(last?.expected, `${a} × ${b}`).toBe(a * b);
        for (const step of hint.steps) {
          const [first, sign] = step.tokens;
          if (sign === '×') expect(['2', '5', '10'], `${a} × ${b}`).toContain(first);
        }
      }
    }
  });

  it('6 × 7 is one more row than 5 × 7', () => {
    const hint = hintForProduct(6, 7);
    expect(hint.move).toBe('oneMore');
    expect(sums(hint.steps)).toEqual(['5 × 7 → 35', '35 + 7 → 42']);
  });

  it('9 × 7 is one row less than 10 × 7, and 8 × 7 two rows less', () => {
    expect(sums(hintForProduct(9, 7).steps)).toEqual(['10 × 7 → 70', '70 − 7 → 63']);
    expect(sums(hintForProduct(8, 7).steps)).toEqual(['10 × 7 → 70', '2 × 7 → 14', '70 − 14 → 56']);
  });

  it('4 × 7 is double double, 5 × 7 half of 10 × 7', () => {
    expect(sums(hintForProduct(4, 7).steps)).toEqual(['2 × 7 → 14', '14 + 14 → 28']);
    expect(hintForProduct(5, 7).move).toBe('half');
    expect(sums(hintForProduct(5, 7).steps)).toEqual(['10 × 7 → 70', '70 : 2 → 35']);
  });

  it('division facts go back through the multiplication', () => {
    const hint = hintForQuotient(42, 7);
    expect(hint.move).toBe('timesBack');
    expect(sums(hint.steps)).toEqual(['5 × 7 → 35', '42 − 35 → 7']);
    expect(sums(hintForQuotient(63, 7).steps)).toEqual(['10 × 7 → 70', '70 − 63 → 7']);
  });

  it('tens and hundreds go through the small sum, and a miss there counts against that fact', () => {
    expect(hintForTensMul(4, 30)).toEqual({
      move: 'smallSum',
      steps: [{ tokens: ['4', '×', '3'], expected: 12, against: 'm:3:4' }],
    });
    expect(hintForTensDiv(4500, 9)).toEqual({
      move: 'smallSum',
      steps: [{ tokens: ['45', ':', '9'], expected: 5, against: 'd:45:9' }],
    });
  });

  it('a cut goes through the ladder: the first rung, then the rung of the tidy cut', () => {
    expect(sums(hintForCut(156, 4).steps)).toEqual(['10 × 4 → 40', '30 × 4 → 120']);
    expect(sums(hintForCut(52, 4).steps)).toEqual(['10 × 4 → 40']);
    expect(sums(hintForCut(936, 4).steps)).toEqual(['100 × 4 → 400', '200 × 4 → 800']);
  });

  it('what is left is counted up from the chunk to the whole', () => {
    const hint = hintForLeft(156, 120);
    expect(hint.move).toBe('countUp');
    expect(sums(hint.steps)).toEqual(['120 + ? = 150 → 30', '150 + ? = 156 → 6']);
  });

  it('a total is added in parts, a rest goes through the multiplication that fits', () => {
    expect(sums(hintForTotal([30, 19]).steps)).toEqual(['30 + 10 → 40']);
    expect(sums(hintForTotal([200, 30, 4]).steps)).toEqual(['200 + 30 → 230']);
    expect(sums(hintForRest(26, 4).steps)).toEqual(['6 × 4 → 24', '26 − 24 → 2']);
  });
});
