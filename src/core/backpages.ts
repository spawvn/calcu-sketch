/**
 * The back pages of the sketchbook (docs/PLAN.md §3.5 and §3.7): the daily page, the three sums that bring a
 * drawing to life, the Ink Tower, the Monster Workshop and Stip's homework.
 *
 * The first four are ordinary pages with their own definitions, played through the page session. Stip's
 * homework is a small machine of its own: a worked division with exactly one wrong line.
 */
import { tidyRoute } from './cut';
import type { SessionEvent } from './events';
import { type DivisionKind, divisionPool, genDivision } from './generate';
import { parseItem } from './items';
import type { Clock, Learner } from './learner';
import { type PageDef, pageDef, type Strand } from './pages';
import { createRng } from './rng';
import {
  answer,
  closePage,
  currentView,
  type PageSession,
  requestHint,
  type StepView,
  startPage,
} from './session';
import type { StoryState } from './story';
import { TUNING } from './tuning';

/** Chapter number used for every back page that is not chapter 6. */
const BACK = 7;

// ---------------------------------------------------------------------------------------------------------
// The daily page

/** How far the story has come: 0 before chapter 1, 1 to 5 inside a chapter, 6 once it has ended. */
export function chapterReached(story: StoryState): number {
  if (story.ended) return 6;
  return Number(/^c(\d)/.exec(story.next ?? '')?.[1] ?? 0);
}

/**
 * The daily page: one fresh mixed page, built first from whatever is due for review, then from every kind of
 * sum the story has brought so far. Facts that are still unlearned carry on here.
 */
export function dailyPage(story: StoryState): PageDef {
  const reached = chapterReached(story);
  const own: Strand[] = [{ type: 'mul', pair: 'none' }];
  if (reached >= 2) own.push({ type: 'div', pair: 'none' });
  if (reached >= 3) {
    own.push(
      { type: 'tens', op: 'mul', zeros: 1, examples: [] },
      { type: 'tens', op: 'div', zeros: 1, examples: [] },
      { type: 'tens', op: 'mul', zeros: 2, examples: [] },
      { type: 'tens', op: 'div', zeros: 2, examples: [] },
      { type: 'splitMul', range: 'any', examples: [] },
    );
  }
  if (reached >= 4) own.push({ type: 'division', kind: 'small', max: 1 });
  if (reached >= 5) own.push({ type: 'division', kind: 'big', max: 1 });
  return pageDef({
    id: 'daily',
    chapter: BACK,
    kind: 'daily',
    theme: 'daily',
    own,
    newFacts: true,
    reviews: reached >= 2 ? ['mul', 'div'] : ['mul'],
  });
}

/** The seed of a day's daily page: the same day gives the same page. */
export const dailySeed = (day: number): string => `daily:${day}`;

/** True when the daily page of this day is finished, by the log. */
export function dailyDone(log: readonly { kind: string; page: string; day: number }[], day: number): boolean {
  return log.some((e) => e.kind === 'page' && e.page === 'daily' && e.day === day);
}

// ---------------------------------------------------------------------------------------------------------
// Bring to life

/**
 * The mini page behind the "bring to life" button: three sums from what is due for review, or three the
 * player already knows when nothing is due. It does not count as a page for due dates.
 */
export function miniPage(): PageDef {
  return pageDef({
    id: 'mini',
    chapter: BACK,
    kind: 'mini',
    theme: 'bring-to-life',
    counts: false,
    script: Array.from({ length: TUNING.backPages.bringToLifeSums }, () => ({ r: 'review' as const })),
    timeStop: false,
  });
}

// ---------------------------------------------------------------------------------------------------------
// The Monster Workshop

export type MonsterSize = 'small' | 'big' | 'giant';

const MONSTER_KIND: Record<MonsterSize, DivisionKind> = { small: 'small', big: 'big', giant: 'three' };

/** The Monster Workshop: one monster of the size picked, at the player's own level. The page ends with it. */
export function workshopPage(size: MonsterSize): PageDef {
  return pageDef({
    id: `workshop-${size}`,
    chapter: BACK,
    kind: 'workshop',
    theme: 'workshop',
    counts: false,
    script: [{ r: 'division', kind: MONSTER_KIND[size], finale: true }],
    timeStop: false,
    drawing: true,
  });
}

// ---------------------------------------------------------------------------------------------------------
// The Ink Tower

/** The Ink Tower as a page: one problem a floor, no pictures, no dabs to fill, no time stop. */
export function towerPage(): PageDef {
  return pageDef({
    id: 'tower',
    chapter: BACK,
    kind: 'tower',
    theme: 'ink-tower',
    counts: false,
    timeStop: false,
  });
}

export interface TowerState {
  v: 1;
  session: PageSession;
  /** Spare ink drops left. Each wrong answer takes one; a wrong answer with none left ends the climb. */
  drops: number;
  /** Floors climbed. */
  height: number;
  ended: boolean;
}

export type TowerEvent =
  | SessionEvent
  /** A spare drop absorbed a mistake. */
  | { type: 'dropSpent'; left: number }
  /** The drops are used up: the hero parachutes down from this height. */
  | { type: 'towerEnded'; height: number };

export interface TowerResult {
  tower: TowerState;
  learner: Learner;
  events: TowerEvent[];
}

export function startTower(learner: Learner, clock: Clock, seed: number | string): TowerResult {
  const started = startPage(learner, towerPage(), clock, seed);
  return {
    tower: { v: 1, session: started.session, drops: TUNING.backPages.towerDrops, height: 0, ended: false },
    learner: started.learner,
    events: started.events,
  };
}

/** What is on screen in the tower, with the floor in hand and the drops left. Null once the climb has ended. */
export function towerView(tower: TowerState): (StepView & { floor: number; drops: number }) | null {
  const view = tower.ended ? null : currentView(tower.session);
  return view ? { ...view, floor: view.n, drops: tower.drops } : null;
}

function afterTowerTurn(
  tower: TowerState,
  result: { session: PageSession; learner: Learner; events: SessionEvent[] },
  clock: Clock,
): TowerResult {
  const events: TowerEvent[] = result.events.slice();
  let { drops } = tower;
  let ended = false;
  let session = result.session;
  const height = session.actions + session.divisions;
  // A floor is climbed by knowing the sum or by paying for it: a wrong number costs a drop, and so does an
  // answer that Stip had to show (the third tap on him, which no wrong number came before).
  if (result.events.some((e) => e.type === 'wrong' || e.type === 'shown')) {
    if (drops > 0) {
      drops--;
      events.push({ type: 'dropSpent', left: drops });
    } else {
      ended = true;
      const closed = closePage(session, clock, 'fell');
      session = closed.session;
      events.push(...closed.events, { type: 'towerEnded', height });
    }
  }
  // Nothing else ends a climb. Should the page under it ever end by itself, the climb lands with it.
  if (session.finished && !ended) {
    ended = true;
    events.push({ type: 'towerEnded', height });
  }
  return { tower: { v: 1, session, drops, height, ended }, learner: result.learner, events };
}

/** A confirmed number in the tower. A guess (wrong in under a second) is shaken off and costs nothing. */
export function answerTower(
  tower: TowerState,
  learner: Learner,
  typed: number,
  ms: number,
  clock: Clock,
): TowerResult {
  if (tower.ended) return { tower, learner, events: [] };
  return afterTowerTurn(tower, answer(tower.session, learner, typed, ms, clock), clock);
}

/** A tap on Stip in the tower: the same hints as anywhere. Asking is free until Stip has to show the answer. */
export function hintInTower(tower: TowerState, learner: Learner, clock: Clock): TowerResult {
  if (tower.ended) return { tower, learner, events: [] };
  return afterTowerTurn(tower, requestHint(tower.session, learner, clock), clock);
}

// ---------------------------------------------------------------------------------------------------------
// Stip's homework

/** Which kind of line Stip got wrong: what is left after a cut, a share, or the total. */
export type HomeworkSlip = 'left' | 'share' | 'total';

export interface HomeworkLine {
  kind: 'split' | 'share' | 'total';
  /** The line as Stip wrote it: 156 = 120 + 36, 36 : 4 = 9, 30 + 9 = 39. */
  tokens: string[];
  /** Where in `tokens` the number stands that this line works out. */
  at: number;
  /** The number Stip wrote there. */
  written: number;
}

export interface Homework {
  v: 1;
  /** The division, as an item id, and its numbers. */
  item: string;
  whole: number;
  divisor: number;
  lines: HomeworkLine[];
  /** The one wrong line, what kind of slip it is, and the number that should stand there. */
  wrongLine: number;
  slip: HomeworkSlip;
  right: number;
  /** The line the player is correcting, once the wrong one is found (or pointed at). */
  picked: number | null;
  wrongPicks: number;
  wrongNumbers: number;
  /** Stip has pointed at the line himself. */
  pointed: boolean;
  /** The right number is shown: the next confirm finishes the homework. */
  shown: boolean;
  solved: boolean;
}

export type HomeworkEvent =
  /** The player tapped a line that is right. */
  | { type: 'notThisLine'; line: number }
  /** After two wrong taps Stip points at his mistake himself. */
  | { type: 'pointed'; line: number }
  | { type: 'found'; line: number }
  | { type: 'wrongNumber'; line: number; typed: number }
  | { type: 'shown'; line: number; right: number }
  | { type: 'solved'; line: number; right: number; firstTry: boolean };

export interface HomeworkResult {
  homework: Homework;
  events: HomeworkEvent[];
}

const str = (...parts: (string | number)[]): string[] => parts.map(String);

/** A wrong number near the right one: a round number moves by a ten, any other by one. */
function nearby(right: number, up: boolean): number {
  const step = right >= 20 && right % 10 === 0 ? 10 : 1;
  const wrong = up ? right + step : right - step;
  return wrong > 0 ? wrong : right + step;
}

/**
 * Stip's worked division with exactly one wrong line. Every line after the slip follows from what Stip wrote,
 * so it is right in itself: a wrong "what is left" is shared and added up as written.
 */
export function makeHomework(
  seed: number | string,
  kind: DivisionKind = 'small',
  slip?: HomeworkSlip,
): Homework {
  const rng = createRng(seed);
  const pool = kind === 'small' || kind === 'big' || kind === 'three' ? kind : 'small';
  const item = genDivision(pool, rng);
  const parsed = parseItem(item);
  if (parsed.kind !== 'split') throw new Error(`Not a division for homework: ${item}`);
  const { whole, divisor } = parsed;
  const which: HomeworkSlip = slip ?? rng.pick<HomeworkSlip>(['left', 'share', 'total']);
  const up = rng.chance(0.5);

  const route = tidyRoute(whole, divisor);
  // A wrong "what is left" stays a number the divisor can share, so the lines below it still work.
  const slipAt = which === 'left' ? rng.int(0, route.length - 2) : -1;
  const lines: HomeworkLine[] = [];
  const chunks: number[] = [];
  let wrongLine = -1;
  let right = 0;

  let left = whole;
  for (let i = 0; i < route.length - 1; i++) {
    const chunk = tidyRoute(left, divisor)[0] ?? left;
    const trueRest = left - chunk;
    let rest = trueRest;
    if (i === slipAt) {
      rest = up || trueRest - divisor <= 0 ? trueRest + divisor : trueRest - divisor;
      wrongLine = lines.length;
      right = trueRest;
    }
    lines.push({ kind: 'split', tokens: str(left, '=', chunk, '+', rest), at: 4, written: rest });
    chunks.push(chunk);
    left = rest;
    // What Stip wrote may be cut once more than the tidy route of the true number; one chunk ends it here.
    if (tidyRoute(left, divisor).length <= 1) break;
  }
  chunks.push(left);

  const shareSlipAt = which === 'share' ? rng.int(0, chunks.length - 1) : -1;
  const shares: number[] = [];
  chunks.forEach((chunk, i) => {
    const trueShare = chunk / divisor;
    let share = trueShare;
    if (i === shareSlipAt) {
      share = nearby(trueShare, up);
      wrongLine = lines.length;
      right = trueShare;
    }
    lines.push({ kind: 'share', tokens: str(chunk, ':', divisor, '=', share), at: 4, written: share });
    shares.push(share);
  });

  const trueTotal = shares.reduce((a, b) => a + b, 0);
  let total = trueTotal;
  if (which === 'total') {
    total = nearby(trueTotal, up);
    wrongLine = lines.length;
    right = trueTotal;
  }
  const sum: (string | number)[] = [];
  shares.forEach((share, i) => {
    if (i > 0) sum.push('+');
    sum.push(share);
  });
  lines.push({ kind: 'total', tokens: str(...sum, '=', total), at: sum.length + 1, written: total });

  return {
    v: 1,
    item,
    whole,
    divisor,
    lines,
    wrongLine,
    slip: which,
    right,
    picked: null,
    wrongPicks: 0,
    wrongNumbers: 0,
    pointed: false,
    shown: false,
    solved: false,
  };
}

/**
 * The working as it should have been, line by line: what the sheet shows once Stip's slip is put right.
 * The lines above the slip are the same as Stip's; the ones below it no longer follow from a wrong number.
 */
export function homeworkFixed(homework: Pick<Homework, 'whole' | 'divisor'>): HomeworkLine[] {
  const { whole, divisor } = homework;
  const chunks = tidyRoute(whole, divisor);
  const lines: HomeworkLine[] = [];
  let left = whole;
  for (const chunk of chunks.slice(0, -1)) {
    const rest = left - chunk;
    lines.push({ kind: 'split', tokens: str(left, '=', chunk, '+', rest), at: 4, written: rest });
    left = rest;
  }
  const sum: (string | number)[] = [];
  chunks.forEach((chunk, i) => {
    const share = chunk / divisor;
    lines.push({ kind: 'share', tokens: str(chunk, ':', divisor, '=', share), at: 4, written: share });
    if (i > 0) sum.push('+');
    sum.push(share);
  });
  const total = whole / divisor;
  lines.push({ kind: 'total', tokens: str(...sum, '=', total), at: sum.length + 1, written: total });
  return lines;
}

/** The kinds of division Stip can have done for homework, so the screen can offer what the player has met. */
export function homeworkKinds(learner: Learner): DivisionKind[] {
  const kinds: DivisionKind[] = ['small'];
  if (learner.method.big.played > 0) kinds.push('big', 'three');
  return kinds.filter((kind) => divisionPool(kind).length > 0);
}

/** The player taps a line. A wrong tap costs nothing; after two of them Stip points at his mistake himself. */
export function pickHomeworkLine(homework: Homework, line: number): HomeworkResult {
  if (homework.solved || homework.picked !== null) return { homework, events: [] };
  if (line === homework.wrongLine) {
    return { homework: { ...homework, picked: line }, events: [{ type: 'found', line }] };
  }
  const wrongPicks = homework.wrongPicks + 1;
  const events: HomeworkEvent[] = [{ type: 'notThisLine', line }];
  if (wrongPicks >= TUNING.backPages.homeworkPointAfter) {
    events.push({ type: 'pointed', line: homework.wrongLine });
    return { homework: { ...homework, wrongPicks, pointed: true, picked: homework.wrongLine }, events };
  }
  return { homework: { ...homework, wrongPicks }, events };
}

/** The player types the number that should stand in the line. After two wrong numbers the right one is shown. */
export function answerHomework(homework: Homework, typed: number): HomeworkResult {
  const line = homework.picked;
  if (homework.solved || line === null) return { homework, events: [] };
  if (typed === homework.right || homework.shown) {
    const firstTry = homework.wrongPicks === 0 && homework.wrongNumbers === 0 && !homework.shown;
    return {
      homework: { ...homework, solved: true },
      events: [{ type: 'solved', line, right: homework.right, firstTry }],
    };
  }
  const wrongNumbers = homework.wrongNumbers + 1;
  const events: HomeworkEvent[] = [{ type: 'wrongNumber', line, typed }];
  if (wrongNumbers >= TUNING.backPages.homeworkShowAfter) {
    events.push({ type: 'shown', line, right: homework.right });
    return { homework: { ...homework, wrongNumbers, shown: true }, events };
  }
  return { homework: { ...homework, wrongNumbers }, events };
}
