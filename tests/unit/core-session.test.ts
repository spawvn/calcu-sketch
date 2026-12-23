import { describe, expect, it, vi } from 'vitest';
import { pageById } from '../../src/content/curriculum';
import { dueFacts, firstSplitSize, opensAtCeiling } from '../../src/core/builder';
import { isTrackedFact, parseItem } from '../../src/core/items';
import {
  factOf,
  highestLevelPlayed,
  inFocus,
  type Learner,
  markTablesKnown,
  newLearner,
  recordDivision,
  setFocusTables,
} from '../../src/core/learner';
import { pageDef } from '../../src/core/pages';
import { currentView, pageStatus, startPage, useTool } from '../../src/core/session';
import { TUNING } from '../../src/core/tuning';
import {
  answersIn,
  CLOCK,
  type Drive,
  eventsOf,
  finish,
  hint,
  open,
  problemsOf,
  right,
  type,
  view,
  wait,
  wrong,
} from '../sim/drive';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

/** A learner with every multiplication table placed: all 36 facts in box 3 at Bare. */
function knowsTables(): Learner {
  return markTablesKnown(newLearner(), 'mul', [2, 3, 4, 5, 6, 7, 8, 9], CLOCK.day - 30);
}

/** A page of nothing but one division, played at the level the learner has. */
const oneDivision = (item: string) =>
  pageDef({
    id: 'test-division',
    chapter: 4,
    kind: 'workshop',
    theme: 'test',
    counts: false,
    script: [{ r: 'division', kind: 'small', item, finale: true }],
    timeStop: false,
  });

/** Plays on, every answer right, until a tracked fact is on screen as a first try. */
function untilTrackedFact(d: Drive): string {
  for (let guard = 0; guard < 200; guard++) {
    const v = view(d);
    if (v.kind === 'fact' && v.item && isTrackedFact(v.item) && v.firstTry && !v.taught) return v.item;
    right(d);
  }
  throw new Error('No tracked fact came up');
}

describe('the prologue', () => {
  it('is the first stamp: two rows of three, row one by hand, and it moves no box', () => {
    const d = open('p0');
    expect(view(d)).toMatchObject({
      page: 'p0',
      problem: 'm:2:3',
      role: 'tutorial',
      step: 'fact',
      tokens: ['2', '×', '3'],
      expected: 6,
      maxDigits: 2,
      support: 'see',
      picture: 'rows',
      firstStamp: true,
      x: 2,
      y: 3,
    });
    expect(view(d).tools).toContain('hand');
    const events = type(d, 6);
    expect(eventsOf(events, 'pageFinished')).toEqual([
      { type: 'pageFinished', end: 'painted', cutShort: false },
    ]);
    expect(d.learner.facts).toEqual({});
    expect(d.learner.pageNo).toBe(0);
    expect(answersIn(d.log)).toHaveLength(1);
    expect(answersIn(d.log)[0]).toMatchObject({ role: 'tutorial', typed: 6, right: true, page: 'p0' });
  });
});

describe('a fact page', () => {
  it('starts with a sum on screen and takes a typed number for it', () => {
    const d = open('c1p1');
    expect(d.events[0]).toMatchObject({ type: 'next' });
    const v = view(d);
    expect(v.tokens).toHaveLength(3);
    expect(v.tokens[1]).toBe('×');
    expect(v.maxDigits).toBe(String(v.expected).length + 1);
    expect(v.dabs.filled).toBe(0);
    expect(v.dabs.planned).toBeGreaterThanOrEqual(TUNING.page.minActions);
    expect(v.dabs.planned).toBeLessThanOrEqual(TUNING.page.maxActions);
    expect(d.learner.pageNo).toBe(1);

    const events = right(d);
    expect(events.map((e) => e.type)).toEqual(
      expect.arrayContaining(['right', 'problemDone', 'dabs', 'next', 'log']),
    );
    expect(eventsOf(events, 'problemDone')[0]).toMatchObject({ clean: true, dab: 1 });
    expect(d.session.actions).toBe(1);
    expect(view(d).dabs.filled).toBe(1);
  });

  it('is painted when the dabs are full: every answer right takes exactly the planned number of sums', () => {
    for (const id of ['c1p1', 'c1p3', 'c1p4', 'c3p1', 'c3p3']) {
      const d = finish(open(id, knowsTables(), 5));
      expect(pageStatus(d.session)).toEqual({ finished: true, cutShort: false, end: 'painted' });
      expect(d.session.actions, id).toBe(d.session.dabs.planned);
      expect(currentView(d.session)).toBeNull();
    }
  });

  it('is never longer than twice its plan, even when every sum is missed once', () => {
    for (let seed = 0; seed < 20; seed++) {
      const d = open('c1p3', newLearner(), seed);
      finish(d, (v) => ({ typed: v.firstTry && v.step !== 'small' ? v.expected + 1 : v.expected }));
      expect(d.session.actions).toBeLessThanOrEqual(d.session.dabs.planned * 2);
      expect(d.session.actions).toBeGreaterThan(d.session.dabs.planned);
      expect(d.session.end).toBe('painted');
    }
  });

  it('starts easy, ends on an easy win, and never asks the same fact twice running', () => {
    for (const id of ['c1p1', 'c1p2', 'c1p3', 'c1p4', 'c2p1', 'c2p2', 'c2p4', 'c1detour', 'c3p4']) {
      for (let seed = 0; seed < 15; seed++) {
        const learner = seed % 2 === 0 ? newLearner() : knowsTables();
        const d = finish(open(id, learner, seed), (v) => ({
          typed: v.expected,
          ms: seed % 3 === 0 ? 2000 : 6000,
        }));
        const problems = problemsOf(d);
        expect(problems[0]?.role, `${id} seed ${seed}`).toBe('easy');
        expect(problems[problems.length - 1]?.role, `${id} seed ${seed}`).toBe('easy');
        for (let i = 1; i < problems.length; i++) {
          const same = problems[i]?.problem === problems[i - 1]?.problem;
          // A turn-around is the same fact asked the other way round on purpose: it is marked as taught.
          if (same) expect(problems[i]?.role, `${id} seed ${seed} at ${i}`).toBe('taught');
        }
      }
    }
  });

  it('brings at most three new facts, and at least a third of the page is its own step', () => {
    for (let seed = 0; seed < 20; seed++) {
      const d = finish(open('c1p1', newLearner(), seed), (v) => ({ typed: v.expected, ms: 6000 }));
      const problems = problemsOf(d);
      const fresh = new Set(problems.filter((p) => p.role === 'new').map((p) => p.problem));
      expect(fresh.size).toBeLessThanOrEqual(TUNING.page.newFacts);
      expect(fresh.size).toBeGreaterThan(0);
      const own = problems.filter((p) => ['new', 'own', 'again', 'taught'].includes(p.role)).length;
      expect(own / problems.length).toBeGreaterThanOrEqual(1 / 3 - 0.01);
    }
  });

  it('brings a new fact back once more later in the page while it is still in box 0 or 1', () => {
    const d = finish(open('c1p1', newLearner(), 3), (v) => ({ typed: v.expected, ms: 6000 }));
    const problems = problemsOf(d);
    const again = problems.filter((p) => p.role === 'again');
    expect(again.length).toBeGreaterThan(0);
    for (const p of again) {
      const firstAt = problems.findIndex((x) => x.problem === p.problem);
      const againAt = problems.findIndex((x) => x.problem === p.problem && x.role === 'again');
      expect(againAt - firstAt).toBeGreaterThanOrEqual(TUNING.page.againAfterMin);
    }
  });

  it('plays the same page from the same seed, and another from another', () => {
    const play = (seed: number): string =>
      problemsOf(finish(open('c1p4', knowsTables(), seed)))
        .map((p) => p.problem)
        .join(' ');
    expect(play(11)).toBe(play(11));
    expect(play(11)).not.toBe(play(12));
  });

  it('logs every confirmed number with a unique id, and the page at its end', () => {
    const d = open('c1p3', newLearner(), 2);
    wrong(d);
    finish(d);
    const ids = d.log.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(answersIn(d.log)).toHaveLength(d.session.answers);
    const first = answersIn(d.log)[0];
    expect(first).toMatchObject({
      kind: 'answer',
      page: 'c1p3',
      pageNo: 1,
      day: CLOCK.day,
      right: false,
      try: 'first',
      step: 'fact',
      hints: 0,
      tool: false,
      ms: 4000,
    });
    expect(first?.error).not.toBeNull();
    expect(answersIn(d.log)[1]).toMatchObject({ try: 'retry', right: true });
    const page = d.log[d.log.length - 1];
    expect(page).toMatchObject({ kind: 'page', page: 'c1p3', end: 'painted', answers: d.session.answers });
  });
});

describe('answers and the boxes', () => {
  it('a first try, right and quick, moves the fact up; with a picture to box 3 at most', () => {
    const d = open('c1p3', newLearner(), 4);
    const item = untilTrackedFact(d);
    const before = factOf(d.learner, item).box;
    const events = right(d, 4500);
    expect(eventsOf(events, 'right')[0]).toMatchObject({ firstTry: true, lucky: false, item });
    expect(eventsOf(events, 'box')[0]?.change).toMatchObject({ item, from: before, to: before + 1 });
  });

  it('a wrong number is acted out and the same sum returns with an empty box', () => {
    const d = open('c1p3', knowsTables(), 4);
    const item = untilTrackedFact(d);
    const v = view(d);
    const events = wrong(d);
    expect(eventsOf(events, 'wrong')[0]).toMatchObject({
      typed: v.expected + 1,
      expected: v.expected,
      miss: 1,
    });
    expect(eventsOf(events, 'box')[0]?.change).toMatchObject({ item, from: 3, to: 1 });
    expect(view(d)).toMatchObject({ n: v.n, tokens: v.tokens, firstTry: false, shown: false });
    const after = right(d);
    expect(eventsOf(after, 'right')[0]).toMatchObject({ firstTry: false });
    expect(eventsOf(after, 'problemDone')[0]).toMatchObject({ clean: false, dab: 0.5 });
    expect(factOf(d.learner, item).box).toBe(1);
  });

  it('a guess is shaken off: no act-out, no miss, no box change; a second one in a row is an ordinary wrong answer', () => {
    const d = open('c1p3', knowsTables(), 4);
    const item = untilTrackedFact(d);
    const events = wrong(d, 600);
    expect(events.map((e) => e.type)).toEqual(['log', 'guess']);
    expect(answersIn(d.log).at(-1)).toMatchObject({ try: 'guess', right: false });
    expect(factOf(d.learner, item).box).toBe(3);
    expect(view(d).firstTry).toBe(true);
    const second = wrong(d, 600);
    expect(eventsOf(second, 'wrong')).toHaveLength(1);
    expect(factOf(d.learner, item).box).toBe(1);
  });

  it('a guess followed by a considered answer still counts as a first try', () => {
    const d = open('c1p4', knowsTables(), 4);
    const item = untilTrackedFact(d);
    wrong(d, 600);
    const events = right(d, 4000);
    expect(eventsOf(events, 'right')[0]).toMatchObject({ firstTry: true });
    expect(factOf(d.learner, item).box).toBe(4);
  });

  it('a right answer in under a second completes the sum and moves no box', () => {
    const d = open('c1p3', knowsTables(), 4);
    const item = untilTrackedFact(d);
    const events = right(d, 500);
    expect(eventsOf(events, 'right')[0]).toMatchObject({ lucky: true, firstTry: false });
    expect(eventsOf(events, 'box')).toEqual([]);
    expect(factOf(d.learner, item).box).toBe(3);
  });

  it('a tool makes the answer slow: a fact in box 3 stays there', () => {
    const d = open('c1p1', newLearner(), 6);
    for (let guard = 0; guard < 100 && !view(d).tools.includes('hand'); guard++) right(d);
    const v = view(d);
    expect(v.support).toBe('see');
    d.session = useTool(d.session, 'hand');
    right(d, 2000);
    const entry = answersIn(d.log).at(-1);
    expect(entry).toMatchObject({ tool: true, right: true });
    // Right and instant, but by hand: it is not placed in box 3.
    if (v.item && isTrackedFact(v.item)) expect(factOf(d.learner, v.item).box).toBeLessThanOrEqual(1);
    // A tool that the step does not offer changes nothing.
    expect(useTool(d.session, 'ladder')).toBe(d.session);
  });
});

describe('never stuck', () => {
  it('first miss: act-out; second: small steps through an anchor fact; third: the answer is shown', () => {
    const d = open('c1p4', knowsTables(), 8);
    untilTrackedFact(d);
    const v = view(d);

    expect(wrong(d).map((e) => e.type)).not.toContain('smallSteps');

    const second = wrong(d);
    expect(eventsOf(second, 'wrong')[0]).toMatchObject({ miss: 2 });
    const steps = eventsOf(second, 'smallSteps')[0];
    expect(steps?.count).toBeGreaterThan(0);
    const small = view(d);
    expect(small).toMatchObject({ step: 'small', parent: v.tokens, item: null });
    expect(small.small).toMatchObject({ index: 0, count: steps?.count });

    // A small step that is missed is simply shown; a right one moves on.
    expect(eventsOf(type(d, small.expected + 1), 'smallShown')).toHaveLength(1);
    for (let i = 1; i < (steps?.count ?? 0); i++) expect(eventsOf(right(d), 'smallRight')).toHaveLength(1);
    expect(d.events.map((e) => e.type)).toContain('sumReturns');
    expect(view(d)).toMatchObject({ step: 'fact', tokens: v.tokens, shown: false });

    const third = wrong(d);
    expect(eventsOf(third, 'shown')).toEqual([{ type: 'shown', expected: v.expected }]);
    expect(view(d).shown).toBe(true);

    // The next press of the confirm key finishes the action whatever was typed.
    const done = type(d, 0);
    expect(eventsOf(done, 'completed')[0]).toMatchObject({ written: v.expected, typed: 0 });
    expect(eventsOf(done, 'problemDone')[0]).toMatchObject({ clean: false, dab: 0.5 });
    expect(answersIn(d.log).at(-1)).toMatchObject({ try: 'shown' });
  });

  it('a missed item comes back as a repair after two to four other items, and the repair moves no box', () => {
    let repairs = 0;
    for (let seed = 0; seed < 12; seed++) {
      const d = open('c1p4', knowsTables(), seed);
      const item = untilTrackedFact(d);
      wrong(d);
      right(d);
      const at = problemsOf(d).length;
      const boxAfterMiss = factOf(d.learner, item).box;
      expect(boxAfterMiss).toBe(1);
      let repairAt = -1;
      for (let guard = 0; guard < 12 && !d.session.finished; guard++) {
        const v = view(d);
        if (v.role === 'repair') {
          expect(v.problem).toBe(item);
          expect(v.firstTry).toBe(false);
          repairAt = problemsOf(d).length;
          const events = right(d);
          expect(eventsOf(events, 'box')).toEqual([]);
          expect(eventsOf(events, 'problemDone')[0]).toMatchObject({ dab: 1 });
          break;
        }
        right(d);
      }
      if (repairAt < 0) continue;
      repairs++;
      // The sums that came up between the missed one and its repair.
      const between = repairAt - at;
      expect(between, `seed ${seed}`).toBeGreaterThanOrEqual(TUNING.page.repairAfterMin);
      expect(between, `seed ${seed}`).toBeLessThanOrEqual(TUNING.page.repairAfterMax);
      expect(factOf(d.learner, item).box).toBe(1);
      expect(answersIn(d.log).some((e) => e.try === 'repair' && e.item === item)).toBe(true);
    }
    expect(repairs).toBeGreaterThan(8);
  });

  it('a hint on request completes the action without a first try, and the box becomes 2 if it was higher', () => {
    const d = open('c1p4', knowsTables(), 9);
    const item = untilTrackedFact(d);
    const events = hint(d);
    expect(eventsOf(events, 'hint')[0]).toMatchObject({ requested: true });
    expect(eventsOf(events, 'hint')[0]?.steps.length).toBeGreaterThan(0);
    expect(eventsOf(events, 'box')[0]?.change).toMatchObject({ item, from: 3, to: 2 });
    expect(view(d).firstTry).toBe(false);
    const after = right(d);
    expect(eventsOf(after, 'right')[0]).toMatchObject({ firstTry: false });
    expect(eventsOf(after, 'problemDone')[0]).toMatchObject({ clean: false, dab: 0.5 });
    expect(factOf(d.learner, item).box).toBe(2);
    expect(answersIn(d.log).at(-1)).toMatchObject({ try: 'retry', hints: 1 });
  });

  it('asking again climbs the same ladder: small steps, then the answer shown', () => {
    const d = open('c1p4', knowsTables(), 9);
    untilTrackedFact(d);
    hint(d);
    expect(eventsOf(hint(d), 'smallSteps')).toHaveLength(1);
    // A tap on Stip during a small step shows that step.
    while (view(d).step === 'small') expect(eventsOf(hint(d), 'smallShown')).toHaveLength(1);
    expect(eventsOf(hint(d), 'shown')).toHaveLength(1);
    expect(view(d).shown).toBe(true);
    expect(hint(d)).toEqual([]);
    type(d, 1);
    expect(d.session.shown).toBe(1);
  });

  it('after three shown answers the rest of the page is easy wins and it ends within four more actions', () => {
    const d = open('c1p3', newLearner(), 10);
    let shownAt = -1;
    for (let guard = 0; guard < 400 && !d.session.finished; guard++) {
      const v = view(d);
      if (d.session.shown < 3 || v.shown)
        type(d, v.shown ? 1 : v.step === 'small' ? v.expected : v.expected + 1);
      else {
        if (shownAt < 0) shownAt = d.session.actions;
        expect(v.role).toBe('easy');
        right(d);
      }
    }
    expect(eventsOf(d.all, 'easeOff')).toHaveLength(1);
    expect(d.session.finished).toBe(true);
    expect(pageStatus(d.session)).toMatchObject({ end: 'easedOff', cutShort: true });
    expect(d.session.actions - shownAt).toBeLessThanOrEqual(TUNING.neverStuck.easeOffActions);
    expect(d.log.at(-1)).toMatchObject({ kind: 'page', end: 'easedOff' });
  });

  it('once the page eases off, Stip writes the rest of the division in hand: one confirm per step', () => {
    const l = knowsTables();
    l.method.big.level = 3;
    const d = open(oneDivision('sp:156:4'), l);
    // Three steps are missed until Stip shows them.
    for (let guard = 0; guard < 60 && d.session.shown < 3; guard++) {
      const v = view(d);
      type(d, v.shown || v.step === 'small' ? v.expected : v.step === 'cut' ? 0 : v.expected + 1);
    }
    expect(eventsOf(d.all, 'easeOff')).toHaveLength(1);
    expect(view(d).shown).toBe(true);
    type(d, 0);
    let confirms = 0;
    while (!d.session.finished) {
      expect(view(d).shown).toBe(true);
      expect(eventsOf(d.events, 'shown')).toEqual([{ type: 'shown', expected: view(d).expected }]);
      type(d, 0);
      confirms++;
    }
    expect(confirms).toBeGreaterThan(0);
    expect(confirms).toBeLessThanOrEqual(4);
    expect(d.session.shown).toBe(3);
    expect(eventsOf(d.all, 'division').at(-1)?.effect).toMatchObject({ effect: 'solved', quotient: 39 });
  });

  it('a page can always be finished by pressing confirm, whatever is typed', () => {
    for (const id of ['c1p1', 'c2p2', 'c3p3', 'c3p4', 'c4p2', 'c5p3', 'c5boss', 'c6p1', 'c6p4']) {
      const d = open(id, id.startsWith('c1') ? newLearner() : knowsTables(), 3);
      finish(d, () => ({ typed: 0, ms: 3000 }));
      expect(d.session.finished, id).toBe(true);
      expect(d.session.answers, id).toBeLessThan(400);
    }
  });
});

describe('page time and the time stop', () => {
  it('waiting never finishes a page', () => {
    const d = open('c1p1');
    right(d);
    wait(d, 60 * 60_000);
    expect(d.session.finished).toBe(false);
    expect(currentView(d.session)).not.toBeNull();
  });

  it('an answer counts for at most 20 seconds of page time', () => {
    const d = open('c1p1');
    right(d, 300_000);
    expect(d.session.timeMs).toBe(TUNING.page.idleCapMs);
  });

  it('after five minutes and at least six actions the page ends at the next finished action, marked as cut short', () => {
    const d = open('c1p3', knowsTables(), 2);
    for (let i = 0; i < 5; i++) right(d);
    wait(d, 6 * 60_000);
    right(d);
    expect(d.session.actions).toBe(6);
    expect(pageStatus(d.session)).toEqual({ finished: true, cutShort: true, end: 'timeStop' });
    expect(eventsOf(d.events, 'pageFinished')).toEqual([
      { type: 'pageFinished', end: 'timeStop', cutShort: true },
    ]);
    expect(d.log.at(-1)).toMatchObject({ kind: 'page', end: 'timeStop' });
  });

  it('before six actions are done the time stop waits', () => {
    const d = open('c1p3', knowsTables(), 2);
    right(d);
    wait(d, 6 * 60_000);
    for (let i = 0; i < 4; i++) {
      right(d);
      expect(d.session.finished).toBe(false);
    }
    right(d);
    expect(d.session.end).toBe('timeStop');
  });

  it('a Cut & Share page stops after six minutes, once one whole division is done', () => {
    const d = open('c4p2', knowsTables(), 2);
    wait(d, 5.5 * 60_000);
    while (d.session.divisions < 1) right(d);
    expect(d.session.finished).toBe(false);
    wait(d, 60_000);
    for (let guard = 0; guard < 30 && !d.session.finished; guard++) right(d);
    expect(d.session.end).toBe('timeStop');
    expect(d.session.divisions + d.session.actions).toBeLessThan(d.session.dabs.planned);
  });

  it('bosses have no time stop', () => {
    const d = open('c1boss', knowsTables(), 2);
    wait(d, 30 * 60_000);
    finish(d);
    expect(d.session.end).toBe('painted');
    expect(d.session.actions).toBe(10);
  });
});

describe('page length follows the player', () => {
  it('a page that ran long against its plan makes the next one shorter', () => {
    const quick = finish(open('c3p3', knowsTables(), 3), (v) => ({ typed: v.expected, ms: 3000 }));
    expect(quick.session.planMs).toBeGreaterThan(0);
    expect(quick.learner.overrun).toBeLessThan(TUNING.pace.overrunStart);

    const slow = open('c3p3', knowsTables(), 3);
    while (!slow.session.finished) {
      right(slow, 9000);
      wait(slow, 9000);
    }
    expect(slow.learner.overrun).toBeGreaterThan(TUNING.pace.overrunStart);
    const nextPlan = (l: Learner): number => open('c3p4', l, 4).session.dabs.planned;
    expect(nextPlan(slow.learner)).toBeLessThan(nextPlan(quick.learner));
    expect(nextPlan(slow.learner)).toBeGreaterThanOrEqual(TUNING.page.minActions);
  });

  it('a page with a script or a fixed number of problems has no planned time, and moves nothing', () => {
    const boss = finish(open('c1boss', knowsTables(), 2));
    expect(boss.session.planMs).toBe(0);
    expect(boss.learner.overrun).toBe(TUNING.pace.overrunStart);
    const eased = open('c1p3', newLearner(), 10);
    finish(eased, (v) => ({ typed: v.shown || v.step === 'small' ? v.expected : v.expected + 1 }));
    expect(eased.session.end).toBe('easedOff');
    expect(eased.learner.overrun).toBe(TUNING.pace.overrunStart);
  });

  it('starts no sum of several steps in the last minute before the time stop', () => {
    for (let seed = 0; seed < 10; seed++) {
      const d = open('c3p3', knowsTables(), seed);
      right(d);
      wait(d, TUNING.page.timeStopMs - TUNING.page.noLongSumBeforeStopMs);
      // The sum in hand is finished; after it only single sums come.
      const inHand = view(d).n;
      while (!d.session.finished) {
        const v = view(d);
        if (v.n !== inHand) expect(v.kind, `seed ${seed}`).toBe('fact');
        right(d, 1000);
      }
    }
  });
});

describe('divisions on a page', () => {
  it('walks 52 : 4 at level 1: cut with notches, shares, total', () => {
    const d = open('c4p1', knowsTables(), 1);
    while (view(d).kind !== 'division') right(d);
    const v = view(d);
    expect(v).toMatchObject({
      problem: 'sp:52:4',
      step: 'cut',
      tokens: ['52', ':', '4'],
      expected: 40,
      maxDigits: 3,
    });
    expect(v.division).toMatchObject({ whole: 52, divisor: 4, level: 1, notches: [40], depth: 0 });
    expect(v.tools).toEqual(['scratch']);
    expect(eventsOf(right(d), 'division').map((e) => e.effect.effect)).toEqual([
      'cut',
      'left',
      'cuttingOver',
    ]);
    expect(view(d)).toMatchObject({ step: 'share', tokens: ['40', ':', '4'], expected: 10, item: 'd:40:4' });
    right(d);
    expect(view(d)).toMatchObject({ step: 'share', tokens: ['12', ':', '4'], expected: 3, item: 'd:12:4' });
    right(d);
    expect(view(d)).toMatchObject({ step: 'total', tokens: ['10', '+', '3'], expected: 13 });
    const events = right(d);
    expect(eventsOf(events, 'problemDone')[0]).toMatchObject({ problem: 'sp:52:4', clean: true, dab: 1 });
    expect(d.session.divisions).toBe(1);
    expect(d.learner.method.small).toMatchObject({ played: 1, cleanRun: 1, level: 1 });
    expect(d.learner.method.small.steps.cut).toEqual({ n: 1, miss: 0 });
    expect(d.learner.method.small.steps.share).toEqual({ n: 2, miss: 0 });
  });

  it('two clean divisions in a row move the method level up, but the page keeps its ceiling', () => {
    const d = finish(open('c4p1', knowsTables(), 1));
    expect(eventsOf(d.all, 'level')[0]?.change).toEqual({ size: 'small', from: 1, to: 2 });
    expect(d.session.divisions).toBe(3);
    // The page's ceiling is level 1: all three were guided, so only the first two count towards level 2.
    expect(d.learner.method.small.level).toBe(2);
    const levels = answersIn(d.log)
      .filter((e) => e.step === 'cut')
      .map((e) => e.level);
    expect(levels).toEqual([1, 1, 1]);
  });

  it("offers Stip's ladder for the cut at levels 2 and 3, and the scratch paper always", () => {
    const l = knowsTables();
    l.method.small.level = 2;
    const d = open(oneDivision('sp:104:8'), l);
    expect(view(d).tools).toEqual(['ladder', 'scratch']);
    expect(view(d).division?.ladder.map((r) => r.value)).toEqual([80]);
    expect(view(d).division?.notches).toEqual([]);
    right(d);
    expect(view(d).tools).toEqual(['scratch']);
  });

  it('the numpad of a cut takes one digit more than what is left has', () => {
    const l = knowsTables();
    l.method.small.level = 3;
    const d = open(oneDivision('sp:104:8'), l);
    expect(view(d)).toMatchObject({ step: 'cut', expected: 80, maxDigits: 4 });
    type(d, 80);
    expect(view(d)).toMatchObject({ step: 'left', tokens: ['104', '−', '80'], expected: 24, maxDigits: 3 });
  });

  it('an unfair chunk is undone and asked again, with the drops left over', () => {
    const d = open(oneDivision('sp:52:4'), knowsTables());
    const events = type(d, 50);
    expect(eventsOf(events, 'wrong')[0]).toMatchObject({
      step: 'cut',
      error: 'chunkNotFair',
      actOut: 'chunkNotFair',
      leftover: 2,
    });
    expect(view(d)).toMatchObject({ step: 'cut', tokens: ['52', ':', '4'] });
    expect(view(d).division?.monster.chunks).toEqual([]);
    expect(eventsOf(type(d, 0), 'wrong')[0]).toMatchObject({ error: 'chunkZero', miss: 2 });
    expect(eventsOf(d.events, 'smallSteps')).toHaveLength(1);
  });

  it('level 5: one box, and a wrong answer reopens the problem at level 4', () => {
    const l = knowsTables();
    l.method.small.level = 5;
    const d = open(oneDivision('sp:52:4'), l);
    expect(view(d)).toMatchObject({ step: 'answer', tokens: ['52', ':', '4'], expected: 13, maxDigits: 3 });
    const events = type(d, 12);
    expect(eventsOf(events, 'reopened')).toEqual([{ type: 'reopened', level: 4 }]);
    expect(view(d)).toMatchObject({ step: 'cut' });
    expect(view(d).division).toMatchObject({ level: 4, reopened: true });
    finish(d);
    expect(eventsOf(d.all, 'problemDone')[0]).toMatchObject({ clean: false, dab: 0.5 });
    // A shaky problem: no step up.
    expect(d.learner.method.small).toMatchObject({ level: 5, cleanRun: 0 });
  });

  it('a wrong share step counts against that fact and brings it back as a repair, not more divisions', () => {
    const l = knowsTables();
    const withDiv = markTablesKnown(l, 'div', [4], CLOCK.day - 30);
    const d = open('c4p1', withDiv, 1);
    while (view(d).item !== 'd:12:4') right(d);
    const events = type(d, 4);
    expect(eventsOf(events, 'wrong')[0]).toMatchObject({
      step: 'share',
      error: 'nextDoor',
      actOut: 'shareTooBig',
    });
    expect(eventsOf(events, 'box')[0]?.change).toMatchObject({ item: 'd:12:4', from: 3, to: 1 });
    expect(d.session.pending).toContainEqual(expect.objectContaining({ item: 'd:12:4', kind: 'repair' }));
    expect(d.learner.method.small.steps.share.miss).toBe(1);
    finish(d);
    expect(problemsOf(d)).toContainEqual({ problem: 'd:12:4', role: 'repair' });
    expect(d.session.divisions).toBeLessThanOrEqual(4);
  });

  it('a share step inside a division is a bare answer to that fact and counts like any other', () => {
    const l = markTablesKnown(knowsTables(), 'div', [4], CLOCK.day - 30);
    const d = open(oneDivision('sp:52:4'), l);
    right(d);
    right(d);
    expect(view(d).item).toBe('d:12:4');
    right(d, 3000);
    expect(factOf(d.learner, 'd:12:4')).toMatchObject({ box: 4, asked: 1 });
    expect(factOf(d.learner, 'd:12:4').goes).toEqual([2]);
  });

  it('the Evil Eraser ends with 936 : 4, held back until the last dab', () => {
    const d = finish(open('c5boss', knowsTables(), 4));
    const problems = problemsOf(d);
    expect(problems.at(-1)?.problem).toBe('sp:936:4');
    expect(problems.filter((p) => p.problem.startsWith('m:'))).toHaveLength(4);
    expect(problems.filter((p) => p.problem.startsWith('d:'))).toHaveLength(3);
    expect(d.session.end).toBe('painted');

    const shaky = open('c5boss', knowsTables(), 4);
    wrong(shaky);
    finish(shaky);
    const longer = problemsOf(shaky);
    expect(longer.length).toBeGreaterThan(problems.length);
    expect(longer.at(-1)?.problem).toBe('sp:936:4');
    expect(longer.filter((p) => p.problem === 'sp:936:4')).toHaveLength(1);
  });
});

describe('a page that eases off', () => {
  it('still ends with the monster it was leading up to: nobody misses the cut of 936 : 4', () => {
    const d = open('c5boss', knowsTables(), 4);
    // Three sums in a row end with Stip showing the answer.
    for (let sum = 0; sum < 3; sum++) {
      for (let n = 0; n < 8 && !view(d).shown; n++) hint(d);
      expect(view(d).shown).toBe(true);
      right(d);
    }
    expect(eventsOf(d.all, 'easeOff')).toHaveLength(1);
    finish(d);
    const problems = problemsOf(d);
    expect(problems.at(-1)?.problem).toBe('sp:936:4');
    expect(problems.filter((p) => p.problem === 'sp:936:4')).toHaveLength(1);
    expect(d.session.end).toBe('painted');
    // After the easing off there were easy wins, and no more than the few that were promised.
    const afterEase = d.all.slice(d.all.findIndex((e) => e.type === 'easeOff'));
    const next = afterEase.filter((e) => e.type === 'next').length;
    expect(next).toBeLessThanOrEqual(TUNING.neverStuck.easeOffActions + 2);
  });

  it('ends early where there is no such monster, as before', () => {
    const d = open('c1p1', newLearner(), 3);
    for (let sum = 0; sum < 3; sum++) {
      for (let n = 0; n < 8 && !view(d).shown; n++) hint(d);
      right(d);
    }
    finish(d);
    expect(d.session.end).toBe('easedOff');
  });
});

describe('divisions with a rest', () => {
  it('26 : 4 takes two numbers: the answer and the rest', () => {
    const d = open('c6p1', knowsTables(), 1);
    while (view(d).problem !== 'rd:26:4') right(d);
    expect(view(d)).toMatchObject({ kind: 'division', step: 'share', tokens: ['26', ':', '4'], expected: 6 });
    type(d, 6);
    expect(view(d)).toMatchObject({
      step: 'rest',
      tokens: ['26', ':', '4', '=', '6', 'rest', '?'],
      expected: 2,
      maxDigits: 2,
    });
    const events = type(d, 2);
    expect(eventsOf(events, 'problemDone')[0]).toMatchObject({ problem: 'rd:26:4', clean: true });
    expect(d.learner.rem).toMatchObject({ played: 1, recent: [true] });
  });

  it('a rest that could still be shared sends the answer back', () => {
    const d = open('c6p1', knowsTables(), 1);
    while (view(d).problem !== 'rd:26:4') right(d);
    expect(eventsOf(type(d, 5), 'accepted')).toEqual([{ type: 'accepted', step: 'share', typed: 5 }]);
    const events = type(d, 6);
    expect(eventsOf(events, 'wrong')[0]).toMatchObject({
      step: 'rest',
      error: 'restTooBig',
      actOut: 'restTooBig',
    });
    expect(eventsOf(events, 'backToAnswer')).toHaveLength(1);
    expect(view(d)).toMatchObject({ step: 'share', expected: 6, firstTry: false });
    type(d, 6);
    type(d, 2);
    expect(d.learner.rem.recent).toEqual([false]);
  });
});

describe('help with a division typed in one box', () => {
  it('behind a quotient that was too small, Stip helps with the quotient, never with the rest', () => {
    const d = open('c6p1', knowsTables(), 1);
    while (view(d).problem !== 'rd:26:4') right(d);
    type(d, 5);
    expect(view(d)).toMatchObject({ step: 'rest', tokens: ['26', ':', '4', '=', '5', 'rest', '?'] });
    // A tap on Stip: the 5 is taken back, and the hint is the one for 26 : 4.
    const events = hint(d);
    expect(eventsOf(events, 'backToAnswer')).toHaveLength(1);
    expect(view(d)).toMatchObject({ step: 'share', tokens: ['26', ':', '4'], expected: 6 });
    expect(eventsOf(events, 'hint')[0]?.steps.map((x) => x.tokens.join(' '))).toEqual(['6 × 4', '26 − 24']);
    // Asked until Stip shows the answer, the line never reads "26 : 4 = 5 rest 2".
    for (let n = 0; n < 8 && !view(d).shown; n++) {
      hint(d);
      const v = view(d);
      if (v.step === 'rest') expect(v.tokens[4]).toBe('6');
    }
    expect(view(d)).toMatchObject({ shown: true, step: 'share', expected: 6 });
    type(d, 6);
    expect(view(d)).toMatchObject({ step: 'rest', tokens: ['26', ':', '4', '=', '6', 'rest', '?'] });
  });

  it('a big division at level 5 gets the rungs of its first cut as a hint', () => {
    const l = knowsTables();
    l.method.big.level = 5;
    const d = open(pageDef({ ...oneDivision('sp:156:4'), id: 'test-one-box', kind: 'workshop' }), l, 1);
    expect(view(d)).toMatchObject({ step: 'answer', tokens: ['156', ':', '4'], expected: 39 });
    const events = hint(d);
    expect(eventsOf(events, 'hint')[0]).toMatchObject({ move: 'rungs' });
    expect(eventsOf(events, 'hint')[0]?.steps.map((x) => x.tokens.join(' '))).toEqual(['10 × 4', '30 × 4']);
  });
});

describe('what a page may say about the way of working', () => {
  it('a page opens the way it was written for only once the player has reached that level', () => {
    const fresh = knowsTables();
    const c4p2 = pageById('c4p2');
    const c5p2 = pageById('c5p2');
    expect(firstSplitSize(c4p2)).toBe('small');
    expect(firstSplitSize(c5p2)).toBe('big');
    expect(firstSplitSize(pageById('c5boss'))).toBe('big');
    expect(firstSplitSize(pageById('c1p1'))).toBeNull();
    // a rest behind one table fact is never cut in chunks
    expect(firstSplitSize(pageById('c6p1'))).toBeNull();

    // Fresh from the first cutting page with shaky cuts: still on dotted lines, and the page must not say
    // that they are gone.
    expect(opensAtCeiling(fresh, c4p2)).toBe(false);
    expect(highestLevelPlayed(fresh, 'small')).toBe(1);
    const d = open('c4p2', fresh, 3);
    while (!view(d).division) right(d);
    expect(view(d).division).toMatchObject({ level: 1 });
    expect(view(d).division?.notches.length).toBeGreaterThan(0);

    // Two clean divisions later the player's own level is 2: the same page now opens without dotted lines.
    recordDivision(fresh, 'small', 1, true);
    recordDivision(fresh, 'small', 1, true);
    expect(fresh.method.small.level).toBe(2);
    expect(opensAtCeiling(fresh, c4p2)).toBe(true);
    expect(opensAtCeiling(fresh, pageById('c4p3'))).toBe(false);
    // what was finished so far was at level 1: level 2 is news the first time it is shown
    expect(highestLevelPlayed(fresh, 'small')).toBe(1);
    recordDivision(fresh, 'small', 2, true);
    expect(highestLevelPlayed(fresh, 'small')).toBe(2);
    expect(highestLevelPlayed(fresh, 'big')).toBe(1);
    expect(opensAtCeiling(fresh, c5p2)).toBe(false);
    // a page without divisions has nothing to wait for
    expect(opensAtCeiling(newLearner(), pageById('c1p1'))).toBe(true);
  });
});

describe('the pages where a picture of division is met', () => {
  it('open with a division shown with that picture, whatever the player knows', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      // after the Polder: the tables are there, no division has been asked yet
      const boats = open('c2p1', knowsTables(), seed);
      expect(view(boats), `c2p1, seed ${seed}`).toMatchObject({
        kind: 'fact',
        support: 'see',
        picture: 'sharing',
        role: 'easy',
      });
      expect(view(boats).tokens[1]).toBe(':');

      // a player who knows every division fact by heart still fills the boats by hand once
      const strong = knowsTables();
      for (const id of Object.keys(strong.facts)) {
        const item = parseItem(id);
        if (item.kind !== 'mul') continue;
        for (const d of [`d:${item.product}:${item.a}`, `d:${item.product}:${item.b}`])
          strong.facts[d] = { ...factOf(strong, id), support: 'bare' };
      }
      const lock = open('c2p3', strong, seed);
      expect(view(lock), `c2p3, seed ${seed}`).toMatchObject({ support: 'see', picture: 'measuring' });
      expect(view(lock).tokens[1]).toBe(':');
      right(lock);
      // and after that one, the page is as it was: what the player knows comes at the page's own ceiling
      const later = [];
      for (let n = 0; n < 4; n++) {
        later.push(view(lock).support);
        right(lock);
      }
      expect(later).toContain('half');
    }
  });
});

describe('tens sums', () => {
  it('answered with the helper strip on the page, a tens sum is not an unaided answer', () => {
    const l = knowsTables();
    l.tens.mul.support = 'half';
    l.tens.div.support = 'half';
    const d = open('c3p1', l, 2);
    for (let guard = 0; guard < 60; guard++) {
      const v = view(d);
      if (/^t[md]:/.test(v.problem) && v.support === 'half' && v.firstTry) break;
      right(d);
    }
    expect(view(d)).toMatchObject({ support: 'half', picture: 'none' });
    expect(view(d).strip).not.toBeNull();
    const before = { bare: d.learner.tens.bare.length, all: d.learner.tens.all.length };
    right(d);
    expect(d.learner.tens.all.length).toBe(before.all + 1);
    expect(d.learner.tens.bare.length).toBe(before.bare);
  });
});

describe('placement on a page', () => {
  it('instant answers to both probes place a table', () => {
    const d = finish(open('c1p1', newLearner(), 1), (v) => ({ typed: v.expected, ms: 2500 }));
    const placed = eventsOf(d.all, 'tablePlaced').map((e) => e.table);
    expect(placed).toEqual([2, 5, 3, 4]);
    expect(problemsOf(d).filter((p) => p.role === 'probe')).toHaveLength(8);
    expect(factOf(d.learner, 'm:4:9')).toMatchObject({ box: 3, placed: true, support: 'bare' });
    const probes = answersIn(d.log).filter((e) => e.role === 'probe');
    expect(probes.every((e) => e.support === 'bare')).toBe(true);
  });

  it('answers that are right but not instant place nothing, and probing stops after two failed tables', () => {
    const d = finish(open('c1p1', newLearner(), 1), (v) => ({ typed: v.expected, ms: 4000 }));
    expect(eventsOf(d.all, 'tablePlaced')).toEqual([]);
    expect(problemsOf(d).filter((p) => p.role === 'probe')).toHaveLength(2);
    expect(d.learner.placement.mul.done).toBe(true);
  });
});

describe('the tables a parent wants practised first', () => {
  it('lead the due reviews and the facts being learned, also when every fact has been asked before', () => {
    const l = knowsTables();
    // everything is due, and nothing is new any more
    for (const id of Object.keys(l.facts)) {
      const f = l.facts[id];
      if (f) l.facts[id] = { ...f, dueDay: CLOCK.day - 1 };
    }
    const sevens = (list: string[]): boolean[] => list.map((id) => inFocus(setFocusTables(l, [7]), id));
    const plain = dueFacts(l, ['mul', 'div'], CLOCK.day);
    const focused = dueFacts(setFocusTables(l, [7]), ['mul', 'div'], CLOCK.day);
    expect(focused.slice().sort()).toEqual(plain.slice().sort());
    const of7 = sevens(focused).filter(Boolean).length;
    expect(of7).toBeGreaterThanOrEqual(8);
    expect(sevens(focused).slice(0, of7).every(Boolean)).toBe(true);
    expect(sevens(plain).slice(0, of7).every(Boolean)).toBe(false);
    expect(inFocus(setFocusTables(l, [7]), 'm:7:8')).toBe(true);
    expect(inFocus(setFocusTables(l, [7]), 'm:3:7')).toBe(true);
    expect(inFocus(setFocusTables(l, [7]), 'd:42:6')).toBe(true);
    expect(inFocus(setFocusTables(l, [7]), 'd:42:7')).toBe(true);
    expect(inFocus(setFocusTables(l, [7]), 'm:6:8')).toBe(false);
    expect(inFocus(l, 'm:7:8')).toBe(false);

    // On a page, the first reviews that come are sevens.
    const d = open('c1p4', setFocusTables(l, [7]), 3);
    const firstFive: string[] = [];
    while (firstFive.length < 5) {
      firstFive.push(view(d).problem);
      right(d);
    }
    expect(firstFive.filter((id) => inFocus(setFocusTables(l, [7]), id)).length).toBeGreaterThanOrEqual(4);
  });
});

describe('reviews', () => {
  const dueLearner = (count: number): Learner => {
    const l = knowsTables();
    let n = 0;
    for (const id of Object.keys(l.facts)) {
      const f = l.facts[id];
      if (f && n++ < count) l.facts[id] = { ...f, dueDay: CLOCK.day - 1 };
      else if (f) l.facts[id] = { ...f, dueDay: CLOCK.day + 20 };
    }
    return l;
  };

  it('offers facts that are due, lowest box first', () => {
    const l = dueLearner(4);
    const due = Object.keys(l.facts).slice(0, 4);
    const weak = due[2] ?? '';
    const f = l.facts[weak];
    if (f) l.facts[weak] = { ...f, box: 1, asked: 2, duePage: 0, dueDay: null };
    const d = finish(open('c1p4', l, 3));
    const reviews = problemsOf(d).filter((p) => p.role === 'review');
    expect(reviews.map((p) => p.problem)).toEqual(expect.arrayContaining(due));
    expect(reviews[0]?.problem).toBe(weak);
  });

  it('offers at most 30 due reviews in a day; the rest roll over', () => {
    let learner = dueLearner(36);
    let offered = 0;
    for (let page = 0; page < 5; page++) {
      const d = finish(open('c1p4', learner, page), (v) => ({ typed: v.expected, ms: 9000 }));
      offered += problemsOf(d).filter((p) => p.role === 'review').length;
      learner = d.learner;
    }
    expect(offered).toBe(TUNING.page.reviewsPerDay);
    expect(learner.reviews).toEqual({ day: CLOCK.day, offered: 30 });
    const next = open('c1p4', learner, 9, { now: CLOCK.now + 86_400_000, day: CLOCK.day + 1 });
    finish(next);
    expect(problemsOf(next).filter((p) => p.role === 'review').length).toBeGreaterThan(0);
  });
});

describe('fact families and turn-arounds', () => {
  it('a turn-around is asked both ways round, the second time as taught', () => {
    const d = finish(open('c1p2', newLearner(), 2), (v) => ({ typed: v.expected, ms: 6000 }));
    const taught = answersIn(d.log).filter((e) => e.try === 'taught');
    expect(taught.length).toBeGreaterThan(0);
    for (const e of taught) {
      expect(e.role).toBe('taught');
      // Asked right after its partner, whose answer is still on screen.
      const at = answersIn(d.log).indexOf(e);
      expect(answersIn(d.log)[at - 1]?.item).toBe(e.item);
    }
    // Taught answers move no box: each new fact was counted once on its first appearance.
    const fresh = problemsOf(d).filter((p) => p.role === 'new');
    for (const p of fresh) expect(factOf(d.learner, p.problem).asked).toBeLessThanOrEqual(2);
  });

  it('a fact family stamps the multiplication first, then shares it both ways as taught', () => {
    const l = knowsTables();
    const d = finish(open('c2p2', l, 2));
    const problems = problemsOf(d);
    const at = problems.findIndex((p) => p.role === 'taught');
    expect(at).toBeGreaterThan(0);
    const mul = problems[at - 1];
    expect(mul?.problem.startsWith('m:')).toBe(true);
    const item = parseItem(mul?.problem ?? '');
    if (item.kind !== 'mul') throw new Error('not a multiplication');
    expect(problems[at]?.problem).toBe(`d:${item.product}:${item.b}`);
    // Taught division facts are not counted as asked.
    expect(factOf(d.learner, problems[at]?.problem ?? '').asked).toBe(0);
  });

  it('a division fact is only brought in once its multiplication fact is in box 2 or higher', () => {
    let fresh = 0;
    for (let seed = 0; seed < 10; seed++) {
      const d = open('c2p1', newLearner(), seed);
      while (!d.session.finished) {
        const v = view(d);
        if (v.role === 'new' && v.item?.startsWith('d:')) {
          fresh++;
          const item = parseItem(v.item);
          if (item.kind !== 'div') throw new Error('not a division fact');
          const mul = `m:${Math.min(item.divisor, item.quotient)}:${Math.max(item.divisor, item.quotient)}`;
          expect(factOf(d.learner, mul).box, `${v.item} seed ${seed}`).toBeGreaterThanOrEqual(2);
        }
        right(d, 6000);
      }
      expect(d.session.end).toBe('painted');
    }
    expect(fresh).toBeGreaterThan(0);
  });
});

describe('a page is plain data', () => {
  it('carries on in the middle of a problem after a round trip through JSON', () => {
    for (const id of ['c1p3', 'c3p3', 'c4p3', 'c5p3']) {
      const decide = (n: number, expected: number): number => (n % 5 === 3 ? expected + 1 : expected);
      const straight = open(id, knowsTables(), 21);
      const saved = open(id, knowsTables(), 21);
      for (let n = 0; !straight.session.finished && n < 500; n++) {
        const typed = decide(n, view(straight).expected);
        const a = type(straight, typed);
        saved.session = JSON.parse(JSON.stringify(saved.session));
        saved.learner = JSON.parse(JSON.stringify(saved.learner));
        const b = type(saved, typed);
        expect(b).toEqual(a);
      }
      expect(saved.session).toEqual(straight.session);
      expect(saved.learner).toEqual(straight.learner);
      expect(straight.session.finished).toBe(true);
    }
  });

  it('never changes the session or the learner it was given', () => {
    const d = open('c4p2', knowsTables(), 5);
    for (let n = 0; n < 12; n++) {
      const session = JSON.stringify(d.session);
      const learner = JSON.stringify(d.learner);
      const before = { session: d.session, learner: d.learner };
      type(d, n % 3 === 0 ? 1 : view(d).expected);
      expect(JSON.stringify(before.session)).toBe(session);
      expect(JSON.stringify(before.learner)).toBe(learner);
    }
  });

  it('answers to a finished page change nothing', () => {
    const d = finish(open('p0'));
    const again = type(d, 6);
    expect(again).toEqual([]);
    const started = startPage(newLearner(), pageById('p0'), CLOCK, 1);
    expect(started.session.id).toBe(startPage(newLearner(), pageById('p0'), CLOCK, 1).session.id);
  });
});
