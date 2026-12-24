/**
 * The release list: what the live game opens. Everything else exists only behind `?debug`.
 * A chapter or mode is added here when its milestone is done, never before (docs/PLAN.md §7.3).
 */
export interface Release {
  /** Chapters of the story that can be played, in order: 0 is the prologue. */
  chapters: number[];
  /** Back-page modes that are open. */
  modes: string[];
  /** Lines of the maths journeys of groups 6 to 8 (src/content/journeys.ts) whose places are open. */
  lines: string[];
}

export const RELEASED: Release = {
  chapters: [0, 1, 2, 3, 4, 5],
  modes: ['pages', 'club', 'daily', 'leftovers', 'workshop', 'tower', 'homework'],
  lines: ['numbers', 'written', 'fractions', 'decimals', 'percent', 'ratio', 'measure', 'data'],
};
