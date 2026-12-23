import { describe, expect, it } from 'vitest';
import { chunkOffset, labelRows, slipWidth } from '../../src/mechanics/cut';

describe('the row of chunks beside the monster', () => {
  it('holds five chunks 99 apart, as it always did', () => {
    expect([0, 1, 2, 3, 4].map((i) => chunkOffset(i, 5))).toEqual([0, 99, 198, 297, 396]);
    // fewer chunks do not spread out
    expect(chunkOffset(1, 2)).toBe(99);
  });

  it('gives every chunk its own place when the monster was cut into more than five', () => {
    for (const places of [6, 7, 8, 9]) {
      const row = Array.from({ length: places }, (_, i) => chunkOffset(i, places));
      expect(new Set(row).size, `${places} chunks`).toBe(places);
      expect(row[0]).toBe(0);
      expect(row.at(-1)).toBe(396);
      for (let i = 1; i < row.length; i++) expect((row[i] ?? 0) - (row[i - 1] ?? 0)).toBeGreaterThan(40);
    }
  });
});

describe('the numbers above the dotted lines', () => {
  /** Lines at an even distance, with the numbers given. */
  const lines = (gap: number, ns: number[]) => ns.map((_, i) => 100 + i * gap);
  /** True when two numbers in one row would cover each other. */
  const covered = (xs: number[], ns: number[]): boolean => {
    const { size, rows } = labelRows(xs, ns);
    return xs.some((x, i) =>
      xs.some(
        (y, j) =>
          j > i &&
          rows[i] === rows[j] &&
          y - x < (slipWidth(ns[i] ?? 0, size) + slipWidth(ns[j] ?? 0, size)) / 2,
      ),
    );
  };

  it('stand in one row at full size while there is room', () => {
    expect(labelRows(lines(120, [40, 80]), [40, 80])).toEqual({ size: 31, rows: [0, 0] });
    expect(labelRows([200], [80])).toEqual({ size: 31, rows: [0] });
    expect(labelRows([], [])).toEqual({ size: 31, rows: [] });
  });

  it('step up into a second and a third row where the lines lie close', () => {
    expect(labelRows(lines(50, [20, 40, 60, 80]), [20, 40, 60, 80]).rows).toEqual([0, 1, 0, 1]);
    // 156 left of 756 : 2, with a line at every 20: seven numbers 25 apart
    const ns = [20, 40, 60, 80, 100, 120, 140];
    const xs = ns.map((n) => 300 - 98 + (n / 156) * 196);
    const { size, rows } = labelRows(xs, ns);
    expect(new Set(rows).size).toBe(3);
    expect(size).toBeGreaterThan(26);
    expect(covered(xs, ns)).toBe(false);
  });

  it('never cover each other, however many lines and however long the numbers', () => {
    // numbers of up to three digits, as the game has them, on lines no closer than 20 units
    for (let gap = 20; gap <= 140; gap += 3)
      for (let count = 2; count <= 9; count++)
        for (const from of [4, 20, 60, 100]) {
          const ns = Array.from({ length: count }, (_, i) => from * (i + 1));
          expect(covered(lines(gap, ns), ns), `${count} lines ${gap} apart from ${from}`).toBe(false);
        }
  });

  it('are never written smaller than can be read', () => {
    expect(labelRows(lines(8, [100, 200, 300]), [100, 200, 300]).size).toBe(22);
  });
});
