/**
 * A scripted child. It looks at what is on screen (the same view the real screen gets), decides what to type
 * and how long that takes, and learns from what the game acts out. It never reads the learner model.
 */
import { checkCut, fairPart, notches, tidyCut } from '../../src/core/cut';
import type { SessionEvent } from '../../src/core/events';
import { divId, isTrackedFact, mulId, mulOfDiv, parseItem } from '../../src/core/items';
import type { Tool } from '../../src/core/problems';
import type { Rng } from '../../src/core/rng';
import type { StepView } from '../../src/core/session';
import type { Profile } from './profiles';

export interface Move {
  typed: number;
  ms: number;
  tool: Tool | null;
  /** The player meant to swap the digits of this answer. */
  swapped: boolean;
}

const reversed = (n: number): number => Number(String(n).split('').reverse().join(''));

/** A two-digit number whose digits can be told apart when they change places. */
const canSwap = (n: number): boolean => n >= 12 && n <= 98 && n % 10 !== 0 && n % 11 !== 0;

export class Player {
  private readonly known = new Map<string, boolean>();
  private methodFactor = 1;

  constructor(
    readonly profile: Profile,
    private readonly rng: Rng,
  ) {}

  /** Whether the child knows a table fact by heart. Decided once per fact, then changed only by learning. */
  private knows(fact: string): boolean {
    const hit = this.known.get(fact);
    if (hit !== undefined) return hit;
    const p = this.profile;
    const item = parseItem(fact);
    let known = true;
    if (item.kind === 'mul' && item.tracked) {
      known = this.rng.chance(item.a >= 6 ? p.knowsHard : p.knowsEasy);
    } else if (item.kind === 'div' && item.tracked) {
      known = this.knows(mulOfDiv(fact)) && this.rng.chance(p.knowsDivision);
    }
    this.known.set(fact, known);
    return known;
  }

  private seconds(range: [number, number]): number {
    return Math.round(this.rng.range(range[0], range[1]) * 1000);
  }

  /** A wrong number of the kind children type: a next-door fact, a small gap, something further off. */
  private slipFrom(expected: number, step: number): number {
    const roll = this.rng.next();
    const sign = this.rng.chance(0.5) ? 1 : -1;
    let typed = expected;
    if (roll < 0.5) typed = expected + sign * step;
    else if (roll < 0.8) typed = expected + sign * this.rng.int(1, 2);
    else typed = expected + sign * this.rng.int(3, 9);
    if (typed < 0 || typed === expected) typed = expected + step;
    return typed;
  }

  /** The table fact behind a single sum, a share, a part or a rung: itself, or the small sum of a tens sum. */
  private factBehind(item: string | null): { fact: string | null; tens: boolean } {
    if (!item) return { fact: null, tens: false };
    const parsed = parseItem(item);
    if (parsed.kind === 'tensMul' || parsed.kind === 'tensDiv') return { fact: parsed.fact, tens: true };
    return { fact: isTrackedFact(item) ? item : null, tens: false };
  }

  private answerSum(view: StepView): Move {
    const p = this.profile;
    const { expected } = view;
    const { fact, tens } = this.factBehind(view.item);
    const support = view.support ?? 'bare';
    const step = this.neighbourStep(view);
    const hard = view.kind === 'division' && view.item === null;
    let typed = expected;
    let ms: number;
    let tool: Tool | null = null;

    if (!view.firstTry) {
      // The wrong number was just acted out: most children can read the right one off it.
      typed = this.rng.chance(p.rightAfterActOut) ? expected : this.slipFrom(expected, step);
      return { typed, ms: this.seconds(p.knownSeconds), tool, swapped: false };
    }

    const known = hard ? false : fact ? this.knows(fact) : true;
    if (known) {
      ms = this.seconds(p.knownSeconds);
      if (this.rng.chance(p.slip)) typed = this.slipFrom(expected, step);
      else if (tens && this.rng.chance(p.zeroSlip))
        typed = this.rng.chance(0.7) ? expected / 10 : expected * 10;
    } else {
      ms = this.seconds(p.workedSeconds);
      const chance = support === 'see' ? p.rightAtSee : support === 'half' ? p.rightAtHalf : p.rightAtBare;
      if (support === 'see' && view.tools.includes('hand') && this.rng.chance(p.usesHand)) tool = 'hand';
      if (!this.rng.chance(hard ? Math.max(chance, 0.6) : chance)) typed = this.slipFrom(expected, step);
    }
    if (!Number.isInteger(typed) || typed < 0) typed = expected + 1;

    let swapped = false;
    if (p.swapOneIn > 0 && canSwap(expected) && this.rng.chance(1 / p.swapOneIn)) {
      typed = reversed(expected);
      swapped = true;
    }
    return { typed, ms, tool, swapped };
  }

  private neighbourStep(view: StepView): number {
    if (!view.item) return 1;
    const parsed = parseItem(view.item);
    if (parsed.kind === 'mul') return Math.min(parsed.a, parsed.b);
    if (parsed.kind === 'tensMul') return parsed.a * 10 ** (parsed.zeros - 1) * 10;
    if (parsed.kind === 'tensDiv') return 10 ** parsed.zeros;
    return 1;
  }

  private answerCut(view: StepView): Move {
    const p = this.profile;
    const scene = view.division;
    const ms = this.seconds([p.knownSeconds[0] + 1, p.knownSeconds[1] + 3]);
    if (!scene) return { typed: view.expected, ms, tool: null, swapped: false };
    const { left } = scene.monster;
    const divisor = scene.divisor;
    const first = scene.monster.chunks.length === 0;
    const tidy = tidyCut(left, divisor) ?? fairPart(left, divisor);
    const retry = !view.firstTry;
    const error = retry ? 1 - p.rightAfterActOut : p.cutError * this.methodFactor;
    let tool: Tool | null = null;
    if (view.tools.includes('ladder') && this.rng.chance(0.3)) tool = 'ladder';

    if (this.rng.chance(error)) {
      const roll = this.rng.next();
      let typed = roll < 0.5 ? Math.floor(left / 10) * 10 : roll < 0.8 ? left + divisor : first ? left : 0;
      if (checkCut(typed, left, divisor, first).ok) typed = typed + 1;
      return { typed, ms, tool, swapped: false };
    }
    if (this.rng.chance(p.tidyCut)) return { typed: tidy, ms, tool, swapped: false };
    // A legitimate slower route: a smaller notch, or one rung at a time.
    const marks = scene.notches.length > 0 ? scene.notches : notches(left, divisor);
    const smaller = marks.filter((n) => n < tidy);
    const typed = smaller.length > 0 ? this.rng.pick(smaller) : tidy;
    return { typed, ms, tool, swapped: false };
  }

  private answerPlain(view: StepView, errorRate: number): Move {
    const p = this.profile;
    const retry = !view.firstTry;
    const error = retry ? 1 - p.rightAfterActOut : errorRate * this.methodFactor;
    const ms = this.seconds([p.knownSeconds[0] + 1, p.knownSeconds[1] + 2]);
    let typed = view.expected;
    if (this.rng.chance(error)) typed = this.slipFrom(view.expected, 10);
    let swapped = false;
    if (p.swapOneIn > 0 && canSwap(view.expected) && this.rng.chance(1 / p.swapOneIn)) {
      typed = reversed(view.expected);
      swapped = true;
    }
    return { typed, ms, tool: null, swapped };
  }

  /** What the child types for what is on screen. */
  decide(view: StepView): Move {
    const p = this.profile;
    const none = { tool: null, swapped: false };
    if (p.kind === 'guesser') {
      const typed = this.rng.int(0, 10 ** view.maxDigits - 1);
      return { typed, ms: this.seconds(p.knownSeconds), ...none };
    }
    if (p.kind === 'copier') {
      const wrong = view.expected === 0 ? 1 : 0;
      return { typed: view.shown ? view.expected : wrong, ms: this.seconds(p.knownSeconds), ...none };
    }
    if (view.shown) return { typed: view.expected, ms: 2000, ...none };
    if (p.kind === 'echo') {
      // Wrong at first sight; right once the act-out has shown the answer, and again on the repair.
      const wrong = view.step === 'cut' ? 0 : view.expected + 1;
      const first = view.firstTry && view.step !== 'small';
      return { typed: first ? wrong : view.expected, ms: this.seconds(p.knownSeconds), ...none };
    }
    if (view.firstStamp) return { typed: view.expected, ms: 6000, tool: 'hand', swapped: false };
    if (view.step === 'small') {
      const typed = this.rng.chance(0.95) ? view.expected : view.expected + 1;
      return { typed, ms: this.seconds(p.knownSeconds), ...none };
    }
    switch (view.step) {
      case 'cut':
        return this.answerCut(view);
      case 'left':
        return this.answerPlain(view, p.leftError);
      case 'total':
        return this.answerPlain(view, p.totalError);
      case 'rest':
        return this.answerPlain(view, p.leftError);
      case 'answer': {
        // The whole division in one box: every link has to hold.
        const all = p.cutError + p.leftError + p.totalError + p.slip;
        const move = this.answerPlain(view, all);
        return { ...move, ms: move.ms * 3, tool: 'scratch' };
      }
      default:
        return this.answerSum(view);
    }
  }

  /** The child sees what the game acted out. An answer on screen is a chance to learn the fact behind it. */
  observe(view: StepView, events: readonly SessionEvent[]): void {
    const p = this.profile;
    if (p.kind !== 'model') return;
    for (const e of events) {
      if (e.type === 'problemDone' && view.kind === 'division') this.methodFactor *= p.methodPractice;
      if (e.type !== 'right' && e.type !== 'completed' && e.type !== 'wrong') continue;
      const { fact } = this.factBehind(view.item);
      if (!fact || this.knows(fact)) continue;
      if (this.rng.chance(p.learnRate)) {
        this.known.set(fact, true);
        // A fact learned one way round is known the other way round too.
        const parsed = parseItem(fact);
        if (parsed.kind === 'div') this.known.set(mulId(parsed.quotient, parsed.divisor), true);
        if (parsed.kind === 'mul' && this.rng.chance(p.knowsDivision)) {
          this.known.set(divId(parsed.product, parsed.a), true);
          this.known.set(divId(parsed.product, parsed.b), true);
        }
      }
    }
  }
}
