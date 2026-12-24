/**
 * The page builder (docs/PLAN.md §4.3, "Building a page"). It plans how long a page is and what kind of item
 * sits where, and it chooses each item at the moment it is needed, from the learner as they are right then:
 * a table placed halfway through a page, or a fact just missed, changes what comes next.
 */
import {
  type DivisionKind,
  divisionPool,
  genDivision,
  genLadder,
  genSplitMul,
  genTens,
  ladderRungs,
  prerequisites,
} from './generate';
import {
  divId,
  divsOfMul,
  isTrackedFact,
  type MethodLevel,
  mulId,
  mulOfDiv,
  parseItem,
  type SplitSize,
  type Support,
  splitSizeOf,
} from './items';
import {
  allFacts,
  factOf,
  inFocus,
  isDue,
  isKnown,
  type Learner,
  leanOf,
  lowerSupport,
  newFactsCap,
  newFactsFor,
  nextProbe,
  shownSupport,
  weakestFacts,
} from './learner';
import { isCutShare, type PageDef, type Slot, type Strand } from './pages';
import type { DivisionSpec, FactSpec, ProblemSpec, Role } from './problems';
import type { Rng } from './rng';
import type { PageSession } from './session';
import { pickSkillNext, planSkillPage } from './skills/plan';
import { estimateFactMs, estimateMs } from './timing';
import { TUNING } from './tuning';

export interface Plan {
  slots: Slot[];
  /** One dab per planned action or problem. */
  planned: number;
  /** What the builder expects the page to take, by the timing table. 0 when its length is not planned by time. */
  estimateMs: number;
}

// ---------------------------------------------------------------------------------------------------------
// Reading the learner

/**
 * Due reviews of the kinds a page may show: box 0 and 1 first, then the rest, lowest box first; the oldest first
 * among equals, and the facts of this week's focus tables before the others of their group.
 */
export function dueFacts(l: Learner, kinds: readonly ('mul' | 'div')[], day: number): string[] {
  const out: string[] = [];
  for (const op of kinds) {
    for (const id of allFacts(op)) if (isDue(l, factOf(l, id), day)) out.push(id);
  }
  return out.sort((x, y) => {
    const a = factOf(l, x);
    const b = factOf(l, y);
    const lowA = a.box <= 1 ? 0 : 1;
    const lowB = b.box <= 1 ? 0 : 1;
    return lowA - lowB || focusFirst(l, x, y) || a.box - b.box || a.last - b.last;
  });
}

/** Sorts the facts of this week's focus tables in front of the others; 0 when the two are alike in that. */
const focusFirst = (l: Learner, x: string, y: string): number =>
  (inFocus(l, x) ? 0 : 1) - (inFocus(l, y) ? 0 : 1);

/** How many due reviews may still be offered today. */
export function reviewsLeftToday(l: Learner, day: number): number {
  return TUNING.page.reviewsPerDay - (l.reviews.day === day ? l.reviews.offered : 0);
}

/** Facts of one kind that are being learned: asked before and not yet past box 2, weakest first. */
function learningFacts(l: Learner, op: 'mul' | 'div', weakest: boolean): string[] {
  // the facts of this week's focus tables first, and within each group the weakest first (the sort is stable)
  const facts = weakestFacts(l, op).sort((x, y) => focusFirst(l, x, y));
  return weakest ? facts : facts.filter((id) => factOf(l, id).box <= TUNING.gates.minBox);
}

/** The method level a division is shown at: the lower of the page's ceiling and the player's own level. */
export function levelFor(l: Learner, page: PageDef, item: string): MethodLevel {
  const parsed = parseItem(item);
  if (parsed.kind !== 'split' && parsed.kind !== 'rem') return 1;
  if (parsed.quotient < 11) return 1;
  const size = splitSizeOf(parsed.quotient);
  return Math.min(page.ceiling[size], l.method[size].level) as MethodLevel;
}

/** The size of the first division a page plans that is cut in chunks, or null when it plans none. */
export function firstSplitSize(page: PageDef): SplitSize | null {
  const kinds = page.script
    ? page.script.flatMap((slot) => (slot.r === 'division' ? [slot.kind] : []))
    : page.divisions.map((d) => d.kind);
  const kind = kinds.find((k) => k !== 'remFact');
  if (!kind) return null;
  return kind === 'small' || kind === 'remSmall' ? 'small' : 'big';
}

/**
 * True when a page's first division is shown the way the page was written for: the player's own level has
 * reached the page's ceiling. Only then may the page's intro speak of that way of working.
 */
export function opensAtCeiling(l: Learner, page: PageDef): boolean {
  const size = firstSplitSize(page);
  return size === null || l.method[size].level >= page.ceiling[size];
}

// ---------------------------------------------------------------------------------------------------------
// Making specs

/** A single sum, at the support level this page shows it at. */
export function factSpec(
  l: Learner,
  page: PageDef,
  id: string,
  role: Role,
  rng: Rng,
  extra: Partial<Pick<FactSpec, 'taught' | 'beside' | 'firstStamp' | 'x' | 'y'>> = {},
): FactSpec {
  const item = parseItem(id);
  const support: Support = role === 'probe' ? 'bare' : shownSupport(l, id, page.ceiling.support);
  const base = { kind: 'fact' as const, item: id, role, taught: false, beside: null, firstStamp: false };
  switch (item.kind) {
    case 'mul': {
      const flip = extra.x === undefined && rng.chance(0.5);
      const x = extra.x ?? (flip ? item.b : item.a);
      const y = extra.y ?? item.product / x;
      const picture = support === 'bare' ? 'none' : page.pictures.mul;
      return { ...base, op: 'mul', x, y, answer: item.product, support, picture, ...extra };
    }
    case 'div': {
      const picture = support === 'bare' ? 'none' : page.pictures.div;
      return {
        ...base,
        op: 'div',
        x: item.dividend,
        y: item.divisor,
        answer: item.quotient,
        support,
        picture,
        ...extra,
      };
    }
    case 'tensMul': {
      const picture = support === 'see' ? (item.zeros === 1 ? 'tenStacks' : 'hundredStacks') : 'none';
      return {
        ...base,
        op: 'mul',
        x: item.a,
        y: item.round,
        answer: item.product,
        support,
        picture,
        ...extra,
      };
    }
    case 'tensDiv': {
      const picture = support === 'see' ? (item.zeros === 1 ? 'tenStacks' : 'hundredStacks') : 'none';
      return {
        ...base,
        op: 'div',
        x: item.dividend,
        y: item.divisor,
        answer: item.quotient,
        support,
        picture,
        ...extra,
      };
    }
    default:
      throw new Error(`Not a single sum: ${id}`);
  }
}

/** The prologue's first stamp: two rows of three, row one stamped by hand. */
export function firstStampSpec(): FactSpec {
  return {
    kind: 'fact',
    item: mulId(2, 3),
    role: 'tutorial',
    op: 'mul',
    x: 2,
    y: 3,
    answer: 6,
    support: 'see',
    picture: 'rows',
    taught: false,
    beside: null,
    firstStamp: true,
  };
}

function divisionSpec(l: Learner, page: PageDef, item: string, role: Role): DivisionSpec {
  const parsed = parseItem(item);
  if (parsed.kind !== 'split' && parsed.kind !== 'rem') throw new Error(`Not a division: ${item}`);
  return {
    kind: 'division',
    item,
    role,
    whole: parsed.whole,
    divisor: parsed.divisor,
    level: levelFor(l, page, item),
  };
}

/** How well the player knows what a generated problem stands on: the lowest box among its facts. */
function knownScore(l: Learner, facts: readonly string[]): number {
  let score = 5;
  for (const id of facts) {
    const parsed = parseItem(id);
    const fact = parsed.kind === 'tensMul' || parsed.kind === 'tensDiv' ? parsed.fact : id;
    if (fact && isTrackedFact(fact)) score = Math.min(score, factOf(l, fact).box);
  }
  return score;
}

const asSet = (record: Record<string, number>): Set<string> => new Set(Object.keys(record));

function makeDivision(
  s: PageSession,
  l: Learner,
  rng: Rng,
  kind: DivisionKind,
  item: string | undefined,
  role: Role,
): DivisionSpec {
  const avoid = asSet(s.asked);
  const chosen =
    item && !avoid.has(item)
      ? item
      : genDivision(kind, rng, {
          avoid,
          score: (id) => {
            const parsed = parseItem(id);
            return parsed.kind === 'split' || parsed.kind === 'rem'
              ? knownScore(l, prerequisites(parsed.whole, parsed.divisor))
              : 0;
          },
        });
  return divisionSpec(l, s.page, chosen, role);
}

// ---------------------------------------------------------------------------------------------------------
// Planning

/** How many probe sums a page may still have to ask. */
function probesAhead(l: Learner, probes: NonNullable<PageDef['probes']>): number {
  const p = l.placement[probes.op];
  if (p.done) return 0;
  return Math.max(0, (probes.untilTable - p.table) * 2 - p.which);
}

interface OwnSupply {
  /** How many own-step problems the page can supply. */
  available: number;
  /** What one of them takes, by the timing table. */
  estimateMs: number;
}

function ownSupply(page: PageDef, l: Learner): OwnSupply {
  let available = 0;
  let total = 0;
  let strands = 0;
  for (const strand of page.own) {
    strands++;
    switch (strand.type) {
      case 'mul':
      case 'div': {
        const learning = learningFacts(l, strand.type, page.weakest).length;
        const fresh = page.newFacts ? Math.min(newFactsCap(l), newFactsFor(l, strand.type).length) : 0;
        const perNew = strand.pair === 'none' ? 2 : 3;
        const families = strand.pair === 'family' ? Math.min(3, familyCandidates(l, {}).length) * 3 : 0;
        available += learning + fresh * perNew + families;
        total += estimateFactMs(lowerSupport(page.ceiling.support, 'see'), 5, l.pace);
        break;
      }
      case 'tens': {
        available += 100;
        total += estimateFactMs(lowerSupport(page.ceiling.support, l.tens[strand.op].support), 5, l.pace);
        break;
      }
      case 'splitMul':
        available += 100;
        total += estimateMs({ kind: 'splitMul', item: 'sm:6:14', role: 'own', a: 6, b: 14 }, l.pace);
        break;
      case 'ladder':
        available += strand.max;
        total += estimateMs(
          { kind: 'ladder', item: 'ld:4', role: 'own', divisor: 4, rungs: ladderRungs(strand.hundreds) },
          l.pace,
        );
        break;
      case 'division': {
        const item = divisionPool(strand.kind)[0];
        available += strand.max;
        if (item) total += estimateMs(divisionSpec(l, page, item, 'own'), l.pace);
        break;
      }
    }
  }
  return { available, estimateMs: strands > 0 ? total / strands : 0 };
}

/** Spreads `count` slots of one kind over the middle of a page, between `from` and `to` (0 to 1). */
function spread(
  slot: Slot,
  count: number,
  from: number,
  to: number,
  out: { key: number; slot: Slot }[],
): void {
  for (let i = 0; i < count; i++) out.push({ key: from + ((i + 0.5) / count) * (to - from), slot });
}

function planFactPage(page: PageDef, l: Learner, day: number): Plan {
  const T = TUNING.page;
  const due = dueFacts(l, page.reviews, day);
  const dueCount = Math.max(0, Math.min(due.length, reviewsLeftToday(l, day)));
  const reviewMs =
    due.length > 0
      ? due
          .slice(0, 12)
          .reduce(
            (sum, id) => sum + estimateFactMs(shownSupport(l, id, page.ceiling.support), 5, l.pace),
            0,
          ) / Math.min(due.length, 12)
      : estimateFactMs('bare', 5, l.pace);
  const supply = ownSupply(page, l);
  const lean = leanOf(l);
  const bareMs = estimateFactMs('bare', 5, l.pace);
  const probesWanted = page.probes ? probesAhead(l, page.probes) : 0;

  // The target is for the page as this player really plays it, misses and act-outs included.
  const budget = T.targetMs / l.overrun;
  let n: number = T.maxActions;
  let probes = 0;
  let own = 0;
  let reviews = 0;
  let easy = 0;
  let estimate = 0;
  for (; n >= T.minActions; n--) {
    probes = Math.min(probesWanted, Math.max(0, n - 4));
    const room = n - 2 - probes;
    const ownMin = Math.ceil(n * T.ownShare);
    const ownWish = lean === 'easier' ? ownMin : Math.max(ownMin, room - dueCount);
    own = Math.max(0, Math.min(supply.available, ownWish, room));
    const extraEasy = lean === 'easier' ? TUNING.steering.extraEasyWins : 0;
    reviews = Math.max(0, Math.min(dueCount, room - own - extraEasy));
    easy = n - probes - own - reviews;
    estimate = probes * bareMs + own * supply.estimateMs + reviews * reviewMs + easy * bareMs;
    if (estimate <= budget) break;
  }
  if (n < T.minActions) n = T.minActions;

  const middle: { key: number; slot: Slot }[] = [];
  spread({ r: 'probe' }, probes, 0.02, 0.95, middle);
  spread({ r: 'review' }, reviews, 0, 0.85, middle);
  spread({ r: 'own' }, own, 0.12, 0.92, middle);
  spread({ r: 'easy' }, Math.max(0, easy - 2), 0.3, 1, middle);
  middle.sort((a, b) => a.key - b.key);
  const slots: Slot[] = [{ r: 'easy' }, ...middle.map((m) => m.slot), { r: 'easy' }];
  return { slots, planned: slots.length, estimateMs: estimate };
}

function planCutShare(page: PageDef, l: Learner): Plan {
  const T = TUNING.page;
  const divisions = page.divisions.slice();
  const estimateOf = (d: { kind: DivisionKind; item?: string }): number => {
    const item = d.item ?? divisionPool(d.kind)[0];
    return item ? estimateMs(divisionSpec(l, page, item, 'own'), l.pace) : 0;
  };
  if (page.lastDivisionOptional && divisions.length > T.divisionsChapter5Min) {
    const facts = Math.min(T.reviewFactsOnCutShare, divisions.length + 1);
    const estimate =
      divisions.reduce((sum, d) => sum + estimateOf(d), 0) + facts * estimateFactMs('bare', 5, l.pace);
    if (estimate > T.cutShareTargetMs / l.overrun) divisions.pop();
  }
  const slots: Slot[] = [];
  const facts = Math.min(T.reviewFactsOnCutShare, divisions.length + 1);
  divisions.forEach((d, i) => {
    if (i < facts - 1) slots.push({ r: 'review' });
    slots.push({ r: 'division', kind: d.kind, item: d.item });
  });
  slots.push({ r: 'easy' });
  const estimate =
    divisions.reduce((sum, d) => sum + estimateOf(d), 0) + facts * estimateFactMs('bare', 5, l.pace);
  return { slots, planned: slots.length, estimateMs: estimate };
}

/** The Ink Tower has no dabs to fill: its page never paints itself. */
const TOWER_DABS = 1_000_000;

/** What the floors of the Ink Tower ask, in order. Each kind lasts `TUNING.backPages.towerFloorsPerKind` floors. */
const TOWER_KINDS = [
  'mulEasy',
  'mulHard',
  'divEasy',
  'divHard',
  'tensMul',
  'tensDiv',
  'hundredsMul',
  'hundredsDiv',
  'splitTeens',
  'splitAny',
  'small',
  'big',
  'three',
] as const;
export type TowerKind = (typeof TOWER_KINDS)[number];

/** What a floor of the Ink Tower asks. Above the last kind the top four take turns at random. */
export function towerKind(floor: number, rng: Rng): TowerKind {
  const index = Math.floor((Math.max(1, floor) - 1) / TUNING.backPages.towerFloorsPerKind);
  const top = TOWER_KINDS.slice(-4);
  return TOWER_KINDS[index] ?? rng.pick(top);
}

/** One floor of the Ink Tower: no pictures, the player's own method level. */
function towerProblem(s: PageSession, l: Learner, rng: Rng): ProblemSpec {
  const page = s.page;
  const kind = towerKind(s.seq + 1, rng);
  const avoid = asSet(s.asked);
  const bare = (id: string): FactSpec => ({
    ...factSpec(l, page, id, 'own', rng),
    support: 'bare',
    picture: 'none',
  });
  const fromFacts = (op: 'mul' | 'div', hard: boolean): FactSpec => {
    const fits = allFacts(op).filter((id) => {
      const parsed = parseItem(id);
      const small = parsed.kind === 'mul' ? parsed.a : parsed.kind === 'div' ? parsed.divisor : 0;
      return small >= 6 === hard;
    });
    const fresh = fits.filter((id) => !avoid.has(id) && id !== s.lastItem);
    return bare(rng.pick(fresh.length > 0 ? fresh : fits));
  };
  const splitMul = (range: 'teens' | 'any'): ProblemSpec => {
    const id = genSplitMul(range, rng, { avoid });
    const parsed = parseItem(id);
    if (parsed.kind !== 'splitMul') return fromFacts('mul', true);
    return { kind: 'splitMul', item: id, role: 'own', a: parsed.a, b: parsed.b };
  };
  switch (kind) {
    case 'mulEasy':
      return fromFacts('mul', false);
    case 'mulHard':
      return fromFacts('mul', true);
    case 'divEasy':
      return fromFacts('div', false);
    case 'divHard':
      return fromFacts('div', true);
    case 'tensMul':
      return bare(genTens('mul', 1, rng, { avoid }));
    case 'tensDiv':
      return bare(genTens('div', 1, rng, { avoid }));
    case 'hundredsMul':
      return bare(genTens('mul', 2, rng, { avoid }));
    case 'hundredsDiv':
      return bare(genTens('div', 2, rng, { avoid }));
    case 'splitTeens':
      return splitMul('teens');
    case 'splitAny':
      return splitMul('any');
    default:
      return makeDivision(s, l, rng, kind, undefined, 'own');
  }
}

/** Plans a page: how many dabs, and what kind of item sits where. */
export function planPage(page: PageDef, l: Learner, day: number): Plan {
  if (page.skills) return planSkillPage(page, l);
  if (page.kind === 'tower') return { slots: [], planned: TOWER_DABS, estimateMs: 0 };
  if (page.script) return { slots: page.script.slice(), planned: page.script.length, estimateMs: 0 };
  if (page.divisions.length > 0) return planCutShare(page, l);
  return planFactPage(page, l, day);
}

// ---------------------------------------------------------------------------------------------------------
// Choosing the next item

function trivialWins(kinds: readonly ('mul' | 'div')[]): string[] {
  const out: string[] = [];
  for (let n = 2; n <= 9; n++) {
    if (kinds.includes('mul')) out.push(mulId(1, n), mulId(n, 10));
    if (kinds.includes('div')) out.push(divId(n * 10, n), divId(n, n));
  }
  return out;
}

/** An easy win: a fact in box 3 or higher, or ×1, ×2, ×10 (and their division twins once division is in play). */
function easyWin(
  s: PageSession,
  l: Learner,
  rng: Rng,
  kinds: readonly ('mul' | 'div')[] = s.page.reviews,
  /** Never a sum with 1 or 10 while a table fact will do. */
  tableFact = false,
): FactSpec {
  const fresh = (id: string): boolean => id !== s.lastItem && s.asked[id] === undefined && !isPending(s, id);
  const strong: string[] = [];
  for (const op of kinds) {
    for (const id of allFacts(op)) {
      const f = factOf(l, id);
      const parsed = parseItem(id);
      const timesTwo =
        (parsed.kind === 'mul' && parsed.a === 2) ||
        (parsed.kind === 'div' && (parsed.divisor === 2 || parsed.quotient === 2));
      const strongEnough = isKnown(f) && f.box >= TUNING.box.placed;
      const easyTwo =
        timesTwo &&
        !(f.asked > 0 && f.box <= 1) &&
        (parsed.kind === 'mul' || isKnown(f) || factOf(l, mulOfDiv(id)).box >= TUNING.gates.minBox);
      if ((strongEnough || easyTwo) && fresh(id)) strong.push(id);
    }
  }
  const trivial = trivialWins(kinds.length > 0 ? kinds : ['mul']).filter(fresh);
  const useStrong = strong.length > 0 && (tableFact || trivial.length === 0 || rng.chance(0.7));
  const fallback = trivialWins(['mul']).filter((id) => id !== s.lastItem);
  const pool = useStrong ? strong : trivial.length > 0 ? trivial : fallback;
  return factSpec(l, s.page, rng.pick(pool), 'easy', rng);
}

const isPending = (s: PageSession, id: string): boolean => s.pending.some((p) => p.item === id);

/** A due review, or null when nothing is due, the day's 30 are used up, or everything due was already asked here. */
function dueReview(s: PageSession, l: Learner, rng: Rng, day: number): FactSpec | null {
  if (reviewsLeftToday(l, day) <= 0) return null;
  const id = dueFacts(l, s.page.reviews, day).find(
    (x) => x !== s.lastItem && s.asked[x] === undefined && !isPending(s, x),
  );
  if (!id) return null;
  if (l.reviews.day !== day) l.reviews = { day, offered: 0 };
  l.reviews.offered++;
  return factSpec(l, s.page, id, 'review', rng);
}

/**
 * Mult facts that are solid enough to hang their division facts on and whose family still has a division fact
 * to learn. In table order: a page that shows what a fact family is starts with the small ones.
 */
function familyCandidates(l: Learner, asked: Record<string, number>): string[] {
  return allFacts('mul').filter((id) => {
    if (asked[id] !== undefined) return false;
    const f = factOf(l, id);
    if (!isKnown(f) || f.box < TUNING.gates.minBox) return false;
    return divsOfMul(id).some((d) => factOf(l, d).box < TUNING.box.placed && asked[d] === undefined);
  });
}

/** The anchor a new fact is built from: one more row than 5 ×, one row less than 10 ×, and so on. */
function anchorRows(rows: number): number | null {
  switch (rows) {
    case 3:
      return 2;
    case 4:
    case 6:
    case 7:
      return 5;
    case 8:
    case 9:
      return 10;
    default:
      return null;
  }
}

function ownFromFacts(
  s: PageSession,
  l: Learner,
  rng: Rng,
  strand: Extract<Strand, { type: 'mul' | 'div' }>,
): ProblemSpec[] | null {
  const page = s.page;
  const op = strand.type;
  const unasked = (id: string): boolean =>
    s.asked[id] === undefined && id !== s.lastItem && !isPending(s, id);

  if (strand.type === 'div' && strand.pair === 'family' && s.ownPicks % 2 === 0) {
    const mul = familyCandidates(l, s.asked).find(unasked);
    if (mul) {
      const parsed = parseItem(mul);
      if (parsed.kind === 'mul') {
        const first = factSpec(l, page, mul, 'review', rng, { x: parsed.a, y: parsed.b });
        const rest = divsOfMul(mul).map((d) =>
          factSpec(l, page, d, 'taught', rng, { taught: true, beside: mul }),
        );
        return [first, ...rest];
      }
    }
  }

  const learning = learningFacts(l, op, page.weakest).filter(unasked);
  const fresh = page.newFacts && s.newFacts < newFactsCap(l) ? newFactsFor(l, op).filter(unasked) : [];
  const takeNew = fresh.length > 0 && (learning.length === 0 || s.ownPicks % 2 === 0);
  const id = takeNew ? fresh[0] : learning[0];
  if (!id) return null;
  if (!takeNew) return [factSpec(l, page, id, 'own', rng)];

  s.newFacts++;
  const parsed = parseItem(id);
  if (strand.type === 'mul' && parsed.kind === 'mul') {
    if (strand.pair === 'turn' && parsed.a !== parsed.b) {
      const first = factSpec(l, page, id, 'new', rng, { x: parsed.a, y: parsed.b });
      const turned = factSpec(l, page, id, 'taught', rng, {
        x: parsed.b,
        y: parsed.a,
        taught: true,
        beside: id,
      });
      return [first, turned];
    }
    if (strand.pair === 'anchor') {
      const rows = anchorRows(parsed.b) !== null ? parsed.b : parsed.a;
      const from = anchorRows(rows);
      const per = parsed.product / rows;
      if (from !== null) {
        const anchorId = mulId(from, per);
        const known = !isTrackedFact(anchorId) || isKnown(factOf(l, anchorId));
        if (known && anchorId !== s.lastItem) {
          const anchor = factSpec(l, page, anchorId, 'review', rng, { x: from, y: per });
          return [anchor, factSpec(l, page, id, 'new', rng, { x: rows, y: per, beside: anchorId })];
        }
      }
    }
  }
  return [factSpec(l, page, id, 'new', rng)];
}

function nextExample(s: PageSession, index: number, examples: readonly string[]): string | null {
  const key = String(index);
  const at = s.exampleAt[key] ?? 0;
  const id = examples[at];
  if (id === undefined) return null;
  s.exampleAt[key] = at + 1;
  return s.asked[id] === undefined ? id : null;
}

function ownFromStrand(s: PageSession, l: Learner, rng: Rng, index: number): ProblemSpec[] | null {
  const strand = s.page.own[index];
  if (!strand) return null;
  const avoid = asSet(s.asked);
  const T = TUNING.page;
  const long = strand.type === 'splitMul' || strand.type === 'ladder' || strand.type === 'division';
  if (long && s.page.timeStop && s.timeMs >= T.timeStopMs - T.noLongSumBeforeStopMs) return null;
  switch (strand.type) {
    case 'mul':
    case 'div':
      return ownFromFacts(s, l, rng, strand);
    case 'tens': {
      const id =
        nextExample(s, index, strand.examples) ??
        genTens(strand.op, strand.zeros, rng, { avoid, score: (x) => knownScore(l, [x]) });
      return [factSpec(l, s.page, id, 'own', rng)];
    }
    case 'splitMul': {
      const id = nextExample(s, index, strand.examples) ?? genSplitMul(strand.range, rng, { avoid });
      const parsed = parseItem(id);
      if (parsed.kind !== 'splitMul') return null;
      return [{ kind: 'splitMul', item: id, role: 'own', a: parsed.a, b: parsed.b }];
    }
    case 'division': {
      const key = `division:${index}`;
      const made = s.exampleAt[key] ?? 0;
      if (made >= strand.max) return null;
      s.exampleAt[key] = made + 1;
      return [makeDivision(s, l, rng, strand.kind, undefined, 'own')];
    }
    case 'ladder': {
      if (s.ladders >= strand.max) return null;
      s.ladders++;
      const id = genLadder(strand.hundreds, rng, avoid);
      const parsed = parseItem(id);
      if (parsed.kind !== 'ladder') return null;
      return [
        {
          kind: 'ladder',
          item: id,
          role: 'own',
          divisor: parsed.divisor,
          rungs: ladderRungs(parsed.hundreds),
        },
      ];
    }
  }
}

/** The page's own step: the strands take turns; a strand with nothing to give is skipped. */
function ownStep(s: PageSession, l: Learner, rng: Rng): ProblemSpec[] | null {
  const count = s.page.own.length;
  for (let i = 0; i < count; i++) {
    const index = (s.ownAt + i) % count;
    const specs = ownFromStrand(s, l, rng, index);
    if (specs) {
      s.ownAt = index + 1;
      s.ownPicks++;
      return specs;
    }
  }
  return null;
}

/** A fact of one kind at the player's own level, for a boss: the weakest known ones first, never a new one. */
function bossFact(s: PageSession, l: Learner, rng: Rng, op: 'mul' | 'div'): FactSpec {
  const unasked = (id: string): boolean =>
    s.asked[id] === undefined && id !== s.lastItem && !isPending(s, id);
  const known = allFacts(op)
    .filter((id) => isKnown(factOf(l, id)) && unasked(id))
    .sort((x, y) => factOf(l, x).box - factOf(l, y).box || factOf(l, x).last - factOf(l, y).last);
  const id = known[0];
  return id ? factSpec(l, s.page, id, 'review', rng) : easyWin(s, l, rng, [op]);
}

function fromSlot(s: PageSession, l: Learner, rng: Rng, slot: Slot, day: number): ProblemSpec[] {
  const page = s.page;
  switch (slot.r) {
    case 'skill':
      // a page of skills has its own picker (pickNext never comes here for one)
      return pickSkillNext(s, l, rng);
    case 'easy': {
      if (page.opensWithPicture && s.seq === 0) {
        // The page's picture of division comes before anything is asked without it: a bare probe is no way
        // to meet the first sharing sum, and whoever knows every fact would never see the boats being filled.
        const first = easyWin(s, l, rng, ['div'], true);
        if (first.op === 'div' && isTrackedFact(first.item))
          return [{ ...first, support: 'see', picture: page.pictures.div }];
        return [first];
      }
      return [easyWin(s, l, rng)];
    }
    case 'probe': {
      const id = page.probes ? nextProbe(l, page.probes.op, page.probes.untilTable, day) : null;
      if (id && id !== s.lastItem) return [factSpec(l, page, id, 'probe', rng)];
      // The probe would repeat the last sum: it waits one place.
      if (id) s.plan.splice(s.planAt, 0, { r: 'probe' });
      return fromSlot(s, l, rng, { r: 'own' }, day);
    }
    case 'own': {
      const specs = ownStep(s, l, rng);
      if (specs) return specs;
      const review = dueReview(s, l, rng, day);
      return [review ?? easyWin(s, l, rng)];
    }
    case 'review': {
      const review = dueReview(s, l, rng, day);
      if (review) return [review];
      if (!isCutShare(page)) {
        const specs = ownStep(s, l, rng);
        if (specs) return specs;
      }
      return [easyWin(s, l, rng)];
    }
    case 'fact':
      return [bossFact(s, l, rng, slot.op)];
    case 'tens': {
      const id = genTens(slot.op, slot.zeros, rng, {
        avoid: asSet(s.asked),
        score: (x) => knownScore(l, [x]),
      });
      return [factSpec(l, page, id, 'own', rng)];
    }
    case 'splitMul': {
      const id = genSplitMul(slot.range, rng, { avoid: asSet(s.asked) });
      const parsed = parseItem(id);
      if (parsed.kind !== 'splitMul') return [easyWin(s, l, rng)];
      return [{ kind: 'splitMul', item: id, role: 'own', a: parsed.a, b: parsed.b }];
    }
    case 'division':
      return [makeDivision(s, l, rng, slot.kind, slot.item, 'own')];
    case 'firstStamp':
      return [firstStampSpec()];
  }
}

/** A repair or a second go that has waited long enough, if there is one that would not repeat the last item. */
function readyPending(s: PageSession, l: Learner, rng: Rng): ProblemSpec | null {
  const index = s.pending.findIndex((p) => p.wait <= 0 && p.item !== s.lastItem);
  if (index < 0) return null;
  const [pending] = s.pending.splice(index, 1);
  if (!pending) return null;
  if (pending.kind === 'again') {
    // A new fact's second go is part of the own step: it takes the place of an own slot still to come.
    const later = s.plan.findIndex((slot, i) => i >= s.planAt && slot.r === 'own');
    if (later >= 0) s.plan.splice(later, 1);
  }
  return factSpec(l, s.page, pending.item, pending.kind, rng);
}

/**
 * A pair or a family is played whole only while the dabs left leave room for it and for the easy win that ends
 * the page. Otherwise its main sum comes alone.
 */
function whatFits(specs: ProblemSpec[], halvesLeft: number): ProblemSpec[] {
  const room = Math.floor(halvesLeft / 2) - 1;
  if (specs.length <= 1 || specs.length <= room) return specs;
  const main = specs.find((x) => x.role === 'new') ?? specs[0];
  if (!main) return specs;
  return [main.kind === 'fact' ? { ...main, beside: null } : main];
}

/** Where in the plan the monster stands that the page ends with, when it has one that has not come yet. */
export function finaleAhead(s: PageSession): number {
  if (s.finale !== null) return -1;
  return s.plan.findIndex((x, i) => i >= s.planAt && x.r === 'division' && x.finale === true);
}

/**
 * The next problem or problems (a turn-around, an anchor pair and a fact family come as two or three, played
 * straight after one another). Changes the session and the learner it is given: probes move on, the day's
 * review count goes up.
 */
export function pickNext(s: PageSession, l: Learner, rng: Rng, day: number): ProblemSpec[] {
  const page = s.page;
  if (page.skills) return pickSkillNext(s, l, rng);
  const halvesLeft = s.dabs.planned * 2 - s.dabs.halves;
  if (s.ease) {
    // The easy wins are over, and the page has a monster it ends with: that monster still comes. Whoever
    // found the page hard is not sent home without the cut the whole page was leading up to.
    const finaleAt = finaleAhead(s);
    const last = s.plan[finaleAt];
    if (s.ease.left <= 0 && last) {
      s.planAt = finaleAt + 1;
      s.finale = s.seq + 1;
      return fromSlot(s, l, rng, last, day);
    }
    return [easyWin(s, l, rng)];
  }
  if (page.kind === 'tower') return [towerProblem(s, l, rng)];

  const slot = s.plan[s.planAt];
  const scripted = page.script !== null;
  if (scripted) {
    const finaleNext = slot?.r === 'division' && slot.finale === true;
    const closing = finaleNext && halvesLeft <= 2;
    const pending = closing ? null : readyPending(s, l, rng);
    if (pending) return [pending];
    if (slot && !(finaleNext && halvesLeft > 2)) {
      s.planAt++;
      if (finaleNext) s.finale = s.seq + 1;
      return fromSlot(s, l, rng, slot, day);
    }
    // Dabs are still open after the script (or before its finale): more of the same, in the script's order.
    const repeatable = page.script?.filter((x) => !(x.r === 'division' && x.finale)) ?? [];
    const extra = repeatable[s.extras % Math.max(1, repeatable.length)] ?? { r: 'easy' };
    s.extras++;
    return fromSlot(s, l, rng, extra, day);
  }

  // Probes are not crowded out: when the dabs left are only just enough for them, the next probe comes now.
  // The margin is a fact family (three sums in a row) and the easy win that ends the page.
  if (page.probes && halvesLeft > 2) {
    const probeAt = s.plan.findIndex((x, i) => i >= s.planAt && x.r === 'probe');
    const probesLeft = s.plan.filter((x, i) => i >= s.planAt && x.r === 'probe').length;
    if (probeAt >= 0 && Math.ceil(halvesLeft / 2) <= probesLeft + 3) {
      const [probe] = s.plan.splice(probeAt, 1);
      if (probe) return whatFits(fromSlot(s, l, rng, probe, day), halvesLeft);
    }
  }

  // The last item of a page is an easy win.
  if (halvesLeft <= 2) return [easyWin(s, l, rng)];

  const pending = readyPending(s, l, rng);
  if (pending) return [pending];

  if (slot && s.planAt < s.plan.length - 1) {
    s.planAt++;
    const specs = whatFits(fromSlot(s, l, rng, slot, day), halvesLeft);
    // A pair or a family fills more than one planned place.
    for (let extra = 1; extra < specs.length; extra++) {
      const later = s.plan.findIndex((x, i) => i >= s.planAt && x.r === 'own');
      if (later >= 0) s.plan.splice(later, 1);
    }
    return specs;
  }

  // The plan is used up and dabs are still open: on a Cut & Share page keep the plan's mix, else review.
  if (isCutShare(page)) {
    const wanted = page.divisions.length / Math.max(1, s.dabs.planned);
    const share = s.divisions / Math.max(1, s.divisions + s.actions);
    const kind = page.divisions[page.divisions.length - 1]?.kind;
    if (kind && share < wanted) return [makeDivision(s, l, rng, kind, undefined, 'own')];
  }
  return whatFits(fromSlot(s, l, rng, { r: 'review' }, day), halvesLeft);
}
