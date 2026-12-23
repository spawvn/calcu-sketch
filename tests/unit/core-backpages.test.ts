import { describe, expect, it, vi } from 'vitest';
import {
  answerHomework,
  answerTower,
  chapterReached,
  dailyDone,
  dailyPage,
  dailySeed,
  type Homework,
  type HomeworkSlip,
  hintInTower,
  homeworkFixed,
  homeworkKinds,
  makeHomework,
  miniPage,
  pickHomeworkLine,
  startTower,
  type TowerResult,
  towerPage,
  towerView,
  workshopPage,
} from '../../src/core/backpages';
import { towerKind } from '../../src/core/builder';
import { tidyRoute } from '../../src/core/cut';
import { divisionPool } from '../../src/core/generate';
import { factOf, type Learner, markTablesKnown, newLearner, recordDivision } from '../../src/core/learner';
import { createRng } from '../../src/core/rng';
import { finishStoryPage, newStory, type StoryState, storyPageIds } from '../../src/core/story';
import { TUNING } from '../../src/core/tuning';
import { answersIn, CLOCK, eventsOf, finish, open, problemsOf, right, type, view, wrong } from '../sim/drive';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

function knowsTables(): Learner {
  const mul = markTablesKnown(newLearner(), 'mul', [2, 3, 4, 5, 6, 7, 8, 9], CLOCK.day - 30);
  return markTablesKnown(mul, 'div', [2, 3, 4, 5, 6, 7, 8, 9], CLOCK.day - 30);
}

/** The story with everything up to (not including) a page marked as finished. */
function storyAt(next: string): StoryState {
  const ids = storyPageIds();
  return { ...newStory(), next, done: ids.slice(0, ids.indexOf(next)) };
}

describe('the daily page', () => {
  it('is built first from what is due for review', () => {
    const l = knowsTables();
    const due = ['m:6:7', 'm:7:8', 'd:42:6', 'd:56:8', 'm:3:9'];
    for (const id of Object.keys(l.facts)) {
      const f = l.facts[id];
      if (f) l.facts[id] = { ...f, dueDay: due.includes(id) ? CLOCK.day : CLOCK.day + 20 };
    }
    const ended = finishStoryPage(storyAt('c5boss'), l, 'c5boss').story;
    const d = finish(open(dailyPage(ended), l, dailySeed(CLOCK.day)));
    const reviews = problemsOf(d)
      .filter((p) => p.role === 'review')
      .map((p) => p.problem);
    expect(reviews.sort()).toEqual(due.slice().sort());
    expect(d.session.end).toBe('painted');
    expect(d.learner.pageNo).toBe(1);
    expect(dailyDone(d.log, CLOCK.day)).toBe(true);
    expect(dailyDone(d.log, CLOCK.day + 1)).toBe(false);
  });

  it('mixes in every kind of sum the story has brought so far, and nothing from later chapters', () => {
    expect(chapterReached(newStory())).toBe(0);
    expect(chapterReached(storyAt('c3p2'))).toBe(3);
    expect(dailyPage(storyAt('c1p3')).own.map((s) => s.type)).toEqual(['mul']);
    expect(dailyPage(storyAt('c2p1')).own.map((s) => s.type)).toEqual(['mul', 'div']);
    expect(dailyPage(storyAt('c1p3')).reviews).toEqual(['mul']);
    const all = dailyPage({ ...newStory(), next: null, ended: true });
    expect(all.own.map((s) => s.type)).toEqual([
      'mul',
      'div',
      'tens',
      'tens',
      'tens',
      'tens',
      'splitMul',
      'division',
      'division',
    ]);
    expect(all).toMatchObject({ id: 'daily', kind: 'daily', counts: true, timeStop: true, newFacts: true });

    // One page has room for only some of the kinds; over a week every kind comes up.
    const kinds = new Set<string>();
    const sizes = new Set<boolean>();
    for (let day = 0; day < 7; day++) {
      const d = finish(open(all, knowsTables(), dailySeed(CLOCK.day + day)));
      const problems = problemsOf(d).map((p) => p.problem);
      for (const id of problems) kinds.add(id.split(':')[0] ?? '');
      const divisions = problems.filter((id) => id.startsWith('sp:'));
      expect(divisions.length).toBeLessThanOrEqual(2);
      for (const id of divisions) sizes.add(divisionPool('big').includes(id));
      expect(d.session.end).toBe('painted');
    }
    expect([...kinds].sort()).toEqual(['d', 'm', 'sm', 'sp', 'td', 'tm']);
    expect(sizes.size).toBe(2);
  });

  it('is the same page all day and another one tomorrow', () => {
    const page = dailyPage({ ...newStory(), next: null, ended: true });
    const play = (day: number): string =>
      problemsOf(finish(open(page, knowsTables(), dailySeed(day))))
        .map((p) => p.problem)
        .join(' ');
    expect(play(CLOCK.day)).toBe(play(CLOCK.day));
    expect(play(CLOCK.day)).not.toBe(play(CLOCK.day + 1));
  });

  it('carries on with facts that are still unlearned', () => {
    const d = finish(open(dailyPage(storyAt('c2p1')), newLearner(), 3), (v) => ({
      typed: v.expected,
      ms: 6000,
    }));
    expect(problemsOf(d).filter((p) => p.role === 'new').length).toBeGreaterThan(0);
  });
});

describe('bring to life', () => {
  it('costs three sums, from what is due for review', () => {
    const l = knowsTables();
    for (const id of ['m:6:7', 'm:7:8', 'd:42:6', 'm:8:9']) {
      const f = l.facts[id];
      if (f) l.facts[id] = { ...f, dueDay: CLOCK.day };
    }
    const d = finish(open(miniPage(), l, 1));
    expect(d.session.actions).toBe(TUNING.backPages.bringToLifeSums);
    expect(problemsOf(d).map((p) => p.role)).toEqual(['review', 'review', 'review']);
    expect(d.session.end).toBe('painted');
  });

  it('uses three sums the player already knows when nothing is due, and does not count as a page', () => {
    const l = knowsTables();
    for (const id of Object.keys(l.facts)) {
      const f = l.facts[id];
      if (f) l.facts[id] = { ...f, dueDay: CLOCK.day + 20 };
    }
    const d = finish(open(miniPage(), l, 2));
    expect(problemsOf(d).map((p) => p.role)).toEqual(['easy', 'easy', 'easy']);
    expect(d.learner.pageNo).toBe(0);
    const fresh = finish(open(miniPage(), newLearner(), 2));
    expect(fresh.session.actions).toBe(3);
  });

  it('a missed sum fills half a dab, so one more follows: never more than six', () => {
    const d = open(miniPage(), knowsTables(), 3);
    wrong(d);
    finish(d);
    expect(d.session.actions).toBe(4);
    const all = finish(open(miniPage(), knowsTables(), 3), (v) => ({
      typed: v.firstTry ? v.expected + 1 : v.expected,
    }));
    expect(all.session.actions).toBeLessThanOrEqual(6);
  });
});

describe('the Monster Workshop', () => {
  it('is one monster of the size picked, at the own level, and the page ends with it', () => {
    const l = knowsTables();
    l.method.big.level = 3;
    for (const [size, pool] of [
      ['small', 'small'],
      ['big', 'big'],
      ['giant', 'three'],
    ] as const) {
      const d = open(workshopPage(size), l, 4);
      const v = view(d);
      expect(divisionPool(pool)).toContain(v.problem);
      expect(v.division?.level).toBe(size === 'small' ? 1 : 3);
      wrong(d);
      finish(d);
      expect(d.session.divisions).toBe(1);
      expect(problemsOf(d)).toHaveLength(1);
      expect(d.session.end).toBe('painted');
      expect(d.learner.pageNo).toBe(0);
    }
    expect(
      tidyRoute(Number(view(open(workshopPage('giant'), l, 4)).problem.split(':')[1]), 4).length,
    ).toBeGreaterThan(0);
  });

  it('counts towards the method level like any other division', () => {
    let learner = knowsTables();
    for (let i = 0; i < 2; i++) learner = finish(open(workshopPage('small'), learner, i)).learner;
    expect(learner.method.small).toMatchObject({ level: 2, played: 2 });
  });
});

describe('the Ink Tower', () => {
  const climb = (t: TowerResult, typed: number, ms = 4000): TowerResult =>
    answerTower(t.tower, t.learner, typed, ms, CLOCK);
  const up = (t: TowerResult): TowerResult => climb(t, towerView(t.tower)?.expected ?? 0);

  it('is a page with no dabs to fill, no pictures and no time stop', () => {
    expect(towerPage()).toMatchObject({ id: 'tower', kind: 'tower', counts: false, timeStop: false });
    const t = startTower(knowsTables(), CLOCK, 1);
    expect(towerView(t.tower)).toMatchObject({
      floor: 1,
      drops: 3,
      support: 'bare',
      picture: 'none',
      kind: 'fact',
    });
    expect(t.learner.pageNo).toBe(0);
  });

  it('each floor is a little harder: facts, then tens and hundreds, split sums, small, big and giant monsters', () => {
    const per = TUNING.backPages.towerFloorsPerKind;
    const rng = createRng(1);
    const kinds = Array.from({ length: 13 * per }, (_, i) => towerKind(i + 1, rng));
    expect([...new Set(kinds)]).toEqual([
      'mulEasy',
      'mulHard',
      'divEasy',
      'divHard',
      'tensMul',
      'tensDiv',
      'hundredsMul',
      'hundredsDiv',
      'splitTeens',
      'splitAny',
      'small',
      'big',
      'three',
    ]);
    for (let floor = 13 * per + 1; floor < 13 * per + 40; floor++)
      expect(['splitAny', 'small', 'big', 'three']).toContain(towerKind(floor, rng));
  });

  it('climbs without end while the answers are right', () => {
    let t = startTower(knowsTables(), CLOCK, 7);
    const seen = new Set<string>();
    for (let n = 0; n < 400 && t.tower.height < 60; n++) {
      const v = towerView(t.tower);
      if (!v) throw new Error('the tower ended');
      seen.add(v.problem.split(':')[0] ?? '');
      t = up(t);
    }
    expect(t.tower).toMatchObject({ height: 60, ended: false, drops: 3 });
    expect(towerView(t.tower)?.floor).toBe(61);
    expect([...seen].sort()).toEqual(['d', 'm', 'sm', 'sp', 'td', 'tm']);
  });

  it('three spare drops absorb mistakes; the fourth mistake ends the climb at the height reached', () => {
    let t = startTower(knowsTables(), CLOCK, 2);
    t = up(t);
    t = up(t);
    for (let left = 2; left >= 0; left--) {
      t = climb(t, 0);
      expect(t.events.at(-1)).toEqual({ type: 'dropSpent', left });
      expect(t.tower.ended).toBe(false);
      // The floor is tried again; Stip's help works as on any page.
      const v = towerView(t.tower);
      if (v?.shown) t = climb(t, 0);
      while (towerView(t.tower)?.step === 'small') t = up(t);
    }
    const height = t.tower.height;
    t = up(t);
    expect(t.tower.height).toBe(height + 1);
    t = climb(t, 0);
    expect(t.tower).toMatchObject({ ended: true, drops: 0, height: height + 1 });
    expect(t.events.at(-1)).toEqual({ type: 'towerEnded', height: height + 1 });
    expect(t.events).toContainEqual({ type: 'pageFinished', end: 'fell', cutShort: true });
    expect(t.events.filter((e) => e.type === 'log').at(-1)).toMatchObject({
      entry: { kind: 'page', page: 'tower', end: 'fell' },
    });
    expect(towerView(t.tower)).toBeNull();
    expect(climb(t, 1).events).toEqual([]);
  });

  it('an answer Stip has to show costs a drop, and the climb never runs dry', () => {
    let t = startTower(knowsTables(), CLOCK, 2);
    const ask = (): void => {
      t = hintInTower(t.tower, t.learner, CLOCK);
    };
    // Three taps on Stip: a hint, small steps (or a second hint), the answer. Only the answer costs.
    for (let floor = 1; floor <= 3; floor++) {
      const before = t.tower.height;
      let taps = 0;
      while (!towerView(t.tower)?.shown && taps < 6) {
        expect(t.tower.drops).toBe(4 - floor);
        ask();
        taps++;
      }
      expect(towerView(t.tower)?.shown).toBe(true);
      expect(t.tower.drops).toBe(3 - floor);
      expect(t.events).toContainEqual({ type: 'dropSpent', left: 3 - floor });
      t = up(t);
      expect(t.tower).toMatchObject({ height: before + 1, ended: false });
    }
    // Three shown answers ease an ordinary page off to its end. The tower goes on: there is a sum to answer
    // on every floor after them, for as long as the answers are right.
    expect(t.events.map((e) => e.type)).not.toContain('easeOff');
    for (let n = 0; n < 12; n++) {
      expect(towerView(t.tower)).not.toBeNull();
      expect(t.tower.session.finished).toBe(false);
      t = up(t);
    }
    expect(t.tower).toMatchObject({ height: 15, ended: false, drops: 0 });
    // With no drop left, the next answer Stip shows ends the climb like a wrong number does.
    for (let taps = 0; taps < 6 && !t.tower.ended; taps++) ask();
    expect(t.tower).toMatchObject({ ended: true, height: 15 });
    expect(t.events.at(-1)).toEqual({ type: 'towerEnded', height: 15 });
    expect(towerView(t.tower)).toBeNull();
  });

  it('a guess costs no drop, and neither does asking Stip', () => {
    let t = startTower(knowsTables(), CLOCK, 2);
    t = climb(t, 0, 500);
    expect(t.tower.drops).toBe(3);
    expect(t.events.map((e) => e.type)).toContain('guess');
    t = hintInTower(t.tower, t.learner, CLOCK);
    expect(t.tower.drops).toBe(3);
    expect(t.events.map((e) => e.type)).toContain('hint');
  });

  it('answers in the tower count for the facts like anywhere else', () => {
    let t = startTower(knowsTables(), CLOCK, 2);
    const item = towerView(t.tower)?.item ?? '';
    t = up(t);
    expect(factOf(t.learner, item)).toMatchObject({ box: 4, asked: 1 });
    const entry = t.events.flatMap((e) => (e.type === 'log' ? [e.entry] : []))[0];
    expect(entry).toMatchObject({ kind: 'answer', page: 'tower', item });
  });

  it('carries on after a round trip through JSON', () => {
    let a = startTower(knowsTables(), CLOCK, 5);
    let b = startTower(knowsTables(), CLOCK, 5);
    for (let n = 0; n < 40; n++) {
      const typed = n % 9 === 4 ? 0 : (towerView(a.tower)?.expected ?? 0);
      a = climb(a, typed);
      b = climb(
        { ...b, tower: JSON.parse(JSON.stringify(b.tower)), learner: JSON.parse(JSON.stringify(b.learner)) },
        typed,
      );
      expect(b.tower).toEqual(a.tower);
    }
  });
});

describe("Stip's homework", () => {
  /** Checks one line of the homework as arithmetic. */
  function holds(h: Homework, index: number): boolean {
    const line = h.lines[index];
    if (!line) return false;
    const n = line.tokens.map(Number);
    if (line.kind === 'split') return n[0] === (n[2] ?? 0) + (n[4] ?? 0);
    if (line.kind === 'share') return (n[0] ?? 0) / (n[2] ?? 1) === n[4];
    const total = line.written;
    const shares = line.tokens
      .slice(0, -2)
      .filter((_, i) => i % 2 === 0)
      .map(Number);
    return shares.reduce((a, b) => a + b, 0) === total;
  }

  it('is a fully worked division with exactly one wrong line, whatever the seed', () => {
    const slips: Record<HomeworkSlip, number> = { left: 0, share: 0, total: 0 };
    for (const kind of ['small', 'big', 'three'] as const) {
      for (let seed = 0; seed < 300; seed++) {
        const h = makeHomework(seed, kind);
        slips[h.slip]++;
        expect(divisionPool(kind), h.item).toContain(h.item);
        const wrongLines = h.lines.map((_, i) => i).filter((i) => !holds(h, i));
        expect(wrongLines, `${h.item} seed ${seed}`).toEqual([h.wrongLine]);
        const line = h.lines[h.wrongLine];
        expect(line?.written).not.toBe(h.right);
        expect(line?.tokens[line.at]).toBe(String(line?.written));
        // With the right number in place the line holds.
        const fixed: Homework = {
          ...h,
          lines: h.lines.map((x, i) =>
            i === h.wrongLine
              ? {
                  ...x,
                  written: h.right,
                  tokens: x.tokens.map((t, at) => (at === x.at ? String(h.right) : t)),
                }
              : x,
          ),
        };
        expect(holds(fixed, h.wrongLine), `${h.item} seed ${seed}`).toBe(true);
        expect(h.lines[0]?.tokens[0]).toBe(String(h.whole));
        expect(h.lines.at(-1)?.kind).toBe('total');
        for (const x of h.lines) expect(x.written).toBeGreaterThan(0);
      }
    }
    for (const slip of ['left', 'share', 'total'] as const) expect(slips[slip]).toBeGreaterThan(100);
  });

  it('can be written out right: the same sheet down to the slip, the true working from there', () => {
    let longest = 0;
    for (const kind of ['small', 'big', 'three'] as const) {
      for (let seed = 0; seed < 300; seed++) {
        const h = makeHomework(seed, kind);
        const fixed = homeworkFixed(h);
        longest = Math.max(longest, fixed.length, h.lines.length);
        const right: Homework = { ...h, lines: fixed };
        for (let i = 0; i < fixed.length; i++) expect(holds(right, i), `${h.item} line ${i}`).toBe(true);
        // nothing above the slip changes
        expect(fixed.slice(0, h.wrongLine)).toEqual(h.lines.slice(0, h.wrongLine));
        // the slip's own line is Stip's line with the right number in it
        const was = h.lines[h.wrongLine];
        const now = fixed[h.wrongLine];
        expect(now?.written, `${h.item} seed ${seed}`).toBe(h.right);
        expect(now?.kind).toBe(was?.kind);
        expect(now?.at).toBe(was?.at);
        expect(now?.tokens.filter((_, j) => j !== now.at)).toEqual(
          was?.tokens.filter((_, j) => j !== was.at),
        );
        expect(fixed.at(-1)?.written).toBe(h.whole / h.divisor);
        // Stip never writes more lines than the true working has
        expect(h.lines.length).toBeLessThanOrEqual(fixed.length);
      }
    }
    // a sheet is never longer than the page has room for
    expect(longest).toBeLessThanOrEqual(8);
  });

  it('writes 156 : 4 the school way when nothing is wrong above the slip', () => {
    for (let seed = 0; seed < 2000; seed++) {
      const h = makeHomework(seed, 'big', 'total');
      if (h.item !== 'sp:156:4') continue;
      expect(h.lines.map((x) => x.tokens.join(' ')).slice(0, 3)).toEqual([
        '156 = 120 + 36',
        '120 : 4 = 30',
        '36 : 4 = 9',
      ]);
      expect(h.lines[3]?.tokens.slice(0, 4)).toEqual(['30', '+', '9', '=']);
      expect(h.right).toBe(39);
      expect(h.wrongLine).toBe(3);
      return;
    }
    throw new Error('156 : 4 never came up');
  });

  it('the player finds the line and types the right number', () => {
    const h = makeHomework(11, 'small');
    const found = pickHomeworkLine(h, h.wrongLine);
    expect(found.events).toEqual([{ type: 'found', line: h.wrongLine }]);
    const solved = answerHomework(found.homework, h.right);
    expect(solved.events).toEqual([{ type: 'solved', line: h.wrongLine, right: h.right, firstTry: true }]);
    expect(solved.homework.solved).toBe(true);
    expect(answerHomework(solved.homework, 1).events).toEqual([]);
    expect(answerHomework(h, h.right).events).toEqual([]);
  });

  it('a wrong line costs nothing; after two of them Stip points at his mistake himself', () => {
    const h = makeHomework(12, 'small');
    const other = h.lines.map((_, i) => i).filter((i) => i !== h.wrongLine);
    const first = pickHomeworkLine(h, other[0] ?? 0);
    expect(first.events).toEqual([{ type: 'notThisLine', line: other[0] }]);
    expect(first.homework.picked).toBeNull();
    const second = pickHomeworkLine(first.homework, other[1] ?? 0);
    expect(second.events).toEqual([
      { type: 'notThisLine', line: other[1] },
      { type: 'pointed', line: h.wrongLine },
    ]);
    expect(second.homework).toMatchObject({ picked: h.wrongLine, pointed: true });
    const solved = answerHomework(second.homework, h.right);
    expect(solved.events[0]).toMatchObject({ type: 'solved', firstTry: false });
  });

  it('after two wrong numbers the right one is shown and the next confirm finishes it', () => {
    let h = pickHomeworkLine(makeHomework(13, 'big'), makeHomework(13, 'big').wrongLine).homework;
    const typed = h.right + 5;
    let result = answerHomework(h, typed);
    expect(result.events).toEqual([{ type: 'wrongNumber', line: h.wrongLine, typed }]);
    result = answerHomework(result.homework, typed);
    expect(result.events.at(-1)).toEqual({ type: 'shown', line: h.wrongLine, right: h.right });
    h = result.homework;
    expect(h).toMatchObject({ shown: true, solved: false });
    expect(answerHomework(h, 0).homework.solved).toBe(true);
  });

  it('is the same homework from the same seed, and offers big monsters once the player has met them', () => {
    expect(makeHomework('a', 'three')).toEqual(makeHomework('a', 'three'));
    expect(JSON.parse(JSON.stringify(makeHomework(5)))).toEqual(makeHomework(5));
    expect(homeworkKinds(newLearner())).toEqual(['small']);
    const l = newLearner();
    recordDivision(l, 'big', 1, true);
    expect(homeworkKinds(l)).toEqual(['small', 'big', 'three']);
  });
});

describe('back pages feed the log', () => {
  it('every answer on a back page is logged under its page id', () => {
    const d = finish(open(miniPage(), knowsTables(), 1));
    expect(answersIn(d.log).every((e) => e.page === 'mini')).toBe(true);
    expect(d.log.at(-1)).toMatchObject({ kind: 'page', page: 'mini' });
    const w = open(workshopPage('small'), knowsTables(), 1);
    right(w);
    type(w, 0);
    expect(answersIn(w.log).every((e) => e.page === 'workshop-small')).toBe(true);
    expect(eventsOf(w.all, 'next')).toHaveLength(1);
  });
});
