import { describe, expect, it } from 'vitest';
import { PAGES } from '../../src/content/curriculum';
import type { SessionEvent } from '../../src/core/events';
import { createRng, restoreRng } from '../../src/core/rng';
import {
  estimateFactMs,
  estimateMs,
  eventMs,
  eventsMs,
  rightFactMs,
  sceneMs,
  TIMING,
} from '../../src/core/timing';
import { TUNING } from '../../src/core/tuning';
import { finish, open } from '../sim/drive';

const rightBare: SessionEvent = {
  type: 'right',
  kind: 'fact',
  step: 'fact',
  typed: 42,
  item: 'm:6:7',
  firstTry: true,
  support: 'bare',
  rows: 6,
  lucky: false,
  tidy: false,
};

describe('the timing table', () => {
  it('the act-out of a correct bare answer takes under two seconds', () => {
    expect(rightFactMs('bare')).toBeLessThan(2000);
    expect(eventMs(rightBare)).toBeLessThan(2000);
    expect(eventMs(rightBare) + TIMING.nextSumMs).toBeLessThan(2000);
  });

  it('a stamped army takes longer the more rows it has, up to a cap', () => {
    expect(rightFactMs('see', 2)).toBeLessThan(rightFactMs('see', 9));
    expect(rightFactMs('see', 9)).toBe(rightFactMs('see', 30));
    expect(rightFactMs('half')).toBeGreaterThan(rightFactMs('bare'));
    expect(rightFactMs('see', 9)).toBeLessThan(6000);
  });

  it('events that only report take no time', () => {
    const silent: SessionEvent[] = [
      { type: 'dabs', filled: 1, planned: 10 },
      { type: 'box', change: { item: 'm:6:7', from: 1, to: 2, placed: false, support: 'see' } },
      { type: 'problemDone', problem: 'm:6:7', clean: true, dab: 1 },
    ];
    expect(eventsMs(silent)).toBe(0);
  });

  it('every wrong act-out, hint and division effect has a time', () => {
    const acted: SessionEvent[] = [
      {
        type: 'wrong',
        step: 'fact',
        typed: 40,
        expected: 42,
        error: 'offByFew',
        actOut: 'tooFew',
        leftover: 0,
        miss: 1,
      },
      {
        type: 'wrong',
        step: 'cut',
        typed: 150,
        expected: 120,
        error: 'chunkNotFair',
        actOut: 'chunkNotFair',
        leftover: 2,
        miss: 1,
      },
      { type: 'guess', typed: 3 },
      { type: 'hint', move: 'oneMore', steps: [], requested: true },
      { type: 'smallSteps', move: 'oneMore', count: 2 },
      { type: 'smallRight', index: 0, typed: 35 },
      { type: 'smallShown', index: 1, expected: 42, typed: 41 },
      { type: 'sumReturns' },
      { type: 'shown', expected: 42 },
      { type: 'completed', step: 'fact', written: 42, typed: 0 },
      { type: 'division', effect: { effect: 'cut', chunk: 120, tidy: true, by: 'player', depth: 0 } },
      { type: 'division', effect: { effect: 'shared', chunk: 120, share: 30, rest: 0, depth: 0 } },
      { type: 'division', effect: { effect: 'total', total: 39, depth: 0 } },
      { type: 'division', effect: { effect: 'solved', quotient: 39, rest: 0 } },
      { type: 'reopened', level: 4 },
      { type: 'chunkReopened', chunk: 100 },
      { type: 'next', problem: 'm:6:7', role: 'own' },
    ];
    for (const e of acted) expect(eventMs(e), JSON.stringify(e)).toBeGreaterThan(0);
    expect(eventsMs(acted)).toBe(acted.reduce((sum, e) => sum + eventMs(e), 0));
  });

  it('a fact page plans as many actions as fit about three and a half minutes', () => {
    expect(TUNING.page.targetMs).toBe(210_000);
    const perBare = estimateFactMs('bare');
    const perSee = estimateFactMs('see', 6);
    expect(perSee).toBeGreaterThan(perBare);
    expect(Math.floor(TUNING.page.targetMs / perBare)).toBeGreaterThanOrEqual(TUNING.page.maxActions);
    expect(Math.floor(TUNING.page.targetMs / perSee)).toBeGreaterThanOrEqual(TUNING.page.minActions);
    // A slower player gets fewer sums in the same time.
    expect(estimateFactMs('bare', 5, 2)).toBeGreaterThan(perBare);
  });

  it('estimates a division by its steps: more of them at level 3 than at level 1, one at level 5', () => {
    const at = (level: 1 | 3 | 5): number =>
      estimateMs({ kind: 'division', item: 'sp:156:4', role: 'own', whole: 156, divisor: 4, level });
    expect(at(3)).toBeGreaterThan(at(1));
    expect(at(5)).toBeLessThan(at(1));
  });

  it('cutscenes stay at 20 seconds at most, and a page of right answers is mostly maths', () => {
    for (const ms of [
      TIMING.scene.openingMs,
      TIMING.scene.payoffMs,
      TIMING.scene.bossIntroMs,
      TIMING.scene.bossOutroMs,
    ])
      expect(ms).toBeLessThanOrEqual(20_000);
    expect(sceneMs({ kind: 'fact', drawing: false })).toEqual({
      scenes: TIMING.scene.openingMs + TIMING.scene.payoffMs,
      drawing: 0,
    });
    expect(sceneMs({ kind: 'fact', drawing: true }).drawing).toBe(TIMING.scene.drawingMs);
    expect(sceneMs({ kind: 'boss', drawing: false }).scenes).toBeGreaterThan(
      sceneMs({ kind: 'fact', drawing: false }).scenes,
    );
    expect(PAGES.filter((p) => p.drawing).length).toBeLessThan(PAGES.length);
  });

  it('page time counts answers up to the idle cap; act-outs are added by the caller', () => {
    const d = finish(open('c1p4'), (v) => ({ typed: v.expected, ms: 5000 }));
    expect(d.session.timeMs).toBe(d.session.answers * 5000);
  });
});

describe('the random numbers of a session', () => {
  it('a snapshot carries on exactly where the generator was', () => {
    const rng = createRng('page');
    for (let i = 0; i < 17; i++) rng.next();
    const copy = restoreRng(JSON.parse(JSON.stringify(rng.snapshot())));
    const a = Array.from({ length: 50 }, () => rng.int(0, 1000));
    const b = Array.from({ length: 50 }, () => copy.int(0, 1000));
    expect(b).toEqual(a);
    expect(copy.seed).toBe(rng.seed);
  });

  it('a snapshot is two numbers, and taking it does not move the generator', () => {
    const rng = createRng(5);
    const first = rng.snapshot();
    expect(rng.snapshot()).toEqual(first);
    expect(Object.keys(first).sort()).toEqual(['seed', 'state']);
    const fresh = createRng(5);
    expect(rng.next()).toBe(fresh.next());
  });

  it('forks made after a restore match forks made before it', () => {
    const rng = createRng(9);
    rng.next();
    const copy = restoreRng(rng.snapshot());
    expect(copy.fork('a').next()).toBe(rng.fork('a').next());
  });
});
