/**
 * The game in hand: the learner, the story and the page being played. Loaded once at start, written after
 * every answer, so closing the app mid-page loses nothing (docs/PLAN.md §3.2). All the rules live in
 * src/core/; this file only keeps their results and stores them.
 */
import { computed, signal } from '@preact/signals';
import { pageById } from '../content/curriculum';
import { isJourneyPage, journeyPage } from '../content/journeys';
import {
  answerTower,
  dailyPage,
  dailySeed,
  hintInTower,
  type MonsterSize,
  miniPage,
  startTower,
  type TowerEvent,
  type TowerResult,
  type TowerState,
  towerPage,
  workshopPage,
} from '../core/backpages';
import type { LogEntry, SessionEvent } from '../core/events';
import { mulId } from '../core/items';
import { type Group, type JourneyState, markPage, newJourney, shareOf, withGroup } from '../core/journey';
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
  passDetours,
  type StoryEvent,
  type StoryState,
  startOver,
  unlockChapter,
} from '../core/story';
import { getStore } from './services';

export const learner = signal<Learner>(newLearner());
export const story = signal<StoryState>(newStory());
/** The group of school the player is in, and the pages of its journey that are finished. */
export const journey = signal<JourneyState>(newJourney());
export const session = signal<PageSession | null>(null);
/** What is on screen to be answered, or null between pages. */
export const view = computed<StepView | null>(() => (session.value ? currentView(session.value) : null));
/** The climb of the Ink Tower in hand, or null. While the tower is on screen, its page is `session`. */
export const tower = signal<TowerState | null>(null);
/** What an answer can lead to: everything a page can do, and what only happens in the tower. */
export type PlayEvent = TowerEvent;

/** Days are counted in the player's own time zone: "tomorrow" starts at midnight where the iPad is. */
export function clockNow(now = Date.now()): Clock {
  const offset = new Date(now).getTimezoneOffset() * 60_000;
  return { now, day: Math.floor((now - offset) / 86_400_000) };
}

/**
 * Several pages can be left open at the same time: one of the story (`session`), one of the Leftovers, the
 * page of the day (`side`), and the three sums that bring a drawing to life (`mini`). Each kind has its own
 * place, so opening one never costs the player another that was half done. `session` is the one on screen.
 * All but `mini` are kept in storage: three sums are not worth a place there. A monster of the workshop is
 * one division: it waits in `mini` too, and is taken on again if the game is closed in the middle. A climb
 * of the Ink Tower has a place of its own, in memory only: the height reached is written floor by floor,
 * the climb itself ends when the game is closed. A page of a journey (`trip`) is kept like a page of the story.
 */
type Slot = 'session' | 'leftovers' | 'side' | 'mini' | 'tower' | 'trip';
const KEPT: readonly Slot[] = ['session', 'leftovers', 'side', 'trip'];
const slotOf = (page: PageDef): Slot =>
  page.skills
    ? 'trip'
    : page.kind === 'tower'
      ? 'tower'
      : page.id === 'mini' || page.kind === 'workshop'
        ? 'mini'
        : page.chapter <= 5
          ? 'session'
          : page.chapter === 6
            ? 'leftovers'
            : 'side';
const left: Record<Slot, PageSession | null> = {
  session: null,
  leftovers: null,
  side: null,
  mini: null,
  tower: null,
  trip: null,
};
let active: Slot = 'session';
/** What the story did when the page in hand was finished, for the map to tell. */
let news: StoryEvent[] = [];
/** Told the moment a page is finished, with its last answer: what the page earns must not wait for a button. */
let finished: (pageId: string) => void = () => {};
export function whenPageFinished(fn: (pageId: string) => void): void {
  finished = fn;
}
/** Told with every floor of the Ink Tower that is climbed: the height reached must not wait for the fall. */
let climbed: (height: number) => void = () => {};
export function whenTowerClimbed(fn: (height: number) => void): void {
  climbed = fn;
}
/** Every open page put down, in storage too. */
const NO_PAGES = { session: null, leftovers: null, side: null, trip: null } as const;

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
  const [l, s, p, q, c6, j, trip] = await Promise.all([
    store.get<Learner>('learner'),
    store.get<StoryState>('story'),
    store.get<PageSession>('session'),
    store.get<PageSession>('side'),
    store.get<PageSession>('leftovers'),
    store.get<JourneyState>('journeys'),
    store.get<PageSession>('trip'),
  ]);
  if (!readable({ learner: l, story: s, session: p, side: q, leftovers: c6, journeys: j, trip }))
    return false;
  if (l) learner.value = { ...newLearner(), ...l };
  if (s) story.value = { ...newStory(), ...s };
  // a game from before there were groups is a game of group 6, and is not asked
  journey.value = j ? { ...newJourney(), ...j } : newJourney();
  active = 'session';
  left.session = p ?? null;
  left.leftovers = c6 ?? null;
  left.side = q ?? null;
  // a page of a journey that this build does not have (any more) is not carried on with
  left.trip = trip && journeyPage(trip.page.id) ? trip : null;
  left.mini = null;
  news = [];
  const kv: Record<string, unknown> = {};
  // A save from before every kind of page had its own place: a page of the Leftovers waits with the story's
  // page, the three sums of "bring to life" with today's page. Each goes where it now belongs.
  if (left.session && slotOf(left.session.page) === 'leftovers') {
    if (!left.leftovers) {
      left.leftovers = left.session;
      kv.leftovers = left.session;
    }
    left.session = null;
    kv.session = null;
  }
  if (left.side && slotOf(left.side.page) !== 'side') {
    left.side = null;
    kv.side = null;
  }
  // The app went away between the last answer and the page being put down. The page counted when its last
  // answer was written, and what it earned was written then too: all that is left is to put it down.
  for (const slot of KEPT) {
    const open = left[slot];
    if (!open?.finished) continue;
    // a save from before the story moved on with the last answer: the page still counts, once
    if (slot !== 'trip' && story.value.done.at(-1) !== open.page.id) settle(slot, open, kv);
    left[slot] = null;
    kv[slot] = null;
  }
  const passed = passDetours(story.value, learner.value);
  if (passed) {
    story.value = passed.story;
    learner.value = passed.learner;
    kv.story = passed.story;
    kv.learner = passed.learner;
  }
  news = [];
  if (Object.keys(kv).length > 0) void store.commit(kv);
  session.value = left.session;
  return true;
}

/** A finished page of the story moves the story on at once, in the same write as its last answer. */
function settle(slot: Slot, done: PageSession, kv: Record<string, unknown>): void {
  const pageId = done.page.id;
  if (slot === 'trip') {
    // a page of a journey counts every time it is finished; its best result is what its place shows
    const share = shareOf(done.dabs.halves, done.dabs.planned);
    journey.value = markPage(journey.value, pageId, share, clockNow().day);
    kv.journeys = journey.value;
    return;
  }
  // the story's next page, or a page of the Leftovers, which is played from the back pages in any order of days
  const counts =
    slot === 'leftovers'
      ? CHAPTER_6_PAGES.includes(pageId)
      : slot === 'session' && story.value.next === pageId;
  if (!counts) return;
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
  const kv: Record<string, unknown> = { learner: res.learner };
  if (KEPT.includes(active)) kv[active] = res.session;
  if (res.session.finished) {
    settle(active, res.session, kv);
    // tricks, the page of the day, the day's count: written now, in the same breath as the answer
    finished(res.session.page.id);
  }
  const log = res.events.flatMap((e) => (e.type === 'log' ? [e.entry] : []));
  // one transaction: the learner, the page and the log cannot disagree about whether an answer was given
  void getStore()?.commit(kv, log);
  return res.events;
}

/** The page behind an id: a page of the story, or one of the pages that are made on the spot. */
export function resolvePage(id: string): PageDef {
  if (id === 'mini') return miniPage();
  if (id === 'daily') return dailyPage(story.value);
  if (id === 'tower') return towerPage();
  if (isJourneyPage(id)) return journeyPage(id) ?? pageById('c1p1');
  const monster = /^workshop-(small|big|giant)$/.exec(id);
  if (monster) return workshopPage(monster[1] as MonsterSize);
  return pageById(id);
}

/** The day a page was started on: its id begins with that moment. */
const startDay = (s: PageSession): number => clockNow(Number.parseInt(s.id, 36) || 0).day;

/** What a turn in the tower left: kept like an answer anywhere, without a place in storage for the climb. */
function keepTower(res: TowerResult): PlayEvent[] {
  const before = tower.value?.height ?? 0;
  learner.value = res.learner;
  tower.value = res.tower;
  session.value = res.tower.session;
  const log = res.events.flatMap((e) => (e.type === 'log' ? [e.entry] : []));
  void getStore()?.commit({ learner: res.learner }, log);
  if (res.tower.height > before) climbed(res.tower.height);
  return res.events;
}

/** Starts a page, or carries on with the one that was left open if it is the same page. */
export function beginPage(page: PageDef): PlayEvent[] {
  show(slotOf(page));
  news = [];
  const open = session.value;
  const now = Date.now();
  if (page.kind === 'tower') {
    // a climb that was left to look at something else goes on; one that ended starts at the bottom again
    const t = tower.value;
    if (t && !t.ended && open === t.session) return [];
    tower.value = null;
    return keepTower(startTower(learner.value, clockNow(now), `tower:${now}`));
  }
  const clock = clockNow(now);
  // today's page is today's: one left half done on another day is not carried on with
  const stale = page.id === 'daily' && !!open && startDay(open) !== clock.day;
  if (open && open.page.id === page.id && !open.finished && !stale) return [];
  // the daily page is the same page all day; every other page is new each time it is opened
  const seed = page.id === 'daily' ? dailySeed(clock.day) : `${page.id}:${now}`;
  return keep(startPage(learner.value, page, clock, seed));
}

/** The climb in hand, when the tower is the page on screen. */
const climbing = (): TowerState | null => (active === 'tower' ? tower.value : null);

/** The page in hand changed without an answer (time, a tool): the climb it belongs to must hold the same page. */
function setSession(s: PageSession): void {
  session.value = s;
  const t = climbing();
  if (t) tower.value = { ...t, session: s };
}

export function giveAnswer(typed: number, ms: number): PlayEvent[] {
  const s = session.value;
  if (!s) return [];
  const t = climbing();
  if (t) return keepTower(answerTower(t, learner.value, typed, ms, clockNow()));
  return keep(coreAnswer(s, learner.value, typed, ms, clockNow()));
}

export function askHint(): PlayEvent[] {
  const s = session.value;
  if (!s) return [];
  const t = climbing();
  if (t) return keepTower(hintInTower(t, learner.value, clockNow()));
  return keep(requestHint(s, learner.value, clockNow()));
}

/** Counts time spent on the maths part of the page (not scenes, drawing or idling). */
export function addMathsTime(ms: number): void {
  const s = session.value;
  if (s && ms > 0) setSession(addPageTime(s, ms));
}

/** The player used a tool before answering (stamped by hand, opened the ladder): the answer counts as a slow one. */
export function markTool(tool: Tool): void {
  const s = session.value;
  if (s) setSession(useTool(s, tool));
}

/**
 * Puts the page in hand down. The story already moved on when its last answer was given; what comes back
 * is what the story did then (a detour, a new place), for the map to tell.
 */
export function endPage(): StoryEvent[] {
  session.value = null;
  left[active] = null;
  if (active === 'tower') tower.value = null;
  if (KEPT.includes(active)) void getStore()?.set(active, null);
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
  if (s && KEPT.includes(active)) void getStore()?.set(active, s.finished ? null : s);
  if (s?.finished) {
    session.value = null;
    left[active] = null;
    if (active === 'tower') tower.value = null;
  }
}

/** Puts back what a backup or a start-over left in storage. False when it cannot be read. */
export async function reloadGame(): Promise<boolean> {
  learner.value = newLearner();
  story.value = newStory();
  journey.value = newJourney();
  session.value = null;
  tower.value = null;
  for (const slot of Object.keys(left) as Slot[]) left[slot] = null;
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
  tower.value = null;
  for (const slot of Object.keys(left) as Slot[]) left[slot] = null;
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
  void getStore()?.commit({ story: res.story, learner: res.learner, ...NO_PAGES });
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
export async function startAgain(keepIntro: boolean): Promise<boolean> {
  const store = getStore();
  const fresh = startOver();
  // A game that is exactly what a start-over leaves has nothing to keep: a second start-over in a row must
  // not push the copy of the real game out of the few that are kept.
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const untouched =
    same(learner.value, fresh.learner) &&
    (same(story.value, fresh.story) ||
      same(story.value, finishStoryPage(fresh.story, fresh.learner, PROLOGUE).story)) &&
    KEPT.every((slot) => !left[slot]) &&
    Object.keys(journey.value.done).length === 0 &&
    !session.value;
  try {
    if (store && !store.readOnly && !untouched) await store.snapshot('start-over');
  } catch {
    // no copy, no start-over: the page promises one, and a full iPad is exactly when it matters
    return false;
  }
  story.value = fresh.story;
  learner.value = fresh.learner;
  // the group stays as it was picked; what was finished in it starts again
  journey.value = { ...journey.value, done: {} };
  putPagesDown();
  await store?.commit({ story: fresh.story, learner: fresh.learner, journeys: journey.value, ...NO_PAGES });
  if (keepIntro) skipPrologue();
  return true;
}

// ---------------------------------------------------------------------------------------------------------
// The journeys

/** Picks the group of school: its journey is the one the game shows from now on. Nothing is thrown away. */
export function chooseGroup(group: Group): void {
  journey.value = withGroup(journey.value, group);
  void getStore()?.set('journeys', journey.value);
}

/** The grown-ups page opens every page of the journeys at once, or closes them again behind the one before. */
export function setAllOpen(on: boolean): void {
  journey.value = { ...journey.value, allOpen: on };
  void getStore()?.set('journeys', journey.value);
}

/** The page of a journey that was left half done, if there is one: its place offers to carry on with it. */
export const openTrip = (): string | null => {
  const s = active === 'trip' ? session.value : left.trip;
  return s && !s.finished ? s.page.id : null;
};

/**
 * That page, when something would be lost with it: an answer was given on it. A journey has one page in hand,
 * so beginning another puts this one back to its start; a page that was only looked at has nothing to lose.
 */
export const tripUnderWay = (): PageDef | null => {
  const s = active === 'trip' ? session.value : left.trip;
  return s && !s.finished && s.answers > 0 ? s.page : null;
};
