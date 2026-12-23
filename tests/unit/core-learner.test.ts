import { describe, expect, it } from 'vitest';
import { mulTable } from '../../src/core/items';
import {
  draftLearner,
  type FactAnswer,
  factIsSecure,
  factOf,
  fadeAfter,
  introOrder,
  isDue,
  type Learner,
  leanOf,
  markTablesKnown,
  newFactsCap,
  newFactsFor,
  newLearner,
  nextProbe,
  placeTable,
  probesOf,
  quickLimitMs,
  recordDivision,
  recordFact,
  recordFirstTry,
  recordHint,
  recordMethodStep,
  recordMissAgainst,
  recordOverrun,
  recordPace,
  recordProbe,
  recordTens,
  setFocusTables,
  shownSupport,
  weakestFacts,
} from '../../src/core/learner';
import { TUNING } from '../../src/core/tuning';

const DAY = 100;
const QUICK = 3500;
const SLOW = 8000;
const INSTANT = 2000;

const first = (part: Partial<FactAnswer> = {}): FactAnswer => ({
  right: true,
  ms: QUICK,
  digits: 2,
  attempt: 'first',
  picture: false,
  tool: false,
  ...part,
});

/** A learner whose fact sits in a given box, as if it had been asked before. */
function withBox(id: string, box: number, part: Partial<ReturnType<typeof factOf>> = {}): Learner {
  const l = newLearner();
  l.facts[id] = { ...factOf(l, id), goes: [], asked: 3, box, support: 'bare', ...part };
  return l;
}

const FACT = 'm:6:7';

describe('strength boxes', () => {
  it('a fact nobody has asked yet is in box 0, at See', () => {
    expect(factOf(newLearner(), FACT)).toMatchObject({ box: 0, asked: 0, support: 'see' });
  });

  it('first try, right, quick: up one, to 5 at most', () => {
    for (let box = 0; box <= 5; box++) {
      const l = withBox(FACT, box);
      const change = recordFact(l, FACT, first(), DAY);
      expect(change).toMatchObject({ from: box, to: Math.min(5, box + 1) });
    }
  });

  it('quick is 5 seconds for one or two digits, one second more for each further digit', () => {
    expect(quickLimitMs(1)).toBe(5000);
    expect(quickLimitMs(2)).toBe(5000);
    expect(quickLimitMs(3)).toBe(6000);
    expect(quickLimitMs(4)).toBe(7000);
    const l = withBox(FACT, 4);
    expect(recordFact(l, FACT, first({ ms: 5000 }), DAY)?.to).toBe(5);
    const slow = withBox(FACT, 4);
    expect(recordFact(slow, FACT, first({ ms: 5001 }), DAY)?.to).toBe(4);
  });

  it('first try, right, slow: up one while below box 3, otherwise it stays', () => {
    const expected = [1, 2, 3, 3, 4, 5];
    for (let box = 0; box <= 5; box++) {
      const l = withBox(FACT, box);
      expect(recordFact(l, FACT, first({ ms: SLOW }), DAY)?.to, `box ${box}`).toBe(expected[box]);
    }
  });

  it('an answer after stamping by hand or with a tool open is slow, however fast it was', () => {
    const l = withBox(FACT, 4);
    expect(recordFact(l, FACT, first({ ms: INSTANT, tool: true }), DAY)?.to).toBe(4);
    expect(factOf(l, FACT).slow).toBe(true);
  });

  it('right after a hint: becomes 2 if it was higher', () => {
    const high = withBox(FACT, 4);
    expect(recordHint(high, FACT, DAY)).toMatchObject({ from: 4, to: 2 });
    // The answer that follows the hint is not a first try and moves nothing.
    expect(recordFact(high, FACT, first({ attempt: 'retry' }), DAY)).toBeNull();
    expect(factOf(high, FACT).box).toBe(2);
    const low = withBox(FACT, 1);
    expect(recordHint(low, FACT, DAY)).toBeNull();
    expect(factOf(low, FACT).box).toBe(1);
  });

  it('a fact first met with a hint has been met: it is not brought in as new again', () => {
    const l = newLearner();
    expect(newFactsFor(l, 'mul')).toContain(FACT);
    // Stip is asked before any answer; the answer that follows is not a first try and moves nothing.
    expect(recordHint(l, FACT, DAY)).toBeNull();
    expect(recordFact(l, FACT, first({ attempt: 'retry' }), DAY)).toBeNull();
    expect(factOf(l, FACT)).toMatchObject({ asked: 1, box: 0, misses: 0 });
    expect(newFactsFor(l, 'mul')).not.toContain(FACT);
    // It is still to be learned, and due again soon.
    expect(weakestFacts(l, 'mul')).toContain(FACT);
    l.pageNo += TUNING.due.lowPages;
    expect(isDue(l, factOf(l, FACT), DAY)).toBe(true);
    // The same goes for a fact whose answer had to be shown.
    const shown = newLearner();
    recordMissAgainst(shown, FACT, DAY);
    expect(newFactsFor(shown, 'mul')).not.toContain(FACT);
  });

  it('wrong, and not a guess: becomes 1 if it was higher', () => {
    const high = withBox(FACT, 5);
    expect(recordFact(high, FACT, first({ right: false }), DAY)).toMatchObject({ from: 5, to: 1 });
    const low = withBox(FACT, 0);
    expect(recordFact(low, FACT, first({ right: false }), DAY)?.to).toBe(0);
    expect(factOf(low, FACT).misses).toBe(1);
  });

  it('a repair, right or wrong, changes no box', () => {
    for (const right of [true, false]) {
      const l = withBox(FACT, 1);
      expect(recordFact(l, FACT, first({ right, attempt: 'repair' }), DAY)).toBeNull();
      expect(factOf(l, FACT).box).toBe(1);
    }
  });

  it('a right answer in under a second is luck and moves nothing', () => {
    const l = withBox(FACT, 1);
    expect(recordFact(l, FACT, first({ ms: 600 }), DAY)).toBeNull();
    expect(factOf(l, FACT)).toMatchObject({ box: 1, asked: 3 });
  });

  it('an answer given with a picture lifts a fact to box 3 at most', () => {
    const l = withBox(FACT, 2, { support: 'half' });
    expect(recordFact(l, FACT, first({ picture: true }), DAY)?.to).toBe(3);
    expect(recordFact(l, FACT, first({ picture: true }), DAY)?.to).toBe(3);
    expect(recordFact(l, FACT, first({ picture: false }), DAY)?.to).toBe(4);
    // A picture never pulls a strong fact down either.
    const strong = withBox(FACT, 5);
    expect(recordFact(strong, FACT, first({ picture: true }), DAY)?.to).toBe(5);
  });

  it('× 1 and × 10 have no box', () => {
    const l = newLearner();
    expect(recordFact(l, 'm:1:7', first(), DAY)).toBeNull();
    expect(recordFact(l, 'm:7:10', first(), DAY)).toBeNull();
    expect(l.facts).toEqual({});
  });
});

describe('due dates', () => {
  const dueAfter = (box: number, part: Partial<FactAnswer> = {}): ReturnType<typeof factOf> => {
    const l = withBox(FACT, box - 1);
    l.pageNo = 10;
    recordFact(l, FACT, first(part), DAY);
    return factOf(l, FACT);
  };

  it('box 0 or 1: in the next page', () => {
    const l = withBox(FACT, 3);
    l.pageNo = 10;
    recordFact(l, FACT, first({ right: false }), DAY);
    expect(factOf(l, FACT)).toMatchObject({ box: 1, duePage: 11, dueDay: null });
    expect(isDue(l, factOf(l, FACT), DAY)).toBe(false);
    l.pageNo = 11;
    expect(isDue(l, factOf(l, FACT), DAY)).toBe(true);
  });

  it('box 2: two pages on', () => {
    expect(dueAfter(2)).toMatchObject({ box: 2, duePage: 12, dueDay: null });
  });

  it('box 3: tomorrow; in three days if the last answer was slow', () => {
    expect(dueAfter(3)).toMatchObject({ box: 3, duePage: null, dueDay: DAY + 1 });
    expect(dueAfter(3, { ms: SLOW })).toMatchObject({ box: 3, dueDay: DAY + 3 });
  });

  it('box 4: in three days', () => {
    expect(dueAfter(4)).toMatchObject({ box: 4, dueDay: DAY + 3 });
  });

  it('box 5: in a week, doubling after each clean review, up to four weeks', () => {
    const l = withBox(FACT, 4);
    recordFact(l, FACT, first(), DAY);
    expect(factOf(l, FACT)).toMatchObject({ box: 5, dueDay: DAY + 7 });
    recordFact(l, FACT, first(), DAY + 7);
    expect(factOf(l, FACT).dueDay).toBe(DAY + 7 + 14);
    recordFact(l, FACT, first(), DAY + 21);
    expect(factOf(l, FACT).dueDay).toBe(DAY + 21 + 28);
    recordFact(l, FACT, first(), DAY + 49);
    expect(factOf(l, FACT).dueDay).toBe(DAY + 49 + 28);
  });

  it('a fact nobody has asked is never due', () => {
    const l = newLearner();
    expect(isDue(l, factOf(l, FACT), DAY + 1000)).toBe(false);
  });

  it('a due day set while the clock ran far ahead does not hide a fact once the clock is right again', () => {
    const l = newLearner();
    recordFact(l, FACT, first(), DAY);
    const f = factOf(l, FACT);
    // answered on a day a year ahead of today: its due day lies a year off
    f.duePage = null;
    f.dueDay = DAY + 365 + 28;
    expect(isDue(l, f, DAY)).toBe(true);
    // an ordinary wait is still a wait
    f.dueDay = DAY + 28;
    expect(isDue(l, f, DAY)).toBe(false);
  });
});

describe('support level per fact', () => {
  it('a new fact starts at See; two clean answers in a row fade it one level', () => {
    const l = newLearner();
    recordFact(l, FACT, first({ ms: SLOW, picture: true }), DAY);
    expect(factOf(l, FACT).support).toBe('see');
    recordFact(l, FACT, first({ ms: SLOW, picture: true }), DAY);
    expect(factOf(l, FACT).support).toBe('half');
    recordFact(l, FACT, first({ ms: SLOW, picture: true }), DAY);
    recordFact(l, FACT, first({ ms: SLOW, picture: true }), DAY);
    expect(factOf(l, FACT).support).toBe('bare');
  });

  it('a miss brings the previous level back for the next time', () => {
    const l = withBox(FACT, 2, { support: 'bare' });
    recordFact(l, FACT, first({ right: false }), DAY);
    expect(factOf(l, FACT).support).toBe('half');
    recordFact(l, FACT, first({ right: false }), DAY);
    expect(factOf(l, FACT).support).toBe('see');
  });

  it('a fact answered right and instant the first time it is ever asked goes straight to box 3 at Bare', () => {
    const l = newLearner();
    const change = recordFact(l, FACT, first({ ms: INSTANT, picture: true }), DAY);
    expect(change).toMatchObject({ from: 0, to: 3, placed: true, support: 'bare' });
    const slow = newLearner();
    expect(recordFact(slow, FACT, first({ ms: 3500, picture: true }), DAY)).toMatchObject({
      to: 1,
      placed: false,
    });
  });

  it('the level shown is the lower of the page ceiling and the own level', () => {
    const l = withBox(FACT, 3, { support: 'bare' });
    expect(shownSupport(l, FACT, 'half')).toBe('half');
    expect(shownSupport(l, FACT, 'bare')).toBe('bare');
    expect(shownSupport(newLearner(), FACT, 'bare')).toBe('see');
    expect(shownSupport(newLearner(), 'm:1:7', 'see')).toBe('bare');
  });

  it('tens and hundreds carry one level for the whole skill, × and : apart', () => {
    const l = newLearner();
    expect(shownSupport(l, 'tm:4:30', 'bare')).toBe('see');
    recordTens(l, 'mul', true, true);
    recordTens(l, 'mul', true, true);
    expect(shownSupport(l, 'tm:3:700', 'bare')).toBe('half');
    expect(shownSupport(l, 'td:120:4', 'bare')).toBe('see');
    recordTens(l, 'mul', false, true);
    expect(l.tens.mul.support).toBe('see');
  });

  it('with more support, fading takes three clean answers; leaning harder, one', () => {
    const l = newLearner();
    expect(fadeAfter(l)).toBe(2);
    l.moreSupport = true;
    expect(fadeAfter(l)).toBe(3);
    const strong = newLearner();
    for (let i = 0; i < 30; i++) recordFirstTry(strong, true);
    expect(fadeAfter(strong)).toBe(1);
  });
});

describe('tens and hundreds', () => {
  it('keeps the first-try rate over the last 20, and a window without pictures for "secure"', () => {
    const l = newLearner();
    for (let i = 0; i < 25; i++) recordTens(l, i % 2 === 0 ? 'mul' : 'div', i >= 5, i < 10);
    expect(l.tens.all).toHaveLength(20);
    expect(l.tens.all.filter(Boolean)).toHaveLength(20);
    expect(l.tens.bare).toHaveLength(15);
    expect(l.tens.mul.asked + l.tens.div.asked).toBe(25);
  });
});

describe('method levels', () => {
  it('start at 1; two clean problems in a row move a level up', () => {
    const l = newLearner();
    expect(l.method.small.level).toBe(1);
    expect(recordDivision(l, 'small', 1, true)).toBeNull();
    expect(recordDivision(l, 'small', 1, true)).toEqual({ size: 'small', from: 1, to: 2 });
    expect(l.method.big.level).toBe(1);
  });

  it('a shaky problem breaks the run', () => {
    const l = newLearner();
    recordDivision(l, 'small', 1, true);
    recordDivision(l, 'small', 1, false);
    expect(recordDivision(l, 'small', 1, true)).toBeNull();
    expect(recordDivision(l, 'small', 1, true)).toMatchObject({ to: 2 });
  });

  it('two shaky ones among the last three move it down, never below 1', () => {
    const l = newLearner();
    l.method.big.level = 3;
    expect(recordDivision(l, 'big', 3, false)).toBeNull();
    recordDivision(l, 'big', 3, true);
    expect(recordDivision(l, 'big', 3, false)).toEqual({ size: 'big', from: 3, to: 2 });
    const low = newLearner();
    recordDivision(low, 'small', 1, false);
    expect(recordDivision(low, 'small', 1, false)).toBeNull();
    expect(low.method.small.level).toBe(1);
  });

  it('clean problems played below the own level (a page with a lower ceiling) do not move it up', () => {
    const l = newLearner();
    l.method.small.level = 4;
    recordDivision(l, 'small', 2, true);
    expect(recordDivision(l, 'small', 2, true)).toBeNull();
    expect(l.method.small.level).toBe(4);
  });

  it('stops at level 5', () => {
    const l = newLearner();
    l.method.small.level = 5;
    recordDivision(l, 'small', 5, true);
    expect(recordDivision(l, 'small', 5, true)).toBeNull();
  });

  it('logs every kind of step on its own', () => {
    const l = newLearner();
    recordMethodStep(l, 'small', 'cut', true);
    recordMethodStep(l, 'small', 'left', false);
    recordMethodStep(l, 'small', 'left', true);
    expect(l.method.small.steps.cut).toEqual({ n: 1, miss: 0 });
    expect(l.method.small.steps.left).toEqual({ n: 2, miss: 1 });
  });
});

describe('placement', () => {
  it('probes × 7 and × 8 of each table, in the order 2, 5, 3, 4, 6, 7, 8, 9', () => {
    expect(TUNING.placement.tableOrder).toEqual([2, 5, 3, 4, 6, 7, 8, 9]);
    expect(probesOf('mul', 2)).toEqual(['m:2:7', 'm:2:8']);
    expect(probesOf('mul', 7)).toEqual(['m:7:7', 'm:7:8']);
    expect(probesOf('mul', 8)).toEqual(['m:7:8', 'm:8:8']);
    expect(probesOf('mul', 9)).toEqual(['m:7:9', 'm:8:9']);
    expect(probesOf('div', 4)).toEqual(['d:28:4', 'd:32:4']);
  });

  it('both probes right: every fact of that table not yet asked goes to box 3 at Bare, spread over seven days', () => {
    const l = newLearner();
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:2:7');
    expect(recordProbe(l, 'mul', 'm:2:7', true, DAY)).toBeNull();
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:2:8');
    expect(recordProbe(l, 'mul', 'm:2:8', true, DAY)).toBe(2);
    expect(l.placement.mul.placedTables).toEqual([2]);
    const due = new Set<number>();
    for (let other = 2; other <= 9; other++) {
      const f = factOf(l, `m:2:${other}`);
      expect(f).toMatchObject({ box: 3, placed: true, support: 'bare' });
      expect(f.dueDay).toBeGreaterThan(DAY);
      expect(f.dueDay).toBeLessThanOrEqual(DAY + 7);
      due.add(f.dueDay ?? 0);
    }
    expect(due.size).toBeGreaterThan(4);
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:5:7');
  });

  it('a fact already asked keeps its own box when its table is placed', () => {
    const l = withBox('m:2:6', 1, { support: 'see' });
    placeTable(l, 'mul', 2, DAY);
    expect(factOf(l, 'm:2:6')).toMatchObject({ box: 1, placed: false });
    expect(factOf(l, 'm:2:9').box).toBe(3);
  });

  it('a failed first probe fails the table without asking the second', () => {
    const l = newLearner();
    nextProbe(l, 'mul', 8, DAY);
    recordProbe(l, 'mul', 'm:2:7', false, DAY);
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:5:7');
    expect(l.placement.mul.placedTables).toEqual([]);
  });

  it('probing stops once two tables in a row have failed', () => {
    const l = newLearner();
    recordProbe(l, 'mul', 'm:2:7', false, DAY);
    recordProbe(l, 'mul', 'm:5:7', true, DAY);
    recordProbe(l, 'mul', 'm:5:8', false, DAY);
    expect(l.placement.mul.done).toBe(true);
    expect(nextProbe(l, 'mul', 8, DAY)).toBeNull();
  });

  it('a placed table between two failed ones keeps the probing going', () => {
    const l = newLearner();
    recordProbe(l, 'mul', 'm:2:7', false, DAY);
    recordProbe(l, 'mul', 'm:5:7', true, DAY);
    recordProbe(l, 'mul', 'm:5:8', true, DAY);
    recordProbe(l, 'mul', 'm:3:7', false, DAY);
    expect(l.placement.mul.done).toBe(false);
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:4:7');
  });

  it('a page only probes up to its own table', () => {
    const l = newLearner();
    for (const table of [2, 5, 3, 4]) {
      const [a, b] = probesOf('mul', table);
      expect(nextProbe(l, 'mul', 4, DAY)).toBe(a);
      recordProbe(l, 'mul', a, true, DAY);
      recordProbe(l, 'mul', b, true, DAY);
    }
    expect(nextProbe(l, 'mul', 4, DAY)).toBeNull();
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:6:7');
  });

  it('7 × 8 is asked once: its answer for the table of 7 also counts for the table of 8', () => {
    const l = newLearner();
    for (const table of [2, 5, 3, 4, 6]) placeTable(l, 'mul', table, DAY);
    l.placement.mul.table = 5;
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:7:7');
    recordProbe(l, 'mul', 'm:7:7', true, DAY);
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:7:8');
    recordProbe(l, 'mul', 'm:7:8', true, DAY);
    // The table of 8 starts with 7 × 8 too: that probe is settled by the answer just given.
    expect(nextProbe(l, 'mul', 8, DAY)).toBe('m:8:8');
  });

  it('a division table cannot be probed while its multiplication facts are below box 2', () => {
    const l = newLearner();
    expect(nextProbe(l, 'div', 8, DAY)).toBeNull();
    expect(l.placement.div.done).toBe(true);
  });

  it('division facts get the same probes once the multiplication is there', () => {
    const l = newLearner();
    for (const table of TUNING.placement.tableOrder) placeTable(l, 'mul', table, DAY);
    expect(nextProbe(l, 'div', 8, DAY)).toBe('d:14:2');
    recordProbe(l, 'div', 'd:14:2', true, DAY);
    expect(recordProbe(l, 'div', 'd:16:2', true, DAY)).toBe(2);
    expect(factOf(l, 'd:18:2')).toMatchObject({ box: 3, placed: true, support: 'bare' });
  });

  it('a placed fact that is then missed drops to box 1 like any other', () => {
    const l = newLearner();
    placeTable(l, 'mul', 7, DAY);
    expect(recordFact(l, FACT, first({ right: false }), DAY + 1)).toMatchObject({ from: 3, to: 1 });
    expect(factOf(l, FACT).support).toBe('half');
  });

  it('a parent can tick the tables a player knows, and set a focus', () => {
    const l = markTablesKnown(newLearner(), 'mul', [2, 5], DAY);
    expect(factOf(l, 'm:2:9').box).toBe(3);
    expect(factOf(l, 'm:5:9').box).toBe(3);
    expect(factOf(l, 'm:6:7').box).toBe(0);
    const focused = setFocusTables(l, [7, 12]);
    expect(focused.focusTables).toEqual([7]);
    expect(introOrder(focused, 'mul').slice(0, 8)).toEqual(mulTable(7));
    expect(introOrder(focused, 'mul')).toHaveLength(36);
    expect(newFactsFor(focused, 'mul')[0]).toBe('m:3:7');
  });
});

describe('new facts and steering', () => {
  it('brings in new facts table by table, a division fact only once its multiplication is in box 2', () => {
    const l = newLearner();
    expect(newFactsFor(l, 'mul').slice(0, 3)).toEqual(['m:2:2', 'm:2:3', 'm:2:4']);
    expect(newFactsFor(l, 'div')).toEqual([]);
    l.facts['m:2:3'] = { ...factOf(l, 'm:2:3'), goes: [], asked: 2, box: 2 };
    expect(newFactsFor(l, 'div')).toEqual(['d:6:2', 'd:6:3']);
    expect(newFactsFor(l, 'mul')).not.toContain('m:2:3');
  });

  it('at most three new facts a page, two with more support, none while more than six sit in box 0 or 1', () => {
    const l = newLearner();
    expect(newFactsCap(l)).toBe(3);
    l.moreSupport = true;
    expect(newFactsCap(l)).toBe(2);
    l.moreSupport = false;
    for (let b = 2; b <= 7; b++) l.facts[`m:2:${b}`] = { ...factOf(l, 'm:2:2'), goes: [], asked: 1, box: 1 };
    expect(newFactsCap(l)).toBe(3);
    l.facts['m:2:8'] = { ...factOf(l, 'm:2:2'), goes: [], asked: 1, box: 0 };
    expect(newFactsCap(l)).toBe(0);
  });

  it('leans easier below 75% over the last 30 first tries and harder above 92%', () => {
    const l = newLearner();
    expect(leanOf(l)).toBe('steady');
    for (let i = 0; i < 30; i++) recordFirstTry(l, i % 10 < 7);
    expect(leanOf(l)).toBe('easier');
    expect(newFactsCap(l)).toBe(2);
    for (let i = 0; i < 30; i++) recordFirstTry(l, i % 10 < 8);
    expect(leanOf(l)).toBe('steady');
    for (let i = 0; i < 30; i++) recordFirstTry(l, i !== 3);
    expect(leanOf(l)).toBe('harder');
    expect(l.recentFirst).toHaveLength(30);
  });

  it('lists the weakest facts first: lowest box, then most missed', () => {
    const l = newLearner();
    l.facts['m:6:7'] = { ...factOf(l, 'm:6:7'), goes: [], asked: 4, box: 1, misses: 3 };
    l.facts['m:7:8'] = { ...factOf(l, 'm:7:8'), goes: [], asked: 4, box: 1, misses: 1 };
    l.facts['m:2:3'] = { ...factOf(l, 'm:2:3'), goes: [], asked: 4, box: 4, misses: 0 };
    expect(weakestFacts(l, 'mul')).toEqual(['m:6:7', 'm:7:8', 'm:2:3']);
  });

  it('follows the pace of the player, within limits', () => {
    const l = newLearner();
    expect(l.pace).toBe(1);
    for (let i = 0; i < 100; i++) recordPace(l, 12000, 6000);
    expect(l.pace).toBeGreaterThan(1.9);
    expect(l.pace).toBeLessThanOrEqual(2);
    for (let i = 0; i < 200; i++) recordPace(l, 60000, 6000);
    expect(l.pace).toBeLessThanOrEqual(TUNING.pace.max);
  });

  it('follows how long pages take against their plan, within limits', () => {
    const l = newLearner();
    expect(l.overrun).toBe(TUNING.pace.overrunStart);
    recordOverrun(l, 300_000, 0);
    expect(l.overrun).toBe(TUNING.pace.overrunStart);
    for (let i = 0; i < 30; i++) recordOverrun(l, 300_000, 200_000);
    expect(l.overrun).toBeCloseTo(1.5, 3);
    for (let i = 0; i < 30; i++) recordOverrun(l, 3_000_000, 200_000);
    expect(l.overrun).toBeCloseTo(TUNING.pace.overrunMax, 3);
    for (let i = 0; i < 30; i++) recordOverrun(l, 1000, 200_000);
    expect(l.overrun).toBeCloseTo(TUNING.pace.overrunMin, 3);
  });
});

describe('secure', () => {
  it('needs four of the last five goes without a picture right, most of them quick', () => {
    const l = newLearner();
    for (let i = 0; i < 5; i++) recordFact(l, FACT, first({ picture: true }), DAY);
    expect(factIsSecure(factOf(l, FACT))).toBe(false);
    for (let i = 0; i < 3; i++) recordFact(l, FACT, first(), DAY);
    expect(factIsSecure(factOf(l, FACT))).toBe(false);
    recordFact(l, FACT, first(), DAY);
    expect(factIsSecure(factOf(l, FACT))).toBe(true);
    recordFact(l, FACT, first({ right: false }), DAY);
    expect(factIsSecure(factOf(l, FACT))).toBe(true);
    recordFact(l, FACT, first({ right: false }), DAY);
    expect(factIsSecure(factOf(l, FACT))).toBe(false);
  });

  it('slow answers are right but do not make a fact secure on their own', () => {
    const l = newLearner();
    for (let i = 0; i < 5; i++) recordFact(l, FACT, first({ ms: SLOW }), DAY);
    expect(factIsSecure(factOf(l, FACT))).toBe(false);
  });
});

describe('the learner is plain data', () => {
  it('a draft leaves the original untouched', () => {
    const l = withBox(FACT, 2);
    const before = JSON.stringify(l);
    const draft = draftLearner(l);
    recordFact(draft, FACT, first(), DAY);
    recordFact(draft, 'm:7:8', first({ right: false }), DAY);
    recordTens(draft, 'mul', true);
    recordDivision(draft, 'small', 1, true);
    recordFirstTry(draft, true);
    recordMissAgainst(draft, FACT, DAY);
    placeTable(draft, 'mul', 3, DAY);
    expect(JSON.stringify(l)).toBe(before);
    expect(JSON.parse(JSON.stringify(draft))).toEqual(draft);
  });
});
