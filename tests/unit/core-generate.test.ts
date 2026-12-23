import { describe, expect, it, vi } from 'vitest';
import { cuttingIsOver, tidyRoute } from '../../src/core/cut';
import {
  type DivisionKind,
  divisionPool,
  genDivision,
  genLadder,
  genSplitMul,
  genTens,
  ladderRungs,
  prerequisites,
  splitMulPool,
  tensPool,
} from '../../src/core/generate';
import { isTrackedFact, parseItem } from '../../src/core/items';
import { newProblem, plannedSteps, stepOf } from '../../src/core/problems';
import { createRng } from '../../src/core/rng';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

const KINDS: DivisionKind[] = ['small', 'big', 'three', 'remFact', 'remSmall', 'remBig'];
const SEEDS = 400;

describe('generators', () => {
  it('holds the examples of the plan in the right pools', () => {
    for (const id of ['sp:52:4', 'sp:65:5', 'sp:72:6', 'sp:104:8', 'sp:168:7'])
      expect(divisionPool('small')).toContain(id);
    for (const id of ['sp:156:4', 'sp:252:6', 'sp:276:6', 'sp:584:8'])
      expect(divisionPool('big')).toContain(id);
    for (const id of ['sp:536:4', 'sp:936:4']) expect(divisionPool('three')).toContain(id);
    expect(divisionPool('remFact')).toContain('rd:26:4');
    expect(divisionPool('remSmall')).toContain('rd:58:4');
    expect(divisionPool('remBig')).toContain('rd:158:4');
    expect(divisionPool('remBig')).toContain('rd:826:9');
  });

  it('every division in every pool is valid for its kind', () => {
    for (const kind of KINDS) {
      const pool = divisionPool(kind);
      expect(pool.length, kind).toBeGreaterThan(20);
      for (const id of pool) {
        const item = parseItem(id);
        if (item.kind !== 'split' && item.kind !== 'rem') throw new Error(`${id} is not a division`);
        const { whole, divisor, quotient } = item;
        expect(divisor).toBeGreaterThanOrEqual(2);
        expect(divisor).toBeLessThanOrEqual(9);
        expect(whole).toBeLessThanOrEqual(999);
        const route = tidyRoute(whole, divisor);
        if (kind === 'small' || kind === 'remSmall') {
          expect(quotient, id).toBeGreaterThanOrEqual(11);
          expect(quotient, id).toBeLessThanOrEqual(29);
        }
        if (kind === 'big' || kind === 'remBig') {
          expect(quotient, id).toBeGreaterThanOrEqual(30);
          expect(quotient, id).toBeLessThanOrEqual(99);
          expect(whole, id).toBeGreaterThanOrEqual(100);
          expect(route, id).toHaveLength(2);
        }
        if (kind === 'three') expect(route, id).toHaveLength(3);
        if (kind === 'remFact') {
          expect(quotient, id).toBeLessThanOrEqual(9);
          expect(route, id).toHaveLength(1);
        }
        expect(item.kind, id).toBe(kind.startsWith('rem') ? 'rem' : 'split');
        if (kind !== 'remFact') expect(cuttingIsOver(whole, divisor), id).toBe(false);
      }
    }
  });

  it('over many seeds, every generated division can be played to its end by the tidy route', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const rng = createRng(seed);
      for (const kind of KINDS) {
        const id = genDivision(kind, rng);
        expect(divisionPool(kind), `${kind} seed ${seed}`).toContain(id);
        const item = parseItem(id);
        if (item.kind !== 'split' && item.kind !== 'rem') throw new Error(id);
        for (const level of [1, 2, 3, 4, 5] as const) {
          const steps = plannedSteps({
            kind: 'division',
            item: id,
            role: 'own',
            whole: item.whole,
            divisor: item.divisor,
            level,
          });
          expect(steps, `${id} at level ${level}`).toBeGreaterThan(0);
          expect(steps, `${id} at level ${level}`).toBeLessThan(12);
        }
      }
    }
  });

  it('the shares of a tidy route stand on table facts and tens sums', () => {
    expect(prerequisites(156, 4)).toEqual(['td:120:4', 'd:36:4']);
    expect(prerequisites(936, 4)).toEqual(['td:800:4', 'td:120:4', 'd:16:4']);
    expect(prerequisites(158, 4)).toEqual(['td:120:4', 'd:36:4']);
    for (const kind of ['small', 'big', 'three'] as const) {
      for (const id of divisionPool(kind)) {
        const item = parseItem(id);
        if (item.kind !== 'split') continue;
        const route = tidyRoute(item.whole, item.divisor);
        expect(prerequisites(item.whole, item.divisor), id).toHaveLength(route.length);
      }
    }
  });

  it('over many seeds, tens and hundreds sums are made from a table fact through the small sum', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const rng = createRng(`tens${seed}`);
      for (const op of ['mul', 'div'] as const) {
        for (const zeros of [1, 2] as const) {
          const id = genTens(op, zeros, rng);
          expect(tensPool(op, zeros)).toContain(id);
          const item = parseItem(id);
          if (item.kind !== 'tensMul' && item.kind !== 'tensDiv') throw new Error(id);
          expect(item.zeros, id).toBe(zeros);
          expect(item.fact && isTrackedFact(item.fact), id).toBe(true);
        }
      }
    }
    expect(tensPool('mul', 1)).toContain('tm:4:30');
    expect(tensPool('mul', 2)).toContain('tm:3:700');
    expect(tensPool('div', 1)).toContain('td:120:4');
    expect(tensPool('div', 2)).toContain('td:800:4');
    expect(tensPool('div', 2)).toContain('td:4500:9');
  });

  it('over many seeds, split multiplications have two parts and a total', () => {
    expect(splitMulPool('teens')).toContain('sm:6:14');
    expect(splitMulPool('any')).toContain('sm:4:67');
    for (let seed = 0; seed < SEEDS; seed++) {
      const rng = createRng(`split${seed}`);
      for (const range of ['teens', 'any'] as const) {
        const id = genSplitMul(range, rng);
        const item = parseItem(id);
        if (item.kind !== 'splitMul') throw new Error(id);
        expect(item.tens + item.ones).toBe(item.b);
        expect(item.ones).toBeGreaterThan(0);
        if (range === 'teens') expect(item.tens).toBe(10);
        const problem = newProblem({ kind: 'splitMul', item: id, role: 'own', a: item.a, b: item.b });
        expect(stepOf(problem).expected).toBe(item.a * item.tens);
      }
    }
  });

  it('avoids items already asked when it can', () => {
    const rng = createRng(7);
    const avoid = new Set(divisionPool('three').slice(1));
    for (let i = 0; i < 20; i++) expect(genDivision('three', rng, { avoid })).toBe(divisionPool('three')[0]);
  });

  it('ladders have the rungs 10 × to 50 ×, and 100 × and 200 × with the hundreds', () => {
    expect(ladderRungs(false)).toEqual([10, 20, 30, 40, 50]);
    expect(ladderRungs(true)).toEqual([10, 20, 30, 40, 50, 100, 200]);
    for (let seed = 0; seed < 50; seed++) {
      const item = parseItem(genLadder(true, createRng(seed)));
      if (item.kind !== 'ladder') throw new Error('not a ladder');
      expect(item.divisor).toBeGreaterThanOrEqual(2);
      expect(item.divisor).toBeLessThanOrEqual(9);
      expect(item.hundreds).toBe(true);
    }
  });
});
