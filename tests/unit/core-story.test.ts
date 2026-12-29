import { describe, expect, it, vi } from 'vitest';
import { CURRICULUM, PAGES, pageById } from '../../src/content/curriculum';
import { divisionPool, splitMulPool, tensPool } from '../../src/core/generate';
import { parseItem } from '../../src/core/items';
import { factOf, type Learner, newLearner, recordDivision, recordTens } from '../../src/core/learner';
import { isCutShare } from '../../src/core/pages';
import {
  bossId,
  CHAPTER_6_PAGES,
  chapter6Open,
  detourId,
  finishStoryPage,
  gateStatus,
  newStory,
  nextChapter6Page,
  openChapter6Early,
  openPages,
  passDetours,
  START_OVER_LEAVES,
  START_OVER_RESETS,
  type StoryState,
  startOver,
  storyPageIds,
  unlockChapter,
} from '../../src/core/story';

// Loops over many seeds: quick on a free machine, but they need room on a busy one.
vi.setConfig({ testTimeout: 60_000 });

/** Puts multiplication (or division) facts in a box as if they had been asked. */
function withFacts(l: Learner, ids: string[], box: number): void {
  for (const id of ids) l.facts[id] = { ...factOf(l, id), goes: [], asked: 3, box, support: 'bare' };
}

/** A learner who passes the gate after chapter `chapter`. */
function passes(chapter: number): Learner {
  const l = newLearner();
  if (chapter === 1) {
    withFacts(l, ['m:2:3', 'm:2:4', 'm:2:5', 'm:3:4'], 3);
    l.bare.mul = Array.from({ length: 20 }, (_, i) => i >= 4);
  } else if (chapter === 2) {
    withFacts(l, ['d:6:2', 'd:8:2', 'd:10:2'], 2);
    l.bare.div = Array.from({ length: 10 }, (_, i) => i >= 2);
  } else if (chapter === 3) {
    for (let i = 0; i < 20; i++) recordTens(l, 'mul', i >= 5);
  } else if (chapter === 4) {
    recordDivision(l, 'small', 1, true);
    recordDivision(l, 'small', 1, true);
  }
  return l;
}

/** Walks the story up to the boss of a chapter, with a learner that passes every gate on the way. */
function upToBoss(chapter: number): StoryState {
  let story = newStory();
  for (const id of storyPageIds()) {
    if (id === bossId(chapter)) return story;
    const c = Number(/^c(\d)/.exec(id)?.[1] ?? 0);
    story = finishStoryPage(story, passes(c), id).story;
  }
  return story;
}

describe('the curriculum', () => {
  it('has the 26 pages of the story under stable ids', () => {
    const ids = storyPageIds();
    expect(ids).toHaveLength(26);
    expect(ids[0]).toBe('p0');
    expect(ids.slice(1, 6)).toEqual(['c1p1', 'c1p2', 'c1p3', 'c1p4', 'c1boss']);
    expect(ids.at(-1)).toBe('c5boss');
    for (const id of ids) expect(CURRICULUM[id], id).toBeDefined();
  });

  it('has one detour page per gate and the four pages of chapter 6', () => {
    for (const chapter of [1, 2, 3, 4]) expect(pageById(detourId(chapter)).kind).toBe('detour');
    expect(CURRICULUM.c5detour).toBeUndefined();
    expect(CHAPTER_6_PAGES).toEqual(['c6p1', 'c6p2', 'c6p3', 'c6p4']);
    for (const id of CHAPTER_6_PAGES) expect(pageById(id).chapter).toBe(6);
    expect(PAGES).toHaveLength(26 + 4 + 4);
    expect(new Set(PAGES.map((p) => p.id)).size).toBe(PAGES.length);
    expect(() => pageById('c9p9')).toThrow();
  });

  it('every example sum and every scripted division is a valid item of the right pool', () => {
    for (const page of PAGES) {
      for (const id of page.examples) expect(() => parseItem(id), `${page.id} ${id}`).not.toThrow();
      const divisions = [
        ...page.divisions,
        ...(page.script ?? []).flatMap((slot) => (slot.r === 'division' ? [slot] : [])),
      ];
      for (const d of divisions)
        if (d.item) expect(divisionPool(d.kind), `${page.id} ${d.item}`).toContain(d.item);
      for (const strand of page.own) {
        if (strand.type === 'tens')
          for (const id of strand.examples)
            expect(tensPool(strand.op, strand.zeros), `${page.id} ${id}`).toContain(id);
        if (strand.type === 'splitMul')
          for (const id of strand.examples)
            expect(splitMulPool(strand.range), `${page.id} ${id}`).toContain(id);
      }
    }
  });

  it('carries the example sums of the plan', () => {
    expect(pageById('p0').examples).toEqual(['m:2:3']);
    expect(pageById('c3p1').examples).toEqual(['tm:4:30', 'tm:3:700']);
    expect(pageById('c3p2').examples).toEqual(['td:120:4', 'td:800:4', 'td:4500:9']);
    expect(pageById('c3p3').examples).toEqual(['sm:6:14', 'sm:4:67']);
    expect(pageById('c4p1').divisions.map((d) => d.item)).toEqual(['sp:52:4', 'sp:65:5', 'sp:72:6']);
    expect(pageById('c4p2').examples).toEqual(['sp:104:8', 'sp:168:7']);
    expect(pageById('c5p1').examples).toEqual(['sp:156:4', 'sp:252:6']);
    expect(pageById('c5p2').examples).toEqual(['sp:276:6', 'sp:584:8']);
    expect(pageById('c5p3').examples).toEqual(['sp:536:4']);
    expect(pageById('c5boss').examples).toEqual(['sp:936:4']);
    expect(pageById('c6p1').examples).toEqual(['rd:26:4']);
    expect(pageById('c6p4').examples).toEqual(['rd:826:9']);
  });

  it('raises the ceiling page by page: support in chapters 1 and 2, method levels in 4 and 5', () => {
    expect(['c1p1', 'c1p2', 'c1p3', 'c1p4'].map((id) => pageById(id).ceiling.support)).toEqual([
      'see',
      'see',
      'half',
      'bare',
    ]);
    expect(['c2p1', 'c2p2', 'c2p3', 'c2p4'].map((id) => pageById(id).ceiling.support)).toEqual([
      'see',
      'half',
      'half',
      'bare',
    ]);
    expect(['c4p1', 'c4p2', 'c4p3', 'c4p4'].map((id) => pageById(id).ceiling.small)).toEqual([1, 2, 3, 4]);
    expect(['c5p1', 'c5p2', 'c5p3', 'c5p4'].map((id) => pageById(id).ceiling.big)).toEqual([1, 2, 3, 4]);
    expect(pageById('c5p4').ceiling.small).toBe(5);
    // A boss uses the player's own level.
    for (const chapter of [1, 2, 3, 4, 5])
      expect(pageById(bossId(chapter)).ceiling).toEqual({ support: 'bare', small: 5, big: 5 });
  });

  it('plans three divisions a page in chapter 4 and two or three in chapter 5; bosses have no time stop', () => {
    for (const id of ['c4p1', 'c4p2', 'c4p3', 'c4p4']) {
      expect(pageById(id).divisions).toHaveLength(3);
      expect(pageById(id).lastDivisionOptional).toBe(false);
      expect(isCutShare(pageById(id))).toBe(true);
    }
    for (const id of ['c5p1', 'c5p2', 'c5p3', 'c5p4']) {
      expect(pageById(id).divisions).toHaveLength(3);
      expect(pageById(id).lastDivisionOptional).toBe(true);
    }
    for (const chapter of [1, 2, 3, 4, 5]) expect(pageById(bossId(chapter)).timeStop).toBe(false);
    expect(pageById('c4boss').script).toHaveLength(4);
    expect(pageById('c1boss').script).toHaveLength(10);
    expect(isCutShare(pageById('c1p1'))).toBe(false);
  });

  it('probes multiplication on the first two pages of chapter 1 and division on the first two of chapter 2', () => {
    expect(pageById('c1p1').probes).toEqual({ op: 'mul', untilTable: 4 });
    expect(pageById('c1p2').probes).toEqual({ op: 'mul', untilTable: 8 });
    expect(pageById('c2p1').probes).toEqual({ op: 'div', untilTable: 4 });
    expect(pageById('c2p2').probes).toEqual({ op: 'div', untilTable: 8 });
    expect(PAGES.filter((p) => p.probes)).toHaveLength(4);
  });
});

describe('story progress', () => {
  it('starts at the prologue and walks the 26 pages in order', () => {
    let story = newStory();
    expect(story.next).toBe('p0');
    const played: string[] = [];
    for (let guard = 0; story.next && guard < 40; guard++) {
      const id = story.next;
      played.push(id);
      const chapter = Number(/^c(\d)/.exec(id)?.[1] ?? 0);
      story = finishStoryPage(story, passes(chapter), id).story;
    }
    expect(played).toEqual(storyPageIds());
    expect(story).toMatchObject({ next: null, ended: true, detours: {} });
    expect(story.done).toEqual(storyPageIds());
  });

  it('finishing a page that is not the next one (a replay) changes nothing', () => {
    const story = upToBoss(2);
    const result = finishStoryPage(story, newLearner(), 'c1p2');
    expect(result.story).toBe(story);
    expect(result.events).toEqual([]);
  });

  it('opens the next chapter when the gate is met', () => {
    const result = finishStoryPage(upToBoss(1), passes(1), 'c1boss');
    expect(result.story.next).toBe('c2p1');
    expect(result.events.map((e) => e.type)).toEqual(['gate', 'chapterOpened']);
    expect(result.events[1]).toEqual({ type: 'chapterOpened', chapter: 2, moreSupport: false });
    expect(result.learner.moreSupport).toBe(false);
  });

  it('finishing a boss always moves the story on; an unmet gate puts one detour first', () => {
    const weak = newLearner();
    let result = finishStoryPage(upToBoss(1), weak, 'c1boss');
    expect(result.story.next).toBe('c1detour');
    expect(result.events).toEqual([
      { type: 'gate', status: expect.objectContaining({ chapter: 1, met: false }) },
      { type: 'detour', chapter: 1, count: 1 },
    ]);
    // whatever became of its sums, a detour leads to the next place
    result = finishStoryPage(result.story, weak, 'c1detour');
    expect(result.story.next).toBe('c2p1');
    expect(result.story.detours).toEqual({ 1: 1 });
    expect(result.story.moreSupport).toEqual([2]);
    expect(result.events.at(-1)).toEqual({ type: 'chapterOpened', chapter: 2, moreSupport: true });
    expect(result.learner.moreSupport).toBe(true);
  });

  it('a game that waits at a detour it has played already goes on to the next place', () => {
    const at = (n: number) => ({
      ...finishStoryPage(upToBoss(2), newLearner(), 'c2boss').story,
      detours: { 2: n },
    });
    for (const n of [1, 2]) {
      const passed = passDetours(at(n), newLearner());
      expect(passed?.story).toMatchObject({ next: 'c3p1', detours: { 2: n }, moreSupport: [3] });
      expect(passed?.learner.moreSupport).toBe(true);
    }
    // the first one is still to be played, and nothing else is touched
    expect(passDetours(at(0), newLearner())).toBeNull();
    expect(passDetours(upToBoss(2), newLearner())).toBeNull();
    expect(passDetours(newStory(), newLearner())).toBeNull();
    expect(passDetours({ ...newStory(), next: null, ended: true }, newLearner())).toBeNull();
  });

  it('checks the gate again after the detour', () => {
    const first = finishStoryPage(upToBoss(3), newLearner(), 'c3boss');
    expect(first.story.next).toBe('c3detour');
    const second = finishStoryPage(first.story, passes(3), 'c3detour');
    expect(second.story.next).toBe('c4p1');
    expect(second.story.detours).toEqual({ 3: 1 });
    expect(second.learner.moreSupport).toBe(false);
  });

  it('more support lasts for the chapter that follows an unmet gate', () => {
    let result = finishStoryPage(upToBoss(1), newLearner(), 'c1boss');
    result = finishStoryPage(result.story, newLearner(), 'c1detour');
    let story = result.story;
    let learner = result.learner;
    for (const id of ['c2p1', 'c2p2', 'c2p3', 'c2p4'])
      ({ story, learner } = finishStoryPage(story, learner, id));
    expect(learner.moreSupport).toBe(true);
    const strong = { ...passes(2), moreSupport: true };
    const after = finishStoryPage(story, strong, 'c2boss');
    expect(after.story.next).toBe('c3p1');
    expect(after.learner.moreSupport).toBe(false);
  });

  it('there is no gate after the Evil Eraser: the story ends', () => {
    const result = finishStoryPage(upToBoss(5), newLearner(), 'c5boss');
    expect(result.story).toMatchObject({ next: null, ended: true });
    expect(result.events).toEqual([{ type: 'storyEnded' }]);
  });
});

describe('chapter gates', () => {
  it('chapter 1: 70% of the multiplication facts asked so far in box 2 or higher', () => {
    const l = newLearner();
    withFacts(l, ['m:2:2', 'm:2:3', 'm:2:4', 'm:2:5', 'm:2:6', 'm:2:7', 'm:2:8'], 2);
    withFacts(l, ['m:2:9', 'm:3:3', 'm:3:4'], 1);
    l.bare.mul = Array.from({ length: 20 }, () => true);
    expect(gateStatus(l, 1)).toMatchObject({ met: true, asked: 10, strong: 7 });
    withFacts(l, ['m:2:8'], 1);
    expect(gateStatus(l, 1)).toMatchObject({ met: false, asked: 10, strong: 6 });
  });

  it('chapter 1: of the last 20 first tries without a picture, at least 80% right', () => {
    const l = newLearner();
    withFacts(l, ['m:2:2'], 3);
    l.bare.mul = Array.from({ length: 20 }, (_, i) => i >= 4);
    expect(gateStatus(l, 1)).toMatchObject({ met: true, bareTries: 20, bareRight: 16 });
    l.bare.mul = Array.from({ length: 20 }, (_, i) => i >= 5);
    expect(gateStatus(l, 1).met).toBe(false);
  });

  it('chapter 1: with fewer than ten such tries the gate is not met', () => {
    const l = newLearner();
    withFacts(l, ['m:2:2'], 3);
    l.bare.mul = Array.from({ length: 9 }, () => true);
    expect(gateStatus(l, 1).met).toBe(false);
    l.bare.mul.push(true);
    expect(gateStatus(l, 1).met).toBe(true);
  });

  it('chapter 2: the same for division facts', () => {
    const l = passes(1);
    expect(gateStatus(l, 2).met).toBe(false);
    expect(gateStatus(passes(2), 2).met).toBe(true);
  });

  it('chapter 3: at least 15 of the last 20 tens and hundreds sums right on the first try', () => {
    const l = newLearner();
    for (let i = 0; i < 20; i++) recordTens(l, i % 2 === 0 ? 'mul' : 'div', i >= 6);
    expect(gateStatus(l, 3)).toMatchObject({ met: false, tensRight: 14 });
    recordTens(l, 'div', true);
    expect(gateStatus(l, 3)).toMatchObject({ met: true, tensRight: 15 });
    const few = newLearner();
    for (let i = 0; i < 14; i++) recordTens(few, 'mul', true);
    expect(gateStatus(few, 3).met).toBe(false);
  });

  it('chapter 4: small splits at method level 2 or higher', () => {
    expect(gateStatus(newLearner(), 4)).toMatchObject({ met: false, smallLevel: 1 });
    expect(gateStatus(passes(4), 4)).toMatchObject({ met: true, smallLevel: 2 });
  });
});

describe('chapter 6 and the parent switches', () => {
  it('chapter 6 opens after the ending, or earlier by a parent switch', () => {
    const story = upToBoss(3);
    expect(chapter6Open(story)).toBe(false);
    expect(nextChapter6Page(story)).toBeNull();
    const early = openChapter6Early(story);
    expect(chapter6Open(early)).toBe(true);
    expect(nextChapter6Page(early)).toBe('c6p1');
    expect(early.next).toBe(story.next);
    const ended = finishStoryPage(upToBoss(5), newLearner(), 'c5boss').story;
    expect(nextChapter6Page(ended)).toBe('c6p1');
  });

  it('walks the four pages of chapter 6 without touching the story', () => {
    let story = openChapter6Early(upToBoss(3));
    const next = story.next;
    const events: string[] = [];
    for (const id of CHAPTER_6_PAGES) {
      expect(nextChapter6Page(story)).toBe(id);
      const result = finishStoryPage(story, newLearner(), id);
      story = result.story;
      events.push(...result.events.map((e) => e.type));
    }
    expect(events).toEqual(['chapter6Finished']);
    expect(nextChapter6Page(story)).toBeNull();
    expect(story.next).toBe(next);
    expect(finishStoryPage(story, newLearner(), 'c6p2').story).toBe(story);
  });

  it('lists the pages that can be opened: everything finished, and the next one', () => {
    const story = upToBoss(1);
    expect(openPages(story)).toEqual(['p0', 'c1p1', 'c1p2', 'c1p3', 'c1p4', 'c1boss']);
    expect(openPages(openChapter6Early(story))).toContain('c6p1');
    expect(openPages(newStory())).toEqual(['p0']);
  });

  it('chapter unlock puts the story at the start of a chapter and leaves the maths alone', () => {
    const story = upToBoss(1);
    const learner = passes(1);
    const result = unlockChapter(story, learner, 4);
    expect(result.story.next).toBe('c4p1');
    expect(result.story.done).toEqual(story.done);
    expect(result.learner.facts).toEqual(learner.facts);
    expect(result.events).toEqual([{ type: 'chapterOpened', chapter: 4, moreSupport: false }]);
    // Going back to redo something works the same way, also after the ending. A story that has ended stays
    // ended, so the back pages the ending opened do not shut again; the last boss ends it once more.
    const ended = finishStoryPage(upToBoss(5), newLearner(), 'c5boss').story;
    const redo = unlockChapter(ended, learner, 2);
    expect(redo.story).toMatchObject({ next: 'c2p1', ended: true });
    expect(chapter6Open(redo.story)).toBe(true);
    const again = finishStoryPage({ ...redo.story, next: 'c5boss' }, newLearner(), 'c5boss').story;
    expect(again).toMatchObject({ next: null, ended: true });
    expect(unlockChapter(story, learner, 6).story).toBe(story);
    expect(unlockChapter(story, learner, 0).story).toBe(story);
  });

  it('start over keeps nothing of story and maths progress, and says exactly what it resets', () => {
    const fresh = startOver();
    expect(fresh.story).toEqual(newStory());
    expect(fresh.learner).toEqual(newLearner());
    expect(fresh.resets).toBe(START_OVER_RESETS);
    expect(fresh.resets).toEqual(
      expect.arrayContaining([
        'storyProgress',
        'strengthBoxes',
        'methodLevels',
        'placement',
        'tablesTickedByParent',
        'focusTables',
      ]),
    );
    expect(fresh.leaves).toBe(START_OVER_LEAVES);
    expect(fresh.leaves).toEqual(['drawings', 'settings', 'answerLog']);
  });
});
