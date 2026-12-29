/**
 * Story progress (docs/PLAN.md §3.6 and §4.3): which page is next, the chapter gates, the detours, and the
 * parent's switches. The story knows pages by their stable ids; what is on a page is the curriculum's business.
 */
import { askedFacts, draftLearner, factOf, type Learner, newLearner } from './learner';
import { TUNING } from './tuning';

/** Chapters of the story, each four pages and a boss. */
export const STORY_CHAPTERS = 5;
export const PAGES_PER_CHAPTER = 4;
/** Chapter 6, the Leftovers: four pages in the back of the book. */
export const CHAPTER_6_PAGES: readonly string[] = ['c6p1', 'c6p2', 'c6p3', 'c6p4'];

export const PROLOGUE = 'p0';
export const pageId = (chapter: number, page: number): string => `c${chapter}p${page}`;
export const bossId = (chapter: number): string => `c${chapter}boss`;
export const detourId = (chapter: number): string => `c${chapter}detour`;

/** The 26 pages of the story in order, detours left out. */
export function storyPageIds(): string[] {
  const out = [PROLOGUE];
  for (let chapter = 1; chapter <= STORY_CHAPTERS; chapter++) {
    for (let page = 1; page <= PAGES_PER_CHAPTER; page++) out.push(pageId(chapter, page));
    out.push(bossId(chapter));
  }
  return out;
}

export interface StoryState {
  v: 1;
  /** The next page of the story, or null once it has ended. */
  next: string | null;
  /** Pages finished as the next page of the story, in order. A detour appears once for every time it was played. */
  done: string[];
  /** Detours played after each chapter's boss, by chapter. */
  detours: Record<string, number>;
  /** Chapters that opened after a detour with the gate still not met, with more support. */
  moreSupport: number[];
  ended: boolean;
  /** A parent has opened chapter 6 before the ending. */
  chapter6Early: boolean;
  /** Pages of chapter 6 finished. */
  chapter6Done: string[];
}

export function newStory(): StoryState {
  return {
    v: 1,
    next: PROLOGUE,
    done: [],
    detours: {},
    moreSupport: [],
    ended: false,
    chapter6Early: false,
    chapter6Done: [],
  };
}

export interface GateStatus {
  chapter: number;
  met: boolean;
  /** Chapters 1 and 2: facts asked so far, and how many of them sit in box 2 or higher. */
  asked: number;
  strong: number;
  /** Chapters 1 and 2: the last first tries without a picture, and how many were right. */
  bareTries: number;
  bareRight: number;
  /** Chapter 3: how many of the last 20 tens and hundreds sums were right on the first try. */
  tensRight: number;
  /** Chapter 4: the method level for small splits. */
  smallLevel: number;
}

/** The gate after a chapter (1 to 4): is the chapter's skill there? */
export function gateStatus(l: Learner, chapter: number): GateStatus {
  const G = TUNING.gates;
  const status: GateStatus = {
    chapter,
    met: true,
    asked: 0,
    strong: 0,
    bareTries: 0,
    bareRight: 0,
    tensRight: l.tens.all.filter(Boolean).length,
    smallLevel: l.method.small.level,
  };
  if (chapter === 1 || chapter === 2) {
    const op = chapter === 1 ? 'mul' : 'div';
    const asked = askedFacts(l, op);
    const bare = l.bare[op];
    status.asked = asked.length;
    status.strong = asked.filter((id) => factOf(l, id).box >= G.minBox).length;
    status.bareTries = bare.length;
    status.bareRight = bare.filter(Boolean).length;
    status.met =
      status.asked > 0 &&
      status.strong >= G.boxShare * status.asked &&
      status.bareTries >= G.bareMin &&
      status.bareRight >= G.bareRight * status.bareTries;
  } else if (chapter === 3) {
    status.met = status.tensRight >= G.tensRight;
  } else if (chapter === 4) {
    status.met = status.smallLevel >= G.smallSplitLevel;
  }
  return status;
}

export type StoryEvent =
  /** The gate after a boss or a detour was checked. */
  | { type: 'gate'; status: GateStatus }
  /** A detour page appears on the map before the next place. `count` is which one: 1, 2 … */
  | { type: 'detour'; chapter: number; count: number }
  /** The next place opens. `moreSupport` when the gate was not met. */
  | { type: 'chapterOpened'; chapter: number; moreSupport: boolean }
  | { type: 'storyEnded' }
  | { type: 'chapter6Finished' };

export interface StoryResult {
  story: StoryState;
  learner: Learner;
  events: StoryEvent[];
}

const chapterOf = (id: string): number => Number(/^c(\d)/.exec(id)?.[1] ?? 0);

function openChapter(
  story: StoryState,
  l: Learner,
  chapter: number,
  moreSupport: boolean,
  events: StoryEvent[],
): void {
  story.next = pageId(chapter, 1);
  if (moreSupport && !story.moreSupport.includes(chapter)) story.moreSupport.push(chapter);
  l.moreSupport = moreSupport;
  events.push({ type: 'chapterOpened', chapter, moreSupport });
}

/**
 * A page was finished. When it was the next page of the story, the story moves on: to the next page, through
 * a gate after a boss or a detour, or to the ending. Finishing any other page (a replay) changes nothing here.
 */
export function finishStoryPage(story: StoryState, learner: Learner, id: string): StoryResult {
  if (CHAPTER_6_PAGES.includes(id)) {
    if (story.chapter6Done.includes(id)) return { story, learner, events: [] };
    const chapter6Done = [...story.chapter6Done, id];
    const events: StoryEvent[] =
      chapter6Done.length === CHAPTER_6_PAGES.length ? [{ type: 'chapter6Finished' }] : [];
    return { story: { ...story, chapter6Done }, learner, events };
  }
  if (id !== story.next) return { story, learner, events: [] };

  const s: StoryState = {
    ...story,
    done: [...story.done, id],
    detours: { ...story.detours },
    moreSupport: story.moreSupport.slice(),
  };
  const l = draftLearner(learner);
  const events: StoryEvent[] = [];
  const chapter = chapterOf(id);
  const isBoss = id === bossId(chapter);
  const isDetour = id === detourId(chapter);

  if (id === PROLOGUE) {
    openChapter(s, l, 1, false, events);
  } else if (isBoss && chapter === STORY_CHAPTERS) {
    s.next = null;
    s.ended = true;
    events.push({ type: 'storyEnded' });
  } else if (isBoss || isDetour) {
    if (isDetour) s.detours[chapter] = (s.detours[chapter] ?? 0) + 1;
    const played = s.detours[chapter] ?? 0;
    const status = gateStatus(l, chapter);
    events.push({ type: 'gate', status });
    if (status.met) openChapter(s, l, chapter + 1, false, events);
    else if (played >= TUNING.gates.maxDetours) openChapter(s, l, chapter + 1, true, events);
    else {
      s.next = detourId(chapter);
      events.push({ type: 'detour', chapter, count: played + 1 });
    }
  } else {
    const page = Number(/p(\d)$/.exec(id)?.[1] ?? 0);
    s.next = page >= PAGES_PER_CHAPTER ? bossId(chapter) : pageId(chapter, page + 1);
  }
  return { story: s, learner: l, events };
}

/**
 * A game that waits at a detour it does not need to play any more: it was kept when more of them were asked for.
 * The next place opens, as it would have after that detour. Null when there is nothing to put right.
 */
export function passDetours(story: StoryState, learner: Learner): StoryResult | null {
  const chapter = story.next ? chapterOf(story.next) : 0;
  if (!chapter || story.next !== detourId(chapter)) return null;
  if ((story.detours[chapter] ?? 0) < TUNING.gates.maxDetours) return null;
  const s: StoryState = { ...story, moreSupport: story.moreSupport.slice() };
  const l = draftLearner(learner);
  const events: StoryEvent[] = [];
  openChapter(s, l, chapter + 1, !gateStatus(l, chapter).met, events);
  return { story: s, learner: l, events };
}

/** True when chapter 6 can be played: after the ending, or once a parent has opened it. */
export const chapter6Open = (story: StoryState): boolean => story.ended || story.chapter6Early;

/** The next page of chapter 6, or null when it is not open or all four are done. */
export function nextChapter6Page(story: StoryState): string | null {
  if (!chapter6Open(story)) return null;
  return CHAPTER_6_PAGES.find((id) => !story.chapter6Done.includes(id)) ?? null;
}

/** Pages that can be opened from the map: everything finished (replays are allowed) and the next page. */
export function openPages(story: StoryState): string[] {
  const out = new Set(story.done);
  if (story.next) out.add(story.next);
  if (chapter6Open(story)) {
    for (const id of story.chapter6Done) out.add(id);
    const next = nextChapter6Page(story);
    if (next) out.add(next);
  }
  return [...out];
}

// ---------------------------------------------------------------------------------------------------------
// The parent's switches

/** Opens chapter 6 before the story is finished. */
export function openChapter6Early(story: StoryState): StoryState {
  return { ...story, chapter6Early: true };
}

/**
 * Chapter unlock: puts the story at the first page of a chapter, to skip ahead or to redo something.
 * Maths progress is left alone; the pages in between are not marked as finished. A story that has ended
 * stays ended: doing a place again must not shut the back pages that the ending opened.
 */
export function unlockChapter(story: StoryState, learner: Learner, chapter: number): StoryResult {
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > STORY_CHAPTERS)
    return { story, learner, events: [] };
  const s: StoryState = { ...story, moreSupport: story.moreSupport.slice() };
  const l = draftLearner(learner);
  const events: StoryEvent[] = [];
  openChapter(s, l, chapter, story.moreSupport.includes(chapter), events);
  return { story: s, learner: l, events };
}

/** What "start over" wipes, by name, for the screen to say so before it happens. */
export const START_OVER_RESETS = [
  'storyProgress',
  'detours',
  'chapter6Progress',
  'chapter6EarlySwitch',
  'strengthBoxes',
  'dueDates',
  'supportLevels',
  'methodLevels',
  'tensAndHundredsRates',
  'placement',
  'tablesTickedByParent',
  'focusTables',
  'recentAnswerWindows',
  'reviewsOfferedToday',
] as const;

/** What "start over" does not touch: none of it lives in the story or the learner model. */
export const START_OVER_LEAVES = ['drawings', 'settings', 'answerLog'] as const;

/**
 * Start over: story and maths progress go back to the very beginning. Nothing of them is kept.
 * The drawings, the settings and the answer log live elsewhere and are not touched.
 */
export function startOver(): {
  story: StoryState;
  learner: Learner;
  resets: typeof START_OVER_RESETS;
  leaves: typeof START_OVER_LEAVES;
} {
  return { story: newStory(), learner: newLearner(), resets: START_OVER_RESETS, leaves: START_OVER_LEAVES };
}
