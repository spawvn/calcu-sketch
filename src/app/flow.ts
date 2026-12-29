/**
 * What comes next: the first ten minutes (docs/PLAN.md §3.6), the way from the map into a page, and the way
 * back out of one. Screens ask here instead of deciding for themselves.
 */
import { pageById } from '../content/curriculum';
import { placeOfPage, placesOf } from '../content/journeys';
import { RELEASED } from '../content/release';
import type { Group, PlaceDef } from '../core/journey';
import { CHAPTER_6_PAGES, chapter6Open, nextChapter6Page } from '../core/story';
import { type Drawing, type DrawingKind, isEmpty } from '../draw/model';
import type { Key } from '../i18n';
import { TRICKS } from '../scenes/club';
import {
  chooseGroup,
  clockNow,
  endPage,
  journey,
  skipPrologue,
  story,
  tower,
  whenPageFinished,
  whenTowerClimbed,
} from './game';
import { go, type MapNews, type Screen, screen } from './nav';
import { allDrawings, getDrawing, monsters, saveDrawing, settings, updateSettings } from './services';
import { debugOn } from './state';

/** The steps of the first ten minutes, in order. */
export const INTRO = {
  /** Stip arrives and asks for help. */
  arrive: 0,
  /** Draw the first helper. */
  helper: 1,
  /** The first stamp: 2 × 3, with the helper just drawn. */
  stamp: 2,
  /** Draw the hero. */
  hero: 3,
  /** The name for the cover. */
  name: 4,
  /** The cover, with the name on it. The adventure door leads on. */
  cover: 5,
  /** The Evil Eraser, asleep, 936 on his belly. */
  eraser: 6,
  done: 7,
} as const;

/** A chapter the live game opens. Behind `?debug` everything is open. */
export const isReleased = (chapter: number): boolean => debugOn || RELEASED.chapters.includes(chapter);
/** True when a back-page mode is open in this build. */
export const modeReleased = (mode: string): boolean => debugOn || RELEASED.modes.includes(mode);

/** A line of the maths journeys whose places are open in this build. */
export const lineReleased = (line: string): boolean => debugOn || RELEASED.lines.includes(line);
/** The places of a group's journey that this build opens. */
export const openPlaces = (group: Group): PlaceDef[] => placesOf(group).filter((p) => lineReleased(p.line));
/** True when the maths journey has anything to show. */
export const journeyReleased = (): boolean => openPlaces(journey.peek().group).length > 0;

/** The door to the maths journey: the first time, the group is asked. */
export function openJourney(): void {
  go(journey.peek().chosen ? { name: 'journey' } : { name: 'group', back: null });
}

/** A group was picked: its journey is the one that shows. */
export function pickGroup(group: Group, back: 'journey' | 'parent' | null): void {
  chooseGroup(group);
  go(back === 'parent' ? { name: 'parent' } : { name: 'journey' });
}

/** The creatures learn one more trick, if there is one left. True when they did. */
function learnTrick(): boolean {
  const known = settings.peek().tricks;
  if (known >= TRICKS.length) return false;
  updateSettings({ tricks: known + 1 });
  return true;
}

/** How many jokes Stip knows: `joke.1` to `joke.<n>` in the language files. */
export const JOKES = 14;
/** Stip's joke of a day: the same all day, another tomorrow. */
export const jokeOf = (day: number): Key => `joke.${(((day % JOKES) + JOKES) % JOKES) + 1}` as Key;

/** Who is in the Creature Club: the hero, the helper, what was drawn for a finished page, and every free page brought to life. */
export function clubMembers(): Drawing[] {
  const done = new Set(story.peek().done);
  const ids = new Set<string>(['hero', 'helper']);
  for (const [page, ask] of Object.entries(PAGE_DRAWINGS)) if (done.has(page)) ids.add(ask.id);
  return allDrawings().filter((d) => d.kind !== 'name' && (d.alive || ids.has(d.id)) && !isEmpty(d));
}

/** The page of the Leftovers to play now: the next one, or the last again when all four are done. */
export const leftoversPage = (): string => nextChapter6Page(story.peek()) ?? 'c6p4';
/** True when the Leftovers can be played: after the story, or when the grown-ups page opened them sooner. */
export const leftoversOpen = (): boolean => debugOn || chapter6Open(story.peek());
/** The daily page comes with the back pages, after the story. */
export const dailyOpen = (): boolean => debugOn || story.peek().ended;
/** So does the Monster Workshop: its monsters are whole divisions, which the story teaches first. */
export const workshopOpen = (): boolean => debugOn || story.peek().ended;
/** And the Ink Tower: its higher floors are the sums of the last places. */
export const towerOpen = (): boolean => debugOn || story.peek().ended;
/** And Stip's homework: the divisions on his sheets are cut the way the last places teach. */
export const homeworkOpen = (): boolean => debugOn || story.peek().ended;
/** True for a page of the Monster Workshop. */
export const isWorkshopPage = (id: string | undefined): boolean => !!id && id.startsWith('workshop-');
/** The monster on the workbench: the newest one that has been drawn and not been tamed yet. */
export const benchMonster = (): Drawing | null => monsters().find((d) => !d.alive && !isEmpty(d)) ?? null;
/** The monsters that were taken on and tamed, newest first. */
export const tamedMonsters = (): Drawing[] => monsters().filter((d) => d.alive && !isEmpty(d));
/** True when today's daily page is finished. */
export const dailyDoneToday = (): boolean => settings.peek().dailyDay === clockNow().day;

function introScreen(step: number): Screen {
  const cover: Screen = { name: 'cover' };
  switch (step) {
    case INTRO.arrive:
      return { name: 'scene', id: 'arrive' };
    case INTRO.helper:
      return { name: 'studio', id: 'helper', kind: 'helper', prompt: 'studio.helper', back: cover };
    case INTRO.stamp:
      return { name: 'play', page: 'p0' };
    case INTRO.hero:
      return { name: 'studio', id: 'hero', kind: 'hero', prompt: 'studio.hero', back: cover };
    case INTRO.name:
      return { name: 'studio', id: 'name', kind: 'name', prompt: 'studio.name', back: cover };
    case INTRO.eraser:
      return { name: 'scene', id: 'eraser' };
    default:
      return cover;
  }
}

/** The screen the game opens with. */
export function firstScreen(): Screen {
  const s = settings.peek();
  if (s.lang === null) return { name: 'lang' };
  if (!isReleased(0)) return { name: 'cover' };
  return s.intro < INTRO.cover ? introScreen(s.intro) : { name: 'cover' };
}

function advanceIntro(): void {
  const next = Math.min(INTRO.done, settings.peek().intro + 1);
  updateSettings({ intro: next });
  go(next === INTRO.done ? { name: 'map' } : introScreen(next));
}

/** A piece of story has been told to its end (or skipped). */
export function afterScene(id: string): void {
  if (id === 'ending' && !settings.peek().endingSeen) updateSettings({ endingSeen: true });
  const step = settings.peek().intro;
  if ((id === 'arrive' && step === INTRO.arrive) || (id === 'eraser' && step === INTRO.eraser))
    advanceIntro();
  else go({ name: 'map' });
}

/** The done button of the studio. */
export function afterStudio(s: Extract<Screen, { name: 'studio' }>): void {
  const step = settings.peek().intro;
  const asked =
    (step === INTRO.helper && s.id === 'helper') ||
    (step === INTRO.hero && s.id === 'hero') ||
    (step === INTRO.name && s.id === 'name');
  if (asked) advanceIntro();
  else go(s.back);
}

/** The adventure door on the cover. Returns false when the door is still closed. */
export function openAdventure(): boolean {
  if (!isReleased(0)) return false;
  const step = settings.peek().intro;
  if (step < INTRO.cover) go(introScreen(step));
  else if (step < INTRO.done) {
    updateSettings({ intro: INTRO.eraser });
    go(introScreen(INTRO.eraser));
  } else if (story.peek().ended && !settings.peek().endingSeen) {
    // the last boss was beaten and the game was closed before the ending could play: it plays now
    go({ name: 'scene', id: 'ending' });
  } else {
    skipPrologue();
    go({ name: 'map' });
  }
  return true;
}

/** A drawing the adventure asks for: what it is kept as, the line that asks for it, and what it is meant to be. */
export interface Ask {
  id: string;
  kind: DrawingKind;
  prompt: Key;
  title: Key;
}

/**
 * Drawings a page asks for before its sums. What is drawn is what the page stamps, unless `PAGE_STAMPS` names
 * something else for it: the cabin of the cable car is hung up, not stamped.
 */
export const PAGE_DRAWINGS: Record<string, Ask> = {
  c1p2: { id: 'c1.spot', kind: 'prop', prompt: 'studio.c1p2', title: 'drawing.c1.spot' },
  c1p3: { id: 'c1.vegetable', kind: 'prop', prompt: 'studio.c1p3', title: 'drawing.c1.vegetable' },
  c2p1: { id: 'c2.boat', kind: 'prop', prompt: 'studio.c2p1', title: 'drawing.c2.boat' },
  c2p3: { id: 'c2.fish', kind: 'prop', prompt: 'studio.c2p3', title: 'drawing.c2.fish' },
  c3p1: { id: 'c3.snack', kind: 'prop', prompt: 'studio.c3p1', title: 'drawing.c3.snack' },
  c3p2: { id: 'c3.cabin', kind: 'prop', prompt: 'studio.c3p2', title: 'drawing.c3.cabin' },
  c3p4: { id: 'c3.flag', kind: 'prop', prompt: 'studio.c3p4', title: 'drawing.c3.flag' },
  c4p1: { id: 'c4.tulip', kind: 'prop', prompt: 'studio.c4p1', title: 'drawing.c4.tulip' },
  c4p3: { id: 'c4.scarecrow', kind: 'prop', prompt: 'studio.c4p3', title: 'drawing.c4.scarecrow' },
  c5p1: { id: 'c5.key', kind: 'prop', prompt: 'studio.c5p1', title: 'drawing.c5.key' },
  c5boss: { id: 'c5.crown', kind: 'prop', prompt: 'studio.c5boss', title: 'drawing.c5.crown' },
};

/**
 * What the adventure has asked the player to draw so far, in the order it asks: the helper, the hero and the
 * name once the way in is done, and a page's drawing once the page was finished or its drawing begun. From
 * the wall of pages each can be drawn again.
 */
export function askedDrawings(): Ask[] {
  const asked: Ask[] = [];
  if (settings.peek().intro >= INTRO.cover)
    asked.push(
      { id: 'helper', kind: 'helper', prompt: 'studio.helper', title: 'drawing.helper' },
      { id: 'hero', kind: 'hero', prompt: 'studio.hero', title: 'drawing.hero' },
      { id: 'name', kind: 'name', prompt: 'studio.name', title: 'drawing.name' },
    );
  const done = new Set(story.peek().done);
  for (const [page, ask] of Object.entries(PAGE_DRAWINGS))
    if (done.has(page) || getDrawing(ask.id)) asked.push(ask);
  return asked;
}

/** Pages that stamp a drawing made on an earlier page. */
export const PAGE_STAMPS: Record<string, string> = {
  c3p2: 'c3.snack',
  c3p3: 'c3.snack',
  c3boss: 'c3.snack',
  c3detour: 'c3.snack',
  c4p2: 'c4.tulip',
  c4p4: 'c4.tulip',
  c4boss: 'c4.tulip',
  c4detour: 'c4.tulip',
  c5p2: 'c5.key',
  c5p3: 'c5.key',
  c5p4: 'c5.key',
};

/** Into a page from the map: through the studio first when the page asks for a drawing it does not have yet. */
export function startPage(id: string): void {
  const page = pageById(id);
  const ask = PAGE_DRAWINGS[id];
  const play: Screen = { name: 'play', page: id };
  if (page.drawing && ask && !getDrawing(ask.id)) {
    go({ name: 'studio', id: ask.id, kind: ask.kind, prompt: ask.prompt, back: play });
  } else go(play);
}

/** Counts a finished page for today, and says whether Stip should yawn now. */
function countPage(): boolean {
  const s = settings.peek();
  const day = clockNow().day;
  const pages = (s.today.day === day ? s.today.pages : 0) + 1;
  updateSettings({ today: { day, pages } });
  return s.yawnAfter > 0 && pages % s.yawnAfter === 0;
}

/**
 * What the page finished last earned, for the screen that comes after it to tell. It is earned and written
 * the moment the last answer is given: a player who puts the iPad down before "turn the page", or taps the
 * arrow instead, has lost nothing.
 */
let earned: { page: string; trick: boolean; yawn: boolean } | null = null;

// The best height in the Ink Tower is written with the floor that passes it, not with the fall.
whenTowerClimbed((height) => {
  if (height > settings.peek().towerBest) updateSettings({ towerBest: height });
});

whenPageFinished((id) => {
  const got = { page: id, trick: false, yawn: false };
  earned = got;
  // the first stamp belongs to the first ten minutes
  if (id === 'p0' && settings.peek().intro === INTRO.stamp) return;
  if (id === 'mini' || isWorkshopPage(id)) {
    // The drawing is awake, or the monster tamed: from this answer on it lives with the creatures, whatever
    // happens to the show that follows. That is its own reward: no page is counted.
    const s = screen.peek();
    const who = s.name === 'play' ? (id === 'mini' ? s.wake : s.foe) : undefined;
    const d = who ? getDrawing(who) : undefined;
    if (d && !d.alive) saveDrawing({ ...d, alive: true, updated: Date.now(), rev: d.rev + 1 });
    return;
  }
  if (id === 'daily') {
    // one fresh page a day: the first time it is finished, the creatures learn a trick
    const day = clockNow().day;
    if (settings.peek().dailyDay !== day) {
      updateSettings({ dailyDay: day });
      got.trick = learnTrick();
    }
    countPage();
    return;
  }
  if (CHAPTER_6_PAGES.includes(id)) {
    countPage();
    return;
  }
  // a boss cut down to size teaches the creatures a trick
  if (/^c\dboss$/.test(id)) got.trick = learnTrick();
  // the story is over: the ending is owed until it has been shown
  if (id === 'c5boss') updateSettings({ endingSeen: false });
  got.yawn = countPage();
});

/**
 * "Turn the page": the page in hand is finished. Also the arrow on a finished page. `home` is the place of the
 * journey the page was reached from, when it is a page of another group: that place is where the player is.
 */
export function afterPage(id: string, home?: string): void {
  const climbedTo = tower.peek()?.height ?? 0;
  const events = endPage();
  const got = earned?.page === id ? earned : null;
  earned = null;
  if (id === 'mini') {
    // a drawing was brought to life: back to the player's own pages
    go({ name: 'pages' });
    return;
  }
  if (id === 'p0' && settings.peek().intro === INTRO.stamp) {
    advanceIntro();
    return;
  }
  if (isWorkshopPage(id)) {
    const s = screen.peek();
    go({ name: 'workshop', tamed: s.name === 'play' ? s.foe : undefined });
    return;
  }
  if (id === 'tower') {
    go({ name: 'back', news: { tower: climbedTo } });
    return;
  }
  if (id === 'daily') {
    go({ name: 'back', news: { daily: true, trick: got?.trick ?? false } });
    return;
  }
  if (CHAPTER_6_PAGES.includes(id)) {
    go({ name: 'back', news: { leftovers: true } });
    return;
  }
  const place = placeOfPage(id);
  if (place) {
    // a page of the maths journey: back to its place, where the next page has opened
    go({ name: 'place', id: home ?? place.id, done: id });
    return;
  }
  if (id === 'c5boss') {
    // the story is over: the ending, with everything the player drew
    go({ name: 'scene', id: 'ending' });
    return;
  }
  const news: MapNews = {
    from: id,
    detour: events.some((e) => e.type === 'detour'),
    opened: events.reduce((c, e) => (e.type === 'chapterOpened' ? e.chapter : c), 0),
    yawn: got?.yawn ?? false,
  };
  go({ name: 'map', news });
}

/** Leaving a page halfway: it waits on the map. */
export function leaveToMap(from?: string, home?: string): void {
  const place = from ? placeOfPage(from) : null;
  if (place) go({ name: 'place', id: home ?? place.id });
  else if (from === 'mini') go({ name: 'pages' });
  else if (isWorkshopPage(from)) go({ name: 'workshop' });
  else if (from === 'daily' || from === 'tower' || (from && CHAPTER_6_PAGES.includes(from)))
    go({ name: 'back' });
  else go(settings.peek().intro < INTRO.done ? { name: 'cover' } : { name: 'map' });
}

/** True when the story's next page can be played in this build. */
export function nextIsOpen(): boolean {
  const next = story.peek().next;
  if (!next) return false;
  return isReleased(pageById(next).chapter);
}

/** What Stip says on the map, given what just happened. */
export function mapLine(
  news: MapNews | undefined,
  canGo: boolean,
  ended: boolean,
): { key: Key; place?: number } {
  if (ended) return { key: 'map.end' };
  // with nowhere to go on to, "the rest tomorrow" would be an odd thing to say
  if (!canGo) return { key: 'map.soon' };
  if (news?.yawn) return { key: 'map.yawn' };
  if (news?.detour) return { key: 'map.detour' };
  if (news?.opened) return { key: 'map.opened', place: news.opened };
  if (news) return { key: 'map.done' };
  return { key: 'map.hello' };
}
