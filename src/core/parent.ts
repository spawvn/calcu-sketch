/**
 * The numbers on the parent page (docs/PLAN.md §2 and §4.5), as pure functions over the learner model and the
 * answer log. Codes and numbers only: the wording is the screen's.
 */
import type { AnswerLog, LogEntry } from './events';
import { DIV_FACTS, divId, MUL_FACTS, mulId, type Support } from './items';
import { type Group, type JourneyState, type PlaceDef, starsOf } from './journey';
import { factIsSecure, factOf, isKnown, type Learner, type MethodStep } from './learner';
import { hasSkill, skillOf } from './skills/registry';
import { rungsOf } from './skills/state';
import { TUNING } from './tuning';

/** The learning targets of §2. */
export type SkillId =
  'tables' | 'divisionFacts' | 'tensAndHundreds' | 'smallSplits' | 'bigSplits' | 'remainders';

export const SKILLS: readonly SkillId[] = [
  'tables',
  'divisionFacts',
  'tensAndHundreds',
  'smallSplits',
  'bigSplits',
  'remainders',
];

export interface SkillStatus {
  skill: SkillId;
  /** 'notStarted': nothing answered yet. 'secure': the target of §2 is met, on answers without a picture. */
  status: 'notStarted' | 'learning' | 'secure';
  /** How far along, as two numbers the screen can show: 31 of 36 facts, 7 of the last 10 problems. */
  done: number;
  outOf: number;
}

const status = (started: boolean, secure: boolean): SkillStatus['status'] =>
  !started ? 'notStarted' : secure ? 'secure' : 'learning';

function factsStatus(l: Learner, skill: 'tables' | 'divisionFacts'): SkillStatus {
  const facts = skill === 'tables' ? MUL_FACTS : DIV_FACTS;
  const started = facts.some((id) => isKnown(factOf(l, id)));
  const done = facts.filter((id) => factIsSecure(factOf(l, id))).length;
  return {
    skill,
    status: status(started, done === facts.length),
    done,
    outOf: facts.length,
  };
}

function splitStatus(l: Learner, skill: 'smallSplits' | 'bigSplits'): SkillStatus {
  const S = TUNING.secure;
  const m = l.method[skill === 'smallSplits' ? 'small' : 'big'];
  // A small split counts with a freely chosen cut (level 2 and up), a big one in the written layout (level 4 and up).
  const level = skill === 'smallSplits' ? S.smallSplitLevel : S.bigSplitLevel;
  const last = m.recent.slice(-S.splitWindow);
  const done = last.filter((p) => p.clean && p.level >= level).length;
  return {
    skill,
    status: status(m.played > 0, done >= S.splitClean),
    done,
    outOf: S.splitWindow,
  };
}

/** Where one skill stands against its target in §2. */
export function skillStatus(l: Learner, skill: SkillId): SkillStatus {
  const S = TUNING.secure;
  switch (skill) {
    case 'tables':
    case 'divisionFacts':
      return factsStatus(l, skill);
    case 'tensAndHundreds': {
      // 85% first try over the last 20, counted on sums shown without a picture.
      const last = l.tens.bare;
      const done = last.filter(Boolean).length;
      const secure = last.length >= S.tensWindow && done >= S.tensRate * S.tensWindow;
      const started = l.tens.mul.asked + l.tens.div.asked > 0;
      return { skill, status: status(started, secure), done, outOf: S.tensWindow };
    }
    case 'smallSplits':
    case 'bigSplits':
      return splitStatus(l, skill);
    case 'remainders': {
      const done = l.rem.recent.filter(Boolean).length;
      const secure = done >= S.splitClean;
      return {
        skill,
        status: status(l.rem.played > 0, secure),
        done,
        outOf: S.splitWindow,
      };
    }
  }
}

/** The ladder of the parent page: every skill of §2 with its status. */
export function skillStatuses(l: Learner): SkillStatus[] {
  return SKILLS.map((skill) => skillStatus(l, skill));
}

export interface GridCell {
  /** The cell a × b, both from 1 to 10. */
  a: number;
  b: number;
  product: number;
  /** The fact's item id. A fact and its turn-around share one. */
  item: string;
  /** False for × 1 and × 10: those are only ever easy wins and have no box. */
  tracked: boolean;
  /** The strength box, 0 to 5. Null when the fact is not tracked or the engine has nothing on it yet. */
  strength: number | null;
  secure: boolean;
  /** First tries so far, and how many of them were missed. */
  asked: number;
  misses: number;
}

/** The 10 × 10 times-table grid, row by row, coloured by strength. */
export function timesTableGrid(l: Learner): GridCell[][] {
  const rows: GridCell[][] = [];
  for (let a = 1; a <= 10; a++) {
    const row: GridCell[] = [];
    for (let b = 1; b <= 10; b++) {
      const item = mulId(a, b);
      const tracked = a >= 2 && a <= 9 && b >= 2 && b <= 9;
      const f = factOf(l, item);
      row.push({
        a,
        b,
        product: a * b,
        item,
        tracked,
        strength: tracked && isKnown(f) ? f.box : null,
        secure: tracked && factIsSecure(f),
        asked: f.asked,
        misses: f.misses,
      });
    }
    rows.push(row);
  }
  return rows;
}

/** A cell's history: every logged answer to that fact, as itself or inside a longer problem, oldest first. */
export function factHistory(log: readonly LogEntry[], item: string): AnswerLog[] {
  return log.filter((e): e is AnswerLog => e.kind === 'answer' && e.item === item);
}

/** The division facts that belong to a cell of the grid, for showing both next to it. */
export function divisionFactsOf(a: number, b: number): string[] {
  return a === b ? [divId(a * b, a)] : [divId(a * b, a), divId(a * b, b)];
}

export interface StepSlips {
  step: MethodStep;
  /** First tries at this kind of step, and how many were missed. */
  tries: number;
  misses: number;
  /** Misses over tries, or 0 before the first try. */
  rate: number;
}

export interface DivisionSlips {
  /** Cuts, subtractions (what is left), shares and totals, small and big splits together. */
  steps: StepSlips[];
  /** The weakest link, once there are enough tries to say so. */
  most: MethodStep | null;
}

const METHOD_STEPS: readonly MethodStep[] = ['cut', 'left', 'share', 'total'];
const ENOUGH_TRIES = 5;

/** Where slips happen in the division method. */
export function divisionSlips(l: Learner): DivisionSlips {
  const steps = METHOD_STEPS.map((step): StepSlips => {
    const tries = l.method.small.steps[step].n + l.method.big.steps[step].n;
    const misses = l.method.small.steps[step].miss + l.method.big.steps[step].miss;
    return { step, tries, misses, rate: tries > 0 ? misses / tries : 0 };
  });
  const ranked = steps.filter((s) => s.tries >= ENOUGH_TRIES && s.misses > 0).sort((x, y) => y.rate - x.rate);
  return { steps, most: ranked[0]?.step ?? null };
}

export interface TrickyFact {
  item: string;
  misses: number;
  asked: number;
  box: number;
}

/** "Tricky right now": the most-missed facts that are not yet strong, most missed first. */
export function trickyFacts(l: Learner, count = 5): TrickyFact[] {
  return [...MUL_FACTS, ...DIV_FACTS]
    .map((item) => ({ item, f: factOf(l, item) }))
    .filter(({ f }) => f.misses > 0 && f.box < TUNING.box.max - 1)
    .sort((x, y) => y.f.misses - x.f.misses || x.f.box - y.f.box || y.f.last - x.f.last)
    .slice(0, count)
    .map(({ item, f }) => ({ item, misses: f.misses, asked: f.asked, box: f.box }));
}

export interface WeekStats {
  /** Days with at least one answer, among the seven days ending today. */
  days: number;
  /** Pages finished. */
  pages: number;
  /** Page time of those pages, in minutes: the maths part. Drawing minutes are counted by the drawing side. */
  mathsMinutes: number;
  /** Numbers confirmed. */
  answers: number;
  firstTries: number;
  firstRight: number;
  /** First tries right over first tries, or null without any. */
  firstTryRate: number | null;
}

/** "This week": the seven days ending today. */
export function weekStats(log: readonly LogEntry[], today: number): WeekStats {
  const days = new Set<number>();
  let pages = 0;
  let ms = 0;
  let answers = 0;
  let firstTries = 0;
  let firstRight = 0;
  for (const e of log) {
    if (e.day > today || e.day <= today - 7) continue;
    if (e.kind === 'page') {
      pages++;
      ms += e.ms;
      continue;
    }
    days.add(e.day);
    answers++;
    if (e.try === 'first') {
      firstTries++;
      if (e.right) firstRight++;
    }
  }
  return {
    days: days.size,
    pages,
    mathsMinutes: Math.round(ms / 6000) / 10,
    answers,
    firstTries,
    firstRight,
    firstTryRate: firstTries > 0 ? firstRight / firstTries : null,
  };
}

// The journeys

export interface PlaceProgress {
  place: string;
  line: string;
  pages: number;
  done: number;
  /** Stars earned on its pages, of three a page. */
  stars: number;
  status: 'notStarted' | 'learning' | 'secure';
}

export interface JourneyProgress {
  group: Group;
  places: PlaceProgress[];
  pages: number;
  done: number;
  stars: number;
}

/** How far a group's journey is: pages finished and stars earned, place by place. */
export function journeyProgress(
  group: Group,
  places: readonly PlaceDef[],
  state: JourneyState,
): JourneyProgress {
  const rows = places.map((p): PlaceProgress => {
    const marks = p.pages.map((page) => state.done[page.id]);
    const done = marks.filter(Boolean).length;
    return {
      place: p.id,
      line: p.line,
      pages: p.pages.length,
      done,
      stars: marks.reduce((n, m) => n + starsOf(m), 0),
      status: done === 0 ? 'notStarted' : done < p.pages.length ? 'learning' : 'secure',
    };
  });
  const sum = (of: (r: PlaceProgress) => number): number => rows.reduce((n, r) => n + of(r), 0);
  return {
    group,
    places: rows,
    pages: sum((r) => r.pages),
    done: sum((r) => r.done),
    stars: sum((r) => r.stars),
  };
}

export interface JourneySkill {
  skill: string;
  /** 'hard': most of the last sums needed a second try or a tip. 'well': nearly all were right at once. */
  status: 'hard' | 'practising' | 'well';
  /** Where the player is on the skill's ladder. */
  level: number;
  levels: number;
  support: Support;
  /** Of the last sums (ten at most), how many were right at once and without a tip. */
  clean: number;
  outOf: number;
  lastDay: number;
}

const JOURNEY = {
  /** The sums a skill is judged on: the last ten. */
  window: 10,
  /** Fewer than this says nothing yet. */
  enough: 3,
  hardBelow: 0.5,
  wellFrom: 0.8,
};

/**
 * The skills of the journeys that were played, the hard ones first and then the ones played last. A skill is
 * hard when fewer than half of its last sums were clean, and goes well when four in five were. One rule that
 * a grown-up can be told in a line: the ladder's own rule (two shaky sums out of three) flips too easily to
 * be read as "hard".
 */
export function journeySkills(l: Learner): JourneySkill[] {
  const order = { hard: 0, practising: 1, well: 2 };
  return Object.entries(l.skills ?? {})
    .filter(([id, st]) => hasSkill(id) && st.played > 0)
    .map(([id, st]): JourneySkill => {
      const skill = skillOf(id);
      const rungs = rungsOf(skill);
      const rung = rungs[Math.max(0, Math.min(rungs.length - 1, st.rung))];
      const recent = st.recent.slice(-JOURNEY.window);
      const clean = recent.filter((r) => r.clean).length;
      const rate = recent.length ? clean / recent.length : 0;
      const status =
        recent.length < JOURNEY.enough
          ? 'practising'
          : rate < JOURNEY.hardBelow
            ? 'hard'
            : rate >= JOURNEY.wellFrom
              ? 'well'
              : 'practising';
      return {
        skill: id,
        status,
        level: rung?.level ?? 1,
        levels: skill.levels,
        support: rung?.support ?? 'bare',
        clean,
        outOf: recent.length,
        lastDay: st.lastDay,
      };
    })
    .sort(
      (a, b) => order[a.status] - order[b.status] || b.lastDay - a.lastDay || a.skill.localeCompare(b.skill),
    );
}
