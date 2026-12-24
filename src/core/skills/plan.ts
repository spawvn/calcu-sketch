/**
 * Planning and picking on a page of skills (docs/GROUPS.md). The page has its own step (one or two skills,
 * asked between two levels) and older skills that come back. Where exactly on a skill's ladder an exercise is
 * asked is decided when it is picked, from the player's own rung: a page gets harder or easier as it goes.
 */
import type { Learner } from '../learner';
import type { PageDef, PageSkill, Slot } from '../pages';
import type { SkillSpec } from '../problems';
import type { Rng } from '../rng';
import type { PageSession } from '../session';
import { TUNING } from '../tuning';
import { exerciseOf, skillItem, skillOf } from './registry';
import { firstRungOf, lastRungOf, rungsOf } from './state';

export const SKILL_PAGE = {
  /** A page of skills is never shorter or longer than this, whatever the time says. */
  minExercises: 6,
  maxExercises: 12,
  /** One place in this many is a skill that comes back, when the page has any. */
  reviewEvery: 4,
  /** What an exercise takes besides its answers: the picture coming, the act-out, the next one. */
  aroundMs: 4500,
  /** Steps an exercise is planned to have on average. */
  stepsPerExercise: 1.5,
};

/** What one exercise of a page's skill is planned to take. */
function exerciseMs(p: PageSkill, pace: number): number {
  const skill = skillOf(p.skill);
  return skill.stepMs(p.from) * SKILL_PAGE.stepsPerExercise * pace + SKILL_PAGE.aroundMs;
}

/** The plan of a page of skills: a gentle start, then the page's own step with an older skill now and then. */
export function planSkillPage(
  page: PageDef,
  l: Learner,
): { slots: Slot[]; planned: number; estimateMs: number } {
  const plan = page.skills;
  if (!plan || plan.own.length === 0) return { slots: [], planned: 0, estimateMs: 0 };
  const pace = Math.max(0.6, Math.min(2.5, l.pace * l.overrun));
  const each = plan.own.reduce((sum, p) => sum + exerciseMs(p, pace), 0) / plan.own.length;
  const P = SKILL_PAGE;
  const count = Math.max(P.minExercises, Math.min(P.maxExercises, Math.round(TUNING.page.targetMs / each)));
  const slots: Slot[] = [{ r: 'skill', role: 'easy', at: 0 }];
  let own = 0;
  let review = 0;
  for (let i = 1; i < count; i++) {
    const last = i === count - 1;
    if (!last && plan.review.length > 0 && i % P.reviewEvery === 2) {
      slots.push({ r: 'skill', role: 'review', at: review++ % plan.review.length });
    } else slots.push({ r: 'skill', role: 'own', at: own++ % plan.own.length });
  }
  return { slots, planned: count, estimateMs: count * each };
}

/** The rung an exercise of a page's skill is asked at now. */
export function rungFor(s: PageSession, l: Learner, p: PageSkill, role: 'own' | 'review' | 'easy'): number {
  const skill = skillOf(p.skill);
  const floor = firstRungOf(skill, p.from);
  const ceiling = lastRungOf(skill, p.to);
  const state = l.skills[p.skill];
  const mine = state?.rung ?? 0;
  // The page starts where it starts, also for a player who has not been that far. Once the page has seen
  // the player slip down, the player's own rung counts.
  const dropped = s.dropped?.[p.skill] === true;
  // A gentle start, and what comes after three shown answers: the page's first rung, with its picture.
  if (role === 'easy') return Math.max(0, Math.min(dropped ? mine : floor, floor, ceiling));
  const rung = dropped ? mine : Math.max(mine, floor);
  return Math.max(0, Math.min(rung, ceiling));
}

/**
 * What an exercise asks, as one string: two exercises with the same sums are the same exercise, whatever
 * their pictures look like.
 */
const signature = (item: string): string =>
  JSON.stringify(exerciseOf(item).steps.map((x) => [x.tokens, x.expected]));

function makeSpec(
  s: PageSession,
  l: Learner,
  rng: Rng,
  p: PageSkill,
  role: 'own' | 'review' | 'easy',
): SkillSpec {
  const skill = skillOf(p.skill);
  const rung = rungFor(s, l, p, role);
  const at = rungsOf(skill)[rung] ?? { level: 1, support: 'bare' as const };
  // not the sum that was just there, nor one this page has had, while another can be found
  const seen = new Set(
    Object.keys(s.asked)
      .filter((id) => id.startsWith(`k:${p.skill}:`))
      .map(signature),
  );
  let item = skillItem(p.skill, at.level, at.support, rng.int(0, 0x7fffffff));
  for (let tries = 0; tries < 8 && seen.has(signature(item)); tries++)
    item = skillItem(p.skill, at.level, at.support, rng.int(0, 0x7fffffff));
  return {
    kind: 'skill',
    item,
    role: role === 'own' ? 'own' : role === 'review' ? 'review' : 'easy',
    skill: p.skill,
    level: at.level,
    support: at.support,
    rung,
  };
}

/** The next exercise of a page of skills. Changes the session it is given: the plan moves on. */
export function pickSkillNext(s: PageSession, l: Learner, rng: Rng): SkillSpec[] {
  const plan = s.page.skills;
  const first = plan?.own[0];
  if (!plan || !first) return [];
  if (s.ease) return [makeSpec(s, l, rng, first, 'easy')];
  const slot = s.plan[s.planAt];
  if (slot && slot.r === 'skill') {
    s.planAt++;
    const list = slot.role === 'review' ? plan.review : plan.own;
    return [makeSpec(s, l, rng, list[slot.at % Math.max(1, list.length)] ?? first, slot.role)];
  }
  // the plan is used up and stars are still open: more of the page's own step, in turn
  const more = plan.own[s.extras % plan.own.length] ?? first;
  s.extras++;
  return [makeSpec(s, l, rng, more, 'own')];
}
