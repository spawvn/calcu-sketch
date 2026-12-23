/**
 * Cut & Share as a state machine (docs/PLAN.md §3.3): one division, step by step, at a method level.
 * The state is plain data, so a page can be saved after any step and carried on after a reload.
 *
 * A division may carry a rest (chapter 6). The fair part is cut and shared in the same way; the drops nobody
 * can share are typed as the rest.
 */
import { checkCut, cuttingIsOver, fairPart, isEasyChunk, tidyCut, tidyRoute } from './cut';
import {
  type ActOut,
  classifyLeft,
  classifyQuotient,
  classifyRest,
  classifyShare,
  classifyTotal,
  type ErrorType,
} from './errors';
import { type MethodLevel, roundParts, shareItem } from './items';
import { TUNING } from './tuning';

export type DivPhase =
  'answer' | 'answerRest' | 'cut' | 'left' | 'share' | 'shareRest' | 'total' | 'rest' | 'done';

export interface DivChunk {
  size: number;
  /** Cut by the player, cut by Stip after the fourth cut, or simply what was left when the cutting ended. */
  by: 'player' | 'stip' | 'last';
  tidy: boolean;
  share: number | null;
}

export interface DivState {
  whole: number;
  divisor: number;
  /** The level in play. A wrong answer at level 5 reopens the problem at level 4. */
  level: MethodLevel;
  phase: DivPhase;
  /** What is left on the monster while it is being cut. */
  left: number;
  chunks: DivChunk[];
  /** A cut that waits for the player's own subtraction (level 3 and up). */
  pendingCut: number | null;
  playerCuts: number;
  /** Which chunk's share is being asked. */
  shareAt: number;
  /** The answer typed in front of a rest, kept until the rest is typed too. */
  quotientTyped: number | null;
  /** True while that answer is too small and the rest has yet to show it. */
  provisional: boolean;
  total: number | null;
  /** Drops left over that belong to no chunk. */
  tail: number;
  restTyped: number | null;
  reopened: boolean;
  /** A chunk reopened as a small monster of its own. It is played guided, with notches. */
  isSub: boolean;
  sub: DivState | null;
}

export type DivStepKind = 'answer' | 'rest' | 'cut' | 'left' | 'share' | 'total';

export interface DivStep {
  kind: DivStepKind;
  /** The sum. Without a '?' the box follows it; with one, the '?' is the box. 'rest' is a word for the screen to translate. */
  tokens: string[];
  /** The number that completes the step. For a cut this is the tidy school cut; any fair chunk is accepted. */
  expected: number;
  /** The fact or tens sum this step is evidence for, if any. */
  item: string | null;
  /** Names the step inside its problem, for counting misses. */
  key: string;
  /** 0 for the monster itself, 1 for a chunk reopened as a small monster, and so on. */
  depth: number;
}

export type DivVerdict =
  | { result: 'right'; tidy: boolean }
  /** An answer in front of a rest that is too small: taken as typed, judged once the rest is typed. */
  | { result: 'provisional' }
  | {
      result: 'wrong';
      error: ErrorType;
      actOut: ActOut;
      /** For a chunk that cannot be shared fairly: the drops left over. */
      leftover: number;
      /**
       * What happens next: the same step again; the bare problem opens up at level 4; the chunk reopens as
       * a small monster; or the answer in front of the rest is asked again.
       */
      next: 'retry' | 'reopen' | 'sub' | 'back';
    };

/** What a completed step changed, for the screen to act out. */
export type DivEffect =
  /** A chunk comes off. What is left follows in its own effect: at once when the game works it out, later when the player does. */
  | { effect: 'cut'; chunk: number; tidy: boolean; by: 'player' | 'stip'; depth: number }
  | { effect: 'left'; left: number; by: 'player' | 'game'; depth: number }
  | { effect: 'cuttingOver'; chunks: number[]; rest: number; depth: number }
  | { effect: 'shared'; chunk: number; share: number; rest: number; depth: number }
  | { effect: 'total'; total: number; depth: number }
  | { effect: 'rest'; rest: number; depth: number }
  | { effect: 'subDone'; chunk: number; share: number; depth: number }
  | { effect: 'solved'; quotient: number; rest: number };

const str = (...parts: (string | number)[]): string[] => parts.map(String);

export function newDivision(whole: number, divisor: number, level: MethodLevel, isSub = false): DivState {
  const state: DivState = {
    whole,
    divisor,
    level,
    phase: 'cut',
    left: whole,
    chunks: [],
    pendingCut: null,
    playerCuts: 0,
    shareAt: 0,
    quotientTyped: null,
    provisional: false,
    total: null,
    tail: 0,
    restTyped: null,
    reopened: false,
    isSub,
    sub: null,
  };
  if (cuttingIsOver(whole, divisor)) endCutting(state, []);
  else if (level === 5) state.phase = 'answer';
  return state;
}

/** The monster being worked on: the deepest reopened chunk, or the problem itself. */
export function activeDivision(state: DivState): DivState {
  let d = state;
  while (d.sub) d = d.sub;
  return d;
}

function depthOf(state: DivState): number {
  let depth = 0;
  for (let d = state; d.sub; d = d.sub) depth++;
  return depth;
}

/** True when the player types what is left after a cut: from level 3 up, and never inside a reopened chunk. */
const typesLeft = (d: DivState): boolean => d.level >= 3 && !d.isSub;

/** True when the monster shows notches: at level 1, and inside a reopened chunk. */
export const hasNotches = (d: DivState): boolean => d.isSub || d.level === 1;

const quotientOf = (d: DivState): number => Math.floor(d.whole / d.divisor);
const restOf = (d: DivState): number => d.whole % d.divisor;

export function divisionStep(state: DivState): DivStep {
  const d = activeDivision(state);
  const depth = depthOf(state);
  const at = depth > 0 ? `s${depth}.` : '';
  const { whole, divisor } = d;
  switch (d.phase) {
    case 'answer':
      return {
        kind: 'answer',
        tokens: str(whole, ':', divisor),
        expected: quotientOf(d),
        item: null,
        key: `${at}answer`,
        depth,
      };
    case 'answerRest':
      return {
        kind: 'rest',
        tokens: str(whole, ':', divisor, '=', d.quotientTyped ?? quotientOf(d), 'rest', '?'),
        expected: restOf(d),
        item: null,
        key: d.provisional ? `${at}answer` : `${at}rest`,
        depth,
      };
    case 'cut':
      return {
        kind: 'cut',
        tokens: str(d.left, ':', divisor),
        expected: tidyCut(d.left, divisor) ?? fairPart(d.left, divisor),
        item: null,
        key: `${at}cut${d.chunks.length}`,
        depth,
      };
    case 'left': {
      const cut = d.pendingCut ?? 0;
      return {
        kind: 'left',
        tokens: str(d.left, '−', cut),
        expected: d.left - cut,
        item: null,
        key: `${at}left${d.chunks.length}`,
        depth,
      };
    }
    case 'share': {
      const chunk = d.chunks[d.shareAt];
      const size = chunk?.size ?? 0;
      const item = shareItem(fairPart(size, divisor), divisor);
      return {
        kind: 'share',
        tokens: str(size, ':', divisor),
        expected: Math.floor(size / divisor),
        item: size % divisor === 0 ? item : null,
        key: size % divisor === 0 && item ? item : `${at}share${d.shareAt}`,
        depth,
      };
    }
    case 'shareRest': {
      const size = d.chunks[d.shareAt]?.size ?? 0;
      return {
        kind: 'rest',
        tokens: str(size, ':', divisor, '=', d.quotientTyped ?? Math.floor(size / divisor), 'rest', '?'),
        expected: size % divisor,
        item: null,
        key: d.provisional ? `${at}share${d.shareAt}` : `${at}rest`,
        depth,
      };
    }
    case 'total': {
      const shares = d.chunks.map((c) => c.share ?? 0);
      return {
        kind: 'total',
        tokens: shares.flatMap((share, i) => (i === 0 ? [String(share)] : ['+', String(share)])),
        expected: shares.reduce((sum, share) => sum + share, 0),
        item: null,
        key: `${at}total`,
        depth,
      };
    }
    case 'rest':
      return {
        kind: 'rest',
        tokens: str(whole, ':', divisor, '=', d.total ?? quotientOf(d), 'rest', '?'),
        expected: d.tail,
        item: null,
        key: `${at}rest`,
        depth,
      };
    case 'done':
      throw new Error('The division is finished: there is no step to ask');
  }
}

/** Judges a typed number against the current step. Changes nothing. */
export function judgeDivision(state: DivState, typed: number): DivVerdict {
  const d = activeDivision(state);
  const { divisor } = d;
  const wrong = (
    c: { error: ErrorType; actOut: ActOut },
    next: 'retry' | 'reopen' | 'sub' | 'back',
    leftover = 0,
  ): DivVerdict => ({ result: 'wrong', error: c.error, actOut: c.actOut, leftover, next });
  const right: DivVerdict = { result: 'right', tidy: false };

  switch (d.phase) {
    case 'answer': {
      const q = quotientOf(d);
      if (typed === q) return right;
      if (typed < q && restOf(d) > 0) return { result: 'provisional' };
      const partials = tidyRoute(d.whole, divisor).map((chunk) => Math.floor(chunk / divisor));
      return wrong(classifyQuotient(typed, d.whole, divisor, partials), 'reopen');
    }
    case 'answerRest': {
      if (d.provisional) return wrong(restAfterSmallQuotient(typed, divisor), 'reopen');
      return typed === restOf(d) ? right : wrong(classifyRest(typed, divisor), 'retry');
    }
    case 'cut': {
      const verdict = checkCut(typed, d.left, divisor, d.chunks.length === 0);
      if (verdict.ok) return { result: 'right', tidy: verdict.tidy };
      return wrong({ error: verdict.error, actOut: verdict.error }, 'retry', verdict.leftover);
    }
    case 'left': {
      const expected = d.left - (d.pendingCut ?? 0);
      return typed === expected ? right : wrong(classifyLeft(typed, expected), 'retry');
    }
    case 'share': {
      const size = d.chunks[d.shareAt]?.size ?? 0;
      const q = Math.floor(size / divisor);
      if (typed === q) return right;
      if (size % divisor !== 0 && typed < q) return { result: 'provisional' };
      const round = roundParts(q);
      const gap = q > 10 && round ? 10 ** round.zeros : 1;
      const reopens = size % divisor === 0 && !isEasyChunk(size, divisor);
      return wrong(classifyShare(typed, size, divisor, gap), reopens ? 'sub' : 'retry');
    }
    case 'shareRest': {
      if (d.provisional) return wrong(restAfterSmallQuotient(typed, divisor), 'back');
      const size = d.chunks[d.shareAt]?.size ?? 0;
      return typed === size % divisor ? right : wrong(classifyRest(typed, divisor), 'retry');
    }
    case 'total': {
      const shares = d.chunks.map((c) => c.share ?? 0);
      const expected = shares.reduce((sum, share) => sum + share, 0);
      return typed === expected ? right : wrong(classifyTotal(typed, shares), 'retry');
    }
    case 'rest':
      return typed === d.tail ? right : wrong(classifyRest(typed, divisor), 'retry');
    case 'done':
      throw new Error('The division is finished: there is nothing to judge');
  }
}

/** The answer in front of the rest was too small: a rest that could still be shared says so, any other rest hides it. */
function restAfterSmallQuotient(typed: number, divisor: number): { error: ErrorType; actOut: ActOut } {
  return typed >= divisor
    ? { error: 'restTooBig', actOut: 'restTooBig' }
    : { error: 'shareTooSmall', actOut: 'shareTooSmall' };
}

/**
 * Takes a number that judgeDivision() accepted (right or provisional), or the expected number when Stip has
 * shown the answer, and moves the division on. Returns what changed.
 */
export function applyDivision(state: DivState, typed: number): DivEffect[] {
  const d = activeDivision(state);
  const depth = depthOf(state);
  const effects: DivEffect[] = [];
  const { divisor } = d;

  switch (d.phase) {
    case 'answer': {
      const q = quotientOf(d);
      d.quotientTyped = typed;
      if (restOf(d) > 0) {
        d.provisional = typed !== q;
        d.phase = 'answerRest';
      } else {
        d.total = q;
        finish(state, d, effects);
      }
      break;
    }
    case 'answerRest':
      d.total = quotientOf(d);
      d.restTyped = typed;
      d.tail = typed;
      effects.push({ effect: 'rest', rest: typed, depth });
      finish(state, d, effects);
      break;
    case 'cut': {
      const tidy = typed === tidyCut(d.left, divisor);
      d.playerCuts++;
      if (typesLeft(d)) {
        d.pendingCut = typed;
        d.phase = 'left';
        effects.push({ effect: 'cut', chunk: typed, tidy, by: 'player', depth });
      } else {
        d.chunks.push({ size: typed, by: 'player', tidy, share: null });
        d.left -= typed;
        effects.push({ effect: 'cut', chunk: typed, tidy, by: 'player', depth });
        effects.push({ effect: 'left', left: d.left, by: 'game', depth });
        afterCut(d, depth, effects);
      }
      break;
    }
    case 'left': {
      const cut = d.pendingCut ?? 0;
      d.chunks.push({ size: cut, by: 'player', tidy: cut === tidyCut(d.left, divisor), share: null });
      d.left -= cut;
      d.pendingCut = null;
      effects.push({ effect: 'left', left: d.left, by: 'player', depth });
      afterCut(d, depth, effects);
      break;
    }
    case 'share': {
      const chunk = d.chunks[d.shareAt];
      if (!chunk) break;
      if (chunk.size % divisor !== 0) {
        d.quotientTyped = typed;
        d.provisional = typed !== Math.floor(chunk.size / divisor);
        d.phase = 'shareRest';
        break;
      }
      chunk.share = typed;
      effects.push({ effect: 'shared', chunk: chunk.size, share: typed, rest: 0, depth });
      nextShare(state, d, effects);
      break;
    }
    case 'shareRest': {
      const chunk = d.chunks[d.shareAt];
      if (!chunk) break;
      chunk.share = Math.floor(chunk.size / divisor);
      d.restTyped = typed;
      d.tail = typed;
      d.quotientTyped = null;
      effects.push({ effect: 'shared', chunk: chunk.size, share: chunk.share, rest: typed, depth });
      nextShare(state, d, effects);
      break;
    }
    case 'total':
      d.total = typed;
      effects.push({ effect: 'total', total: typed, depth });
      if (d.tail > 0 && d.restTyped === null) d.phase = 'rest';
      else finish(state, d, effects);
      break;
    case 'rest':
      d.restTyped = typed;
      effects.push({ effect: 'rest', rest: typed, depth });
      finish(state, d, effects);
      break;
    case 'done':
      break;
  }
  return effects;
}

/** After a cut: either the cutting is over, or Stip takes over after the fourth cut, or the next cut is asked. */
function afterCut(d: DivState, depth: number, effects: DivEffect[]): void {
  const { divisor } = d;
  if (!cuttingIsOver(d.left, divisor) && d.playerCuts >= TUNING.method.maxPlayerCuts) {
    while (!cuttingIsOver(d.left, divisor)) {
      const cut = tidyCut(d.left, divisor);
      if (cut === null) break;
      d.chunks.push({ size: cut, by: 'stip', tidy: true, share: null });
      d.left -= cut;
      effects.push({ effect: 'cut', chunk: cut, tidy: true, by: 'stip', depth });
      effects.push({ effect: 'left', left: d.left, by: 'game', depth });
    }
  }
  if (cuttingIsOver(d.left, divisor)) endCutting(d, effects, depth);
  else d.phase = 'cut';
}

function endCutting(d: DivState, effects: DivEffect[], depth = 0): void {
  if (d.left >= d.divisor) {
    d.chunks.push({ size: d.left, by: 'last', tidy: false, share: null });
    d.tail = 0;
  } else {
    d.tail = d.left;
  }
  d.left = 0;
  d.shareAt = 0;
  d.phase = 'share';
  const last = d.chunks[d.chunks.length - 1];
  const rest = d.tail > 0 ? d.tail : last ? last.size % d.divisor : 0;
  if (effects.length > 0 || d.chunks.length > 1)
    effects.push({ effect: 'cuttingOver', chunks: d.chunks.map((c) => c.size), rest, depth });
}

function nextShare(root: DivState, d: DivState, effects: DivEffect[]): void {
  d.shareAt++;
  d.provisional = false;
  if (d.shareAt < d.chunks.length) {
    d.phase = 'share';
    return;
  }
  if (d.chunks.length >= 2) {
    d.phase = 'total';
    return;
  }
  d.total = d.chunks[0]?.share ?? 0;
  if (d.tail > 0 && d.restTyped === null) d.phase = 'rest';
  else finish(root, d, effects);
}

/** Closes a monster. A reopened chunk hands its total back to the chunk it came from. */
function finish(root: DivState, d: DivState, effects: DivEffect[]): void {
  d.phase = 'done';
  if (d === root) {
    effects.push({ effect: 'solved', quotient: d.total ?? 0, rest: d.restTyped ?? 0 });
    return;
  }
  let parent = root;
  while (parent.sub && parent.sub !== d) parent = parent.sub;
  const chunk = parent.chunks[parent.shareAt];
  parent.sub = null;
  if (!chunk) return;
  chunk.share = d.total ?? 0;
  let depth = 0;
  for (let p = root; p !== parent && p.sub; p = p.sub) depth++;
  effects.push({ effect: 'subDone', chunk: chunk.size, share: chunk.share, depth });
  nextShare(root, parent, effects);
}

/** A wrong answer in the single box of level 5: the monster opens up and is walked through at level 4. */
export function reopenAtLevel4(state: DivState): void {
  state.level = 4;
  state.reopened = true;
  state.phase = 'cut';
  state.quotientTyped = null;
  state.provisional = false;
}

/** A missed share of a chunk that is fair but not easy: the chunk reopens as a small monster of its own. */
export function reopenChunk(state: DivState): void {
  const d = activeDivision(state);
  const chunk = d.chunks[d.shareAt];
  if (!chunk) return;
  d.sub = newDivision(chunk.size, d.divisor, 1, true);
}

/** The answer in front of a rest turned out too small: it is asked again. */
export function backToQuotient(state: DivState): void {
  const d = activeDivision(state);
  d.provisional = false;
  d.quotientTyped = null;
  if (d.phase === 'shareRest') d.phase = 'share';
  else if (d.phase === 'answerRest') d.phase = 'answer';
}

export const divisionDone = (state: DivState): boolean => state.phase === 'done';

/** How many chunks the tidy route makes: 2 for 156 : 4, 3 for 936 : 4. */
export const tidyChunks = (whole: number, divisor: number): number => tidyRoute(whole, divisor).length;

/**
 * One line of the written layout (the Malmberg splitsen form). A cell is a number, a sign, the word 'rest',
 * '?' for the box being asked, or '_' for a blank still to come.
 */
export type LayoutLine =
  /** 156 : 4 = 39 */
  | { type: 'head'; sub: number; cells: string[] }
  /** The roof under `under`: the cut itself. `depth` 1 is a second roof, under what was left. */
  | { type: 'roof'; sub: number; depth: number; under: number }
  /** The two numbers under a roof: the chunk and what is left. */
  | { type: 'parts'; sub: number; depth: number; cells: [string, string] }
  /** 120 : 4 = 30 */
  | { type: 'share'; sub: number; cells: string[] }
  /** 30 + 9 = 39 */
  | { type: 'total'; sub: number; cells: string[] };

/** The written layout so far, down to the line that holds the box being asked. */
export function divisionLayout(state: DivState): LayoutLine[] {
  const lines: LayoutLine[] = [];
  layoutOf(state, 0, lines);
  return lines;
}

function layoutOf(d: DivState, sub: number, lines: LayoutLine[]): void {
  const { whole, divisor } = d;
  const done = d.phase === 'done';
  const withRest = whole % divisor !== 0;

  const head = str(whole, ':', divisor, '=');
  if (done) head.push(String(d.total ?? 0));
  else if (d.phase === 'answer') head.push('?');
  else if (d.phase === 'answerRest') head.push(String(d.quotientTyped ?? '_'));
  else head.push(d.total === null ? '_' : String(d.total));
  if (withRest)
    head.push(
      'rest',
      done ? String(d.restTyped ?? 0) : d.phase === 'answerRest' || d.phase === 'rest' ? '?' : '_',
    );
  lines.push({ type: 'head', sub, cells: head });
  if (d.phase === 'answer' || d.phase === 'answerRest') return;

  const cutting = d.phase === 'cut' || d.phase === 'left';
  const cuts = d.chunks.filter((c) => c.by !== 'last');
  let before = whole;
  let depth = 0;
  for (const cut of cuts) {
    lines.push({ type: 'roof', sub, depth, under: before });
    lines.push({ type: 'parts', sub, depth, cells: [String(cut.size), String(before - cut.size)] });
    before -= cut.size;
    depth++;
  }
  if (d.phase === 'cut') {
    lines.push({ type: 'roof', sub, depth, under: before });
    lines.push({ type: 'parts', sub, depth, cells: ['?', '_'] });
  } else if (d.phase === 'left') {
    lines.push({ type: 'roof', sub, depth, under: before });
    lines.push({ type: 'parts', sub, depth, cells: [String(d.pendingCut ?? 0), '?'] });
  }
  if (cutting) return;

  for (let i = 0; i < d.chunks.length; i++) {
    const chunk = d.chunks[i];
    if (!chunk) continue;
    const cells = str(chunk.size, ':', divisor, '=');
    const chunkRest = chunk.size % divisor !== 0;
    if (chunk.share !== null) {
      cells.push(String(chunk.share));
      if (chunkRest) cells.push('rest', String(d.restTyped ?? 0));
    } else if (i === d.shareAt && d.phase === 'share') {
      cells.push('?');
      if (chunkRest) cells.push('rest', '_');
    } else if (i === d.shareAt && d.phase === 'shareRest') {
      cells.push(String(d.quotientTyped ?? '_'), 'rest', '?');
    } else {
      cells.push('_');
      if (chunkRest) cells.push('rest', '_');
    }
    if (chunk.share === null && i > d.shareAt) break;
    lines.push({ type: 'share', sub, cells });
    if (i === d.shareAt && d.sub) {
      layoutOf(d.sub, sub + 1, lines);
      return;
    }
  }
  if (d.chunks.length >= 2 && (d.phase === 'total' || d.phase === 'rest' || done)) {
    const cells: string[] = [];
    d.chunks.forEach((chunk, i) => {
      if (i > 0) cells.push('+');
      cells.push(String(chunk.share ?? 0));
    });
    cells.push('=', d.phase === 'total' ? '?' : String(d.total ?? 0));
    lines.push({ type: 'total', sub, cells });
  }
}
