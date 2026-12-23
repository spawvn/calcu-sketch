/**
 * The game in hand: the learner, the story and the page being played. Loaded once at start, written after
 * every answer, so closing the app mid-page loses nothing (docs/PLAN.md §3.2). All the rules live in
 * src/core/; this file only keeps their results and stores them.
 */
import { computed, signal } from '@preact/signals';
import { pageById } from '../content/curriculum';
import { miniPage } from '../core/backpages';
import type { SessionEvent } from '../core/events';
import { type Clock, type Learner, newLearner } from '../core/learner';
import type { PageDef } from '../core/pages';
import type { Tool } from '../core/problems';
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
import { finishStoryPage, newStory, PROLOGUE, type StoryEvent, type StoryState } from '../core/story';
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

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Reads the saved game. Anything missing or unreadable starts fresh; drawings are never touched here. */
export async function loadGame(): Promise<void> {
  const store = getStore();
  if (!store) return;
  const [l, s, p] = await Promise.all([
    store.get<Learner>('learner'),
    store.get<StoryState>('story'),
    store.get<PageSession>('session'),
  ]);
  if (isObj(l)) learner.value = { ...newLearner(), ...l };
  if (isObj(s) && s.v === 1) story.value = { ...newStory(), ...s };
  session.value = isObj(p) && p.v === 1 && !p.finished ? p : null;
}

function keep(res: SessionResult): SessionEvent[] {
  learner.value = res.learner;
  session.value = res.session;
  const store = getStore();
  if (store) {
    void store.set('learner', res.learner);
    void store.set('session', res.session);
    const log = res.events.flatMap((e) => (e.type === 'log' ? [e.entry] : []));
    if (log.length) void store.appendLog(log);
  }
  return res.events;
}

/** Starts a page, or carries on with the one that was left open if it is the same page. */
/** The page behind an id: a page of the story, or one of the pages that are made on the spot. */
export function resolvePage(id: string): PageDef {
  if (id === 'mini') return miniPage();
  return pageById(id);
}

export function beginPage(page: PageDef): SessionEvent[] {
  const open = session.value;
  if (open && open.page.id === page.id && !open.finished) return [];
  const now = Date.now();
  return keep(startPage(learner.value, page, clockNow(now), `${page.id}:${now}`));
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

/** Closes the page in hand. When it was the story's next page, the story moves on. */
export function endPage(): StoryEvent[] {
  const s = session.value;
  session.value = null;
  const store = getStore();
  void store?.set('session', null);
  if (!s?.finished || story.value.next !== s.page.id) return [];
  const res = finishStoryPage(story.value, learner.value, s.page.id);
  story.value = res.story;
  learner.value = res.learner;
  void store?.set('story', res.story);
  void store?.set('learner', res.learner);
  return res.events;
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
  const store = getStore();
  void store?.set('story', res.story);
  void store?.set('learner', res.learner);
}

/** Leaves a page without finishing it. It can be picked up again from the map. */
export function leavePage(): void {
  const s = session.value;
  if (s) void getStore()?.set('session', s);
}

/** Puts back what a backup or a start-over left in storage. */
export async function reloadGame(): Promise<void> {
  learner.value = newLearner();
  story.value = newStory();
  session.value = null;
  await loadGame();
}
