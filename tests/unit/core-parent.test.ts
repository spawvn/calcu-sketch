import { describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '../../src/core/events';
import { DIV_FACTS, MUL_FACTS } from '../../src/core/items';
import {
  type FactAnswer,
  type Learner,
  newLearner,
  recordDivision,
  recordFact,
  recordMethodStep,
  recordRemainder,
  recordTens,
} from '../../src/core/learner';
import {
  divisionFactsOf,
  divisionSlips,
  factHistory,
  SKILLS,
  skillStatus,
  skillStatuses,
  timesTableGrid,
  trickyFacts,
  weekStats,
} from '../../src/core/parent';
import { answersIn, CLOCK, finish, open, wrong } from '../sim/drive';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

const DAY = CLOCK.day;
const bare: FactAnswer = { right: true, ms: 3500, digits: 2, attempt: 'first', picture: false, tool: false };

function secureAll(l: Learner, facts: readonly string[], answer: FactAnswer = bare): void {
  for (const id of facts) for (let i = 0; i < 5; i++) recordFact(l, id, answer, DAY);
}

describe('the ladder of skills', () => {
  it('lists the six learning targets, not started on a new learner', () => {
    expect(SKILLS).toEqual([
      'tables',
      'divisionFacts',
      'tensAndHundreds',
      'smallSplits',
      'bigSplits',
      'remainders',
    ]);
    const all = skillStatuses(newLearner());
    expect(all.map((s) => s.status)).toEqual(Array(6).fill('notStarted'));
    expect(all[0]).toEqual({ skill: 'tables', status: 'notStarted', done: 0, outOf: 36 });
    expect(all[1]).toMatchObject({ outOf: 64 });
  });

  it('times tables are secure when every one of the 36 facts is', () => {
    const l = newLearner();
    secureAll(l, MUL_FACTS.slice(0, 35));
    expect(skillStatus(l, 'tables')).toEqual({ skill: 'tables', status: 'learning', done: 35, outOf: 36 });
    secureAll(l, MUL_FACTS.slice(35));
    expect(skillStatus(l, 'tables').status).toBe('secure');
    expect(skillStatus(l, 'divisionFacts').status).toBe('notStarted');
    secureAll(l, DIV_FACTS);
    expect(skillStatus(l, 'divisionFacts')).toEqual({
      skill: 'divisionFacts',
      status: 'secure',
      done: 64,
      outOf: 64,
    });
  });

  it('answers given with a picture never make a fact secure', () => {
    const l = newLearner();
    secureAll(l, MUL_FACTS, { ...bare, picture: true });
    expect(skillStatus(l, 'tables')).toMatchObject({ status: 'learning', done: 0 });
  });

  it('slow answers do not make the tables secure either', () => {
    const l = newLearner();
    secureAll(l, MUL_FACTS, { ...bare, ms: 9000 });
    expect(skillStatus(l, 'tables')).toMatchObject({ status: 'learning', done: 0 });
  });

  it('tens and hundreds: 85% first try over the last 20, without a picture', () => {
    const l = newLearner();
    for (let i = 0; i < 20; i++) recordTens(l, 'mul', true, true);
    expect(skillStatus(l, 'tensAndHundreds')).toMatchObject({ status: 'learning', done: 0, outOf: 20 });
    for (let i = 0; i < 19; i++) recordTens(l, i % 2 === 0 ? 'mul' : 'div', i < 16);
    expect(skillStatus(l, 'tensAndHundreds')).toMatchObject({ status: 'learning', done: 16 });
    recordTens(l, 'div', true);
    expect(skillStatus(l, 'tensAndHundreds')).toMatchObject({ status: 'secure', done: 17 });
    recordTens(l, 'div', false);
    expect(skillStatus(l, 'tensAndHundreds')).toMatchObject({ status: 'learning', done: 16 });
  });

  it('small splits: 8 of the last 10 with no wrong step, with a freely chosen cut', () => {
    const l = newLearner();
    for (let i = 0; i < 10; i++) recordDivision(l, 'small', 1, true);
    // Guided cuts (level 1) do not count.
    expect(skillStatus(l, 'smallSplits')).toMatchObject({ status: 'learning', done: 0, outOf: 10 });
    for (let i = 0; i < 10; i++) recordDivision(l, 'small', 2, i < 8);
    expect(skillStatus(l, 'smallSplits')).toMatchObject({ status: 'secure', done: 8 });
    recordDivision(l, 'small', 3, false);
    expect(skillStatus(l, 'smallSplits')).toMatchObject({ status: 'learning', done: 7 });
  });

  it('big splits: 8 of the last 10 with no wrong step, in the written layout', () => {
    const l = newLearner();
    for (let i = 0; i < 10; i++) recordDivision(l, 'big', 3, true);
    expect(skillStatus(l, 'bigSplits')).toMatchObject({ status: 'learning', done: 0 });
    for (let i = 0; i < 8; i++) recordDivision(l, 'big', i % 2 === 0 ? 4 : 5, true);
    expect(skillStatus(l, 'bigSplits')).toMatchObject({ status: 'secure', done: 8 });
  });

  it('remainders: 8 of the last 10 with answer and rest both right', () => {
    const l = newLearner();
    for (let i = 0; i < 7; i++) recordRemainder(l, true);
    expect(skillStatus(l, 'remainders')).toMatchObject({ status: 'learning', done: 7, outOf: 10 });
    recordRemainder(l, true);
    expect(skillStatus(l, 'remainders').status).toBe('secure');
    for (let i = 0; i < 3; i++) recordRemainder(l, false);
    expect(skillStatus(l, 'remainders')).toMatchObject({ status: 'learning', done: 7 });
  });
});

describe('the times-table grid', () => {
  it('is 10 × 10, with a strength per cell and no box for × 1 and × 10', () => {
    const l = newLearner();
    recordFact(l, 'm:6:7', bare, DAY);
    recordFact(l, 'm:6:7', bare, DAY);
    recordFact(l, 'm:3:4', { ...bare, right: false }, DAY);
    const grid = timesTableGrid(l);
    expect(grid).toHaveLength(10);
    for (const row of grid) expect(row).toHaveLength(10);
    expect(grid[5]?.[6]).toEqual({
      a: 6,
      b: 7,
      product: 42,
      item: 'm:6:7',
      tracked: true,
      strength: 2,
      secure: false,
      asked: 2,
      misses: 0,
    });
    // A fact and its turn-around are one item: both cells show the same.
    expect(grid[6]?.[5]).toMatchObject({ a: 7, b: 6, item: 'm:6:7', strength: 2 });
    expect(grid[2]?.[3]).toMatchObject({ item: 'm:3:4', strength: 0, misses: 1 });
    expect(grid[1]?.[1]).toMatchObject({ a: 2, b: 2, tracked: true, strength: null });
    expect(grid[0]?.[6]).toMatchObject({ a: 1, b: 7, tracked: false, strength: null });
    expect(grid[9]?.[9]).toMatchObject({ product: 100, tracked: false, strength: null });
    expect(grid.flat().filter((c) => c.tracked)).toHaveLength(64);
  });

  it('gives a cell its history from the log, and the division facts that belong to it', () => {
    const d = open('c1p4', newLearner(), 3);
    wrong(d);
    finish(d);
    const item = answersIn(d.log)[0]?.item ?? '';
    const history = factHistory(d.log, item);
    expect(history.length).toBeGreaterThanOrEqual(2);
    expect(history[0]).toMatchObject({ item, right: false, try: 'first' });
    expect(history.every((e) => e.item === item)).toBe(true);
    expect(factHistory(d.log, 'm:9:9').length).toBe(
      answersIn(d.log).filter((e) => e.item === 'm:9:9').length,
    );
    expect(divisionFactsOf(6, 7)).toEqual(['d:42:6', 'd:42:7']);
    expect(divisionFactsOf(7, 7)).toEqual(['d:49:7']);
  });
});

describe('where division slips happen', () => {
  it('counts cuts, subtractions, shares and totals, small and big splits together', () => {
    const l = newLearner();
    expect(divisionSlips(l).most).toBeNull();
    for (let i = 0; i < 10; i++) {
      recordMethodStep(l, 'small', 'cut', true);
      recordMethodStep(l, 'small', 'left', i >= 2);
      recordMethodStep(l, 'big', 'left', i >= 3);
      recordMethodStep(l, 'small', 'share', i >= 1);
      recordMethodStep(l, 'big', 'total', true);
    }
    const slips = divisionSlips(l);
    expect(slips.steps).toEqual([
      { step: 'cut', tries: 10, misses: 0, rate: 0 },
      { step: 'left', tries: 20, misses: 5, rate: 0.25 },
      { step: 'share', tries: 10, misses: 1, rate: 0.1 },
      { step: 'total', tries: 10, misses: 0, rate: 0 },
    ]);
    expect(slips.most).toBe('left');
  });

  it('does not name a weakest link on a handful of tries', () => {
    const l = newLearner();
    recordMethodStep(l, 'small', 'total', false);
    expect(divisionSlips(l).most).toBeNull();
  });
});

describe('tricky right now', () => {
  it('lists the five most-missed facts that are not yet strong, most missed first', () => {
    const l = newLearner();
    const misses: [string, number][] = [
      ['m:6:7', 4],
      ['m:7:8', 6],
      ['d:56:8', 2],
      ['m:6:9', 1],
      ['d:42:6', 3],
      ['m:3:4', 5],
      ['m:8:9', 1],
    ];
    for (const [id, n] of misses)
      for (let i = 0; i < n; i++) recordFact(l, id, { ...bare, right: false }, DAY);
    // 3 × 4 has been learned since: five quick first tries put it in box 5.
    for (let i = 0; i < 5; i++) recordFact(l, 'm:3:4', bare, DAY);
    const tricky = trickyFacts(l);
    // 6 × 9 and 8 × 9 were both missed once: the one answered more recently comes first.
    expect(tricky.map((t) => t.item)).toEqual(['m:7:8', 'm:6:7', 'd:42:6', 'd:56:8', 'm:8:9']);
    expect(tricky[0]).toEqual({ item: 'm:7:8', misses: 6, asked: 6, box: 0 });
    expect(trickyFacts(l, 2)).toHaveLength(2);
    expect(trickyFacts(newLearner())).toEqual([]);
  });
});

describe('this week', () => {
  it('counts days, pages, minutes of maths, answers and the first-try rate over the last seven days', () => {
    const log: LogEntry[] = [];
    let learner = newLearner();
    for (const [offset, page] of [
      [-9, 'c1p1'],
      [-6, 'c1p2'],
      [-6, 'c1p3'],
      [-1, 'c1p4'],
      [0, 'c1boss'],
    ] as const) {
      const d = open(page, learner, offset + 20, { now: CLOCK.now + offset * 86_400_000, day: DAY + offset });
      wrong(d);
      finish(d, (v) => ({ typed: v.expected, ms: 6000 }));
      learner = d.learner;
      log.push(...d.log);
    }
    const week = weekStats(log, DAY);
    const inWeek = log.filter((e) => e.day > DAY - 7);
    const answers = answersIn(inWeek);
    expect(week.days).toBe(3);
    expect(week.pages).toBe(4);
    expect(week.answers).toBe(answers.length);
    expect(week.firstTries).toBe(answers.filter((e) => e.try === 'first').length);
    expect(week.firstRight).toBe(week.firstTries - 4);
    expect(week.firstTryRate).toBeCloseTo(week.firstRight / week.firstTries, 10);
    const ms = inWeek.reduce((sum, e) => sum + (e.kind === 'page' ? e.ms : 0), 0);
    expect(week.mathsMinutes).toBeCloseTo(ms / 60_000, 1);
    expect(week.mathsMinutes).toBeGreaterThan(1);
  });

  it('is empty without a log', () => {
    expect(weekStats([], DAY)).toEqual({
      days: 0,
      pages: 0,
      mathsMinutes: 0,
      answers: 0,
      firstTries: 0,
      firstRight: 0,
      firstTryRate: null,
    });
  });
});
