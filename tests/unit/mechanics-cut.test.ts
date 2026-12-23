import { describe, expect, it } from 'vitest';
import { chunkOffset } from '../../src/mechanics/cut';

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
