/**
 * The timing table (docs/PLAN.md §4.3): how long each kind of action, act-out, hint and scene takes, in
 * milliseconds. The page builder plans page length from it, the simulated learners add up page time from it,
 * and the mechanics animate to it, so the simulations and the real game agree.
 */
import type { SessionEvent } from './events';
import type { Support } from './items';
import { type ProblemSpec, plannedSteps } from './problems';
import { skillOf } from './skills/registry';

export const TIMING = {
  /** From one finished action to the next sum being on the page with the numpad live. */
  nextSumMs: 500,

  /** After a right answer. A correct bare answer's act-out stays under two seconds. */
  right: {
    /** Bare: the army arrives already formed. */
    bareMs: 1400,
    /** Half-see: the flap lifts and the stamping runs. */
    halfMs: 2600,
    /** See: stamped row by row, a running count at the end of each row. */
    seeBaseMs: 900,
    seeRowMs: 420,
    seeMaxRows: 9,
    /** A part of a split multiplication, a ladder rung. */
    partMs: 1200,
    rungMs: 900,
    /** The total of a split multiplication. */
    totalMs: 1500,
  },

  /** After a wrong answer: short and informative, never funnier than success. Stip's line is included. */
  wrong: {
    tooFewMs: 3800,
    tooManyMs: 3800,
    /** A quick tumble, then straight to a hint. Deliberately dull. */
    wildMs: 1500,
    chunkTooBigMs: 2600,
    chunkNotFairMs: 4200,
    chunkZeroMs: 2400,
    chunkWholeMs: 2400,
    shareTooSmallMs: 3800,
    shareTooBigMs: 3800,
    wrongLeftMs: 4200,
    wrongTotalMs: 3600,
    restTooBigMs: 3600,
    forgotShareMs: 3200,
  },

  /** A guess: the number shakes off and Stip says "Take your time." */
  guessMs: 2200,

  hint: {
    /** Stip's hint line with its picture. */
    lineMs: 3200,
    /** Stip sets up the small steps. */
    stepsIntroMs: 2400,
    smallRightMs: 900,
    smallShownMs: 2200,
    sumReturnsMs: 600,
    /** Stip shows the answer. */
    shownMs: 3000,
    /** The game writes the right number in. */
    completedMs: 1400,
  },

  /** Cut & Share. */
  division: {
    cutMs: 1700,
    /** What is left, worked out by the game. */
    leftByGameMs: 1100,
    /** What is left, typed: the belly changes. */
    leftTypedMs: 900,
    stipCutMs: 1500,
    cuttingOverMs: 600,
    sharedMs: 1700,
    totalMs: 1900,
    restMs: 1500,
    subDoneMs: 1200,
    solvedMs: 1200,
    reopenedMs: 2600,
    chunkReopenedMs: 2200,
    backToAnswerMs: 800,
  },

  /** What the builder assumes an answer takes when it plans a page, by how much there is to work out. */
  plan: {
    answerSeeMs: 9000,
    answerHalfMs: 7500,
    answerBareMs: 6000,
    /** One step of a split multiplication or a division: there is more to hold in mind than in a single fact. */
    answerStepMs: 9500,
    answerRungMs: 7000,
    /** What the act-out of one division step comes to on average. */
    divisionStepActMs: 1800,
  },

  /** The parts of a page that are not maths. Page time leaves them out. */
  scene: {
    /** Stip says what is wrong here: 15 seconds at most, tap to skip. */
    openingMs: 12_000,
    /** One quick drawing, on about every second page. */
    drawingMs: 45_000,
    /** Colour washes over the page, one joke, a stamp on the map. */
    payoffMs: 9000,
    /** A boss's entrance and exit: 20 seconds at most each. */
    bossIntroMs: 18_000,
    bossOutroMs: 18_000,
    /** The prologue: Stip arrives, the name on the cover, the Evil Eraser asleep. Drawing is counted apart. */
    prologueMs: 60_000,
  },
} as const;

/** How long the act-out of a right answer to a fact takes at a support level. `rows` is the first factor of a stamp. */
export function rightFactMs(support: Support | null, rows = 5): number {
  const t = TIMING.right;
  if (support === 'see') return t.seeBaseMs + Math.min(rows, t.seeMaxRows) * t.seeRowMs;
  if (support === 'half') return t.halfMs;
  return t.bareMs;
}

/** How long one event takes on screen. Events that only report (log, box, dabs) take no time. */
export function eventMs(e: SessionEvent): number {
  const t = TIMING;
  switch (e.type) {
    case 'next':
      return t.nextSumMs;
    case 'right':
      // The steps of a division are timed by their effects.
      if (e.kind === 'division') return 0;
      if (e.step === 'fact') return rightFactMs(e.support, e.rows ?? 5);
      if (e.step === 'part') return t.right.partMs;
      if (e.step === 'rung') return t.right.rungMs;
      return t.right.totalMs;
    case 'accepted':
      return t.division.sharedMs;
    case 'guess':
      return t.guessMs;
    case 'wrong':
      return t.wrong[`${e.actOut}Ms`];
    case 'hint':
      return t.hint.lineMs;
    case 'smallSteps':
      return t.hint.stepsIntroMs;
    case 'smallRight':
      return t.hint.smallRightMs;
    case 'smallShown':
      return t.hint.smallShownMs;
    case 'sumReturns':
      return t.hint.sumReturnsMs;
    case 'shown':
      return t.hint.shownMs;
    case 'completed':
      return t.hint.completedMs;
    case 'division':
      switch (e.effect.effect) {
        case 'cut':
          return e.effect.by === 'stip' ? t.division.stipCutMs : t.division.cutMs;
        case 'left':
          return e.effect.by === 'game' ? t.division.leftByGameMs : t.division.leftTypedMs;
        case 'cuttingOver':
          return t.division.cuttingOverMs;
        case 'shared':
          return t.division.sharedMs;
        case 'total':
          return t.division.totalMs;
        case 'rest':
          return t.division.restMs;
        case 'subDone':
          return t.division.subDoneMs;
        case 'solved':
          return t.division.solvedMs;
      }
      return 0;
    case 'reopened':
      return t.division.reopenedMs;
    case 'chunkReopened':
      return t.division.chunkReopenedMs;
    case 'backToAnswer':
      return t.division.backToAnswerMs;
    default:
      return 0;
  }
}

/** How long a list of events takes on screen, one after the other. */
export function eventsMs(events: readonly SessionEvent[]): number {
  let total = 0;
  for (const e of events) total += eventMs(e);
  return total;
}

/** What the timing table assumes an answer to a single sum takes at a support level. */
export function assumedAnswerMs(support: Support | null): number {
  const t = TIMING.plan;
  return support === 'see' ? t.answerSeeMs : support === 'half' ? t.answerHalfMs : t.answerBareMs;
}

/**
 * What the builder assumes a single sum takes at a support level, answer and act-out together.
 * `pace` is the player's own pace: 1 is the table's assumption, 2 a player who takes twice as long to answer.
 */
export function estimateFactMs(support: Support, rows = 5, pace = 1): number {
  return assumedAnswerMs(support) * pace + rightFactMs(support, rows) + TIMING.nextSumMs;
}

/** What the builder assumes one problem takes, answer and act-out together, when it plans a page. */
export function estimateMs(spec: ProblemSpec, pace = 1): number {
  const t = TIMING;
  switch (spec.kind) {
    case 'fact':
      return estimateFactMs(spec.support, spec.op === 'mul' ? spec.x : 5, pace);
    case 'splitMul':
      return 3 * t.plan.answerStepMs * pace + 2 * t.right.partMs + t.right.totalMs + t.nextSumMs;
    case 'ladder':
      return spec.rungs.length * (t.plan.answerRungMs * pace + t.right.rungMs) + t.nextSumMs;
    case 'division':
      return plannedSteps(spec) * (t.plan.answerStepMs * pace + t.plan.divisionStepActMs) + t.nextSumMs;
    case 'skill':
      return (
        plannedSteps(spec) * (skillOf(spec.skill).stepMs(spec.level) * pace + t.plan.divisionStepActMs) +
        t.nextSumMs
      );
  }
}

/** The scene time of one page: what is not maths. `drawing` is listed apart, since drawing has no clock. */
export function sceneMs(page: { kind: string; drawing: boolean }): { scenes: number; drawing: number } {
  const s = TIMING.scene;
  let scenes = s.openingMs + s.payoffMs;
  if (page.kind === 'boss') scenes += s.bossIntroMs + s.bossOutroMs;
  if (page.kind === 'prologue') scenes = s.prologueMs;
  return { scenes, drawing: page.drawing ? s.drawingMs : 0 };
}
