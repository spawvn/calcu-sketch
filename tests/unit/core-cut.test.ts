import { describe, expect, it, vi } from 'vitest';
import {
  checkCut,
  cuttingIsOver,
  fairPart,
  isEasyChunk,
  isFairChunk,
  ladder,
  notches,
  tidyCut,
  tidyRoute,
} from '../../src/core/cut';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

describe('the cut rule', () => {
  it('a fair chunk is a multiple of the divisor, above zero, not above what is left', () => {
    expect(isFairChunk(120, 4, 156)).toBe(true);
    expect(isFairChunk(4, 4, 156)).toBe(true);
    expect(isFairChunk(156, 4, 156)).toBe(true);
    expect(isFairChunk(0, 4, 156)).toBe(false);
    expect(isFairChunk(150, 4, 156)).toBe(false);
    expect(isFairChunk(160, 4, 156)).toBe(false);
  });

  it('an easy chunk is the divisor times 1 to 10, times 20 to 90 in tens, or times 100 to 900 in hundreds', () => {
    for (const chunk of [4, 36, 40, 80, 120, 360, 400, 800, 3600])
      expect(isEasyChunk(chunk, 4), String(chunk)).toBe(true);
    for (const chunk of [44, 52, 100, 156, 440, 4000, 0, 6])
      expect(isEasyChunk(chunk, 4), String(chunk)).toBe(false);
  });

  it('cutting ends when what is left is an easy chunk, with at most a rest', () => {
    expect(cuttingIsOver(36, 4)).toBe(true);
    expect(cuttingIsOver(120, 4)).toBe(true);
    expect(cuttingIsOver(56, 4)).toBe(false);
    expect(cuttingIsOver(156, 4)).toBe(false);
    expect(cuttingIsOver(38, 4)).toBe(true);
    expect(cuttingIsOver(2, 4)).toBe(true);
    expect(fairPart(158, 4)).toBe(156);
  });

  it('the tidy cut is the largest hundreds chunk that fits, or else the largest tens chunk', () => {
    expect(tidyCut(156, 4)).toBe(120);
    expect(tidyCut(52, 4)).toBe(40);
    expect(tidyCut(936, 4)).toBe(800);
    expect(tidyCut(136, 4)).toBe(120);
    expect(tidyCut(584, 8)).toBe(560);
    expect(tidyCut(36, 4)).toBeNull();
  });

  it('the tidy route of the plan examples', () => {
    expect(tidyRoute(156, 4)).toEqual([120, 36]);
    expect(tidyRoute(52, 4)).toEqual([40, 12]);
    expect(tidyRoute(104, 8)).toEqual([80, 24]);
    expect(tidyRoute(168, 7)).toEqual([140, 28]);
    expect(tidyRoute(252, 6)).toEqual([240, 12]);
    expect(tidyRoute(536, 4)).toEqual([400, 120, 16]);
    expect(tidyRoute(936, 4)).toEqual([800, 120, 16]);
    expect(tidyRoute(158, 4)).toEqual([120, 38]);
    expect(tidyRoute(826, 9)).toEqual([810, 16]);
    expect(tidyRoute(26, 4)).toEqual([26]);
  });

  it('notches sit at the easy cuts that fit: hundreds when there are any, else tens', () => {
    expect(notches(156, 4)).toEqual([40, 80, 120]);
    expect(notches(52, 4)).toEqual([40]);
    expect(notches(936, 4)).toEqual([400, 800]);
    expect(notches(136, 4)).toEqual([40, 80, 120]);
    expect(notches(36, 4)).toEqual([]);
  });

  it("Stip's ladder lists the rungs that fit, the hundreds on top", () => {
    expect(ladder(4, 156).map((r) => r.value)).toEqual([40, 80, 120]);
    expect(ladder(4, 156).map((r) => r.times)).toEqual([10, 20, 30]);
    const big = ladder(4, 936);
    expect(big.map((r) => r.times)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200]);
    expect(big[big.length - 1]).toEqual({ times: 200, value: 800 });
  });

  describe('156 : 4', () => {
    it('refuses 0', () => {
      expect(checkCut(0, 156, 4, true)).toEqual({ ok: false, error: 'chunkZero', leftover: 0 });
    });

    it('refuses the whole number as the first cut', () => {
      expect(checkCut(156, 156, 4, true)).toEqual({ ok: false, error: 'chunkWhole', leftover: 0 });
    });

    it('accepts 4 again and again: a legitimate, slower route', () => {
      let left = 156;
      for (let i = 0; i < 5; i++) {
        expect(checkCut(4, left, 4, i === 0)).toEqual({ ok: true, tidy: false });
        left -= 4;
      }
    });

    it('accepts 100 + 56: 100 is fair, and 56 is then cut again because it is not easy', () => {
      expect(checkCut(100, 156, 4, true)).toEqual({ ok: true, tidy: false });
      expect(cuttingIsOver(56, 4)).toBe(false);
      expect(checkCut(40, 56, 4, false)).toEqual({ ok: true, tidy: true });
      expect(cuttingIsOver(16, 4)).toBe(true);
    });

    it('accepts 36 + 120: the easy chunks in the other order', () => {
      expect(checkCut(36, 156, 4, true)).toEqual({ ok: true, tidy: false });
      expect(cuttingIsOver(120, 4)).toBe(true);
    });

    it('accepts the tidy school cut and marks it', () => {
      expect(checkCut(120, 156, 4, true)).toEqual({ ok: true, tidy: true });
    });

    it('refuses 150: four cannot share it, two drops are left over', () => {
      expect(checkCut(150, 156, 4, true)).toEqual({ ok: false, error: 'chunkNotFair', leftover: 2 });
    });

    it('refuses 200: bigger than the monster', () => {
      expect(checkCut(200, 156, 4, true)).toEqual({ ok: false, error: 'chunkTooBig', leftover: 0 });
    });
  });

  it('with a rest, the first cut may not be everything that can be shared', () => {
    expect(checkCut(156, 158, 4, true)).toMatchObject({ ok: false, error: 'chunkWhole' });
    expect(checkCut(120, 158, 4, true)).toEqual({ ok: true, tidy: true });
    expect(checkCut(36, 38, 4, false)).toEqual({ ok: true, tidy: false });
  });
});
