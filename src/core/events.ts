/**
 * What a page session tells the screen after an answer, a hint or the start of a page: a list of events to act
 * out in order, and the entries to append to the answer log. Codes and numbers only: all wording lives in i18n.
 */
import type { DivEffect } from './division';
import type { ActOut, ErrorType } from './errors';
import type { HintMove, SmallStep } from './hints';
import type { MethodLevel, SplitSize, Support } from './items';
import type { BoxChange, LevelChange } from './learner';
import type { ProblemSpec, Role, StepKind } from './problems';
import type { SkillChange } from './skills/state';

/**
 * How a page ended: its dabs are full, the time stop came, or it eased off after three shown answers.
 * 'fell' is the end of an Ink Tower climb: the spare drops were used up.
 */
export type PageEnd = 'painted' | 'timeStop' | 'easedOff' | 'fell';

/** One confirmed answer, as it goes into the append-only log. */
export interface AnswerLog {
  kind: 'answer';
  /** Unique across the whole log. */
  id: string;
  /** Epoch milliseconds and local day number, as given by the caller. */
  at: number;
  day: number;
  /** The page id (`c1p3`, `daily`, `tower` …) and the number of the page in the learner's count. */
  page: string;
  pageNo: number;
  /** The problem's item id, and the item this step is evidence for (a fact inside a division, say). */
  problem: string;
  item: string | null;
  step: StepKind | 'small';
  role: Role;
  typed: number;
  /** The number that completes the step; for a cut, the tidy school cut. */
  expected: number;
  right: boolean;
  /** Answer time in milliseconds. */
  ms: number;
  /** The support level of a fact, or the method level of a division. */
  support: Support | null;
  /** The method level of a division, or the level of a skill's exercise. */
  level: number | null;
  /** Hints taken on this item so far on this page, asked for or given after a miss. */
  hints: number;
  /**
   * 'first' a first try; 'retry' a later answer to the same appearance; 'repair' the item coming back after a
   * miss; 'small' a small step of a hint; 'shown' the confirm that completes a shown answer; 'taught' a fact
   * asked beside its family partner; 'guess' a wrong number in under a second, shaken off.
   */
  try: 'first' | 'retry' | 'repair' | 'small' | 'shown' | 'taught' | 'guess';
  error: ErrorType | null;
  /** Answered after stamping or dealing by hand, or with the scratch paper or the ladder open. */
  tool: boolean;
}

/** One finished page, as it goes into the log. */
export interface PageLog {
  kind: 'page';
  id: string;
  at: number;
  day: number;
  page: string;
  pageNo: number;
  /** Page time: the maths part of the page, in milliseconds. */
  ms: number;
  /** Dabs planned, actions and whole divisions finished, numbers confirmed. */
  planned: number;
  actions: number;
  divisions: number;
  answers: number;
  firstTries: number;
  firstRight: number;
  repairs: number;
  end: PageEnd;
}

export type LogEntry = AnswerLog | PageLog;

export type SessionEvent =
  /** The next sum is on the page. */
  | { type: 'next'; problem: string; role: Role }
  /** The typed number completes the step. `lucky`: right in under a second, which moves no box. */
  | {
      type: 'right';
      /** The kind of problem the step belongs to. */
      kind: ProblemSpec['kind'];
      step: StepKind;
      typed: number;
      item: string | null;
      firstTry: boolean;
      support: Support | null;
      /** For a stamp: how many rows (or groups) are stamped. */
      rows: number | null;
      lucky: boolean;
      /** A cut that is the tidy school cut: a small flourish, no extra credit. */
      tidy: boolean;
    }
  /** An answer in front of a rest that is too small: acted out as typed, judged when the rest is typed. */
  | { type: 'accepted'; step: StepKind; typed: number }
  /** A wrong number in under a second: shaken off, not acted out. The same sum stays. */
  | { type: 'guess'; typed: number }
  /** A wrong number: `actOut` is how it plays out, `error` the first error type that fits (what Stip says). */
  | {
      type: 'wrong';
      step: StepKind;
      typed: number;
      expected: number;
      error: ErrorType;
      actOut: ActOut;
      /** For a chunk that cannot be shared fairly: the drops left over. */
      leftover: number;
      /** Which miss this is for the item on this page: 1, 2, 3 … */
      miss: number;
    }
  /** Stip's hint: the anchor path for this sum. `requested` when the player tapped Stip. */
  | { type: 'hint'; move: HintMove; steps: SmallStep[]; requested: boolean }
  /** Stip breaks the sum into small steps; each one is typed. */
  | { type: 'smallSteps'; move: HintMove; count: number }
  | { type: 'smallRight'; index: number; typed: number }
  /** A small step that was missed is simply shown. */
  | { type: 'smallShown'; index: number; expected: number; typed: number }
  /** The small steps are done and the sum is back. */
  | { type: 'sumReturns' }
  /** Stip shows the answer. The next press of the confirm key finishes the action whatever is typed. */
  | { type: 'shown'; expected: number }
  /** The action is finished after a shown answer; the game writes the right number in. */
  | { type: 'completed'; step: StepKind; written: number; typed: number }
  /** Something changed in a division: a chunk came off, a share was dealt, the total was made. */
  | { type: 'division'; effect: DivEffect }
  /** A wrong answer in the single box of level 5: the monster opens up and is walked through at level 4. */
  | { type: 'reopened'; level: MethodLevel }
  /** A missed share of a chunk that is not easy: the chunk reopens as a small monster of its own. */
  | { type: 'chunkReopened'; chunk: number }
  /** The answer in front of a rest was too small and is asked again. */
  | { type: 'backToAnswer' }
  /** A problem is finished. `dab` is what it fills: a whole one for a first try or a clean problem, else half. */
  | { type: 'problemDone'; problem: string; clean: boolean; dab: 1 | 0.5 }
  | { type: 'dabs'; filled: number; planned: number }
  | { type: 'box'; change: BoxChange }
  | { type: 'level'; change: LevelChange }
  /** A skill moved a rung up or down its ladder. */
  | { type: 'skill'; change: SkillChange }
  /** The placement check placed a whole table. */
  | { type: 'tablePlaced'; op: 'mul' | 'div'; table: number }
  /** Three answers were shown on this page: the rest of it is easy wins. */
  | { type: 'easeOff' }
  | { type: 'pageFinished'; end: PageEnd; cutShort: boolean }
  /** An entry for the append-only log. */
  | { type: 'log'; entry: LogEntry };

export type { SplitSize };
