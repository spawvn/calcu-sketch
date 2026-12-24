/**
 * A page in play. startPage() builds it, currentView() says what is on screen, answer() takes a typed number
 * and returns the new state with a list of events to act out. Everything is plain data: the session can be
 * saved after every answer and a page carries on mid-problem after a reload.
 *
 * Nothing here reads a clock: the caller passes the time, the day and the seed.
 */
import { finaleAhead, pickNext, planPage } from './builder';
import { activeDivision, backToQuotient, reopenAtLevel4, reopenChunk } from './division';
import type { AnswerLog, PageEnd, SessionEvent } from './events';
import type { HintMove, SmallStep } from './hints';
import { digitsOf, isTrackedFact, type MethodLevel, parseItem, type Support } from './items';
import {
  type Clock,
  draftLearner,
  factOf,
  type Learner,
  type MethodStep,
  recordDivision,
  recordFact,
  recordFirstTry,
  recordHint,
  recordMethodStep,
  recordMissAgainst,
  recordOverrun,
  recordPace,
  recordProbe,
  recordRemainder,
  recordSplitMul,
  recordTens,
  skillStateOf,
} from './learner';
import { isCutShare, type PageDef, type Slot } from './pages';
import {
  applyStep,
  type DivisionScene,
  divisionScene,
  hintOf,
  judgeStep,
  newProblem,
  type Picture,
  type ProblemSpec,
  type ProblemState,
  type Role,
  type Step,
  type StepKind,
  skillStep,
  stepOf,
  type Tool,
} from './problems';
import { createRng, type Rng, type RngSnapshot, restoreRng } from './rng';
import { placesOf, same } from './skills/num';
import { skillOf } from './skills/registry';
import { recordSkill } from './skills/state';
import type { Model, Say, Slip } from './skills/types';
import { assumedAnswerMs, TIMING } from './timing';
import { TUNING } from './tuning';

export interface Pending {
  item: string;
  /** A repair after a miss, or the second go of a fact that is still in box 0 or 1. */
  kind: 'repair' | 'again';
  /** Other items still to come first. */
  wait: number;
}

export interface ActiveProblem {
  /** Its number on the page, from 1. */
  n: number;
  problem: ProblemState;
  /** Wrong numbers confirmed on the step in hand, this time round. */
  attempts: number;
  /** A hint was taken on the step in hand. */
  hinted: boolean;
  /** A tool was used on the step in hand: the answer counts as slow. */
  tool: boolean;
  /** The last number on this step was a guess that was shaken off. */
  guessed: boolean;
  /** Stip's small steps, while they are being typed. */
  small: { move: HintMove; steps: SmallStep[]; at: number } | null;
  /** Stip has shown the answer: the next confirm completes the step. */
  shown: boolean;
  /** Every step so far was right on the first try, with no hint: what mastery needs. */
  clean: boolean;
  /** Every step so far was right at its first confirm this time round: what a whole dab needs. */
  flawless: boolean;
  /** The method level a division started at. */
  startLevel: MethodLevel | null;
}

export interface PageStats {
  /** First tries on this page, and how many were right. Taught sums and the tutorial are left out. */
  firstTries: number;
  firstRight: number;
  /** Items that came back after a miss. */
  repairs: number;
  /** Hints taken: asked for, or given at the second miss. */
  hints: number;
  /** Single sums asked, and how many of them were shown with a picture (See or Half-see). */
  sums: number;
  pictures: number;
  /** Steps finished. */
  steps: number;
}

export interface PageSession {
  v: 1;
  /** Unique per page played: the prefix of this page's log ids. */
  id: string;
  page: PageDef;
  pageNo: number;
  rng: RngSnapshot;
  /** The plan: what kind of item sits where. `planAt` is the next place. */
  plan: Slot[];
  planAt: number;
  /** Problems that follow straight on (the rest of a pair or a family). */
  queue: ProblemSpec[];
  pending: Pending[];
  current: ActiveProblem | null;
  /** Problems started. */
  seq: number;
  /** One dab per planned action or problem, counted in halves. */
  dabs: { planned: number; halves: number };
  /** What the builder expected the page to take when it planned it. 0 when its length is not planned by time. */
  planMs: number;
  /** Page time: the maths part of the page, in milliseconds. */
  timeMs: number;
  /** Single sums and short problems finished, whole divisions finished, numbers confirmed. */
  actions: number;
  divisions: number;
  answers: number;
  /** Misses and hints per item on this page, and which items were missed, hinted or shown here. */
  misses: Record<string, number>;
  hints: Record<string, number>;
  touched: Record<string, boolean>;
  /** How often each item was asked on this page. */
  asked: Record<string, number>;
  /** Repairs scheduled per item. */
  repairs: Record<string, number>;
  newFacts: number;
  ownAt: number;
  ownPicks: number;
  exampleAt: Record<string, number>;
  ladders: number;
  extras: number;
  /** Answers shown on this page. */
  shown: number;
  /** After three shown answers: easy wins only, and this many more actions. */
  ease: { left: number } | null;
  /** Skills that slipped down a rung on this page: from then on the player's own rung counts, not the page's. */
  dropped?: Record<string, boolean>;
  /** The number of the problem that ends the page when it is done (a boss's last cut). */
  finale: number | null;
  lastItem: string | null;
  finished: boolean;
  end: PageEnd | null;
  stats: PageStats;
}

export interface SessionResult {
  session: PageSession;
  learner: Learner;
  events: SessionEvent[];
}

/** What is on screen: everything the screen needs to draw the step in hand and take a number for it. */
export interface StepView {
  page: string;
  /** The problem's number on the page, its item id and why it is here. */
  n: number;
  problem: string;
  kind: ProblemSpec['kind'];
  role: Role;
  /** The step in hand. 'small' while one of Stip's small steps is being typed. */
  step: StepKind | 'small';
  /** The sum. Without a '?' the box follows it; with one, the '?' is the box. */
  tokens: string[];
  /** The number that completes the step. For a cut: the tidy school cut (any fair chunk is accepted). */
  expected: number;
  /** How many digits the numpad accepts: one more than the answer needs. */
  maxDigits: number;
  tools: Tool[];
  /** The fact or tens sum this step is evidence for, if any. */
  item: string | null;
  /** For a single sum: its support level, its picture and the strip shown at Half-see. */
  support: Support | null;
  picture: Picture;
  strip: string[] | null;
  /** The sum as numbers, for drawing the picture: x rows of y, or x shared by y. Null inside longer problems. */
  x: number | null;
  y: number | null;
  /** The item whose picture stays on screen beside this one. */
  beside: string | null;
  /** Asked beside its family partner: taught, moves no box. */
  taught: boolean;
  /** The prologue's first stamp: row one is stamped by hand. */
  firstStamp: boolean;
  /** For a division: the monster, its notches, the ladder and the written layout so far. */
  division: DivisionScene | null;
  /** For an exercise of a skill: its story, its picture, and what the step in hand asks. */
  skill: SkillView | null;
  /** Digits the box takes behind the comma. */
  places: number;
  /** The sum has decimals in it: the numpad shows its comma, whatever the answer turns out to be. */
  comma: boolean;
  /** For a split multiplication or a ladder: the numbers typed so far. */
  values: number[];
  /** The main sum while a small step is being typed. */
  parent: string[] | null;
  /** While small steps are being typed: which one, of how many. */
  small: { index: number; count: number; move: HintMove } | null;
  /** Stip has shown the answer: the next confirm completes the step whatever is typed. */
  shown: boolean;
  /** This answer can still count as a first try. */
  firstTry: boolean;
  dabs: { planned: number; filled: number };
}

/** What the screen needs of an exercise of a skill besides the step itself. */
export interface SkillView {
  id: string;
  level: number;
  support: Support;
  story: Say | null;
  model: Model | null;
  /** What the step in hand asks, in words, and what Stip says when asked for help with it. */
  ask: Say | null;
  hint: Say | null;
  /** Where the number of the step in hand goes in the picture. */
  slot: string | null;
  /** The slots of all the steps, in order: the numbers typed for the ones that are done are in `values`. */
  slots: (string | null)[];
  /** Wrong numbers the step in hand knows by name, and what Stip says about each. */
  slips: Slip[];
  /** Which step this is, from 0, and how many the exercise has. */
  at: number;
  steps: number;
}

const clone = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(clone) as unknown as T;
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) out[key] = clone((value as Record<string, unknown>)[key]);
    return out as T;
  }
  return value;
};

/** A copy of a session that is safe to change. The page definition is shared: it never changes. */
function draftSession(s: PageSession): PageSession {
  return {
    ...s,
    plan: s.plan.slice(),
    queue: s.queue.slice(),
    pending: s.pending.map((p) => ({ ...p })),
    current: s.current ? clone(s.current) : null,
    dabs: { ...s.dabs },
    misses: { ...s.misses },
    hints: { ...s.hints },
    touched: { ...s.touched },
    asked: { ...s.asked },
    repairs: { ...s.repairs },
    exampleAt: { ...s.exampleAt },
    ease: s.ease ? { ...s.ease } : null,
    dropped: { ...(s.dropped ?? {}) },
    stats: { ...s.stats },
  };
}

function activate(s: PageSession, spec: ProblemSpec, events: SessionEvent[]): void {
  s.seq++;
  const problem = newProblem(spec);
  s.current = {
    n: s.seq,
    problem,
    attempts: 0,
    hinted: false,
    tool: false,
    guessed: false,
    small: null,
    shown: false,
    clean: true,
    flawless: true,
    startLevel: spec.kind === 'division' ? spec.level : null,
  };
  s.asked[spec.item] = (s.asked[spec.item] ?? 0) + 1;
  if (spec.role === 'repair') s.stats.repairs++;
  if (spec.kind === 'fact') s.stats.sums++;
  if (spec.kind === 'fact' && spec.support !== 'bare') s.stats.pictures++;
  events.push({ type: 'next', problem: spec.item, role: spec.role });
}

function nextProblem(s: PageSession, l: Learner, rng: Rng, day: number, events: SessionEvent[]): void {
  let spec = s.queue.shift();
  if (!spec) {
    const specs = pickNext(s, l, rng, day);
    spec = specs[0];
    s.queue.push(...specs.slice(1));
  }
  if (spec) activate(s, spec, events);
}

/**
 * Starts a page. `seed` decides every choice the page makes, so the same learner, page, day and seed give
 * the same page. The learner comes back changed: the page counts for due dates, and probes may move on.
 */
export function startPage(
  learner: Learner,
  page: PageDef,
  clock: Clock,
  seed: number | string,
): SessionResult {
  const l = draftLearner(learner);
  if (page.counts) l.pageNo++;
  if (l.reviews.day !== clock.day) l.reviews = { day: clock.day, offered: 0 };
  const rng = createRng(seed);
  const plan = planPage(page, l, clock.day);
  const s: PageSession = {
    v: 1,
    id: `${clock.now.toString(36)}-${l.pageNo.toString(36)}-${rng.seed.toString(36)}`,
    page,
    pageNo: l.pageNo,
    rng: rng.snapshot(),
    plan: plan.slots,
    planAt: 0,
    queue: [],
    pending: [],
    current: null,
    seq: 0,
    dabs: { planned: plan.planned, halves: 0 },
    planMs: plan.estimateMs,
    timeMs: 0,
    actions: 0,
    divisions: 0,
    answers: 0,
    misses: {},
    hints: {},
    touched: {},
    asked: {},
    repairs: {},
    newFacts: 0,
    ownAt: 0,
    ownPicks: 0,
    exampleAt: {},
    ladders: 0,
    extras: 0,
    shown: 0,
    ease: null,
    dropped: {},
    finale: null,
    lastItem: null,
    finished: false,
    end: null,
    stats: { firstTries: 0, firstRight: 0, repairs: 0, hints: 0, sums: 0, pictures: 0, steps: 0 },
  };
  // A daily page has more kinds of sum than places for them: each day starts the round at another kind.
  if (page.kind === 'daily' && page.own.length > 1) s.ownAt = rng.fork('own').int(0, page.own.length - 1);
  const events: SessionEvent[] = [];
  nextProblem(s, l, rng, clock.day, events);
  s.rng = rng.snapshot();
  return { session: s, learner: l, events };
}

/** The key under which misses and hints of a step are counted: the item, or the step inside its problem. */
const keyOf = (a: ActiveProblem, step: Step): string => (step.keyIsItem ? step.key : `${a.n}:${step.key}`);

/** What is on screen, or null when the page is finished. */
export function currentView(session: PageSession): StepView | null {
  const a = session.current;
  if (session.finished || !a) return null;
  const { spec } = a.problem;
  const step = stepOf(a.problem);
  const small = a.small ? a.small.steps[a.small.at] : undefined;
  const fact = spec.kind === 'fact' ? spec : null;
  const key = keyOf(a, step);
  const sk = spec.kind === 'skill' ? skillStep(a.problem) : null;
  const skill: SkillView | null =
    sk && spec.kind === 'skill'
      ? {
          id: spec.skill,
          level: spec.level,
          support: spec.support,
          story: sk.exercise.story,
          model: sk.exercise.model,
          ask: sk.step.ask,
          hint: sk.step.hint.say,
          slot: sk.step.slot,
          slots: sk.exercise.steps.map((x) => x.slot),
          slips: sk.step.slips,
          at: a.problem.at,
          steps: sk.exercise.steps.length,
        }
      : null;
  return {
    page: session.page.id,
    n: a.n,
    problem: spec.item,
    kind: spec.kind,
    role: spec.role,
    step: small ? 'small' : step.kind,
    tokens: small ? small.tokens : step.tokens,
    expected: small ? small.expected : step.expected,
    // a small sum with a decimal answer needs room for the digits behind its comma
    maxDigits: small ? digitsOf(small.expected) + placesOf(small.expected) + 1 : step.maxDigits,
    tools: small ? [] : step.tools,
    item: small ? null : step.item,
    support: fact ? fact.support : null,
    picture: fact ? fact.picture : 'none',
    strip: small ? null : step.strip,
    x: fact ? fact.x : null,
    y: fact ? fact.y : null,
    beside: fact ? fact.beside : null,
    taught: fact ? fact.taught : false,
    firstStamp: fact ? fact.firstStamp : false,
    division: divisionScene(a.problem),
    skill,
    places: small
      ? Math.max(placesOf(small.expected), Number.isInteger(small.expected) ? 0 : step.places)
      : step.places,
    comma:
      step.places > 0 ||
      (spec.kind === 'skill' && [...step.tokens, ...(small?.tokens ?? [])].some((tk) => /\d,\d/.test(tk))),
    values: a.problem.values.slice(),
    parent: small ? step.tokens : null,
    small: a.small && small ? { index: a.small.at, count: a.small.steps.length, move: a.small.move } : null,
    shown: a.shown,
    firstTry: a.attempts === 0 && !a.hinted && !a.shown && !session.touched[key],
    dabs: { planned: session.dabs.planned, filled: session.dabs.halves / 2 },
  };
}

/** True when the page's work is done. `cutShort` is true when it ended before its dabs were full. */
export function pageStatus(session: PageSession): {
  finished: boolean;
  cutShort: boolean;
  end: PageEnd | null;
} {
  return {
    finished: session.finished,
    cutShort: session.finished && session.end !== 'painted',
    end: session.end,
  };
}

/**
 * Adds to page time: act-outs and hints as they are played, and any active time the answer itself did not
 * cover. Time alone never moves a page on: only answer() finishes one.
 */
export function addPageTime(session: PageSession, ms: number): PageSession {
  if (session.finished || ms <= 0) return session;
  return { ...session, timeMs: session.timeMs + ms };
}

/** Marks the answer in hand as slow: a tool was used (stamping or dealing by hand, the ladder, the scratch paper). */
export function useTool(session: PageSession, tool: Tool): PageSession {
  const a = session.current;
  if (session.finished || !a || a.small || a.tool) return session;
  if (!stepOf(a.problem).tools.includes(tool)) return session;
  return { ...session, current: { ...a, tool: true } };
}

const significant = (n: number): number => {
  let out = n;
  while (out !== 0 && out % 10 === 0) out /= 10;
  return out;
};

interface Turn {
  s: PageSession;
  l: Learner;
  a: ActiveProblem;
  clock: Clock;
  events: SessionEvent[];
}

function logAnswer(
  t: Turn,
  step: Step,
  fields: Pick<AnswerLog, 'typed' | 'right' | 'ms' | 'try' | 'error'> &
    Partial<Pick<AnswerLog, 'step' | 'expected' | 'item'>>,
): void {
  const { s, a, clock } = t;
  const { spec } = a.problem;
  const key = keyOf(a, step);
  const div = a.problem.div ? activeDivision(a.problem.div) : null;
  t.events.push({
    type: 'log',
    entry: {
      kind: 'answer',
      id: `${s.id}.${s.answers}`,
      at: clock.now,
      day: clock.day,
      page: s.page.id,
      pageNo: s.pageNo,
      problem: spec.item,
      item: step.item,
      step: step.kind,
      role: spec.role,
      expected: step.expected,
      support: spec.kind === 'fact' || spec.kind === 'skill' ? spec.support : null,
      level: div ? div.level : spec.kind === 'skill' ? spec.level : null,
      hints: s.hints[key] ?? 0,
      tool: a.tool,
      ...fields,
    },
  });
}

const methodStepOf = (kind: StepKind): MethodStep | null =>
  kind === 'cut' || kind === 'left' || kind === 'share' || kind === 'total' ? kind : null;

/** Books a confirmed answer to the step in hand into the learner model. */
function credit(
  t: Turn,
  step: Step,
  right: boolean,
  ms: number,
  attempt: 'first' | 'retry' | 'repair',
): void {
  const { s, l, a, clock, events } = t;
  const { spec } = a.problem;
  if (spec.kind === 'fact' && (spec.taught || spec.role === 'tutorial')) return;
  const lucky = right && ms < TUNING.time.guessMs;
  const first = attempt === 'first' && !lucky;
  if (first) {
    recordFirstTry(l, right);
    s.stats.firstTries++;
    if (right) s.stats.firstRight++;
    const plan = TIMING.plan;
    const assumed =
      spec.kind === 'fact'
        ? assumedAnswerMs(spec.support)
        : spec.kind === 'ladder'
          ? plan.answerRungMs
          : spec.kind === 'skill'
            ? skillOf(spec.skill).stepMs(spec.level)
            : plan.answerStepMs;
    recordPace(l, ms, assumed);
  }
  if (step.item) {
    const item = parseItem(step.item);
    if ((item.kind === 'mul' || item.kind === 'div') && item.tracked) {
      const picture = spec.kind === 'fact' && spec.support !== 'bare';
      const change = recordFact(
        l,
        step.item,
        { right, ms, digits: digitsOf(step.expected), attempt, picture, tool: a.tool },
        clock.day,
      );
      if (change) events.push({ type: 'box', change });
      if (spec.role === 'probe' && a.attempts === 0) {
        const pass = first && right && !a.tool && ms <= TUNING.time.instantMs;
        const table = recordProbe(l, item.kind, step.item, pass, clock.day);
        if (table !== null) events.push({ type: 'tablePlaced', op: item.kind, table });
      }
    } else if (item.kind === 'tensMul' || item.kind === 'tensDiv') {
      // helped is helped: the stacks at See, and also the strip with the small sum at Half-see
      const picture = spec.kind === 'fact' && spec.support !== 'bare';
      if (first) recordTens(l, item.kind === 'tensMul' ? 'mul' : 'div', right, picture);
    }
  }
  if (spec.kind === 'division' && first) {
    const parsed = parseItem(spec.item);
    const methodStep = methodStepOf(step.kind);
    if (parsed.kind === 'split' && methodStep) recordMethodStep(l, parsed.size, methodStep, right);
  }
}

/** A miss on a tens sum whose small sum was wrong also counts against that fact. */
function creditSmallSum(t: Turn, step: Step, typed: number): void {
  if (!step.item) return;
  const item = parseItem(step.item);
  if (item.kind !== 'tensMul' && item.kind !== 'tensDiv') return;
  if (!item.fact || significant(typed) === significant(step.expected)) return;
  const change = recordMissAgainst(t.l, item.fact, t.clock.day);
  if (change) t.events.push({ type: 'box', change });
}

/**
 * Brings an item back later in the page. The wait is counted down at the end of every problem, the one in
 * hand included: hence the one extra, so that two to four other items really come in between.
 */
function schedule(s: PageSession, rng: Rng, item: string, kind: 'repair' | 'again'): void {
  if (s.pending.some((p) => p.item === item)) return;
  const T = TUNING.page;
  if (kind === 'repair') {
    const count = s.repairs[item] ?? 0;
    if (count >= T.maxRepairsPerItem) return;
    s.repairs[item] = count + 1;
    s.pending.push({ item, kind, wait: 1 + rng.int(T.repairAfterMin, T.repairAfterMax) });
  } else {
    s.pending.push({ item, kind, wait: 1 + rng.int(T.againAfterMin, T.againAfterMax) });
  }
}

function startSmallSteps(t: Turn, requested: boolean): void {
  const hint = hintOf(t.a.problem);
  t.s.stats.hints++;
  if (hint.steps.length === 0) {
    t.events.push({ type: 'hint', move: hint.move, steps: [], requested });
    return;
  }
  t.a.small = { move: hint.move, steps: hint.steps, at: 0 };
  t.events.push({ type: 'smallSteps', move: hint.move, count: hint.steps.length });
}

function showAnswer(t: Turn, step: Step): void {
  const { s, a, l, clock, events } = t;
  a.shown = true;
  a.small = null;
  s.shown++;
  events.push({ type: 'shown', expected: step.expected });
  if (step.item && isTrackedFact(step.item)) {
    const change = recordMissAgainst(l, step.item, clock.day);
    if (change) events.push({ type: 'box', change });
  }
  // The tower has no page to finish early: there a shown answer costs a drop instead.
  if (s.shown === TUNING.neverStuck.easeOffAfterShown && !s.ease && s.page.kind !== 'tower') {
    // The action in hand still has to be finished; the count starts after it.
    s.ease = { left: TUNING.neverStuck.easeOffActions + 1 };
    events.push({ type: 'easeOff' });
  }
}

/** Stip's help for the step in hand, by how often the item was missed or hinted on this page. */
function climbLadder(t: Turn, step: Step, key: string, requested: boolean): void {
  const { s, events, a } = t;
  const rung = (s.misses[key] ?? 0) + (s.hints[key] ?? 0);
  if (rung >= TUNING.neverStuck.showAtMiss) showAnswer(t, step);
  else if (rung >= TUNING.neverStuck.stepsAtMiss) startSmallSteps(t, requested);
  else if (requested) {
    const hint = hintOf(a.problem);
    s.stats.hints++;
    events.push({ type: 'hint', move: hint.move, steps: hint.steps, requested: true });
  }
}

/**
 * Ends a page from outside, with its entry for the log. Only the Ink Tower needs this: its climb ends when the
 * spare drops are used up, not when dabs are full. A page that is already finished is returned as it is.
 */
export function closePage(
  session: PageSession,
  clock: Clock,
  end: PageEnd,
): { session: PageSession; events: SessionEvent[] } {
  if (session.finished) return { session, events: [] };
  const s = draftSession(session);
  const events: SessionEvent[] = [];
  finishPage({ s, clock, events }, end);
  return { session: s, events };
}

function finishPage(t: Pick<Turn, 's' | 'clock' | 'events'>, end: PageEnd): void {
  const { s, clock, events } = t;
  s.finished = true;
  s.end = end;
  s.current = null;
  s.queue = [];
  events.push({
    type: 'log',
    entry: {
      kind: 'page',
      id: `${s.id}.page`,
      at: clock.now,
      day: clock.day,
      page: s.page.id,
      pageNo: s.pageNo,
      ms: s.timeMs,
      planned: s.dabs.planned,
      actions: s.actions,
      divisions: s.divisions,
      answers: s.answers,
      firstTries: s.stats.firstTries,
      firstRight: s.stats.firstRight,
      repairs: s.stats.repairs,
      end,
    },
  });
  events.push({ type: 'pageFinished', end, cutShort: end !== 'painted' });
}

/** A step is done. Resets what belongs to one step and, when the problem is done too, moves the page on. */
function stepDone(t: Turn, rng: Rng): void {
  const { s, l, a, clock, events } = t;
  a.attempts = 0;
  a.hinted = false;
  a.tool = false;
  a.guessed = false;
  a.small = null;
  a.shown = false;
  s.stats.steps++;
  if (!a.problem.done) {
    // While the page eases off, Stip writes the rest of the problem in hand: each step takes one confirm.
    if (s.ease) {
      a.shown = true;
      events.push({ type: 'shown', expected: stepOf(a.problem).expected });
    }
    return;
  }

  const { spec } = a.problem;
  const dab = a.flawless ? 1 : 0.5;
  s.dabs.halves = Math.min(s.dabs.planned * 2, s.dabs.halves + (a.flawless ? 2 : 1));
  if (spec.kind === 'division') s.divisions++;
  else s.actions++;

  if (spec.kind === 'splitMul') recordSplitMul(l, a.clean);
  if (spec.kind === 'division') {
    const parsed = parseItem(spec.item);
    if (parsed.kind === 'split') {
      const change = recordDivision(l, parsed.size, a.startLevel ?? spec.level, a.clean);
      if (change) events.push({ type: 'level', change });
    } else if (parsed.kind === 'rem') {
      recordRemainder(l, a.clean);
    }
  }
  if (spec.kind === 'skill') {
    const change = recordSkill(
      skillStateOf(l, spec.skill),
      skillOf(spec.skill),
      spec.rung,
      a.clean,
      s.pageNo,
      clock.day,
    );
    if (change) {
      events.push({ type: 'skill', change });
      if (change.to < change.from) s.dropped = { ...(s.dropped ?? {}), [spec.skill]: true };
    }
  }
  events.push({ type: 'problemDone', problem: spec.item, clean: a.clean, dab });
  events.push({ type: 'dabs', filled: s.dabs.halves / 2, planned: s.dabs.planned });

  // A fact that is still in box 0 or 1 after a right first try comes once more later in this page.
  if (spec.kind === 'fact' && a.clean && isTrackedFact(spec.item) && !spec.taught) {
    const f = factOf(l, spec.item);
    const second = (s.asked[spec.item] ?? 0) >= 2;
    if (spec.role !== 'probe' && spec.role !== 'tutorial' && !second && f.asked > 0 && f.box <= 1)
      schedule(s, rng, spec.item, 'again');
  }
  for (const p of s.pending) p.wait--;
  s.lastItem = spec.item;
  if (s.ease) s.ease.left--;
  const T = TUNING.page;
  const limit = isCutShare(s.page) ? T.timeStopCutShareMs : T.timeStopMs;
  const enoughDone = s.actions >= T.timeStopMinActions || s.divisions >= T.timeStopMinDivisions;
  const painted = s.finale === a.n || s.dabs.halves >= s.dabs.planned * 2;
  const stopped = s.page.timeStop && s.timeMs >= limit && enoughDone;
  if (painted || (stopped && !(s.ease && s.ease.left <= 0))) {
    // How long the page really took against its plan, for the part of the plan that got done.
    recordOverrun(l, s.timeMs, (s.planMs * s.dabs.halves) / (s.dabs.planned * 2));
    finishPage(t, painted ? 'painted' : 'timeStop');
  } else if (s.ease && s.ease.left <= 0 && finaleAhead(s) < 0) finishPage(t, 'easedOff');
  else nextProblem(s, l, rng, clock.day, events);
}

function begin(session: PageSession, learner: Learner, clock: Clock): { t: Turn; rng: Rng } | null {
  if (session.finished || !session.current) return null;
  const s = draftSession(session);
  const a = s.current;
  if (!a) return null;
  return { t: { s, l: draftLearner(learner), a, clock, events: [] }, rng: restoreRng(s.rng) };
}

const end = (t: Turn, rng: Rng): SessionResult => {
  t.s.rng = rng.snapshot();
  return { session: t.s, learner: t.l, events: t.events };
};

/**
 * Takes a confirmed number. `ms` is the answer time: from the sum being on screen with the numpad live until
 * the confirm key. It decides quick, slow and guess, and it is added to page time up to the idle cap of
 * 20 seconds; act-out time is added by the caller through addPageTime().
 */
export function answer(
  session: PageSession,
  learner: Learner,
  typed: number,
  ms: number,
  clock: Clock,
): SessionResult {
  const started = begin(session, learner, clock);
  if (!started) return { session, learner, events: [] };
  const { t, rng } = started;
  const { s, a, events } = t;
  const problem = a.problem;
  const step = stepOf(problem);
  const key = keyOf(a, step);
  s.answers++;
  s.timeMs += Math.max(0, Math.min(ms, TUNING.page.idleCapMs));

  // Stip has shown the answer: this confirm completes the step whatever was typed.
  if (a.shown) {
    logAnswer(t, step, { typed, right: same(typed, step.expected), ms, try: 'shown', error: null });
    const effects = applyStep(problem, step.expected);
    events.push({ type: 'completed', step: step.kind, written: step.expected, typed });
    for (const effect of effects) events.push({ type: 'division', effect });
    a.clean = false;
    a.flawless = false;
    stepDone(t, rng);
    return end(t, rng);
  }

  // One of Stip's small steps: a right one moves on, a missed one is simply shown.
  if (a.small) {
    const small = a.small.steps[a.small.at];
    if (small) {
      const right = same(typed, small.expected);
      logAnswer(t, step, {
        typed,
        right,
        ms,
        try: 'small',
        error: null,
        step: 'small',
        expected: small.expected,
        item: null,
      });
      if (right) events.push({ type: 'smallRight', index: a.small.at, typed });
      else {
        events.push({ type: 'smallShown', index: a.small.at, expected: small.expected, typed });
        if (small.against) {
          const change = recordMissAgainst(t.l, small.against, clock.day);
          if (change) events.push({ type: 'box', change });
        }
      }
      a.small.at++;
    }
    if (a.small.at >= a.small.steps.length) {
      a.small = null;
      events.push({ type: 'sumReturns' });
    }
    return end(t, rng);
  }

  const verdict = judgeStep(problem, typed);
  const { spec } = problem;
  const taught = spec.kind === 'fact' && spec.taught;

  // A guess: wrong in under a second. Shaken off once; a second one in a row is an ordinary wrong answer.
  if (verdict.result === 'wrong' && ms < TUNING.time.guessMs && !a.guessed) {
    a.guessed = true;
    logAnswer(t, step, { typed, right: false, ms, try: 'guess', error: null });
    events.push({ type: 'guess', typed });
    return end(t, rng);
  }
  a.guessed = false;

  const untouched = a.attempts === 0 && !a.hinted;
  const attempt: 'first' | 'retry' | 'repair' = !untouched ? 'retry' : s.touched[key] ? 'repair' : 'first';
  const tryKind: AnswerLog['try'] = taught ? 'taught' : attempt;

  if (verdict.result === 'provisional') {
    // An answer in front of a rest that is too small: taken as typed, judged when the rest is typed.
    logAnswer(t, step, { typed, right: false, ms, try: tryKind, error: 'shareTooSmall' });
    applyStep(problem, typed);
    events.push({ type: 'accepted', step: step.kind, typed });
    return end(t, rng);
  }

  if (verdict.result === 'right') {
    const lucky = ms < TUNING.time.guessMs;
    credit(t, step, true, ms, attempt);
    logAnswer(t, step, { typed, right: true, ms, try: tryKind, error: null });
    if (attempt !== 'first' || lucky) a.clean = false;
    if (!untouched) a.flawless = false;
    events.push({
      type: 'right',
      kind: spec.kind,
      step: step.kind,
      typed,
      item: step.item,
      firstTry: attempt === 'first' && !lucky,
      support: spec.kind === 'fact' ? spec.support : null,
      rows: spec.kind === 'fact' ? (spec.op === 'mul' ? spec.x : spec.y) : null,
      lucky,
      tidy: verdict.tidy,
    });
    for (const effect of applyStep(problem, typed)) events.push({ type: 'division', effect });
    stepDone(t, rng);
    return end(t, rng);
  }

  // Wrong, and not a guess.
  credit(t, step, false, ms, attempt);
  if (attempt === 'first' && !taught) creditSmallSum(t, step, typed);
  logAnswer(t, step, { typed, right: false, ms, try: tryKind, error: verdict.error });
  a.attempts++;
  a.clean = false;
  a.flawless = false;
  s.misses[key] = (s.misses[key] ?? 0) + 1;
  s.touched[key] = true;
  events.push({
    type: 'wrong',
    step: step.kind,
    typed,
    expected: step.expected,
    error: verdict.error,
    actOut: verdict.actOut,
    leftover: verdict.leftover,
    miss: s.misses[key] ?? 1,
  });
  if (step.keyIsItem && step.item && !taught && spec.role !== 'tutorial') {
    const single = spec.kind === 'fact';
    if (single || isTrackedFact(step.item)) schedule(s, rng, step.item, 'repair');
  }

  if (verdict.next === 'reopen' && problem.div) {
    reopenAtLevel4(problem.div);
    a.attempts = 0;
    events.push({ type: 'reopened', level: 4 });
    return end(t, rng);
  }
  if (verdict.next === 'sub' && problem.div) {
    const chunk = activeDivision(problem.div).chunks[activeDivision(problem.div).shareAt]?.size ?? 0;
    reopenChunk(problem.div);
    a.attempts = 0;
    events.push({ type: 'chunkReopened', chunk });
    return end(t, rng);
  }
  if (verdict.next === 'back' && problem.div) {
    backToQuotient(problem.div);
    events.push({ type: 'backToAnswer' });
  }
  // Wildly off: a quick tumble, then straight to a hint.
  if (
    verdict.actOut === 'wild' &&
    (s.misses[key] ?? 0) + (s.hints[key] ?? 0) < TUNING.neverStuck.stepsAtMiss
  ) {
    const hint = hintOf(problem);
    events.push({ type: 'hint', move: hint.move, steps: hint.steps, requested: false });
  }
  climbLadder(t, stepOf(problem), key, false);
  return end(t, rng);
}

/**
 * A hint on request (a tap on Stip), at any time. The answer that follows completes the action but is not a
 * first try, and a tracked fact's box becomes 2 if it was higher. Asking again climbs the same ladder as
 * missing: small steps, then the answer shown.
 */
export function requestHint(session: PageSession, learner: Learner, clock: Clock): SessionResult {
  const started = begin(session, learner, clock);
  if (!started) return { session, learner, events: [] };
  const { t, rng } = started;
  const { s, a, l, events } = t;
  if (a.shown) return { session, learner, events: [] };
  // A rest is being asked for behind a quotient that was too small. Help with that rest would be help with a
  // sum that is not the player's: the quotient comes back first, and Stip helps with that.
  if (!a.small && a.problem.div && activeDivision(a.problem.div).provisional) {
    backToQuotient(a.problem.div);
    events.push({ type: 'backToAnswer' });
  }
  const step = stepOf(a.problem);

  // During the small steps a tap on Stip shows the step in hand.
  if (a.small) {
    const small = a.small.steps[a.small.at];
    if (small)
      events.push({ type: 'smallShown', index: a.small.at, expected: small.expected, typed: small.expected });
    a.small.at++;
    if (a.small.at >= a.small.steps.length) {
      a.small = null;
      events.push({ type: 'sumReturns' });
    }
    return end(t, rng);
  }

  const key = keyOf(a, step);
  s.hints[key] = (s.hints[key] ?? 0) + 1;
  s.touched[key] = true;
  a.hinted = true;
  a.clean = false;
  a.flawless = false;
  const { spec } = a.problem;
  const taught = spec.kind === 'fact' && (spec.taught || spec.role === 'tutorial');
  if (step.item && isTrackedFact(step.item) && !taught) {
    const change = recordHint(l, step.item, clock.day);
    if (change) events.push({ type: 'box', change });
  }
  climbLadder(t, step, key, true);
  return end(t, rng);
}
