/**
 * Every skill the game knows, by id, and the exercise behind a problem of a skill. A problem is saved as its
 * skill, level, support and seed; the exercise itself is made again from those whenever it is needed, so a
 * page picked up after a reload shows the very same sum.
 */
import type { Support } from '../items';
import { createRng } from '../rng';
import { ALL_SKILLS } from './defs';
import type { Exercise, Skill } from './types';

export const SKILLS: ReadonlyMap<string, Skill> = new Map(ALL_SKILLS.map((s) => [s.id, s]));

export function skillOf(id: string): Skill {
  const s = SKILLS.get(id);
  if (!s) throw new Error(`Not a skill: ${id}`);
  return s;
}

export const hasSkill = (id: string): boolean => SKILLS.has(id);

/** The item id of one exercise: `k:frac.name:2s:1x9f` is level 2 with its picture, seed 1x9f. */
export const skillItem = (skill: string, level: number, support: Support, seed: number): string =>
  `k:${skill}:${level}${support === 'bare' ? 'b' : 's'}:${(seed >>> 0).toString(36)}`;

export interface SkillRef {
  skill: string;
  level: number;
  support: Support;
  seed: number;
}

/** Reads a skill item id, or null for any other item. */
export function readSkillItem(item: string): SkillRef | null {
  const m = /^k:([a-z0-9.]+):(\d+)([bs]):([0-9a-z]+)$/i.exec(item);
  if (!m) return null;
  const seed = Number.parseInt(m[4] as string, 36);
  if (!Number.isFinite(seed)) return null;
  return { skill: m[1] as string, level: Number(m[2]), support: m[3] === 'b' ? 'bare' : 'see', seed };
}

const cache = new Map<string, Exercise>();
const CACHE_MAX = 64;

/** The exercise of a skill item. Throws on an item that is not one, or whose skill no longer exists. */
export function exerciseOf(item: string): Exercise {
  const hit = cache.get(item);
  if (hit) return hit;
  const ref = readSkillItem(item);
  if (!ref) throw new Error(`Not a skill item: ${item}`);
  const skill = skillOf(ref.skill);
  const level = Math.max(1, Math.min(skill.levels, ref.level));
  const ex = skill.make(level, ref.support, createRng(`${ref.skill}:${level}:${ref.support}:${ref.seed}`));
  if (ex.steps.length === 0) throw new Error(`An exercise without steps: ${item}`);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(item, ex);
  return ex;
}
