import { describe, expect, it } from 'vitest';
import { createRng, hashString } from '../../src/core/rng';

describe('rng', () => {
  it('replays exactly from the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('differs between seeds and stays inside [0, 1)', () => {
    const a = createRng(1);
    const b = createRng(2);
    const seqA = Array.from({ length: 200 }, () => a.next());
    const seqB = Array.from({ length: 200 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
    for (const v of seqA) expect(v >= 0 && v < 1).toBe(true);
  });

  it('gives integers across the whole range, ends included', () => {
    const r = createRng('dice');
    const seen = new Set<number>();
    for (let i = 0; i < 600; i++) seen.add(r.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('shuffles without losing or changing items', () => {
    const r = createRng(7);
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const mixed = r.shuffle(items);
    expect(mixed.slice().sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('forks without advancing the parent', () => {
    const a = createRng(99);
    const b = createRng(99);
    a.fork('side');
    expect(a.next()).toBe(b.next());
    expect(createRng(99).fork('x').next()).toBe(createRng(99).fork('x').next());
    expect(createRng(99).fork('x').next()).not.toBe(createRng(99).fork('y').next());
  });

  it('hashes strings to stable unsigned 32-bit numbers', () => {
    expect(hashString('Stip')).toBe(hashString('Stip'));
    expect(hashString('Stip')).not.toBe(hashString('Dot'));
    expect(hashString('') >>> 0).toBe(hashString(''));
  });
});
