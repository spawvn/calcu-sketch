/**
 * What comes next: the first ten minutes (docs/PLAN.md §3.6), the way from the map into a page, and the way
 * back out of one. Screens ask here instead of deciding for themselves.
 */
import { pageById } from '../content/curriculum';
import { RELEASED } from '../content/release';
import type { DrawingKind } from '../draw/model';
import type { Key } from '../i18n';
import { clockNow, endPage, skipPrologue, story } from './game';
import { go, type MapNews, type Screen } from './nav';
import { getDrawing, settings, updateSettings } from './services';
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
  /** The Great Blot, asleep, 936 on his belly. */
  blot: 6,
  done: 7,
} as const;

/** A chapter the live game opens. Behind `?debug` everything is open. */
export const isReleased = (chapter: number): boolean => debugOn || RELEASED.chapters.includes(chapter);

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
    case INTRO.blot:
      return { name: 'scene', id: 'blot' };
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
  const step = settings.peek().intro;
  if ((id === 'arrive' && step === INTRO.arrive) || (id === 'blot' && step === INTRO.blot)) advanceIntro();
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
    updateSettings({ intro: INTRO.blot });
    go(introScreen(INTRO.blot));
  } else {
    skipPrologue();
    go({ name: 'map' });
  }
  return true;
}

/** Drawings a page asks for before its sums. What is drawn is what the page stamps. */
export const PAGE_DRAWINGS: Record<string, { id: string; kind: DrawingKind; prompt: Key }> = {
  c1p2: { id: 'c1.spot', kind: 'prop', prompt: 'studio.c1p2' },
  c1p3: { id: 'c1.vegetable', kind: 'prop', prompt: 'studio.c1p3' },
  c2p1: { id: 'c2.boat', kind: 'prop', prompt: 'studio.c2p1' },
  c2p3: { id: 'c2.fish', kind: 'prop', prompt: 'studio.c2p3' },
  c3p1: { id: 'c3.snack', kind: 'prop', prompt: 'studio.c3p1' },
  c3p4: { id: 'c3.flag', kind: 'prop', prompt: 'studio.c3p4' },
  c4p1: { id: 'c4.tulip', kind: 'prop', prompt: 'studio.c4p1' },
  c4p3: { id: 'c4.scarecrow', kind: 'prop', prompt: 'studio.c4p3' },
  c5p1: { id: 'c5.key', kind: 'prop', prompt: 'studio.c5p1' },
  c5boss: { id: 'c5.crown', kind: 'prop', prompt: 'studio.c5boss' },
};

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

/** "Turn the page": the page in hand is finished. */
export function afterPage(id: string): void {
  const events = endPage();
  if (id === 'mini') {
    // a drawing was brought to life: back to the player's own pages
    go({ name: 'pages' });
    return;
  }
  if (id === 'p0' && settings.peek().intro === INTRO.stamp) {
    advanceIntro();
    return;
  }
  if (id === 'c5boss') {
    // the story is over: the ending, with everything the player drew
    countPage();
    go({ name: 'scene', id: 'ending' });
    return;
  }
  const yawn = countPage();
  const news: MapNews = {
    from: id,
    detour: events.some((e) => e.type === 'detour'),
    opened: events.reduce((c, e) => (e.type === 'chapterOpened' ? e.chapter : c), 0),
    yawn,
  };
  go({ name: 'map', news });
}

/** Leaving a page halfway: it waits on the map. */
export function leaveToMap(from?: string): void {
  if (from === 'mini') go({ name: 'pages' });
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
