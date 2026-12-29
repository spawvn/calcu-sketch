/**
 * The learner model (docs/PLAN.md §4.3): a strength box, a due date and a support level per fact, a first-try
 * rate for tens and hundreds, a method level per kind of division, and where the division method slips.
 *
 * The model is plain data. Functions here change the learner they are given; the page session hands them a
 * copy made by draftLearner(), which shares every fact it does not touch.
 */
import {
  DIV_FACTS,
  divId,
  divTable,
  isTrackedFact,
  type MethodLevel,
  MUL_FACTS,
  mulId,
  mulOfDiv,
  mulTable,
  parseItem,
  type SplitSize,
  SUPPORTS,
  type Support,
} from './items';
import { newSkillState, type SkillState } from './skills/state';
import { TUNING } from './tuning';

export interface FactState {
  /** 0 to 5. A fact nobody has asked yet is in box 0. */
  box: number;
  /** How often it has been answered as a first try. */
  asked: number;
  /** Put in box 3 by the placement check or by a parent, without being asked. */
  placed: boolean;
  /** The player's own support level for this fact. */
  support: Support;
  /** Clean answers in a row at this support level. */
  cleanRun: number;
  /** Due in the page with this number (boxes 0 to 2), or on this day (boxes 3 to 5). */
  duePage: number | null;
  dueDay: number | null;
  /** Days until the next review in box 5: a week, doubling up to four. */
  interval: number;
  /** The last first try was slow. */
  slow: boolean;
  /** The last five first tries without a picture: 0 wrong, 1 right but slow, 2 right and quick. */
  goes: number[];
  /** First tries missed, ever. */
  misses: number;
  /** When it was last answered, on the learner's own counter. */
  last: number;
}

export interface TensSkill {
  support: Support;
  cleanRun: number;
  /** First tries, right or wrong, newest last: the last 20. */
  recent: boolean[];
  asked: number;
}

export type MethodStep = 'cut' | 'left' | 'share' | 'total';

export interface MethodSkill {
  level: MethodLevel;
  /** Clean problems in a row at the player's own level. */
  cleanRun: number;
  /** The last three problems: true for a shaky one. */
  lastThree: boolean[];
  /** The last 30 problems: the level they were played at, and whether they were clean. */
  recent: { level: number; clean: boolean }[];
  /** First tries per kind of step, and how many of them were missed. */
  steps: Record<MethodStep, { n: number; miss: number }>;
  played: number;
}

export interface Placement {
  /** Index into the probe order of the table being probed. */
  table: number;
  /** Which of the table's two probes comes next. */
  which: 0 | 1;
  firstPassed: boolean;
  /** Tables failed in a row. */
  failed: number;
  done: boolean;
  /** Probe results by fact. */
  results: Record<string, boolean>;
  /** Tables placed, by the probes or by a parent. */
  placedTables: number[];
}

export interface Learner {
  v: 1;
  /** Only facts that have been touched are stored; see factOf(). */
  facts: Record<string, FactState>;
  tens: {
    mul: TensSkill;
    div: TensSkill;
    /** First tries of both kinds together, newest last: the last 20. What the gate after chapter 3 reads. */
    all: boolean[];
    /** The same, counting only sums shown without a picture: what "secure" is measured on. */
    bare: boolean[];
  };
  splitMul: { recent: boolean[]; played: number };
  method: Record<SplitSize, MethodSkill>;
  rem: { recent: boolean[]; played: number };
  /** The last 30 first tries of any kind, repairs left out: what the builder steers by. */
  recentFirst: boolean[];
  /** The last 20 first tries without a picture, per kind of fact: what the chapter gates read. */
  bare: { mul: boolean[]; div: boolean[] };
  /** The number of the page in hand. Counts adventure, detour, chapter 6 and daily pages. */
  pageNo: number;
  /** Counts answers, to tell older from newer. */
  tick: number;
  /** Due reviews offered today. */
  reviews: { day: number; offered: number };
  placement: { mul: Placement; div: Placement };
  /** Tables a parent has put first. */
  focusTables: number[];
  /**
   * The skills beyond the table facts and the division method (src/core/skills), by id. Only skills that have
   * been played are stored. A learner saved before skills existed has none.
   */
  skills: Record<string, SkillState>;
  /** After a detour that did not meet the gate: fewer new items and slower fading. Set by the story for the chapter that follows. */
  moreSupport: boolean;
  /**
   * The player's own pace: a running average of their answer time over the time the timing table assumes.
   * The builder plans page length with it, so a slow thinker gets a shorter page, not a longer sitting.
   */
  pace: number;
  /**
   * How much longer this player's pages take than the builder's estimate for them: a running average of page
   * time over planned time. Misses, act-outs, hints and repairs all land here, so the next page is planned
   * to fit its three and a half minutes as this player really plays it.
   */
  overrun: number;
}

/** Time and date come from the caller: `now` in epoch milliseconds, `day` as a local day number. */
export interface Clock {
  now: number;
  day: number;
}

const newFact = (): FactState => ({
  box: 0,
  asked: 0,
  placed: false,
  support: 'see',
  cleanRun: 0,
  duePage: null,
  dueDay: null,
  interval: TUNING.due.box5Days,
  slow: false,
  goes: [],
  misses: 0,
  last: 0,
});

const UNSEEN: FactState = Object.freeze(newFact());

const newTens = (): TensSkill => ({ support: 'see', cleanRun: 0, recent: [], asked: 0 });

const newMethod = (): MethodSkill => ({
  level: 1,
  cleanRun: 0,
  lastThree: [],
  recent: [],
  steps: {
    cut: { n: 0, miss: 0 },
    left: { n: 0, miss: 0 },
    share: { n: 0, miss: 0 },
    total: { n: 0, miss: 0 },
  },
  played: 0,
});

const newPlacement = (): Placement => ({
  table: 0,
  which: 0,
  firstPassed: false,
  failed: 0,
  done: false,
  results: {},
  placedTables: [],
});

export function newLearner(): Learner {
  return {
    v: 1,
    facts: {},
    tens: { mul: newTens(), div: newTens(), all: [], bare: [] },
    splitMul: { recent: [], played: 0 },
    method: { small: newMethod(), big: newMethod() },
    rem: { recent: [], played: 0 },
    recentFirst: [],
    bare: { mul: [], div: [] },
    pageNo: 0,
    tick: 0,
    reviews: { day: 0, offered: 0 },
    placement: { mul: newPlacement(), div: newPlacement() },
    focusTables: [],
    skills: {},
    moreSupport: false,
    pace: 1,
    overrun: TUNING.pace.overrunStart,
  };
}

/** A copy that is safe to change: facts are shared until one is written, everything else is copied. */
export function draftLearner(l: Learner): Learner {
  const copyTens = (t: TensSkill): TensSkill => ({ ...t, recent: t.recent.slice() });
  const copyMethod = (m: MethodSkill): MethodSkill => ({
    ...m,
    lastThree: m.lastThree.slice(),
    recent: m.recent.slice(),
    steps: {
      cut: { ...m.steps.cut },
      left: { ...m.steps.left },
      share: { ...m.steps.share },
      total: { ...m.steps.total },
    },
  });
  const copyPlacement = (p: Placement): Placement => ({
    ...p,
    results: { ...p.results },
    placedTables: p.placedTables.slice(),
  });
  return {
    ...l,
    facts: { ...l.facts },
    tens: {
      mul: copyTens(l.tens.mul),
      div: copyTens(l.tens.div),
      all: l.tens.all.slice(),
      bare: l.tens.bare.slice(),
    },
    splitMul: { recent: l.splitMul.recent.slice(), played: l.splitMul.played },
    method: { small: copyMethod(l.method.small), big: copyMethod(l.method.big) },
    rem: { recent: l.rem.recent.slice(), played: l.rem.played },
    recentFirst: l.recentFirst.slice(),
    bare: { mul: l.bare.mul.slice(), div: l.bare.div.slice() },
    reviews: { ...l.reviews },
    placement: { mul: copyPlacement(l.placement.mul), div: copyPlacement(l.placement.div) },
    focusTables: l.focusTables.slice(),
    // skills are shared until one is written (skillStateOf)
    skills: { ...(l.skills ?? {}) },
    // A learner saved before this number existed starts from the default.
    overrun: l.overrun > 0 ? l.overrun : TUNING.pace.overrunStart,
  };
}

/** A skill's state in a draft learner, made on first use and safe to change. */
export function skillStateOf(l: Learner, id: string): SkillState {
  const had = l.skills[id];
  const mine: SkillState = had
    ? { ...had, lastThree: had.lastThree.slice(), recent: had.recent.slice() }
    : newSkillState();
  l.skills[id] = mine;
  return mine;
}

/** A fact's state. A fact nobody has touched reads as box 0 at See. Never change the returned object. */
export function factOf(l: Learner, id: string): FactState {
  return l.facts[id] ?? UNSEEN;
}

/** Writes a changed copy of a fact into a draft learner. */
function writeFact(l: Learner, id: string, change: (f: FactState) => void): FactState {
  const old = l.facts[id];
  const next: FactState = old ? { ...old, goes: old.goes.slice() } : newFact();
  change(next);
  l.facts[id] = next;
  return next;
}

/** True once the engine has something on a fact: it was asked, or it was placed. */
export const isKnown = (f: FactState): boolean => f.asked > 0 || f.placed;

const pushCapped = <T>(list: T[], value: T, cap: number): void => {
  list.push(value);
  if (list.length > cap) list.splice(0, list.length - cap);
};

/** Quick: 5 seconds or less for an answer of one or two digits, one second more for each further digit. */
export function quickLimitMs(answerDigits: number): number {
  return TUNING.time.quickMs + Math.max(0, answerDigits - 2) * TUNING.time.quickPerExtraDigitMs;
}

export type Lean = 'easier' | 'steady' | 'harder';

/** Which way the builder leans, from the first-try rate over the last 30 first tries. */
export function leanOf(l: Learner): Lean {
  const tries = l.recentFirst;
  if (tries.length < TUNING.steering.minTries) return 'steady';
  const rate = tries.filter(Boolean).length / tries.length;
  if (rate < TUNING.steering.low) return 'easier';
  if (rate > TUNING.steering.high) return 'harder';
  return 'steady';
}

/** Clean answers in a row that fade support one level, for this learner right now. */
export function fadeAfter(l: Learner): number {
  if (l.moreSupport) return TUNING.support.fadeAfterCleanMoreSupport;
  return leanOf(l) === 'harder' ? TUNING.support.fadeAfterCleanLeaningHarder : TUNING.support.fadeAfterClean;
}

/** New facts a page may bring, for this learner right now. */
export function newFactsCap(l: Learner): number {
  const lowBox = Object.values(l.facts).filter((f) => f.asked > 0 && f.box <= 1).length;
  if (lowBox > TUNING.page.pauseNewAbove) return 0;
  const cap = l.moreSupport ? TUNING.page.newFactsMoreSupport : TUNING.page.newFacts;
  return leanOf(l) === 'easier' ? Math.max(1, cap - 1) : cap;
}

const easier = (s: Support): Support => SUPPORTS[Math.max(0, SUPPORTS.indexOf(s) - 1)] ?? 'see';
const harder = (s: Support): Support => SUPPORTS[Math.min(2, SUPPORTS.indexOf(s) + 1)] ?? 'bare';

/** The lower of two support levels: the one with more picture. */
export function lowerSupport(a: Support, b: Support): Support {
  return SUPPORTS.indexOf(a) <= SUPPORTS.indexOf(b) ? a : b;
}

function setDue(l: Learner, f: FactState, day: number): void {
  const { due } = TUNING;
  f.duePage = null;
  f.dueDay = null;
  if (f.box <= 1) f.duePage = l.pageNo + due.lowPages;
  else if (f.box === 2) f.duePage = l.pageNo + due.box2Pages;
  else if (f.box === 3) f.dueDay = day + (f.slow ? due.box3SlowDays : due.box3Days);
  else if (f.box === 4) f.dueDay = day + due.box4Days;
  else f.dueDay = day + f.interval;
}

/** True when a fact the engine knows is due for review. */
export function isDue(l: Learner, f: FactState, day: number): boolean {
  if (!isKnown(f)) return false;
  // a due day further off than the longest wait there is was set while the device's clock ran ahead
  const clockRanAhead = f.dueDay !== null && f.dueDay - day > TUNING.due.box5MaxDays;
  return (
    (f.duePage !== null && f.duePage <= l.pageNo) || (f.dueDay !== null && f.dueDay <= day) || clockRanAhead
  );
}

export interface FactAnswer {
  right: boolean;
  /** Answer time, from the sum being on screen with the numpad live until the confirm key. */
  ms: number;
  /** Digits in the right answer: a longer answer may take a little longer and still be quick. */
  digits: number;
  /**
   * 'first': the first confirmed answer to the sum, the item not missed, hinted or shown earlier on this page.
   * 'retry': a later answer to the same appearance, or the first one after a hint.
   * 'repair': the item coming back after it was missed on this page.
   */
  attempt: 'first' | 'retry' | 'repair';
  /** Shown at See or Half-see. */
  picture: boolean;
  /** Answered after stamping or dealing by hand, or with the scratch paper or the ladder open. */
  tool: boolean;
}

export interface BoxChange {
  item: string;
  from: number;
  to: number;
  /** The fact was put straight into box 3 because its very first answer was right and instant. */
  placed: boolean;
  support: Support;
}

/**
 * Applies the strength-box rule to one answer to a tracked fact. A guess must not be passed in: it changes
 * nothing. Returns the box before and after, or null when the answer moves nothing.
 */
export function recordFact(l: Learner, id: string, a: FactAnswer, day: number): BoxChange | null {
  if (!isTrackedFact(id)) return null;
  const before = factOf(l, id);
  const tick = ++l.tick;
  if (a.attempt === 'repair') {
    writeFact(l, id, (f) => {
      f.last = tick;
    });
    return null;
  }
  if (a.attempt === 'retry') {
    if (a.right || before.box <= TUNING.box.afterMiss) return null;
    const f = writeFact(l, id, (f) => {
      f.box = TUNING.box.afterMiss;
      f.cleanRun = 0;
      f.last = tick;
      setDue(l, f, day);
    });
    return { item: id, from: before.box, to: f.box, placed: false, support: f.support };
  }

  // A right answer in under a second is luck, not knowledge: it completes the action and moves nothing.
  if (a.right && a.ms < TUNING.time.guessMs) return null;

  const quick = !a.tool && a.ms <= quickLimitMs(a.digits);
  const instant = !a.tool && a.ms <= TUNING.time.instantMs;
  const firstEver = !isKnown(before);
  const op = id.startsWith('m') ? 'mul' : 'div';
  let placedNow = false;

  const f = writeFact(l, id, (f) => {
    f.asked++;
    f.last = tick;
    if (a.right) {
      let box = f.box;
      if (quick) box = Math.min(TUNING.box.max, box + 1);
      else if (box < TUNING.box.slowBelow) box += 1;
      if (a.picture) box = Math.max(f.box, Math.min(box, TUNING.box.pictureMax));
      if (firstEver && instant) {
        box = Math.max(box, TUNING.box.placed);
        f.support = 'bare';
        placedNow = true;
      }
      if (f.box === TUNING.box.max) f.interval = Math.min(TUNING.due.box5MaxDays, f.interval * 2);
      else if (box === TUNING.box.max) f.interval = TUNING.due.box5Days;
      f.box = box;
      f.slow = !quick;
      f.cleanRun++;
      if (f.cleanRun >= fadeAfter(l) && f.support !== 'bare') {
        f.support = harder(f.support);
        f.cleanRun = 0;
      }
    } else {
      f.misses++;
      f.box = Math.min(f.box, TUNING.box.afterMiss);
      f.support = easier(f.support);
      f.cleanRun = 0;
      f.slow = false;
    }
    if (!a.picture) pushCapped(f.goes, a.right ? (quick ? 2 : 1) : 0, TUNING.secure.factGoes);
    setDue(l, f, day);
  });
  if (!a.picture) pushCapped(l.bare[op], a.right, TUNING.gates.bareWindow);
  return { item: id, from: before.box, to: f.box, placed: placedNow, support: f.support };
}

/** A hint was taken on a fact: its box becomes 2 if it was higher, and the clean run ends. */
export function recordHint(l: Learner, id: string, day: number): BoxChange | null {
  if (!isTrackedFact(id)) return null;
  return lowerBox(l, id, TUNING.box.afterHint, day);
}

/** A fact counted as missed without being asked as itself (the small sum of a tens sum, a shown answer). */
export function recordMissAgainst(l: Learner, id: string, day: number): BoxChange | null {
  if (!isTrackedFact(id)) return null;
  return lowerBox(l, id, TUNING.box.afterMiss, day);
}

function lowerBox(l: Learner, id: string, to: number, day: number): BoxChange | null {
  const before = factOf(l, id);
  // A fact met for the first time with help has been met all the same. Left unknown it would be brought in
  // as new on every page, for as long as the player asks Stip before answering.
  const firstMeeting = !isKnown(before);
  const tick = firstMeeting ? ++l.tick : before.last;
  const f = writeFact(l, id, (f) => {
    if (firstMeeting) {
      f.asked++;
      f.last = tick;
    }
    f.box = Math.min(f.box, to);
    f.cleanRun = 0;
    setDue(l, f, day);
  });
  return f.box === before.box
    ? null
    : { item: id, from: before.box, to: f.box, placed: false, support: f.support };
}

/** A first try at any step of any problem, for the steering rate. */
export function recordFirstTry(l: Learner, right: boolean): void {
  pushCapped(l.recentFirst, right, TUNING.steering.window);
}

/** Folds one answer time into the player's pace. `assumedMs` is what the timing table assumes for that step. */
export function recordPace(l: Learner, ms: number, assumedMs: number): void {
  const P = TUNING.pace;
  const ratio = Math.max(P.min, Math.min(P.max, ms / assumedMs));
  l.pace = l.pace * (1 - P.weight) + ratio * P.weight;
}

/** Folds one finished page into the player's overrun: its page time over what the builder had planned. */
export function recordOverrun(l: Learner, actualMs: number, plannedMs: number): void {
  if (plannedMs <= 0) return;
  const P = TUNING.pace;
  const ratio = Math.max(P.overrunMin, Math.min(P.overrunMax, actualMs / plannedMs));
  l.overrun = l.overrun * (1 - P.overrunWeight) + ratio * P.overrunWeight;
}

/** A first try at a tens or hundreds sum. */
export function recordTens(l: Learner, op: 'mul' | 'div', right: boolean, picture = false): void {
  const skill = l.tens[op];
  skill.asked++;
  pushCapped(skill.recent, right, TUNING.secure.tensWindow);
  pushCapped(l.tens.all, right, TUNING.gates.tensWindow);
  if (!picture) pushCapped(l.tens.bare, right, TUNING.secure.tensWindow);
  if (right) {
    skill.cleanRun++;
    if (skill.cleanRun >= fadeAfter(l) && skill.support !== 'bare') {
      skill.support = harder(skill.support);
      skill.cleanRun = 0;
    }
  } else {
    skill.support = easier(skill.support);
    skill.cleanRun = 0;
  }
}

/** A first try at one step of a division. */
export function recordMethodStep(l: Learner, size: SplitSize, step: MethodStep, right: boolean): void {
  const s = l.method[size].steps[step];
  s.n++;
  if (!right) s.miss++;
}

export interface LevelChange {
  size: SplitSize;
  from: MethodLevel;
  to: MethodLevel;
}

/**
 * A finished division. Two clean problems in a row at the player's own level move the level up;
 * two shaky ones among the last three move it down.
 */
export function recordDivision(
  l: Learner,
  size: SplitSize,
  playedAt: MethodLevel,
  clean: boolean,
): LevelChange | null {
  const m = l.method[size];
  const from = m.level;
  m.played++;
  pushCapped(m.recent, { level: playedAt, clean }, 30);
  pushCapped(m.lastThree, !clean, TUNING.method.downWindow);
  if (clean) {
    if (playedAt >= m.level) m.cleanRun++;
    if (m.cleanRun >= TUNING.method.upAfterClean && m.level < 5) {
      m.level = (m.level + 1) as MethodLevel;
      m.cleanRun = 0;
      m.lastThree = [];
    }
  } else {
    m.cleanRun = 0;
    if (m.lastThree.filter(Boolean).length >= TUNING.method.downAfterShaky && m.level > 1) {
      m.level = (m.level - 1) as MethodLevel;
      m.lastThree = [];
    }
  }
  return m.level === from ? null : { size, from, to: m.level };
}

/** The highest level the player has finished a division of this size at, of the last thirty; 1 when none. */
export function highestLevelPlayed(l: Learner, size: SplitSize): MethodLevel {
  let top: MethodLevel = 1;
  for (const r of l.method[size].recent) if (r.level > top) top = r.level as MethodLevel;
  return top;
}

export function recordSplitMul(l: Learner, clean: boolean): void {
  l.splitMul.played++;
  pushCapped(l.splitMul.recent, clean, TUNING.secure.splitWindow);
}

export function recordRemainder(l: Learner, clean: boolean): void {
  l.rem.played++;
  pushCapped(l.rem.recent, clean, TUNING.secure.splitWindow);
}

// ---------------------------------------------------------------------------------------------------------
// Placement

/** The two probe facts of a table: × 7 and × 8 of it (7 × 7 and 7 × 8 for 7, 7 × 8 and 8 × 8 for 8 …). */
export function probesOf(op: 'mul' | 'div', table: number): [string, string] {
  return op === 'mul'
    ? [mulId(7, table), mulId(8, table)]
    : [divId(7 * table, table), divId(8 * table, table)];
}

/** Puts every fact of a table that has not been asked yet into box 3 at Bare, due over the next seven days. */
export function placeTable(l: Learner, op: 'mul' | 'div', table: number, day: number): string[] {
  const placed: string[] = [];
  const facts = op === 'mul' ? mulTable(table) : divTable(table);
  facts.forEach((id, i) => {
    const before = factOf(l, id);
    if (isKnown(before)) return;
    if (op === 'div' && factOf(l, mulOfDiv(id)).box < TUNING.gates.minBox) return;
    writeFact(l, id, (f) => {
      f.box = TUNING.box.placed;
      f.placed = true;
      f.support = 'bare';
      f.dueDay = day + 1 + (i % TUNING.placement.spreadDays);
    });
    placed.push(id);
  });
  const p = l.placement[op];
  if (!p.placedTables.includes(table)) p.placedTables.push(table);
  return placed;
}

function probeMove(l: Learner, op: 'mul' | 'div', pass: boolean, day: number): number | null {
  const p = l.placement[op];
  const order = TUNING.placement.tableOrder;
  const table = order[p.table] ?? 0;
  let placedTable: number | null = null;
  const nextTable = (): void => {
    p.table++;
    p.which = 0;
    p.firstPassed = false;
    if (p.table >= order.length) p.done = true;
  };
  if (p.which === 0 && pass) {
    p.firstPassed = true;
    p.which = 1;
    return null;
  }
  if (p.which === 1 && pass && p.firstPassed) {
    placeTable(l, op, table, day);
    placedTable = table;
    p.failed = 0;
  } else {
    p.failed++;
    if (p.failed >= TUNING.placement.stopAfterFailedTables) p.done = true;
  }
  nextTable();
  return placedTable;
}

/**
 * The next fact to probe, or null when probing is over or `untilTable` tables have been dealt with.
 * Probes whose answer is already known are settled on the way: a fact asked before passes when it sits in
 * box 3 or higher, and a division fact whose multiplication is not yet in box 2 cannot be probed and fails.
 */
export function nextProbe(l: Learner, op: 'mul' | 'div', untilTable: number, day: number): string | null {
  const p = l.placement[op];
  const order = TUNING.placement.tableOrder;
  for (let guard = 0; guard < 40; guard++) {
    if (p.done || p.table >= untilTable) return null;
    const table = order[p.table] ?? 0;
    const id = probesOf(op, table)[p.which];
    let known = p.results[id];
    if (known === undefined) {
      const f = factOf(l, id);
      if (isKnown(f)) known = f.box >= TUNING.box.placed;
      else if (op === 'div' && factOf(l, mulOfDiv(id)).box < TUNING.gates.minBox) known = false;
      else return id;
      p.results[id] = known;
    }
    probeMove(l, op, known, day);
  }
  return null;
}

/** Records a probe's answer. Returns the table it placed, if it completed one. */
export function recordProbe(
  l: Learner,
  op: 'mul' | 'div',
  id: string,
  pass: boolean,
  day: number,
): number | null {
  const p = l.placement[op];
  if (p.done) return null;
  const table = TUNING.placement.tableOrder[p.table] ?? 0;
  if (probesOf(op, table)[p.which] !== id) return null;
  p.results[id] = pass;
  return probeMove(l, op, pass, day);
}

// ---------------------------------------------------------------------------------------------------------
// Parent switches

/** A parent ticks tables the player knows: the facts not yet asked go to box 3 at Bare. A miss still drops them. */
export function markTablesKnown(
  learner: Learner,
  op: 'mul' | 'div',
  tables: readonly number[],
  day: number,
): Learner {
  const l = draftLearner(learner);
  for (const table of tables) placeTable(l, op, table, day);
  return l;
}

/**
 * A parent sets a focus ("this week: the table of 7"). Its facts come first wherever a page has a choice: among
 * the new facts, among the facts being learned, and among the reviews that are due.
 */
export function setFocusTables(learner: Learner, tables: readonly number[]): Learner {
  return { ...learner, focusTables: tables.filter((t) => t >= 2 && t <= 9) };
}

/** True for a fact of a table the parent set as this week's focus: 6 × 7 and 42 : 6 both belong to the 7. */
export function inFocus(l: Learner, id: string): boolean {
  if (l.focusTables.length === 0) return false;
  const item = parseItem(id);
  if (item.kind === 'mul') return l.focusTables.includes(item.a) || l.focusTables.includes(item.b);
  if (item.kind === 'div')
    return l.focusTables.includes(item.divisor) || l.focusTables.includes(item.quotient);
  return false;
}

// ---------------------------------------------------------------------------------------------------------
// Reading the model

/** The order in which new facts are brought in: by table in the probe order, focus tables first. */
export function introOrder(l: Learner, op: 'mul' | 'div'): string[] {
  const tables = [...l.focusTables, ...TUNING.placement.tableOrder.filter((t) => !l.focusTables.includes(t))];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const table of tables) {
    for (const id of op === 'mul' ? mulTable(table) : divTable(table)) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

/** Facts that may be brought in as new: not known yet, and for a division fact, its multiplication in box 2 or higher. */
export function newFactsFor(l: Learner, op: 'mul' | 'div'): string[] {
  return introOrder(l, op).filter((id) => {
    if (isKnown(factOf(l, id))) return false;
    return op === 'mul' || factOf(l, mulOfDiv(id)).box >= TUNING.gates.minBox;
  });
}

export const allFacts = (op: 'mul' | 'div'): readonly string[] => (op === 'mul' ? MUL_FACTS : DIV_FACTS);

/** Facts of one kind that have been asked at least once. */
export function askedFacts(l: Learner, op: 'mul' | 'div'): string[] {
  return allFacts(op).filter((id) => factOf(l, id).asked > 0);
}

/** The weakest facts that have been asked: lowest box first, then most missed, then least recently seen. */
export function weakestFacts(l: Learner, op: 'mul' | 'div'): string[] {
  return askedFacts(l, op).sort((x, y) => {
    const a = factOf(l, x);
    const b = factOf(l, y);
    return a.box - b.box || b.misses - a.misses || a.last - b.last;
  });
}

/** A fact is secure when at least 4 of its last 5 goes without a picture were right, most of them quick. */
export function factIsSecure(f: FactState): boolean {
  const right = f.goes.filter((g) => g > 0).length;
  const quick = f.goes.filter((g) => g === 2).length;
  return right >= TUNING.secure.factRight && quick >= TUNING.secure.factQuick;
}

/** The support level a fact is shown at on a page: the lower of the page's ceiling and the player's own level. */
export function shownSupport(l: Learner, id: string, ceiling: Support): Support {
  const item = parseItem(id);
  if (item.kind === 'tensMul') return lowerSupport(ceiling, l.tens.mul.support);
  if (item.kind === 'tensDiv') return lowerSupport(ceiling, l.tens.div.support);
  if (!isTrackedFact(id)) return 'bare';
  return lowerSupport(ceiling, factOf(l, id).support);
}
