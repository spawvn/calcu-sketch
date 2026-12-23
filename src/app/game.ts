/**
 * The game in hand: the learner, the story and the page being played. Loaded once at start, written after
 * every answer, so closing the app mid-page loses nothing (docs/PLAN.md §3.2). All the rules live in
 * src/core/; this file only keeps their results and stores them.
 */
import { computed, signal } from '@preact/signals';
import { pageById } from '../content/curriculum';
import { dailyPage, dailySeed, miniPage } from '../core/backpages';
import type { LogEntry, SessionEvent } from '../core/events';
import { mulId } from '../core/items';
import {
  type Clock,
  factOf,
  isKnown,
  type Learner,
  markTablesKnown,
  newLearner,
  setFocusTables,
} from '../core/learner';
import type { PageDef } from '../core/pages';
import type { Tool } from '../core/problems';
import { readable } from '../core/savefile';
import {
  addPageTime,
  answer as coreAnswer,
  currentView,
  type PageSession,
  requestHint,
  type SessionResult,
  type StepView,
  startPage,
  useTool,
} from '../core/session';
import {
  CHAPTER_6_PAGES,
  finishStoryPage,
  newStory,
  openChapter6Early,
  PROLOGUE,
  type StoryEvent,
  type StoryState,
  startOver,
  unlockChapter,
} from '../core/story';
import { getStore } from './services';

export const learner = signal<Learner>(newLearner());
export const story = signal<StoryState>(newStory());
export const session = signal<PageSession | null>(null);
/** What is on screen to be answered, or null between pages. */
export const view = computed<StepView | null>(() => (session.value ? currentView(session.value) : null));

/** Days are counted in the player's own time zone: "tomorrow" starts at midnight where the iPad is. */
export function clockNow(now = Date.now()): Clock {
  const offset = new Date(now).getTimezoneOffset() * 60_000;
  return { now, day: Math.floor((now - offset) / 86_400_000) };
}

/**
 * Two pages can be left open at the same time: one of the story, and one of the others (bringing a drawing
 * to life, the back pages). Each has its own place in storage, so a side page never costs the player the
 * story page that was half done. `session` is the one on screen.
 */
type Slot = 'session' | 'side';
const slotOf = (page: PageDef): Slot => (page.chapter <= 6 ? 'session' : 'side');
const left: Record<Slot, PageSession | null> = { session: null, side: null };
let active: Slot = 'session';
/** What the story did when the page in hand was finished, for the map to tell. */
let news: StoryEvent[] = [];

function show(slot: Slot): void {
  if (slot === active) return;
  left[active] = session.value;
  active = slot;
  session.value = left[slot];
}

/**
 * Reads the saved game. What is missing starts fresh. What is there but cannot be read is left alone:
 * false comes back, nothing is loaded, and the game must not be played over it. Drawings are never touched.
 */
export async function loadGame(): Promise<boolean> {
  const store = getStore();
  if (!store) return true;
  const [l, s, p, q] = await Promise.all([
    store.get<Learner>('learner'),
    store.get<StoryState>('story'),
    store.get<PageSession>('session'),
    store.get<PageSession>('side'),
  ]);
  if (!readable({ learner: l, story: s, session: p, side: q })) return false;
  if (l) learner.value = { ...newLearner(), ...l };
  if (s) story.value = { ...newStory(), ...s };
  active = 'session';
  left.session = p ?? null;
  left.side = q && !q.finished ? q : null;
  news = [];
  if (left.session?.finished) {
    // the app went away between the last answer and the page being put down: the page still counts
    const kv: Record<string, unknown> = { session: null };
    settle(left.session.page.id, kv);
    left.session = null;
    news = [];
    void store.commit(kv);
  }
  session.value = left.session;
  return true;
}

/** A finished page of the story moves the story on at once, in the same write as its last answer. */
function settle(pageId: string, kv: Record<string, unknown>): void {
  // the story's next page, or a page of the Leftovers, which is played from the back pages in any order of days
  const counts = story.value.next === pageId || CHAPTER_6_PAGES.includes(pageId);
  if (active !== 'session' || !counts) return;
  const res = finishStoryPage(story.value, learner.value, pageId);
  story.value = res.story;
  learner.value = res.learner;
  kv.story = res.story;
  kv.learner = res.learner;
  news = res.events;
}

function keep(res: SessionResult): SessionEvent[] {
  learner.value = res.learner;
  session.value = res.session;
  const kv: Record<string, unknown> = { learner: res.learner, [active]: res.session };
  if (res.session.finished) settle(res.session.page.id, kv);
  const log = res.events.flatMap((e) => (e.type === 'log' ? [e.entry] : []));
  // one transaction: the learner, the page and the log cannot disagree about whether an answer was given
  void getStore()?.commit(kv, log);
  return res.events;
}

/** Starts a page, or carries on with the one that was left open if it is the same page. */
/** The page behind an id: a page of the story, or one of the pages that are made on the spot. */
export function resolvePage(id: string): PageDef {
  if (id === 'mini') return miniPage();
  if (id === 'daily') return dailyPage(story.value);
  return pageById(id);
}

export function beginPage(page: PageDef): SessionEvent[] {
  show(slotOf(page));
  news = [];
  const open = session.value;
  if (open && open.page.id === page.id && !open.finished) return [];
  const now = Date.now();
  const clock = clockNow(now);
  // the daily page is the same page all day; every other page is new each time it is opened
  const seed = page.id === 'daily' ? dailySeed(clock.day) : `${page.id}:${now}`;
  return keep(startPage(learner.value, page, clock, seed));
}

export function giveAnswer(typed: number, ms: number): SessionEvent[] {
  const s = session.value;
  if (!s) return [];
  return keep(coreAnswer(s, learner.value, typed, ms, clockNow()));
}

export function askHint(): SessionEvent[] {
  const s = session.value;
  if (!s) return [];
  return keep(requestHint(s, learner.value, clockNow()));
}

/** Counts time spent on the maths part of the page (not scenes, drawing or idling). */
export function addMathsTime(ms: number): void {
  const s = session.value;
  if (s && ms > 0) session.value = addPageTime(s, ms);
}

/** The player used a tool before answering (stamped by hand, opened the ladder): the answer counts as a slow one. */
export function markTool(tool: Tool): void {
  const s = session.value;
  if (s) session.value = useTool(s, tool);
}

/**
 * Puts the page in hand down. The story already moved on when its last answer was given; what comes back
 * is what the story did then (a detour, a new place), for the map to tell.
 */
export function endPage(): StoryEvent[] {
  session.value = null;
  left[active] = null;
  void getStore()?.set(active, null);
  const events = news;
  news = [];
  return events;
}

/**
 * Marks the prologue's page as played without playing it. For a game whose first ten minutes are behind it
 * while its story still stands at the start: a test, the debug panel, or data put together from parts.
 */
export function skipPrologue(): void {
  if (story.value.next !== PROLOGUE) return;
  const res = finishStoryPage(story.value, learner.value, PROLOGUE);
  story.value = res.story;
  learner.value = res.learner;
  void getStore()?.commit({ story: res.story, learner: res.learner });
}

/** Leaves a page without finishing it. It can be picked up again from the map. */
export function leavePage(): void {
  const s = session.value;
  news = [];
  // a finished page is not left open: its story has moved on, and it would only be offered again
  if (s) void getStore()?.set(active, s.finished ? null : s);
  if (s?.finished) {
    session.value = null;
    left[active] = null;
  }
}

/** Puts back what a backup or a start-over left in storage. False when it cannot be read. */
export async function reloadGame(): Promise<boolean> {
  learner.value = newLearner();
  story.value = newStory();
  session.value = null;
  left.session = null;
  left.side = null;
  active = 'session';
  news = [];
  return loadGame();
}

// ---------------------------------------------------------------------------------------------------------
// The grown-ups page

/** The whole answer log, oldest first. Entries that are not what the game writes are left out. */
export async function readLog(): Promise<LogEntry[]> {
  try {
    const raw = (await getStore()?.readLog()) ?? [];
    return raw.filter((e): e is LogEntry => {
      const o = e as { kind?: unknown; day?: unknown } | null;
      return (
        !!o &&
        typeof o === 'object' &&
        (o.kind === 'answer' || o.kind === 'page') &&
        typeof o.day === 'number'
      );
    });
  } catch {
    return [];
  }
}

/** No page is left open: the story or the learner has been changed under it. */
function putPagesDown(): void {
  session.value = null;
  left.session = null;
  left.side = null;
  active = 'session';
  news = [];
}

/** A grown-up ticks times tables the player knows: their facts need no teaching. A miss still drops a fact. */
export function tickTables(tables: readonly number[]): void {
  learner.value = markTablesKnown(learner.value, 'mul', tables, clockNow().day);
  void getStore()?.set('learner', learner.value);
}

/** True when every fact of a times table has been asked or placed. */
export function tableKnown(table: number): boolean {
  for (let b = 2; b <= 9; b++) if (!isKnown(factOf(learner.value, mulId(table, b)))) return false;
  return true;
}

/** "This week: the table of 7": those facts come first on a page. */
export function focusOn(tables: readonly number[]): void {
  learner.value = setFocusTables(learner.value, tables);
  void getStore()?.set('learner', learner.value);
}

/** Puts the story at the first page of a chapter, to skip ahead or to do something again. */
export function unlockTo(chapter: number): void {
  const res = unlockChapter(story.value, learner.value, chapter);
  story.value = res.story;
  learner.value = res.learner;
  putPagesDown();
  void getStore()?.commit({ story: res.story, learner: res.learner, session: null, side: null });
}

/** Opens the Leftovers before the story has ended, or closes them again. */
export function setLeftoversEarly(on: boolean): void {
  story.value = on ? openChapter6Early(story.value) : { ...story.value, chapter6Early: false };
  void getStore()?.set('story', story.value);
}

/**
 * Start over: story and maths progress go back to the beginning; drawings, settings and the answer log stay.
 * What was there is kept as a copy first, so it can be put back. `keepIntro`: the first ten minutes are
 * behind the player, so the prologue's page counts as played.
 */
export async function startAgain(keepIntro: boolean): Promise<void> {
  const store = getStore();
  try {
    if (store && !store.readOnly) await store.snapshot('start-over');
  } catch {
    // without a copy the start-over still happens: it was asked for with a long press
  }
  const fresh = startOver();
  story.value = fresh.story;
  learner.value = fresh.learner;
  putPagesDown();
  await store?.commit({ story: fresh.story, learner: fresh.learner, session: null, side: null });
  if (keepIntro) skipPrologue();
}
