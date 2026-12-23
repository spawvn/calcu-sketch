/**
 * The simulated learners (docs/PLAN.md §6.5): seven scripted children play the whole story through src/core.
 *
 * The default run is small so that `npm test` stays fast. Set SIM_RUNS to play thousands of stories per
 * profile and to print the numbers: `SIM_RUNS=2000 npx vitest run tests/sim`.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { PROFILE_NAMES, PROFILES, type ProfileName } from './profiles';
import { playStory, type StoryRun } from './runner';
import { type PageMean, type ProfileStats, pageTable, summarise, table } from './stats';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const LONG = env.SIM_RUNS !== undefined;
const RUNS = Math.max(2, Number(env.SIM_RUNS ?? 20));
const TIMEOUT = LONG ? 60 * 60_000 : 60_000;

/** The story has 26 pages, and each of the four gates can add three detours. */
const STORY_PAGES = 26;
const MOST_PAGES = STORY_PAGES + 12;

/** The band the first-try rate of a page should sit in (§6.5), around the 85% the engine steers for. */
const BAND = { low: 0.75, high: 0.92 };

const runsOf = new Map<ProfileName, StoryRun[]>();
const statsOf = new Map<ProfileName, ProfileStats>();

/** Plays the stories of one profile once, however many tests ask. A page that cannot be finished throws here. */
function play(name: ProfileName): { runs: StoryRun[]; stats: ProfileStats } {
  let runs = runsOf.get(name);
  let stats = statsOf.get(name);
  if (!runs || !stats) {
    runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(playStory(PROFILES[name], 1000 + i));
    stats = summarise(name, runs);
    runsOf.set(name, runs);
    statsOf.set(name, stats);
  }
  return { runs, stats };
}

/**
 * Pages whose first-try rate lies outside the band by more than chance explains: three standard errors, each
 * play of the page counting as one sample. With thousands of runs that margin shrinks to a fraction of a point.
 */
function outsideBand(pages: PageMean[]): string[] {
  return pages
    .filter(
      (p) =>
        p.firstTryRate + 3 * p.standardError < BAND.low || p.firstTryRate - 3 * p.standardError > BAND.high,
    )
    .map((p) => `${p.id} ${(p.firstTryRate * 100).toFixed(1)}% (±${(p.standardError * 100).toFixed(1)})`);
}

/** The pages after placement: everything but the prologue and the first two pages of chapter 1. */
const afterPlacement = (stats: ProfileStats): PageMean[] =>
  stats.perPage.filter((p) => p.id !== 'c1p1' && p.id !== 'c1p2');

describe('simulated learners', () => {
  afterAll(() => {
    if (!LONG) return;
    const all = PROFILE_NAMES.map((name) => play(name).stats);
    console.log(`\n${table(all)}\n`);
    for (const s of all) console.log(`${pageTable(s)}\n`);
  });

  it(
    'knows everything: every table is placed by the probes, no detours, exactly 26 pages',
    () => {
      const { runs, stats } = play('knowsEverything');
      expect(stats.minPlacedTables).toBe(8);
      expect(stats.minPlacedDivTables).toBe(8);
      expect(stats.detoursMax).toBe(0);
      expect(stats.pagesMin).toBe(STORY_PAGES);
      expect(stats.pagesMax).toBe(STORY_PAGES);
      expect(stats.firstTryRate).toBe(1);
      for (const run of runs) expect(run.story.ended).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'typical: first-try rate per page in the band after placement, pages of the right length',
    () => {
      const { stats } = play('typical');
      expect(outsideBand(afterPlacement(stats))).toEqual([]);
      expect(stats.medianMinutes).toBeGreaterThanOrEqual(2.5);
      expect(stats.medianMinutes).toBeLessThanOrEqual(4.5);
      expect(stats.maxFactMinutes).toBeLessThanOrEqual(6);
      expect(stats.maxCutShareMinutes).toBeLessThanOrEqual(8);
      expect(stats.pagesMax).toBeLessThanOrEqual(MOST_PAGES);
    },
    TIMEOUT,
  );

  it(
    'struggler: the same band from the third page on, more pictures and repairs than typical, the story ends',
    () => {
      const { runs, stats } = play('struggler');
      const typical = play('typical').stats;
      expect(outsideBand(afterPlacement(stats))).toEqual([]);
      expect(stats.pictureShare).toBeGreaterThan(typical.pictureShare);
      expect(stats.repairsPerPage).toBeGreaterThan(typical.repairsPerPage);
      expect(stats.pagesMax).toBeLessThanOrEqual(MOST_PAGES);
      for (const run of runs) expect(run.story.ended).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'guesser: never stuck, no fact ever leaves box 0 or 1, three detours at every gate',
    () => {
      const { runs, stats } = play('guesser');
      expect(stats.topBox).toBeLessThanOrEqual(1);
      expect(stats.minDetoursPerGate).toEqual([3, 3, 3, 3]);
      expect(stats.pagesMin).toBe(MOST_PAGES);
      expect(stats.pagesMax).toBe(MOST_PAGES);
      for (const run of runs) expect(run.story.ended).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'echo: no fact passes box 1, nothing becomes secure',
    () => {
      const { runs, stats } = play('echo');
      expect(stats.topBox).toBeLessThanOrEqual(1);
      expect(stats.maxSecureFacts).toBe(0);
      expect(stats.maxSecureSkills).toBe(0);
      for (const run of runs) expect(run.story.ended).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'copier: never stuck, no mastery, about twice the confirmed numbers per page',
    () => {
      const { runs, stats } = play('copier');
      const typical = play('typical').stats;
      expect(stats.topBox).toBeLessThanOrEqual(1);
      expect(stats.maxSecureFacts).toBe(0);
      expect(stats.maxSecureSkills).toBe(0);
      expect(stats.topSmallLevel).toBe(1);
      expect(stats.topBigLevel).toBe(1);
      expect(stats.minDetoursPerGate).toEqual([3, 3, 3, 3]);
      const ratio = stats.answersPerPage / typical.answersPerPage;
      expect(ratio).toBeGreaterThan(1.5);
      expect(ratio).toBeLessThan(2.5);
      for (const run of runs) expect(run.story.ended).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'digit-swapper: every reversed answer is recognised as swapped digits, never stuck',
    () => {
      const { runs, stats } = play('digitSwapper');
      expect(stats.swapsTyped).toBeGreaterThan(RUNS * 10);
      expect(stats.swapsRecognised).toBe(stats.swapsTyped);
      expect(stats.pagesMax).toBeLessThanOrEqual(MOST_PAGES);
      for (const run of runs) expect(run.story.ended).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'every profile: the story ends, and at least 60% of adventure time is maths',
    () => {
      for (const name of PROFILE_NAMES) {
        const { stats } = play(name);
        expect(stats.pagesMax, name).toBeLessThanOrEqual(MOST_PAGES);
        expect(stats.mathsShare, name).toBeGreaterThanOrEqual(0.6);
        expect(stats.mathsShareWithDrawing, name).toBeGreaterThanOrEqual(0.6);
      }
    },
    TIMEOUT,
  );
});
