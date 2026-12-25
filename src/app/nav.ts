/** Which screen is showing. A screen is a scene on the page plus what the panel beside it holds. */
import { signal } from '@preact/signals';
import type { DrawingKind } from '../draw/model';
import type { Key } from '../i18n';

export type Screen =
  | { name: 'cover' }
  | { name: 'pages' }
  | { name: 'studio'; id: string; kind: DrawingKind; prompt: Key; back: Screen }
  | { name: 'install' }
  /** The very first screen: which language? */
  | { name: 'lang' }
  /** A short piece of story: Stip talks, the player taps on. */
  | { name: 'scene'; id: string }
  /** The map of Scribbleland. `news`: what the page just finished has changed. */
  | { name: 'map'; news?: MapNews }
  | { name: 'parent' }
  /** A page of the adventure, by its id (`p0`, `c1p1` …). */
  /** `wake` is the free-page drawing that three sums bring to life (the mini page). */
  /** `foe` is the monster the player drew for the Monster Workshop (the pages `workshop-…`). */
  /** `home` is the place of the journey to come back to, when that is not the page's own place. */
  | { name: 'play'; page: string; wake?: string; foe?: string; home?: string }
  /** The back of the sketchbook: the Creature Club, the daily page, the Leftovers. */
  | { name: 'back'; news?: BackNews }
  | { name: 'club' }
  /** The Monster Workshop: draw a monster, pick its size, take it on. `tamed`: the one that was just beaten. */
  | { name: 'workshop'; tamed?: string }
  | { name: 'homework' }
  /** Which group of school? `back`: where the way back leads, or null the first time, when there is none. */
  | { name: 'group'; back: 'journey' | 'parent' | null }
  /** The maths journey of the player's group: its places. */
  | { name: 'journey' }
  /** A place of the journey: its pages. `done`: the page that was finished just now. */
  | { name: 'place'; id: string; done?: string }
  /** The speed test of the grown-ups page: a hundred living drawings for `ms` (ten seconds unless a test asks). */
  | { name: 'speed'; ms?: number }
  | { name: 'lab' }
  /** The pictures of the skills, for looking at them (`?debug&screen=gallery`). */
  | { name: 'gallery'; only: string | null; from: number; fill: number; seed: number; big: boolean }
  | { name: 'demo' };

/** What just happened in the back pages, for Stip to tell. */
export interface BackNews {
  /** The daily page was finished just now. */
  daily?: boolean;
  /** The creatures learned a new trick. */
  trick?: boolean;
  /** A page of the Leftovers was finished. */
  leftovers?: boolean;
  /** A climb of the Ink Tower ended at this height. */
  tower?: number;
}

export interface MapNews {
  /** The page that was just finished. */
  from: string;
  /** A detour page appeared before the next place. */
  detour: boolean;
  /** The chapter that just opened, or 0. */
  opened: number;
  /** Stip suggests saving the rest for tomorrow. */
  yawn: boolean;
}

export const screen = signal<Screen>({ name: 'cover' });

export function go(s: Screen): void {
  screen.value = s;
}

/** Builds the screen that is showing afresh, after the data under it was replaced. */
export function refreshScreen(): void {
  screen.value = { ...screen.value };
}
