/**
 * Plays pages and whole stories through the public API of src/core, with a scripted child at the numpad.
 * Page time is added up from the timing table, the way the real game will.
 */
import { pageById } from '../../src/content/curriculum';
import type { ErrorType } from '../../src/core/errors';
import type { LogEntry, PageEnd, SessionEvent } from '../../src/core/events';
import { DIV_FACTS, MUL_FACTS } from '../../src/core/items';
import { factIsSecure, type Learner, newLearner } from '../../src/core/learner';
import { isCutShare, type PageDef } from '../../src/core/pages';
import { skillStatuses } from '../../src/core/parent';
import { createRng, type Rng } from '../../src/core/rng';
import {
  addPageTime,
  answer,
  currentView,
  type PageSession,
  startPage,
  useTool,
} from '../../src/core/session';
import { finishStoryPage, newStory, type StoryState } from '../../src/core/story';
import { eventsMs, sceneMs } from '../../src/core/timing';
import { Player } from './player';
import type { Profile } from './profiles';

export interface PageResult {
  id: string;
  kind: PageDef['kind'];
  cutShare: boolean;
  end: PageEnd;
  planned: number;
  /** Problems finished, numbers confirmed. */
  problems: number;
  answers: number;
  firstTries: number;
  firstRight: number;
  repairs: number;
  /** Single sums asked, and how many of them came with a picture. */
  sums: number;
  pictures: number;
  hints: number;
  /** Page time, and the scene and drawing time around it, in milliseconds. */
  mathsMs: number;
  sceneMs: number;
  drawingMs: number;
  /** Answers the child meant to type with swapped digits, and how many the game recognised as such. */
  swapsTyped: number;
  swapsRecognised: number;
  /** The highest box any fact reached during the page. */
  topBox: number;
}

export interface PlayContext {
  learner: Learner;
  player: Player;
  rng: Rng;
  now: number;
  day: number;
  log: LogEntry[];
  keepLog: boolean;
}

/** More confirmed numbers than any page could need: beyond this the page counts as stuck. */
const STUCK_AFTER = 4000;

/** Plays one page to its end. Throws when the page cannot be finished. */
export function playPage(ctx: PlayContext, page: PageDef, seed: number): PageResult {
  const clock = () => ({ now: ctx.now, day: ctx.day });
  const started = startPage(ctx.learner, page, clock(), seed);
  let session: PageSession = started.session;
  ctx.learner = started.learner;
  let swapsTyped = 0;
  let swapsRecognised = 0;
  let topBox = 0;
  let events: SessionEvent[] = started.events;
  session = addPageTime(session, eventsMs(events));

  for (let guard = 0; !session.finished; guard++) {
    if (guard > STUCK_AFTER)
      throw new Error(`Stuck on page ${page.id} (${ctx.player.profile.name}, seed ${seed})`);
    const view = currentView(session);
    if (!view) throw new Error(`No view on an unfinished page ${page.id}`);
    const move = ctx.player.decide(view);
    if (move.tool) session = useTool(session, move.tool);
    ctx.now += move.ms;
    const result = answer(session, ctx.learner, move.typed, move.ms, clock());
    events = result.events;
    const acted = eventsMs(events);
    ctx.now += acted;
    session = addPageTime(result.session, acted);
    ctx.learner = result.learner;
    ctx.player.observe(view, events);
    for (const e of events) {
      if (e.type === 'log' && ctx.keepLog) ctx.log.push(e.entry);
      if (e.type === 'box') topBox = Math.max(topBox, e.change.to);
      if (move.swapped && e.type === 'wrong') {
        swapsTyped++;
        if ((e.error as ErrorType) === 'swapped') swapsRecognised++;
      }
    }
  }
  const scenes = sceneMs(page);
  return {
    id: page.id,
    kind: page.kind,
    cutShare: isCutShare(page),
    end: session.end ?? 'painted',
    planned: session.dabs.planned,
    problems: session.actions + session.divisions,
    answers: session.answers,
    firstTries: session.stats.firstTries,
    firstRight: session.stats.firstRight,
    repairs: session.stats.repairs,
    sums: session.stats.sums,
    pictures: session.stats.pictures,
    hints: session.stats.hints,
    mathsMs: session.timeMs,
    sceneMs: scenes.scenes,
    drawingMs: scenes.drawing,
    swapsTyped,
    swapsRecognised,
    topBox,
  };
}

export interface StoryRun {
  profile: string;
  seed: number;
  pages: PageResult[];
  detours: number;
  /** Detours played at each gate, chapters 1 to 4. */
  detoursPerGate: number[];
  learner: Learner;
  story: StoryState;
  /** The highest box any fact ever reached, and the facts and skills that ended secure. */
  topBox: number;
  secureFacts: number;
  secureSkills: number;
  /** Tables placed by the probes: multiplication, and division. */
  placedTables: number;
  placedDivTables: number;
  log: LogEntry[];
}

/** Plays the whole story, prologue to the Evil Eraser, with one scripted child. */
export function playStory(profile: Profile, seed: number, keepLog = false): StoryRun {
  const rng = createRng(seed);
  const ctx: PlayContext = {
    learner: newLearner(),
    player: new Player(profile, rng.fork('player')),
    rng,
    now: 1_800_000_000_000,
    day: 20_000,
    log: [],
    keepLog,
  };
  let story = newStory();
  const pages: PageResult[] = [];
  let topBox = 0;
  for (let guard = 0; story.next !== null; guard++) {
    if (guard > 60) throw new Error(`The story does not end (${profile.name}, seed ${seed})`);
    const id = story.next;
    const result = playPage(ctx, pageById(id), rng.int(1, 2 ** 31 - 1));
    pages.push(result);
    topBox = Math.max(topBox, result.topBox);
    const moved = finishStoryPage(story, ctx.learner, id);
    story = moved.story;
    ctx.learner = moved.learner;
    ctx.now += 60_000;
    if (pages.length % profile.pagesPerDay === 0) {
      ctx.day += 1;
      ctx.now += 20 * 3_600_000;
    }
  }
  const facts = [...MUL_FACTS, ...DIV_FACTS];
  return {
    profile: profile.name,
    seed,
    pages,
    detours: pages.filter((p) => p.kind === 'detour').length,
    detoursPerGate: [1, 2, 3, 4].map((chapter) => story.detours[chapter] ?? 0),
    learner: ctx.learner,
    story,
    topBox,
    secureFacts: facts.filter((id) => {
      const f = ctx.learner.facts[id];
      return f ? factIsSecure(f) : false;
    }).length,
    secureSkills: skillStatuses(ctx.learner).filter((x) => x.status === 'secure').length,
    placedTables: ctx.learner.placement.mul.placedTables.length,
    placedDivTables: ctx.learner.placement.div.placedTables.length,
    log: ctx.log,
  };
}

export const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
};

export const minutes = (ms: number): number => ms / 60_000;
