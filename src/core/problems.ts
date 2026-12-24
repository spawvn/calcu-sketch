/**
 * Problems and their steps. A problem is a list of typed-number steps: one for a fact, three for a split
 * multiplication, as many as the cut takes for a division. This file knows what each step asks, what number
 * completes it, and what a wrong number means. It knows nothing about learners or pages.
 */
import { ladder as ladderOf, notches as notchesOf, type Rung } from './cut';
import {
  activeDivision,
  applyDivision,
  type DivEffect,
  type DivState,
  type DivVerdict,
  divisionLayout,
  divisionStep,
  hasNotches,
  judgeDivision,
  type LayoutLine,
  newDivision,
} from './division';
import { type Classified, classifyProduct, classifyShare, classifyTotal } from './errors';
import {
  type Hint,
  hintForCut,
  hintForLeft,
  hintForProduct,
  hintForQuotient,
  hintForRest,
  hintForTensDiv,
  hintForTensMul,
  hintForTotal,
} from './hints';
import { digitsOf, type MethodLevel, mulId, parseItem, type Support, tensMulId } from './items';
import { same } from './skills/num';
import { exerciseOf } from './skills/registry';
import type { Exercise, ExStep, Slip } from './skills/types';

/** What the page draws for a sum before the answer: structure, never a total (docs/PLAN.md §3.4). */
export type Picture = 'rows' | 'groups' | 'tenStacks' | 'hundredStacks' | 'sharing' | 'measuring' | 'none';

/** Things the player may open or do before answering. Using one makes the answer a slow one. */
export type Tool = 'hand' | 'ladder' | 'scratch';

/** Why a problem is on the page. */
export type Role = 'new' | 'own' | 'review' | 'repair' | 'again' | 'easy' | 'probe' | 'taught' | 'tutorial';

/** A sum with one answer: a table fact, an easy win, or a tens or hundreds sum. */
export interface FactSpec {
  kind: 'fact';
  /** `m:`, `d:`, `tm:` or `td:`. */
  item: string;
  role: Role;
  op: 'mul' | 'div';
  /** The sum as shown: x × y (x rows of y, or x groups of y) or x : y. */
  x: number;
  y: number;
  answer: number;
  support: Support;
  picture: Picture;
  /** Its family partner's answer is still on screen: logged as taught, moves no box. */
  taught: boolean;
  /** The item whose picture stays on screen beside this one (a turn-around, a family, an anchor fact). */
  beside: string | null;
  /** The prologue's first stamp: row one is stamped by hand. */
  firstStamp: boolean;
}

/** 6 × 14 in two colours: both parts are typed, then the total. */
export interface SplitMulSpec {
  kind: 'splitMul';
  item: string;
  role: Role;
  a: number;
  b: number;
}

/** A division by splitting, with or without a rest. */
export interface DivisionSpec {
  kind: 'division';
  /** `sp:` or `rd:`. */
  item: string;
  role: Role;
  whole: number;
  divisor: number;
  /** The level it is shown at: the lower of the page's ceiling and the player's own level. */
  level: MethodLevel;
}

/** Filling in Stip's ladder for a divisor: 10 × 4 = ▢, 20 × 4 = ▢ … */
export interface LadderSpec {
  kind: 'ladder';
  item: string;
  role: Role;
  divisor: number;
  /** 10, 20, 30 … and 100, 200 when the hundreds are asked. */
  rungs: number[];
}

/** An exercise of a skill (src/core/skills): the item id holds its skill, level, support and seed. */
export interface SkillSpec {
  kind: 'skill';
  /** `k:skill:level+support:seed`. */
  item: string;
  role: Role;
  skill: string;
  level: number;
  support: Support;
  /** The rung of the skill's ladder it is asked at. */
  rung: number;
}

export type ProblemSpec = FactSpec | SplitMulSpec | DivisionSpec | LadderSpec | SkillSpec;

export interface ProblemState {
  spec: ProblemSpec;
  /** The step in hand, for problems with a fixed list of steps. */
  at: number;
  /** Numbers typed so far (the parts of a split multiplication, the rungs of a ladder). */
  values: number[];
  div: DivState | null;
  done: boolean;
}

export type StepKind =
  'fact' | 'part' | 'rung' | 'total' | 'answer' | 'rest' | 'cut' | 'left' | 'share' | 'skill';

export interface Step {
  kind: StepKind;
  /** The sum. Without a '?' the box follows it; with one, the '?' is the box. */
  tokens: string[];
  /** The number that completes the step. For a cut: the tidy school cut (any fair chunk is accepted). */
  expected: number;
  /** The fact or tens sum this step is evidence for, if any. */
  item: string | null;
  /** Names the step for counting misses: the item id when there is one, else a name inside the problem. */
  key: string;
  /** True when `key` is an item id, shared by every appearance of that item on the page. */
  keyIsItem: boolean;
  tools: Tool[];
  /** The numpad accepts one digit more than the answer needs. */
  maxDigits: number;
  /** Digits the box takes behind the comma. 0 everywhere but in the exercises of a skill. */
  places: number;
  /** A strip shown at Half-see: ▢ × 7 = 42 for 42 : 7, 4 × 3 = 12 for 4 × 30. */
  strip: string[] | null;
}

/** The exercise behind a skill problem, and its step in hand (the last one once the problem is done). */
export function skillStep(p: ProblemState): { exercise: Exercise; step: ExStep } | null {
  if (p.spec.kind !== 'skill') return null;
  const exercise = exerciseOf(p.spec.item);
  const step = exercise.steps[Math.min(p.at, exercise.steps.length - 1)] as ExStep;
  return { exercise, step };
}

/** What Stip can say about a wrong number in an exercise of a skill, when it is one the skill names. */
export function slipOf(p: ProblemState, typed: number): Slip | null {
  const s = skillStep(p);
  return s?.step.slips.find((x) => same(x.typed, typed)) ?? null;
}

export type Verdict = DivVerdict;

const str = (...parts: (string | number)[]): string[] => parts.map(String);

export function newProblem(spec: ProblemSpec): ProblemState {
  const div = spec.kind === 'division' ? newDivision(spec.whole, spec.divisor, spec.level) : null;
  return { spec, at: 0, values: [], div, done: false };
}

/** The parts of a split multiplication: 4 × 67 → 4 × 60 and 4 × 7. */
function splitParts(spec: SplitMulSpec): [number, number] {
  return [spec.b - (spec.b % 10), spec.b % 10];
}

function factStrip(spec: FactSpec): string[] | null {
  if (spec.support !== 'half') return null;
  const item = parseItem(spec.item);
  if (item.kind === 'div') return str('?', '×', spec.y, '=', spec.x);
  if (item.kind === 'tensMul') return str(item.a, '×', item.digit, '=', item.a * item.digit);
  if (item.kind === 'tensDiv') return str(item.divisor * item.digit, ':', item.divisor, '=', item.digit);
  return null;
}

function factTools(spec: FactSpec): Tool[] {
  const tens = spec.item.startsWith('t');
  const tools: Tool[] = [];
  if (spec.support === 'see' || spec.firstStamp) tools.push('hand');
  if (tens) tools.push('scratch');
  return tools;
}

/** The item a part of a split multiplication or a ladder rung is evidence for. */
function productItem(a: number, b: number): string | null {
  const [small, big] = a <= b ? [a, b] : [b, a];
  if (big <= 10) return mulId(small, big);
  return small >= 1 && small <= 9 && big % 10 === 0 ? tensMulId(small, big) : null;
}

/** The step in hand. Throws when the problem is finished. */
export function stepOf(p: ProblemState): Step {
  const { spec } = p;
  const make = (
    kind: StepKind,
    tokens: string[],
    expected: number,
    item: string | null,
    localKey: string,
    tools: Tool[],
    strip: string[] | null = null,
  ): Step => ({
    kind,
    tokens,
    expected,
    item,
    key: item ?? localKey,
    keyIsItem: item !== null,
    tools,
    maxDigits: digitsOf(expected) + 1,
    places: 0,
    strip,
  });

  switch (spec.kind) {
    case 'fact':
      return make(
        'fact',
        str(spec.x, spec.op === 'mul' ? '×' : ':', spec.y),
        spec.answer,
        spec.item,
        'fact',
        factTools(spec),
        factStrip(spec),
      );
    case 'splitMul': {
      const [tens, ones] = splitParts(spec);
      if (p.at === 0)
        return make('part', str(spec.a, '×', tens), spec.a * tens, productItem(spec.a, tens), 'part0', [
          'scratch',
        ]);
      if (p.at === 1)
        return make('part', str(spec.a, '×', ones), spec.a * ones, productItem(spec.a, ones), 'part1', [
          'scratch',
        ]);
      return make('total', str(spec.a * tens, '+', spec.a * ones), spec.a * spec.b, null, 'total', [
        'scratch',
      ]);
    }
    case 'ladder': {
      const times = spec.rungs[p.at] ?? 10;
      return make(
        'rung',
        str(times, '×', spec.divisor),
        times * spec.divisor,
        productItem(spec.divisor, times),
        `rung${p.at}`,
        [],
      );
    }
    case 'division': {
      const div = p.div;
      if (!div) throw new Error('A division without its state');
      const s = divisionStep(div);
      const active = activeDivision(div);
      const tools: Tool[] = ['scratch'];
      if (s.kind === 'cut' && !active.isSub && (active.level === 2 || active.level === 3))
        tools.unshift('ladder');
      const step = make(s.kind, s.tokens, s.expected, s.item, s.key, tools);
      if (s.kind === 'cut') step.maxDigits = digitsOf(active.left) + 1;
      return step;
    }
    case 'skill': {
      const ex = skillStep(p) as { exercise: Exercise; step: ExStep };
      const step = make('skill', ex.step.tokens, ex.step.expected, null, `s${p.at}`, ['scratch']);
      step.places = ex.step.places;
      step.maxDigits = digitsOf(ex.step.expected) + ex.step.places + 1;
      return step;
    }
  }
}

/** Judges a typed number against the step in hand. Changes nothing. */
export function judgeStep(p: ProblemState, typed: number): Verdict {
  const { spec } = p;
  const right: Verdict = { result: 'right', tidy: false };
  const wrong = (c: Classified): Verdict => ({
    result: 'wrong',
    error: c.error,
    actOut: c.actOut,
    leftover: 0,
    next: 'retry',
  });

  switch (spec.kind) {
    case 'fact': {
      if (typed === spec.answer) return right;
      const item = parseItem(spec.item);
      if (item.kind === 'tensMul') return wrong(classifyProduct(typed, item.a, item.round, 10 ** item.zeros));
      if (item.kind === 'tensDiv')
        return wrong(classifyShare(typed, item.dividend, item.divisor, 10 ** item.zeros));
      if (spec.op === 'div') return wrong(classifyShare(typed, spec.x, spec.y));
      return wrong(classifyProduct(typed, spec.x, spec.y));
    }
    case 'splitMul': {
      const [tens, ones] = splitParts(spec);
      if (p.at === 0)
        return typed === spec.a * tens ? right : wrong(classifyProduct(typed, spec.a, tens, 10));
      if (p.at === 1) return typed === spec.a * ones ? right : wrong(classifyProduct(typed, spec.a, ones));
      return typed === spec.a * spec.b ? right : wrong(classifyTotal(typed, [spec.a * tens, spec.a * ones]));
    }
    case 'ladder': {
      const times = spec.rungs[p.at] ?? 10;
      if (typed === times * spec.divisor) return right;
      return wrong(classifyProduct(typed, spec.divisor, times, times >= 100 ? 100 : 10));
    }
    case 'division': {
      if (!p.div) throw new Error('A division without its state');
      return judgeDivision(p.div, typed);
    }
    case 'skill': {
      const expected = stepOf(p).expected;
      if (same(typed, expected)) return right;
      // what Stip says comes from the exercise (slipOf); here only which way the number is off
      const way = typed < expected ? 'tooFew' : 'tooMany';
      return wrong({ error: way, actOut: way });
    }
  }
}

/**
 * Takes a number the step accepts (right or provisional), or the expected number when Stip has shown the
 * answer, and moves the problem on. Returns what changed in a division, for the screen to act out.
 */
export function applyStep(p: ProblemState, typed: number): DivEffect[] {
  const { spec } = p;
  switch (spec.kind) {
    case 'fact':
      p.done = true;
      return [];
    case 'splitMul':
      p.values.push(typed);
      p.at++;
      p.done = p.at >= 3;
      return [];
    case 'ladder':
      p.values.push(typed);
      p.at++;
      p.done = p.at >= spec.rungs.length;
      return [];
    case 'division': {
      if (!p.div) return [];
      const effects = applyDivision(p.div, typed);
      p.done = p.div.phase === 'done';
      return effects;
    }
    case 'skill':
      p.values.push(typed);
      p.at++;
      p.done = p.at >= exerciseOf(spec.item).steps.length;
      return [];
  }
}

/** How Stip breaks the step in hand into small steps. */
export function hintOf(p: ProblemState): Hint {
  const { spec } = p;
  const none: Hint = { move: 'none', steps: [] };
  switch (spec.kind) {
    case 'fact': {
      const item = parseItem(spec.item);
      if (item.kind === 'tensMul') return hintForTensMul(item.a, item.round);
      if (item.kind === 'tensDiv') return hintForTensDiv(item.dividend, item.divisor);
      return spec.op === 'mul' ? hintForProduct(spec.x, spec.y) : hintForQuotient(spec.x, spec.y);
    }
    case 'splitMul': {
      const [tens, ones] = splitParts(spec);
      if (p.at === 0) return hintForTensMul(spec.a, tens);
      if (p.at === 1) return hintForProduct(spec.a, ones);
      return hintForTotal([spec.a * tens, spec.a * ones]);
    }
    case 'ladder': {
      const times = spec.rungs[p.at] ?? 10;
      return hintForTensMul(spec.divisor, times);
    }
    case 'skill': {
      // the line Stip says is the exercise's own (the screen reads it); here the small sums that go with it
      const steps = skillStep(p)?.step.hint.steps ?? [];
      return steps.length > 0 ? { move: 'inParts', steps } : none;
    }
    case 'division': {
      if (!p.div) return none;
      const d = activeDivision(p.div);
      const { divisor } = d;
      switch (d.phase) {
        case 'cut':
          return hintForCut(d.left, divisor);
        case 'left':
          return hintForLeft(d.left, d.pendingCut ?? 0);
        case 'share': {
          const size = d.chunks[d.shareAt]?.size ?? 0;
          if (size % divisor !== 0) return hintForRest(size, divisor);
          const q = size / divisor;
          return q <= 10 ? hintForQuotient(size, divisor) : hintForTensDiv(size, divisor);
        }
        case 'shareRest': {
          const size = d.chunks[d.shareAt]?.size ?? 0;
          return hintForRest(size, divisor);
        }
        case 'total':
          return hintForTotal(d.chunks.map((c) => c.share ?? 0));
        case 'answerRest':
          return hintForRest(d.whole, divisor);
        case 'answer': {
          // The whole division in one box: a small one goes through the table, a big one starts with a cut.
          const q = Math.floor(d.whole / divisor);
          if (q > 10) return hintForCut(d.whole, divisor);
          return d.whole % divisor === 0 ? hintForQuotient(d.whole, divisor) : hintForRest(d.whole, divisor);
        }
        default:
          return none;
      }
    }
  }
}

/** What the screen needs to draw a division besides the step itself. */
export interface DivisionScene {
  whole: number;
  divisor: number;
  level: MethodLevel;
  /** True once a wrong answer at level 5 has opened the monster up. */
  reopened: boolean;
  /** 0 for the monster itself, 1 and up while a chunk is reopened as a small monster. */
  depth: number;
  /** The monster in hand (the reopened chunk when there is one): its number, what is left, its chunks. */
  monster: {
    whole: number;
    left: number;
    chunks: { size: number; share: number | null; by: 'player' | 'stip' | 'last' }[];
  };
  /** Notches at the easy cuts that fit, while a guided cut is being asked. */
  notches: number[];
  /** Stip's ladder, when it is one tap away. */
  ladder: Rung[];
  /** The written layout so far. */
  layout: LayoutLine[];
}

export function divisionScene(p: ProblemState): DivisionScene | null {
  const div = p.div;
  if (!div) return null;
  const d = activeDivision(div);
  let depth = 0;
  for (let x = div; x.sub; x = x.sub) depth++;
  const cutting = d.phase === 'cut';
  const ladderOpen = cutting && !d.isSub && (d.level === 2 || d.level === 3);
  return {
    whole: div.whole,
    divisor: div.divisor,
    level: div.level,
    reopened: div.reopened,
    depth,
    monster: {
      whole: d.whole,
      left: d.left,
      chunks: d.chunks.map((c) => ({ size: c.size, share: c.share, by: c.by })),
    },
    notches: cutting && hasNotches(d) ? notchesOf(d.left, d.divisor) : [],
    ladder: ladderOpen ? ladderOf(d.divisor, d.left) : [],
    layout: divisionLayout(div),
  };
}

/** How many steps a problem has when every answer is right and every cut is the tidy one. */
export function plannedSteps(spec: ProblemSpec): number {
  switch (spec.kind) {
    case 'fact':
      return 1;
    case 'splitMul':
      return 3;
    case 'ladder':
      return spec.rungs.length;
    case 'skill':
      return exerciseOf(spec.item).steps.length;
    case 'division': {
      const p = newProblem(spec);
      let steps = 0;
      while (!p.done && steps < 40) {
        applyStep(p, stepOf(p).expected);
        steps++;
      }
      return steps;
    }
  }
}
