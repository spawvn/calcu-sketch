import { describe, expect, it, vi } from 'vitest';
import {
  activeDivision,
  applyDivision,
  backToQuotient,
  type DivEffect,
  type DivState,
  divisionDone,
  divisionLayout,
  divisionStep,
  hasNotches,
  judgeDivision,
  newDivision,
  reopenAtLevel4,
  reopenChunk,
  tidyChunks,
} from '../../src/core/division';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

/** Types a number that must be accepted, and returns what it changed. */
function type(state: DivState, typed: number): DivEffect[] {
  const verdict = judgeDivision(state, typed);
  expect(verdict.result, `${typed} at ${activeDivision(state).phase}`).not.toBe('wrong');
  return applyDivision(state, typed);
}

/** Types a number that must be refused, and returns the verdict. Nothing may change. */
function refuse(state: DivState, typed: number) {
  const before = JSON.stringify(state);
  const verdict = judgeDivision(state, typed);
  expect(JSON.stringify(state)).toBe(before);
  if (verdict.result !== 'wrong') throw new Error(`${typed} was accepted`);
  return verdict;
}

const sum = (state: DivState): string => divisionStep(state).tokens.join(' ');

describe('a division by splitting', () => {
  it('level 1: guided cut with notches, the game says what is left, then shares and total', () => {
    const d = newDivision(156, 4, 1);
    expect(hasNotches(d)).toBe(true);
    expect(divisionStep(d)).toMatchObject({
      kind: 'cut',
      tokens: ['156', ':', '4'],
      expected: 120,
      key: 'cut0',
    });

    expect(type(d, 120)).toEqual([
      { effect: 'cut', chunk: 120, tidy: true, by: 'player', depth: 0 },
      { effect: 'left', left: 36, by: 'game', depth: 0 },
      { effect: 'cuttingOver', chunks: [120, 36], rest: 0, depth: 0 },
    ]);
    expect(divisionStep(d)).toMatchObject({
      kind: 'share',
      tokens: ['120', ':', '4'],
      expected: 30,
      item: 'td:120:4',
    });
    expect(type(d, 30)).toEqual([{ effect: 'shared', chunk: 120, share: 30, rest: 0, depth: 0 }]);
    expect(divisionStep(d)).toMatchObject({
      kind: 'share',
      tokens: ['36', ':', '4'],
      expected: 9,
      item: 'd:36:4',
    });
    type(d, 9);
    expect(divisionStep(d)).toMatchObject({ kind: 'total', tokens: ['30', '+', '9'], expected: 39 });
    expect(type(d, 39)).toEqual([
      { effect: 'total', total: 39, depth: 0 },
      { effect: 'solved', quotient: 39, rest: 0 },
    ]);
    expect(divisionDone(d)).toBe(true);
  });

  it('level 2: the player picks the cut without notches; the game still says what is left', () => {
    const d = newDivision(156, 4, 2);
    expect(hasNotches(d)).toBe(false);
    const effects = type(d, 80);
    expect(effects[1]).toEqual({ effect: 'left', left: 76, by: 'game', depth: 0 });
    expect(sum(d)).toBe('76 : 4');
    expect(divisionStep(d).expected).toBe(40);
  });

  it('level 3: the player also types what is left; the next cut comes while it is not easy', () => {
    const d = newDivision(156, 4, 3);
    expect(type(d, 80)).toEqual([{ effect: 'cut', chunk: 80, tidy: false, by: 'player', depth: 0 }]);
    expect(divisionStep(d)).toMatchObject({ kind: 'left', tokens: ['156', '−', '80'], expected: 76 });
    expect(refuse(d, 86)).toMatchObject({ error: 'wrongLeft', actOut: 'wrongLeft', next: 'retry' });
    expect(type(d, 76)).toEqual([{ effect: 'left', left: 76, by: 'player', depth: 0 }]);
    expect(divisionStep(d)).toMatchObject({ kind: 'cut', tokens: ['76', ':', '4'], key: 'cut1' });
    type(d, 40);
    expect(sum(d)).toBe('76 − 40');
    const effects = type(d, 36);
    expect(effects[effects.length - 1]).toEqual({
      effect: 'cuttingOver',
      chunks: [80, 40, 36],
      rest: 0,
      depth: 0,
    });
    type(d, 20);
    type(d, 10);
    type(d, 9);
    expect(sum(d)).toBe('20 + 10 + 9');
    type(d, 39);
    expect(divisionDone(d)).toBe(true);
  });

  it('level 5: one box; a right answer solves it at once', () => {
    const d = newDivision(156, 4, 5);
    expect(divisionStep(d)).toMatchObject({ kind: 'answer', tokens: ['156', ':', '4'], expected: 39 });
    expect(type(d, 39)).toEqual([{ effect: 'solved', quotient: 39, rest: 0 }]);
  });

  it('level 5: a wrong answer reopens the problem at level 4', () => {
    const d = newDivision(156, 4, 5);
    expect(refuse(d, 30)).toMatchObject({ error: 'forgotShare', next: 'reopen' });
    expect(refuse(d, 49)).toMatchObject({ actOut: 'shareTooBig', next: 'reopen' });
    reopenAtLevel4(d);
    expect(d).toMatchObject({ level: 4, reopened: true, phase: 'cut' });
    expect(divisionStep(d).kind).toBe('cut');
    type(d, 120);
    expect(divisionStep(d).kind).toBe('left');
  });

  it('refuses 0, the whole number, an unfair chunk and a chunk that is too big, and undoes nothing', () => {
    const d = newDivision(156, 4, 2);
    expect(refuse(d, 0)).toMatchObject({ error: 'chunkZero', actOut: 'chunkZero', next: 'retry' });
    expect(refuse(d, 156)).toMatchObject({ error: 'chunkWhole' });
    expect(refuse(d, 150)).toMatchObject({ error: 'chunkNotFair', leftover: 2 });
    expect(refuse(d, 200)).toMatchObject({ error: 'chunkTooBig' });
    expect(d.chunks).toEqual([]);
    expect(d.left).toBe(156);
  });

  it('4 again and again: after the fourth cut Stip finishes the cutting the tidy way', () => {
    const d = newDivision(156, 4, 2);
    type(d, 4);
    type(d, 4);
    type(d, 4);
    const effects = type(d, 4);
    expect(effects).toEqual([
      { effect: 'cut', chunk: 4, tidy: false, by: 'player', depth: 0 },
      { effect: 'left', left: 140, by: 'game', depth: 0 },
      { effect: 'cut', chunk: 120, tidy: true, by: 'stip', depth: 0 },
      { effect: 'left', left: 20, by: 'game', depth: 0 },
      { effect: 'cuttingOver', chunks: [4, 4, 4, 4, 120, 20], rest: 0, depth: 0 },
    ]);
    expect(d.chunks.map((c) => c.by)).toEqual(['player', 'player', 'player', 'player', 'stip', 'last']);
    for (const share of [1, 1, 1, 1, 30, 5]) type(d, share);
    expect(sum(d)).toBe('1 + 1 + 1 + 1 + 30 + 5');
    type(d, 39);
    expect(divisionDone(d)).toBe(true);
  });

  it('100 + 56: the share of a fair chunk that is not easy is asked directly', () => {
    const d = newDivision(156, 4, 2);
    type(d, 100);
    expect(sum(d)).toBe('56 : 4');
    type(d, 40);
    expect(d.chunks.map((c) => c.size)).toEqual([100, 40, 16]);
    expect(divisionStep(d)).toMatchObject({
      kind: 'share',
      tokens: ['100', ':', '4'],
      expected: 25,
      item: null,
    });
    type(d, 25);
    expect(activeDivision(d)).toBe(d);
    type(d, 10);
    type(d, 4);
    type(d, 39);
    expect(divisionDone(d)).toBe(true);
  });

  it('100 + 56: only a missed share reopens the chunk as a small monster of its own', () => {
    const d = newDivision(156, 4, 3);
    type(d, 100);
    type(d, 56);
    type(d, 40);
    type(d, 16);
    expect(refuse(d, 20)).toMatchObject({ actOut: 'shareTooSmall', next: 'sub' });
    reopenChunk(d);
    const sub = activeDivision(d);
    expect(sub).toMatchObject({ whole: 100, divisor: 4, level: 1, isSub: true });
    expect(hasNotches(sub)).toBe(true);
    expect(divisionStep(d)).toMatchObject({
      kind: 'cut',
      tokens: ['100', ':', '4'],
      expected: 80,
      depth: 1,
      key: 's1.cut0',
    });
    // Inside the small monster the game says what is left, whatever the level of the big one.
    expect(type(d, 80).map((e) => e.effect)).toEqual(['cut', 'left', 'cuttingOver']);
    type(d, 20);
    type(d, 5);
    const effects = type(d, 25);
    expect(effects).toEqual([
      { effect: 'total', total: 25, depth: 1 },
      { effect: 'subDone', chunk: 100, share: 25, depth: 0 },
    ]);
    expect(activeDivision(d)).toBe(d);
    expect(sum(d)).toBe('40 : 4');
    type(d, 10);
    type(d, 4);
    expect(sum(d)).toBe('25 + 10 + 4');
    type(d, 39);
    expect(divisionDone(d)).toBe(true);
  });

  it('36 + 120: the easy chunks in the other order end the cutting after one cut', () => {
    const d = newDivision(156, 4, 2);
    const effects = type(d, 36);
    expect(effects[effects.length - 1]).toEqual({
      effect: 'cuttingOver',
      chunks: [36, 120],
      rest: 0,
      depth: 0,
    });
    type(d, 9);
    type(d, 30);
    type(d, 39);
    expect(divisionDone(d)).toBe(true);
  });

  it('a missed share of an easy chunk is simply asked again', () => {
    const d = newDivision(156, 4, 1);
    type(d, 120);
    expect(refuse(d, 3)).toMatchObject({ error: 'lostZero', actOut: 'shareTooSmall', next: 'retry' });
    expect(refuse(d, 40)).toMatchObject({ error: 'nextDoor', actOut: 'shareTooBig', next: 'retry' });
    type(d, 30);
    expect(refuse(d, 8)).toMatchObject({ error: 'nextDoor', next: 'retry' });
  });

  it('a total that is one of the shares means the other was forgotten', () => {
    const d = newDivision(156, 4, 1);
    type(d, 120);
    type(d, 30);
    type(d, 9);
    expect(refuse(d, 30)).toMatchObject({ error: 'forgotShare', actOut: 'forgotShare' });
    expect(refuse(d, 38)).toMatchObject({ error: 'wrongTotal' });
  });

  it('three chunks: 936 : 4 is cut twice, with the hundreds first', () => {
    expect(tidyChunks(936, 4)).toBe(3);
    const d = newDivision(936, 4, 4);
    expect(divisionStep(d).expected).toBe(800);
    type(d, 800);
    type(d, 136);
    expect(divisionStep(d)).toMatchObject({ kind: 'cut', tokens: ['136', ':', '4'], expected: 120 });
    type(d, 120);
    type(d, 16);
    for (const share of [200, 30, 4]) type(d, share);
    expect(sum(d)).toBe('200 + 30 + 4');
    expect(type(d, 234)).toContainEqual({ effect: 'solved', quotient: 234, rest: 0 });
  });

  it('the written layout of 936 : 4 has two roofs', () => {
    const d = newDivision(936, 4, 4);
    expect(divisionLayout(d)).toEqual([
      { type: 'head', sub: 0, cells: ['936', ':', '4', '=', '_'] },
      { type: 'roof', sub: 0, depth: 0, under: 936 },
      { type: 'parts', sub: 0, depth: 0, cells: ['?', '_'] },
    ]);
    type(d, 800);
    expect(divisionLayout(d)[2]).toEqual({ type: 'parts', sub: 0, depth: 0, cells: ['800', '?'] });
    type(d, 136);
    type(d, 120);
    type(d, 16);
    const layout = divisionLayout(d);
    expect(layout.filter((line) => line.type === 'roof')).toEqual([
      { type: 'roof', sub: 0, depth: 0, under: 936 },
      { type: 'roof', sub: 0, depth: 1, under: 136 },
    ]);
    expect(layout.filter((line) => line.type === 'parts')).toEqual([
      { type: 'parts', sub: 0, depth: 0, cells: ['800', '136'] },
      { type: 'parts', sub: 0, depth: 1, cells: ['120', '16'] },
    ]);
    expect(layout[layout.length - 1]).toEqual({ type: 'share', sub: 0, cells: ['800', ':', '4', '=', '?'] });
    for (const share of [200, 30, 4]) type(d, share);
    const withTotal = divisionLayout(d);
    expect(withTotal[withTotal.length - 1]).toEqual({
      type: 'total',
      sub: 0,
      cells: ['200', '+', '30', '+', '4', '=', '?'],
    });
    type(d, 234);
    const done = divisionLayout(d);
    expect(done[0]).toEqual({ type: 'head', sub: 0, cells: ['936', ':', '4', '=', '234'] });
    expect(done[done.length - 1]).toEqual({
      type: 'total',
      sub: 0,
      cells: ['200', '+', '30', '+', '4', '=', '234'],
    });
  });

  it('a monster that is already an easy chunk goes straight to its share', () => {
    const d = newDivision(36, 4, 3);
    expect(divisionStep(d)).toMatchObject({
      kind: 'share',
      tokens: ['36', ':', '4'],
      expected: 9,
      item: 'd:36:4',
    });
    expect(type(d, 9)).toEqual([
      { effect: 'shared', chunk: 36, share: 9, rest: 0, depth: 0 },
      { effect: 'solved', quotient: 9, rest: 0 },
    ]);
  });
});

describe('a division with a rest', () => {
  it('26 : 4 asks the answer, then the rest', () => {
    const d = newDivision(26, 4, 1);
    expect(divisionStep(d)).toMatchObject({
      kind: 'share',
      tokens: ['26', ':', '4'],
      expected: 6,
      item: null,
    });
    expect(type(d, 6)).toEqual([]);
    expect(divisionStep(d)).toMatchObject({
      kind: 'rest',
      tokens: ['26', ':', '4', '=', '6', 'rest', '?'],
      expected: 2,
    });
    expect(refuse(d, 3)).toMatchObject({ error: 'wrongLeft', next: 'retry' });
    expect(type(d, 2)).toEqual([
      { effect: 'shared', chunk: 26, share: 6, rest: 2, depth: 0 },
      { effect: 'solved', quotient: 6, rest: 2 },
    ]);
  });

  it('an answer that is too small is taken as typed; the rest that could still be shared shows it', () => {
    const d = newDivision(26, 4, 1);
    expect(judgeDivision(d, 5)).toEqual({ result: 'provisional' });
    applyDivision(d, 5);
    expect(divisionStep(d).tokens).toEqual(['26', ':', '4', '=', '5', 'rest', '?']);
    expect(refuse(d, 6)).toMatchObject({ error: 'restTooBig', actOut: 'restTooBig', next: 'back' });
    expect(refuse(d, 2)).toMatchObject({ error: 'shareTooSmall', next: 'back' });
    backToQuotient(d);
    expect(divisionStep(d)).toMatchObject({ kind: 'share', expected: 6 });
    expect(judgeDivision(d, 7)).toMatchObject({ result: 'wrong', actOut: 'shareTooBig' });
  });

  it('158 : 4 is cut like 156 : 4 and ends with 39 rest 2', () => {
    const d = newDivision(158, 4, 2);
    const effects = type(d, 120);
    expect(effects[effects.length - 1]).toEqual({
      effect: 'cuttingOver',
      chunks: [120, 38],
      rest: 2,
      depth: 0,
    });
    type(d, 30);
    expect(sum(d)).toBe('38 : 4');
    type(d, 9);
    expect(sum(d)).toBe('38 : 4 = 9 rest ?');
    type(d, 2);
    expect(sum(d)).toBe('30 + 9');
    expect(type(d, 39)).toEqual([
      { effect: 'total', total: 39, depth: 0 },
      { effect: 'solved', quotient: 39, rest: 2 },
    ]);
    expect(divisionLayout(d)[0]).toEqual({
      type: 'head',
      sub: 0,
      cells: ['158', ':', '4', '=', '39', 'rest', '2'],
    });
  });

  it('level 5 with a rest: two boxes, and a rest of 6 reopens the problem', () => {
    const d = newDivision(158, 4, 5);
    expect(divisionStep(d)).toMatchObject({ kind: 'answer', expected: 39 });
    type(d, 39);
    expect(divisionStep(d)).toMatchObject({
      kind: 'rest',
      tokens: ['158', ':', '4', '=', '39', 'rest', '?'],
      expected: 2,
    });
    expect(type(d, 2)).toEqual([
      { effect: 'rest', rest: 2, depth: 0 },
      { effect: 'solved', quotient: 39, rest: 2 },
    ]);

    const again = newDivision(158, 4, 5);
    expect(judgeDivision(again, 38)).toEqual({ result: 'provisional' });
    applyDivision(again, 38);
    expect(refuse(again, 6)).toMatchObject({ error: 'restTooBig', next: 'reopen' });
  });

  it('826 : 9 = 91 rest 7', () => {
    const d = newDivision(826, 9, 3);
    type(d, 810);
    type(d, 16);
    type(d, 90);
    type(d, 1);
    type(d, 7);
    expect(type(d, 91)).toContainEqual({ effect: 'solved', quotient: 91, rest: 7 });
  });
});

describe('a division is plain data', () => {
  it('carries on after a round trip through JSON at every step', () => {
    const typed = [100, 56, 40, 16, 25, 10, 4, 39];
    const straight = newDivision(156, 4, 3);
    let saved = newDivision(156, 4, 3);
    for (const n of typed) {
      type(straight, n);
      saved = JSON.parse(JSON.stringify(saved)) as DivState;
      type(saved, n);
      expect(saved).toEqual(straight);
    }
    expect(divisionDone(saved)).toBe(true);
  });
});
