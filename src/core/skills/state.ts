/**
 * What the game remembers about a skill, and how it moves. A skill is climbed rung by rung: each level first
 * with its picture, then without ("see", then "bare"), then the next level. Two clean exercises in a row go up
 * a rung; two shaky ones out of the last three go down one. The same idea as the method levels of the
 * divisions (docs/PLAN.md §4.3), one ladder for every skill.
 */
import type { Support } from '../items';
import type { Skill } from './types';

export interface SkillState {
  /** The player's own rung on the skill's ladder, from 0. */
  rung: number;
  /** Clean exercises in a row at the player's own rung or higher. */
  cleanRun: number;
  /** The last three exercises: true for a shaky one. */
  lastThree: boolean[];
  /** The last 20 exercises: the rung they were played at, and whether they were clean. */
  recent: { rung: number; clean: boolean }[];
  played: number;
  /** The page and the day it was last played on. */
  lastPage: number;
  lastDay: number;
}

export interface Rung {
  level: number;
  support: Support;
}

export const SKILL_TUNING = {
  /** Clean exercises in a row that move a skill up a rung. */
  upAfterClean: 2,
  /** This many shaky exercises among the last `downWindow` move it down. */
  downAfterShaky: 2,
  downWindow: 3,
  recentWindow: 20,
  /** Secure: this many of the last `secureWindow` exercises at the top rung asked for were clean. */
  secureWindow: 5,
  secureClean: 4,
};

const ladders = new Map<string, Rung[]>();

/** The ladder of a skill: every level with its picture first (when it has one), then bare. */
export function rungsOf(skill: Skill): Rung[] {
  const hit = ladders.get(skill.id);
  if (hit) return hit;
  const out: Rung[] = [];
  for (let level = 1; level <= skill.levels; level++) {
    if (skill.pictured(level)) out.push({ level, support: 'see' });
    out.push({ level, support: 'bare' });
  }
  ladders.set(skill.id, out);
  return out;
}

/** The first rung of a level: where a page that starts at that level starts. */
export function firstRungOf(skill: Skill, level: number): number {
  const at = rungsOf(skill).findIndex((r) => r.level >= level);
  return at < 0 ? rungsOf(skill).length - 1 : at;
}

/** The last rung of a level: the level without its picture. */
export function lastRungOf(skill: Skill, level: number): number {
  const rungs = rungsOf(skill);
  let at = 0;
  rungs.forEach((r, i) => {
    if (r.level <= level) at = i;
  });
  return at;
}

export const newSkillState = (): SkillState => ({
  rung: 0,
  cleanRun: 0,
  lastThree: [],
  recent: [],
  played: 0,
  lastPage: 0,
  lastDay: 0,
});

export interface SkillChange {
  skill: string;
  from: number;
  to: number;
}

const push = <T>(list: T[], item: T, cap: number): void => {
  list.push(item);
  while (list.length > cap) list.shift();
};

/**
 * Books one finished exercise. `playedAt` is the rung it was asked at: a page may ask above the player's own
 * rung (a group 8 page does not start at the beginning of a skill), and a clean exercise up there brings the
 * player's own rung along.
 */
export function recordSkill(
  state: SkillState,
  skill: Skill,
  playedAt: number,
  clean: boolean,
  pageNo: number,
  day: number,
): SkillChange | null {
  const T = SKILL_TUNING;
  const top = rungsOf(skill).length - 1;
  const from = state.rung;
  state.played++;
  state.lastPage = pageNo;
  state.lastDay = day;
  push(state.recent, { rung: playedAt, clean }, T.recentWindow);
  push(state.lastThree, !clean, T.downWindow);
  if (clean) {
    if (playedAt > state.rung) {
      // asked above the player's own rung and done cleanly: that is where the player is
      state.rung = Math.min(top, playedAt);
      state.cleanRun = 1;
    } else if (playedAt === state.rung) state.cleanRun++;
    if (state.cleanRun >= T.upAfterClean && state.rung < top) {
      state.rung++;
      state.cleanRun = 0;
      state.lastThree = [];
    }
  } else {
    state.cleanRun = 0;
    const shaky = state.lastThree.filter(Boolean).length;
    if (shaky >= T.downAfterShaky) {
      // down from where the trouble was, not from a rung the player never stood on
      state.rung = Math.max(0, Math.min(state.rung, playedAt) - 1);
      state.lastThree = [];
    }
  }
  return state.rung === from ? null : { skill: skill.id, from, to: state.rung };
}

/** True when the last exercises at this rung or higher were nearly all clean. */
export function isSecureAt(state: SkillState | undefined, rung: number): boolean {
  if (!state) return false;
  const T = SKILL_TUNING;
  const at = state.recent.filter((r) => r.rung >= rung).slice(-T.secureWindow);
  return at.length >= T.secureClean && at.filter((r) => r.clean).length >= T.secureClean;
}
