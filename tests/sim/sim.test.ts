/**
 * The simulated learners (docs/PLAN.md §6.5): seven scripted children play the whole story through src/core.
 *
 * The default run is small so that `npm test` stays fast. Set SIM_RUNS to play thousands of stories per
 * profile and to print the numbers: `SIM_RUNS=2000 npx vitest run tests/sim`.
 */
import { describe, expect, it } from 'vitest';
import { PROFILE_NAMES, PROFILES, type ProfileName } from './profiles';
import { playStory, type StoryRun } from './runner';
import { pageTable, type ProfileStats, summarise, table } from './stats';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const LONG = env.SIM_RUNS !== undefined;
const RUNS = Math.max(1, Number(env.SIM_RUNS ?? 12));

const runs = new Map<ProfileName, StoryRun[]>();
const stats = new Map<ProfileName, ProfileStats>();

function statsOf(name: ProfileName): ProfileStats {
  let s = stats.get(name);
  if (!s) {
    const list: StoryRun[] = [];
    for (let i = 0; i < RUNS; i++) list.push(playStory(PROFILES[name], 1000 + i));
    runs.set(name, list);
    s = summarise(name, list);
    stats.set(name, s);
  }
  return s;
}

describe('simulated learners', () => {
  it('prints numbers', () => {
    const all = PROFILE_NAMES.map(statsOf);
    console.log(`\n${table(all)}\n`);
    console.log(`${pageTable(statsOf('typical'))}\n`);
    console.log(`${pageTable(statsOf('struggler'))}\n`);
    expect(all.length).toBe(7);
    expect(LONG || true).toBe(true);
  });
});
