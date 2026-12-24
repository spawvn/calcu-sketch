/**
 * Journeys (docs/GROUPS.md §4): one sketchbook per group of school. A journey is a set of places, one for a
 * line of the program; a place is a row of pages. Places are open side by side; inside a place the pages open
 * one after another. Pure: what the places are is content (src/content/journeys.ts), this is how progress
 * through them is kept.
 */
import type { PageDef } from './pages';

/** The groups of primary school the game has a journey for. */
export type Group = 6 | 7 | 8;
export const GROUPS: readonly Group[] = [6, 7, 8];
export const isGroup = (v: unknown): v is Group => v === 6 || v === 7 || v === 8;

/** A place of a journey: a line of the program, with its pages in the order they are played. */
export interface PlaceDef {
  /** Stable: saves refer to pages by their ids, and a page's id begins with its place's. */
  id: string;
  group: Group;
  /** Which line of the program it is: its name, its sign and its colour go by this. */
  line: string;
  pages: PageDef[];
}

/** What is kept of a finished page. */
export interface PageMark {
  /** How often it was finished. */
  times: number;
  /** The best share of its stars that were painted whole, from 0 to 1. */
  best: number;
  /** The day it was last finished. */
  day: number;
}

export interface JourneyState {
  v: 1;
  group: Group;
  /** False until someone has picked the group: an older save starts in group 6 without being asked. */
  chosen: boolean;
  /** Finished pages of every group, by page id. */
  done: Record<string, PageMark>;
  /** A grown-up opened every page: none waits for the one before it. */
  allOpen: boolean;
}

export const newJourney = (): JourneyState => ({ v: 1, group: 6, chosen: false, done: {}, allOpen: false });

/** A page of a journey was finished: it counts, and its best result is kept. */
export function markPage(state: JourneyState, pageId: string, share: number, day: number): JourneyState {
  const had = state.done[pageId];
  const best = Math.max(had?.best ?? 0, Math.max(0, Math.min(1, share)));
  return {
    ...state,
    done: { ...state.done, [pageId]: { times: (had?.times ?? 0) + 1, best, day } },
  };
}

export const withGroup = (state: JourneyState, group: Group): JourneyState => ({
  ...state,
  group,
  chosen: true,
});

export interface PlaceStatus {
  total: number;
  done: number;
  /** The first page that is not finished yet, or null when the place is finished. */
  next: string | null;
  finished: boolean;
}

export function placeStatus(place: PlaceDef, state: JourneyState): PlaceStatus {
  const done = place.pages.filter((p) => state.done[p.id]).length;
  const next = place.pages.find((p) => !state.done[p.id])?.id ?? null;
  return { total: place.pages.length, done, next, finished: next === null && place.pages.length > 0 };
}

/** A page can be played when it is the first of its place, was finished before, or follows a finished one. */
export function pageOpen(place: PlaceDef, state: JourneyState, pageId: string): boolean {
  const at = place.pages.findIndex((p) => p.id === pageId);
  if (at < 0) return false;
  if (at === 0 || state.allOpen || state.done[pageId]) return true;
  const before = place.pages[at - 1];
  return !!before && !!state.done[before.id];
}

/** How a page's stars turned out, as the share that was painted whole: what `markPage` keeps. */
export const shareOf = (halves: number, planned: number): number =>
  planned > 0 ? Math.max(0, Math.min(1, halves / 2 / planned)) : 0;

/** The stars a finished page shows: one for finishing it, three when nearly every answer was right at once. */
export const starsOf = (mark: PageMark | undefined): number =>
  !mark ? 0 : mark.best >= 0.9 ? 3 : mark.best >= 0.6 ? 2 : 1;

/** How many pages of these places are finished. */
export const pagesDone = (places: readonly PlaceDef[], state: JourneyState): number =>
  places.reduce((n, p) => n + p.pages.filter((x) => state.done[x.id]).length, 0);
