/**
 * A page of the adventure being played. The picture starts grey; every finished sum paints a dab of it back.
 * This scene is the director: it takes what the maths core says happened (src/core/events.ts) and acts it out
 * in order, one thing at a time, while the panel beside the page shows the sum, the numpad and Stip.
 */
import { signal } from '@preact/signals';
import {
  addMathsTime,
  askHint,
  beginPage,
  giveAnswer,
  learner,
  markTool,
  type PlayEvent,
  session,
  tower,
  view,
} from '../app/game';
import { settings } from '../app/services';
import {
  addToLine,
  askPlainly,
  caption,
  clearCaption,
  hush,
  inTurn,
  newPage as newTalkPage,
  readingMs,
  say,
  sayAs,
  sayFresh,
  sayFrom,
  sayText,
  voiceDone,
  voiceLeftMs,
} from '../app/talk';
import { firstSplitSize, opensAtCeiling } from '../core/builder';
import type { ErrorType } from '../core/errors';
import { ladderRungs } from '../core/generate';
import type { HintMove } from '../core/hints';
import { type SplitSize, splitSizeOf } from '../core/items';
import { PAGE_H, PAGE_W, type Rect } from '../core/layout';
import { highestLevelPlayed } from '../core/learner';
import type { PageDef } from '../core/pages';
import { createRng } from '../core/rng';
import type { StepView } from '../core/session';
import { hasBox, readFrac, same } from '../core/skills/num';
import type { Say } from '../core/skills/types';
import { TUNING } from '../core/tuning';
import { FrameCache, Living } from '../draw/living';
import { type Drawing, mainColour, PALETTE } from '../draw/model';
import { footOf } from '../draw/places';
import { crowned } from '../draw/shown';
import { drawText, FONT_NUM } from '../engine/paper';
import { Particles } from '../engine/particles';
import { RevealLayers } from '../engine/reveal';
import { C } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import { ease, type Scope } from '../engine/tween';
import { type Key, t, tableOf, tSay } from '../i18n';
import { type CutHooks, CutView } from '../mechanics/cut';
import { LadderView } from '../mechanics/ladder';
import { ModelView } from '../mechanics/model';
import { drawStrip } from '../mechanics/props';
import { type ShareHooks, ShareView } from '../mechanics/share';
import { SplitView } from '../mechanics/split';
import { type StampHooks, StampView } from '../mechanics/stamp';
import { sfx } from '../platform/audio';
import { awakeNow } from '../platform/awake';
import { Blot } from './art/blot';
import { SUMMIT } from './art/cheese';
import { CheeseTower } from './art/cheesetower';
import { Eraser, RUBBER } from './art/eraser';
import type { FoodKind } from './art/food';
import { LOCK, OpenGate } from './art/gate';
import { goodsOf } from './art/goods';
import { CHAPTER_COLOUR, pageArt } from './art/polder';
import { CableRide } from './ride';
import { TowerClimb } from './towerclimb';
import { Voyage } from './voyage';

const AREA: Rect = { x: 70, y: 286, w: 860, h: 560 };
/** Stip has said, since the game was opened, that he can be asked for a tip, or the player has asked him. */
let tipOffered = false;
const YES: readonly Key[] = [
  'play.yes1',
  'play.yes2',
  'play.yes3',
  'play.yes4',
  'play.yes5',
  'play.yes6',
  'play.yes7',
  'play.yes8',
];

const WRONG: Partial<Record<ErrorType, Key>> = {
  tooFew: 'play.wrong.tooFew',
  tooMany: 'play.wrong.tooMany',
  wild: 'play.wrong.wild',
  swapped: 'play.wrong.swapped',
  lostZero: 'play.wrong.lostZero',
  extraZero: 'play.wrong.extraZero',
  added: 'play.wrong.added',
  nextDoor: 'play.wrong.nextDoor',
  offByFew: 'play.wrong.offByFew',
  shareTooSmall: 'play.wrong.shareTooSmall',
  shareTooBig: 'play.wrong.shareTooBig',
  chunkTooBig: 'play.wrong.chunkTooBig',
  chunkNotFair: 'play.wrong.chunkNotFair',
  chunkZero: 'play.wrong.chunkZero',
  chunkWhole: 'play.wrong.chunkWhole',
  wrongLeft: 'play.wrong.wrongLeft',
  wrongTotal: 'play.wrong.wrongTotal',
  restTooBig: 'play.wrong.restTooBig',
  forgotShare: 'play.wrong.forgotShare',
};

/** The same mistakes where no picture is on the page: nothing there has places, a pile or a last one to count. */
const UNSEEN: Partial<Record<ErrorType, Key>> = {
  tooFew: 'play.wrong.low',
  shareTooSmall: 'play.wrong.low',
  tooMany: 'play.wrong.high',
  shareTooBig: 'play.wrong.high',
  wild: 'play.wrong.high',
  offByFew: 'play.wrong.offByFew.bare',
};

/** Slips with a line of their own, which says more than "too much" or "too little". */
const SLIPS: ReadonlySet<ErrorType> = new Set(['swapped', 'lostZero', 'extraZero']);

/** The times sum whose picture stays beside a division of the same family: `m:6:7`. */
function familyOf(item: string | null | undefined): { rows: number; perRow: number } | null {
  const m = item ? /^m:(\d+):(\d+)$/.exec(item) : null;
  return m ? { rows: Number(m[1]), perRow: Number(m[2]) } : null;
}

/** The boss of each chapter: what he looks like while the page is played, and what is said when he gives in. */
const BOSSES: Record<
  number,
  {
    color: string;
    snores: boolean;
    /** What he says himself when he gives in; the second of the twins has a line of his own. */
    wakes: readonly Key[];
    done: Key;
    rx: number;
    ry: number;
    tower?: boolean;
    twins?: boolean;
  }
> = {
  1: {
    color: C.violetDark,
    snores: true,
    wakes: ['boss.snurk.wakes'],
    done: 'play.done.boss',
    rx: 250,
    ry: 78,
  },
  2: {
    color: C.blueDark,
    snores: false,
    wakes: ['boss.plons.wakes'],
    done: 'boss.plons.done',
    rx: 170,
    ry: 74,
  },
  // De Kaasbaas sits on a tower of cheeses: every sum rolls one wheel down to the market
  3: {
    color: '#f0a400',
    snores: false,
    wakes: ['boss.kaasbaas.wakes'],
    done: 'boss.kaasbaas.done',
    rx: 104,
    ry: 50,
    tower: true,
  },
};

// Mijn & Dijn: two of them and one hat, which changes heads with every sum
BOSSES[4] = {
  color: '#c2334a',
  snores: false,
  wakes: ['boss.twins.wakes', 'boss.twins.wakes.also'],
  done: 'boss.twins.done',
  rx: 84,
  ry: 62,
  twins: true,
};

// De Gemene Gum, the Evil Eraser: 936 on his belly, all the colour he rubbed out. The last sum of his page is him.
BOSSES[5] = {
  color: RUBBER,
  snores: false,
  wakes: ['boss.eraser.wakes'],
  done: 'boss.eraser.done',
  rx: 214,
  ry: 72,
};

/** The way up to the Evil Eraser: this many sums before the cut, the first of them stairs, the rest locks. */
const CLIMB = 7;
const STAIRS = 4;

/** Where the Kaasbaas's tower stands. */
const TOWER_BASE = 252;

/**
 * Pages where the thing Stip asked for gets its own place in the picture once the page is painted: where it stands,
 * and how large. What is planted stands on its own foot and stays put.
 */
const PLACED: Record<string, { x: number; y: number; size: number; planted?: boolean }> = {
  // the flag, on the very top
  c3p4: { x: SUMMIT.x, y: SUMMIT.y + 5, size: 88, planted: true },
  // the scarecrow, in the gap in the tulips
  c4p3: { x: 500, y: 262, size: 212 },
};

interface Spot {
  x: number;
  y: number;
  r: number;
}

/** Where the dabs of colour land: spread over the whole page, in an order that jumps about. */
function planSpots(n: number, seed: string): Spot[] {
  const rng = createRng(seed);
  const count = Math.max(1, n);
  const cols = Math.max(1, Math.round(Math.sqrt(count)));
  const rows = Math.ceil(count / cols);
  const spots: Spot[] = [];
  const r = 0.66 * Math.hypot(PAGE_W / cols, PAGE_H / rows);
  for (let i = 0; i < cols * rows; i++) {
    spots.push({
      x: (((i % cols) + 0.3 + rng.next() * 0.4) / cols) * PAGE_W,
      y: ((Math.floor(i / cols) + 0.3 + rng.next() * 0.4) / rows) * PAGE_H,
      r,
    });
  }
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const a = spots[i] as Spot;
    spots[i] = spots[j] as Spot;
    spots[j] = a;
  }
  return spots;
}

/** For Stip's hint: how many of the rows belong to the fact the player already knows. */
function anchorRows(move: HintMove, rows: number): number {
  if (move === 'oneMore') return rows - 1;
  if (move === 'twoMore') return rows - 2;
  if (move === 'double' && rows % 2 === 0) return rows / 2;
  return 0;
}

/** A number as the player types it: with a comma, without dots. */
export const typedText = (n: number): string => String(n).replace('.', ',');

/** A token of a sum as plain text: a fraction as 3/4, a word in the language of the game. */
function tokenText(tk: string, answer: string): string {
  const f = readFrac(tk);
  if (f) {
    const part = (s: string) => (s === '?' ? answer : s === '_' ? '…' : s);
    return `${f.whole !== null ? `${part(f.whole)} ` : ''}${part(f.n)}/${part(f.d)}`;
  }
  if (tk.startsWith('w:')) return t(tk.slice(2) as Key);
  return tk === '?' ? answer : tk;
}

/** The sum of a step as text, with the given number where the answer goes. */
export function sumText(tokens: readonly string[], answer: number | string): string {
  const a = typeof answer === 'number' ? typedText(answer) : answer;
  // a percent sign stands against its number
  const text = tokens
    .map((tk) => tokenText(tk, a))
    .join(' ')
    .replace(/ %/g, '%');
  return tokens.some(hasBox) ? text : `${text} = ${a}`;
}

/** Says a line the maths core made (a skill's story, question, hint or slip). Returns the words. */
function tell(line: Say): string {
  const text = tSay(line);
  void sayText(text);
  return text;
}

const CONFETTI = [C.coral, C.yellow, C.green, C.blue, C.violet, C.pink] as const;

export interface PlayDrawings {
  /** Null before the hero has been drawn (the prologue's first stamp). */
  hero: Drawing | null;
  helper: Drawing;
  /** What is stamped on this page: the helper, or something drawn for the page. */
  stamp: Drawing;
  /** A still picture from the player's own pages that this page brings to life. */
  wake?: Drawing | null;
  /** What a pile is shared out to: the player's boat, or their cabin in the mountains. Defaults to the stamp. */
  boat?: Drawing;
  /** The crown, once it has been earned: the hero wears it. */
  crown?: Drawing | null;
  /** The monster the player drew for the Monster Workshop: the cake on this page is for it and its family. */
  foe?: Drawing | null;
}

/** Stip's praise on the way up the Ink Tower, where nothing is painted. */
const UP: readonly Key[] = ['tower.yes1', 'tower.yes2', 'tower.yes3', 'tower.yes4'];

/** What Stip says when these floors of the Ink Tower are reached. */
const TOWER_LINES: Record<number, string> = {
  5: 'tower.at.5',
  10: 'tower.at.10',
  20: 'tower.at.20',
  30: 'tower.at.30',
  50: 'tower.at.50',
};

/** What is cut up in each place: a cake, except where the place has something of its own. */
const FOOD: Record<number, FoodKind> = { 5: 'chocolate', 6: 'loaf' };

/** How tall the player's monster stands at the table, by the size that was picked for its hunger. */
const FOE_SIZE: Record<string, number> = {
  'workshop-small': 150,
  'workshop-big': 185,
  'workshop-giant': 220,
};

export class PlayScene implements Scene {
  /** For tests and the bot: the time every answer is said to have taken, instead of the real one. */
  static answerMs: number | null = null;

  // ---- what the panel beside the page reads ----
  /** The digits typed so far. */
  readonly typed = signal('');
  /** True while something is being acted out: the numpad waits. */
  readonly busy = signal(true);
  /** The step on screen. It changes only when the acting-out has caught up with the maths. */
  readonly card = signal<StepView | null>(null);
  readonly dabs = signal({ planned: 0, filled: 0 });
  readonly mood = signal<'happy' | 'oops' | 'wow'>('happy');
  /** Goes up by one for every shake of the answer box. */
  readonly shake = signal(0);
  readonly verdict = signal<'none' | 'right' | 'wrong'>('none');
  /** Stip's hint, written under the sum: the way there through a fact the player knows. */
  readonly hint = signal<string[] | null>(null);
  /** Set when the page is painted: the panel offers to turn the page. */
  readonly done = signal<{ cutShort: boolean } | null>(null);
  /** The numpad draws attention to itself (the very first sum). */
  readonly pulse = signal(false);

  readonly page: PageDef;
  readonly stamp: StampView;
  /** Cut & Share for small numbers: a pile shared out to boats. */
  share: ShareView;
  /** Which verb the sum in hand uses. */
  private mech: 'stamp' | 'share' | 'split' | 'ladder' | 'cut' | 'model' = 'stamp';
  /** The picture of a skill's exercise: a sheet with its story and its strip, table or number line. */
  private model = new ModelView(AREA, tSay);
  /** Cut & Share in full: the food, its chunks, the plates and the written layout. */
  private cut: CutView;
  /** The stage, for a thump the whole page feels. */
  private stage: Stage | null = null;
  private cutHooks: CutHooks = {
    cut: () => {
      sfx('flap');
      this.stage?.thump(3);
    },
    lump: (n) => sfx('stamp', n),
    feast: () => sfx('pop'),
    // Stip is absurdly proud of his jar: he says so the first time on a page, and now and then after
    jar: (n) => {
      if (this.jarLines++ % 3 === 0) inTurn(() => say('play.jar', { n, total: this.cut.jar }));
    },
  };
  private jarLines = 0;
  /** A step of a division was completed: when its effects have been acted out, the next step is shown. */
  private pendingStep = false;
  private cutPrompts = 0;
  /** The method level this page's intro has spoken of, by size of division. */
  private toldTo: Record<SplitSize, number> = { small: 1, big: 1 };
  /** What Stip has said on this page about a way of working that is new to the player. */
  private told = new Set<string>();
  /** Split rows: 6 × 14 in two colours. */
  private split: SplitView;
  /** Stip's ladder, filled in rung by rung. */
  private ladder = new LadderView(AREA);
  /** The small sum of a tens sum at Half-see, taped to the page: 4 × 3 = 12. */
  private strip: string[] | null = null;
  private shareHooks: ShareHooks = {
    lump: (n) => sfx('stamp', n),
    boat: (n) => sfx('row', n - 1),
    tumble: () => sfx('tumble'),
  };
  private frames = new FrameCache();
  private scope: Scope | null = null;
  private layers: RevealLayers | null = null;
  private hero: Living | null;
  private helper: Living;
  private boss: Blot | null = null;
  /** The colour this page's dabs splash with. */
  private get paintColour(): string {
    return CHAPTER_COLOUR[this.page.chapter] ?? C.coral;
  }

  private bossLook: (typeof BOSSES)[number] | undefined;
  /** The player's monster on a page of the Monster Workshop: it watches its cake being shared out. */
  private foe: Living | null = null;
  /** How many chunks of its cake have been shared out: it cheers at every one. */
  private foeFed = 0;
  /** The Ink Tower: the wall, the climber and the spare drops; and the best height before this visit. */
  private towerClimb: TowerClimb | null = null;
  private towerBest = 0;
  /** The drawing a mini page wakes up. */
  private sleeper: Living | null = null;
  private snore = { text: 'z z z', k: 0, x: 0, y: 0 };
  /** The Kaasbaas's tower: the wheels still in it, how high one is, and the one rolling away. */
  private wheels = 0;
  private tower: CheeseTower | null = null;
  private rolling: { x: number; y: number; rot: number } | null = null;
  /** Mijn & Dijn: the second twin, and where their one hat is (0 on the first twin, 1 on the second). */
  private twin: Blot | null = null;
  private hat = 0;
  /** The way up to him: four stairs and three locks, one for every sum done before the cut. */
  private climb = 0;
  private climbPop = 0;
  /** What the player drew for this page, in its own place in the finished picture. */
  private placed: Living | null = null;
  private asked: Drawing;
  /** The player's boat, where this page has one. */
  private boat: Drawing;
  /** The castle gate, once the key has turned. */
  private gate: OpenGate | null = null;
  /** The boats that come out of the lock, with what the player drew as their captain. */
  private voyage: Voyage | null = null;
  private ride: CableRide | null = null;
  /** The crown on the hero's head, once it is earned. */
  crown: Living | null = null;
  private spots: Spot[] = [];
  private bits = new Particles(17);
  private spotPlan: Spot[] = [];
  private shownAt = 0;
  private rights = 0;
  private prompts = 0;
  private skip: (() => void) | null = null;
  private hooks: StampHooks = {
    stamp: (n) => sfx('stamp', n),
    row: (count) => {
      sfx('row', Math.round(count / Math.max(1, this.stamp.setupNow.perRow)) - 1);
      this.stage?.thump(2);
    },
    flap: () => sfx('flap'),
    tumble: () => {
      sfx('tumble');
      this.stage?.thump(3.5);
    },
  };

  constructor(page: PageDef, drawings: PlayDrawings) {
    this.page = page;
    let icing = CHAPTER_COLOUR[page.chapter] ?? C.red;
    if (drawings.foe) {
      const f = new Living(drawings.foe, this.frames);
      f.alive = true;
      f.size = FOE_SIZE[page.id] ?? 185;
      f.x = 500;
      f.y = 232;
      this.foe = f;
      // its cake is iced in its own colour
      const c = mainColour(drawings.foe);
      if (c !== null) icing = PALETTE[c] ?? icing;
    }
    if (drawings.wake) {
      const w = new Living(drawings.wake, this.frames);
      w.alive = drawings.wake.alive;
      w.size = 212;
      w.x = 500;
      w.y = 262;
      this.sleeper = w;
    }
    this.asked = drawings.stamp;
    this.boat = drawings.boat ?? drawings.stamp;
    this.stamp = new StampView(this.frames, drawings.stamp, AREA);
    this.stamp.clear();
    this.share = new ShareView(this.frames, this.boat, AREA);
    this.split = new SplitView(this.frames, drawings.stamp, AREA);
    // the ones who eat are the player's creatures; in the Monster Workshop, the monster and its family
    this.cut = new CutView(this.frames, drawings.foe ?? drawings.helper, AREA);
    this.cut.colour = icing;
    this.cut.food = FOOD[page.chapter] ?? 'cake';
    this.cut.restWord = t('word.rest');
    this.cut.showLayout = settings.peek().notation;
    this.hero = drawings.hero ? new Living(drawings.hero, this.frames) : null;
    this.helper = new Living(drawings.helper, this.frames);
    if (page.kind === 'tower') {
      // the hero is the one who climbs: on the ladder, not in the corner of the page
      this.towerClimb = new TowerClimb(
        new Living(drawings.hero ?? drawings.helper, this.frames),
        TUNING.backPages.towerDrops,
      );
      this.hero = null;
    }
    if (this.hero) {
      this.hero.size = 124;
      // won before: worn on every page since, but on its own page it is earned afresh
      if (drawings.crown && page.id !== 'c5boss')
        this.crown = crowned(this.hero, drawings.crown, this.frames);
      this.hero.x = 92;
      this.hero.y = 1004;
    }
    this.helper.size = 96;
    this.helper.x = 912;
    this.helper.y = 1006;
    this.helper.facing = -1;
    const bossLook = this.page.kind === 'boss' ? BOSSES[this.page.chapter] : undefined;
    if (bossLook) {
      const b = this.page.chapter === 5 ? new Eraser(55) : new Blot(11 * this.page.chapter);
      b.x = 500;
      b.y = 160;
      b.rx = bossLook.rx;
      b.ry = bossLook.ry;
      b.color = bossLook.color;
      b.mood = bossLook.snores ? 'asleep' : 'grumpy';
      this.bossLook = bossLook;
      this.boss = b;
      if (b instanceof Eraser) {
        // his horns stay under the row of stars, and the stairs and locks right under him stay clear
        b.y = 172;
        b.crumbs = false;
      }
      if (bossLook.twins) {
        b.x = 400;
        const twin = new Blot(47);
        twin.x = 600;
        twin.y = b.y;
        twin.rx = bossLook.rx;
        twin.ry = bossLook.ry;
        twin.color = '#e0586c';
        twin.mood = 'grumpy';
        this.twin = twin;
      }
      if (this.page.chapter === 5) b.belly = '936';
      this.snore.x = b.x + b.rx * 0.7;
      this.snore.y = b.y - 10;
    }
  }

  // ---------- coming and going ----------

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.stage = stage;
    this.frames.pagePx = stage.pagePixelScale;
    this.layers = new RevealLayers(stage, pageArt(this.page.theme).props, 3 + this.page.chapter);
    const open = session.peek();
    const resumed = !!open && open.page.id === this.page.id && !open.finished;
    const events = beginPage(this.page);
    const s = session.peek();
    const filled = s ? s.dabs.halves / 2 : 0;
    this.dabs.value = { planned: s?.dabs.planned ?? 0, filled };
    this.spotPlan = planSpots(this.dabs.peek().planned, this.page.id);
    if (this.bossLook?.tower && this.boss) {
      const planned = Math.max(1, this.dabs.peek().planned);
      this.wheels = Math.max(0, planned - Math.round(filled));
      this.tower = new CheeseTower(planned, this.boss.x, TOWER_BASE);
      this.boss.y = this.tower.top(this.wheels) - this.boss.ry * 0.82;
    }
    for (let i = 0; i < Math.round(filled); i++)
      this.spots.push(this.spotPlan[i % this.spotPlan.length] as Spot);
    this.layers.restore(this.spots);
    if (this.towerClimb) {
      this.dabs.value = { planned: 0, filled: 0 };
      // the tower is in colour from the start: there is nothing to paint, only to climb
      const t = tower.peek();
      this.towerClimb.restore(t?.height ?? 0, t?.drops ?? TUNING.backPages.towerDrops);
      this.towerBest = settings.peek().towerBest;
      this.towerClimb.best = this.towerBest;
      void this.layers.revealAll(scope, 400);
    }
    newTalkPage();
    void this.start(events, resumed);
  }

  private async start(events: PlayEvent[], resumed: boolean): Promise<void> {
    if (this.boss) void this.snoring();
    if (!resumed) {
      const table = tableOf('en');
      const own = `page.${this.page.id}.intro`;
      const early = `${own}.early`;
      // An intro that speaks of a way of working ("no more dotted lines") is only said when the page really
      // opens that way. A player who is not there yet hears the page's other line, and the news comes at the
      // sum it is true for (see `news`).
      const size = firstSplitSize(this.page);
      const there = opensAtCeiling(learner.peek(), this.page);
      if (early in table && size && there) this.toldTo[size] = this.page.ceiling[size];
      const key = early in table && !there ? early : own in table ? own : 'play.intro';
      const first = this.page.skills?.own[0];
      const what = first ? t(`title.${first.skill}` as Key) : '';
      const text = !first
        ? say(key as Key)
        : this.page.kind === 'test'
          ? say('journey.intro.test')
          : // a title that is a question ends its own sentence
            say(/[?!]$/.test(what) ? 'journey.intro.asks' : 'journey.intro', { what });
      await this.line(text);
    } else say('play.resume');
    if (events.length) await this.play(events);
    else {
      this.showSum();
      this.ready();
    }
  }

  exit(): void {
    this.scope?.dispose();
    this.scope = null;
    this.stage = null;
    this.skip = null;
    this.layers = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
    this.layers?.rebuild(stage);
  }

  /**
   * Time to take something in: it ends by itself, and a tap on the page ends it sooner. With `heard` it also
   * lasts until the voice has said its line. A voice that never reports its end does not hold the page up:
   * the wait is over when the longest time the line can need has passed on the stage's clock.
   */
  private beat(ms: number, heard = false): Promise<void> {
    const scope = this.scope;
    if (!scope) return Promise.resolve();
    return new Promise((resolve) => {
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        if (this.skip === end) this.skip = null;
        resolve();
      };
      this.skip = end;
      if (!heard) {
        void scope.wait(ms).then(end);
        return;
      }
      void Promise.all([scope.wait(ms), voiceDone()]).then(end);
      void scope.wait(Math.max(ms, voiceLeftMs())).then(end);
    });
  }

  /** Time for a line: to read it, and for the voice to say it. What follows would cut Stip off otherwise. */
  private line(text: string, extraMs = 0): Promise<void> {
    return this.beat(readingMs(text) + extraMs, true);
  }

  private ready(): void {
    this.shownAt = awakeNow();
    this.busy.value = false;
  }

  // ---------- the sum on the page ----------

  /**
   * Puts the step in hand on the page: its picture, and for a new sum what Stip says about it. The sum is
   * there at once and can be answered at once; its question is read out when Stip has finished the line
   * he was on ("Well done!", the page's first words).
   */
  private showSum(): void {
    inTurn(() => {
      const before = caption.peek();
      const was = this.card.peek()?.problem;
      this.putSum();
      // a sum without a picture has no line of its own: the question of the sum before it must not stay
      const v = this.card.peek();
      if (v && v.problem !== was && before?.ofSum && caption.peek() === before)
        askPlainly(++this.prompts > 2);
    });
  }

  private putSum(): void {
    const v = view.peek();
    this.card.value = v;
    if (v && this.page.id === 'c5boss') this.climb = Math.max(this.climb, Math.min(CLIMB, v.n - 1));
    this.typed.value = '';
    this.verdict.value = 'none';
    this.hint.value = null;
    this.strip = null;
    this.pendingStep = false;
    const kind = v?.problem.slice(0, v.problem.indexOf(':'));
    if (v?.skill) {
      // an exercise of a skill: its sheet comes onto the page, with the numbers typed so far in their places
      this.stamp.clear();
      this.share.clear();
      this.split.clear();
      this.ladder.clear();
      this.cut.clear();
      this.mech = 'model';
      const sk = v.skill;
      this.model.setup({
        model: sk.model,
        story: sk.story ? tSay(sk.story) : null,
        slots: sk.slots,
        values: v.values,
        at: sk.at,
      });
      if (this.scope && sk.at === 0) void this.model.enter(this.scope);
      this.promptStep(v);
      return;
    }
    this.model.clear();
    if (v?.division) {
      // something too big to share out in one go: it is cut first
      this.stamp.clear();
      this.share.clear();
      this.split.clear();
      this.ladder.clear();
      this.mech = 'cut';
      if (this.boss && this.page.chapter === 5 && this.boss.alpha > 0) {
        // the Evil Eraser comes down from his castle: what is cut now is him
        this.boss.alpha = 0;
        this.cut.villain();
      }
      this.syncCut(v);
      this.promptStep(v);
      return;
    }
    this.cut.clear();
    if (v && kind === 'sm') {
      // a split multiplication: both parts, then the total, on one picture
      const [rows, each] = v.problem.split(':').slice(1).map(Number) as [number, number];
      this.stamp.clear();
      this.share.clear();
      this.ladder.clear();
      this.mech = 'split';
      this.split.setup({ rows, each }, v.values);
      this.promptStep(v);
      return;
    }
    if (v && kind === 'ld') {
      const parts = v.problem.split(':');
      this.stamp.clear();
      this.share.clear();
      this.split.clear();
      this.mech = 'ladder';
      this.ladder.setup({ divisor: Number(parts[1]), rungs: ladderRungs(parts[2] === 'h') }, v.values);
      this.promptStep(v);
      return;
    }
    this.split.clear();
    this.ladder.clear();
    // A times sum always has its ground, even when no picture is shown before the answer: the typed number
    // is acted out on it afterwards.
    if (v?.kind === 'fact' && v.x !== null && v.y !== null && (kind === 'd' || kind === 'td')) {
      // a division fact is a pile to share out: x shared by y. With tens or hundreds it comes in stacks.
      this.stamp.clear();
      this.mech = 'share';
      const answer = v.x / v.y;
      const unit = kind === 'td' ? (answer % 100 === 0 ? 100 : 10) : 1;
      const meaning =
        unit > 1
          ? 'sharing'
          : v.picture === 'sharing' || v.picture === 'measuring'
            ? v.picture
            : this.page.pictures.div;
      // a page that fills boats keeps its fish: the other places only ever share out
      const goods = meaning === 'sharing' ? goodsOf(this.page.chapter) : 'fish';
      this.share.setup({
        whole: v.x,
        by: v.y,
        meaning,
        support: v.support ?? 'bare',
        hand: v.tools.includes('hand'),
        strip: v.strip,
        family: familyOf(v.beside),
        unit,
        look: this.page.chapter === 3 ? 'cable' : goods === 'fish' || unit > 1 ? 'water' : 'cloth',
        goods,
      });
      if (v.support !== 'bare') {
        this.prompts++;
        const byHand = v.support === 'see' && v.tools.includes('hand');
        const placed = `prompt.${meaning}.${goods}${byHand ? '.see' : ''}`;
        const key: Key =
          unit > 1
            ? v.support === 'see'
              ? this.page.chapter === 3
                ? 'prompt.td.cabins.see'
                : 'prompt.td.see'
              : 'prompt.tens.half'
            : placed in tableOf('en')
              ? (placed as Key)
              : byHand
                ? `prompt.${meaning}.see`
                : `prompt.${meaning}`;
        say(
          key,
          { x: v.x, y: v.y, n: Math.round(v.x / unit), unit },
          'stip',
          this.prompts > 2 && v.support !== 'see',
        );
      }
      return;
    }
    this.share.clear();
    this.mech = 'stamp';
    if (v?.kind !== 'fact' || v.x === null || v.y === null || (kind !== 'm' && kind !== 'tm')) {
      this.stamp.clear();
      return;
    }
    if (kind === 'tm') {
      // 4 × 30: four rows of three stacks of ten
      const unit = v.y % 100 === 0 ? 100 : 10;
      const see = v.support === 'see';
      this.stamp.setup({
        rows: v.x,
        perRow: Math.round(v.y / unit),
        support: see ? 'see' : 'bare',
        picture: 'rows',
        hand: v.tools.includes('hand'),
        look: 'pen',
        unit,
      });
      if (v.support === 'half') this.strip = v.strip;
      if (v.support !== 'bare') {
        this.prompts++;
        say(
          see ? 'prompt.tm.see' : 'prompt.tens.half',
          { x: v.x, y: v.y, n: Math.round(v.y / unit), unit },
          'stip',
          this.prompts > 2 && !see,
        );
      }
      return;
    }
    const picture = v.picture === 'rows' || v.picture === 'groups' ? v.picture : this.page.pictures.mul;
    const cowsPage = this.page.theme === 'cows';
    this.stamp.setup({
      rows: v.x,
      perRow: v.y,
      support: v.support ?? 'bare',
      picture,
      hand: v.tools.includes('hand'),
      look: cowsPage ? 'cow' : 'pen',
    });
    if (v.firstStamp) {
      say('play.hand');
      return;
    }
    if (v.support === 'bare') return;
    const groups = picture === 'groups';
    const themed = `prompt.${this.page.theme}`;
    const key: Key =
      v.x === 1
        ? groups
          ? 'prompt.groups.one'
          : 'prompt.rows.one'
        : v.y !== 1 && themed in tableOf('en')
          ? (themed as Key)
          : groups
            ? 'prompt.groups'
            : 'prompt.rows';
    this.prompts++;
    say(key, { x: v.x, y: v.y }, 'stip', this.prompts > 2 && v.support !== 'see');
  }

  /** The food as the maths has it. While what is left is being typed, the chunk is off already. */
  private syncCut(v: StepView): void {
    if (!v.division) return;
    const pending = v.step === 'left' ? Number(v.tokens[2]) || 0 : 0;
    if (this.foe) {
      // the player's monster watches its cake go round: it cheers at every chunk that is shared out
      const fed = v.division.monster.chunks.filter((c) => c.share !== null).length;
      if (fed > this.foeFed && this.scope) void this.foe.react(this.scope, 'cheer');
      this.foeFed = fed;
    }
    this.cut.sync(v.division, pending);
  }

  /** What Stip says about the step in hand of a split multiplication or a ladder. */
  private promptStep(v: StepView): void {
    if (this.mech === 'model') {
      const sk = v.skill;
      if (!sk || v.step === 'small') return;
      // The story stays on the sheet. The bubble has what this step asks; the voice reads the story first.
      const story = sk.at === 0 && sk.story ? tSay(sk.story) : '';
      const ask = sk.ask ? tSay(sk.ask) : '';
      if (ask) sayAs(ask, story, ask);
      else if (story) sayAs(story, story, '');
      return;
    }
    if (this.mech === 'cut' && v.division) {
      const d = v.division;
      const y = d.divisor;
      const first = this.cutPrompts++ === 0;
      if (v.step === 'cut') {
        const begun = d.monster.chunks.length > 0;
        const key =
          (begun ? null : this.news(d, 'cut')) ??
          (begun
            ? 'prompt.cut.more'
            : !first
              ? 'prompt.cut'
              : d.notches.length
                ? 'prompt.cut.first'
                : 'prompt.cut.first.own');
        say(key, { x: d.monster.left, y });
      } else if (v.step === 'left')
        say(this.news(d, 'left') ?? 'prompt.left', { x: v.tokens[0] ?? '', y: v.tokens[2] ?? '' });
      else if (v.step === 'rest') say('prompt.rest', { x: v.tokens[0] ?? '', y, q: v.tokens[4] ?? '' });
      else if (v.step === 'share')
        // what comes off the Evil Eraser is colour, and goes into paint pots; everything else is food on plates
        say(
          this.cut.rubber
            ? 'prompt.share.pots'
            : Number(v.tokens[0]) % y === 0
              ? 'prompt.share'
              : 'prompt.share.rest',
          { x: v.tokens[0] ?? '', y },
        );
      else if (v.step === 'total') say(this.cut.rubber ? 'prompt.total.pots' : 'prompt.total');
      else if (v.step === 'answer') say('prompt.answer', { x: d.whole, y });
      return;
    }
    if (this.mech === 'split') {
      const s = this.split.setupNow;
      if (!s) return;
      const key: Key =
        v.step === 'total' ? 'prompt.split.total' : v.values.length ? 'prompt.split.rest' : 'prompt.split';
      say(key, { x: s.rows, y: s.each, tens: Math.floor(s.each / 10) * 10, ones: s.each % 10 });
    } else if (this.mech === 'ladder') {
      const s = this.ladder.setupNow;
      if (!s) return;
      const next = s.rungs[v.values.length] ?? 0;
      if (v.values.length === 0) say('prompt.ladder', { y: s.divisor });
      else if (next === 100) say('prompt.ladder.big', { y: s.divisor });
    }
  }

  /**
   * The line for a way of working the player meets for the first time: food without dotted lines, working
   * out what is left, the paper alone. Null when it is not new, or was said on this page already. What is new
   * is read from the divisions the player has finished, so it holds on any page and when a level rises in the
   * middle of one.
   */
  private news(d: NonNullable<StepView['division']>, step: 'cut' | 'left'): Key | null {
    if (d.depth > 0 || d.reopened || d.level > 4) return null;
    const size = splitSizeOf(Math.floor(d.whole / d.divisor));
    const seen = Math.max(highestLevelPlayed(learner.peek(), size), this.toldTo[size]);
    const what =
      step === 'left'
        ? d.level >= 3 && seen < 3 && 'left'
        : d.level === 4 && seen < 4
          ? 'paper'
          : d.level >= 2 && seen < 2 && 'own';
    if (!what || this.told.has(`${size}:${what}`)) return null;
    this.told.add(`${size}:${what}`);
    return what === 'left'
      ? 'prompt.left.news'
      : what === 'paper'
        ? 'prompt.cut.news.paper'
        : 'prompt.cut.news.own';
  }

  /**
   * A step of a longer sum is done: its number goes into the picture. True when the sum goes on with its
   * next step, so the picture stays.
   */
  private async stepDone(step: string, value: number, scope: Scope): Promise<boolean> {
    if (this.mech === 'model') {
      const sk = this.card.peek()?.skill;
      // a small sum of Stip's has no place in the picture: only a step of the exercise lands there
      if (!sk || step !== 'skill') return false;
      this.hint.value = null;
      if (await this.model.land(scope, sk.at, value)) await scope.wait(220);
      return sk.at < sk.steps - 1;
    }
    if (this.mech === 'split') {
      if (step === 'total') {
        await this.split.playTotal(scope, value);
        return false;
      }
      await this.split.playPart(scope, value, {
        row: (n) => sfx('row', n - 1),
      });
      return true;
    }
    if (this.mech === 'ladder') {
      sfx('row', this.ladder.filled);
      await this.ladder.playRung(scope, value);
      return this.ladder.filled < (this.ladder.setupNow?.rungs.length ?? 0);
    }
    return false;
  }

  /** The next step of the same sum: the picture stays, the box is empty, Stip says what comes now. */
  private nextStep(): void {
    this.refresh();
    const v = this.card.peek();
    if (this.mech === 'cut' && v?.division) this.syncCut(v);
    if (this.mech === 'model' && v?.skill) this.model.point(v.skill.at);
    if (v) inTurn(() => this.promptStep(v));
  }

  /** The same step again, after something was acted out: the box is empty, the picture stays. */
  private refresh(): void {
    this.card.value = view.peek();
    this.typed.value = '';
    this.verdict.value = 'none';
  }

  // ---------- what the player does ----------

  digit(d: number): void {
    const v = this.card.peek();
    if (this.busy.peek() || !v) return;
    this.pulse.value = false;
    const text = this.typed.peek();
    if (text.replace(',', '').length >= v.maxDigits) return;
    // behind the comma: as many digits as the answer can have
    if (text.includes(',') && text.length - text.indexOf(',') > Math.max(v.places, 2)) return;
    this.typed.value = text + String(d);
    sfx('key');
  }

  /** The comma of a decimal: once, and never as the first thing in the box. */
  comma(): void {
    const v = this.card.peek();
    if (this.busy.peek() || !v?.comma) return;
    const text = this.typed.peek();
    if (text.includes(',')) return;
    this.typed.value = text === '' ? '0,' : `${text},`;
    sfx('key');
  }

  del(): void {
    if (this.busy.peek()) return;
    this.typed.value = this.typed.peek().slice(0, -1);
    sfx('del');
  }

  ok(): void {
    const v = this.card.peek();
    if (this.busy.peek() || !v) return;
    const text = this.typed.peek();
    if (text === '' && !v.shown) return;
    const typed = text === '' ? v.expected : Number(text.replace(',', '.'));
    this.pulse.value = false;
    // an answer is given: whatever was still being read out is no longer needed
    hush();
    void this.play(giveAnswer(typed, PlayScene.answerMs ?? awakeNow() - this.shownAt));
  }

  /** The scratch paper was opened: the maths core keeps count of the tools used. */
  useScratch(): void {
    markTool('scratch');
  }

  /** A tap on Stip: a hint, at any time. */
  askStip(): void {
    tipOffered = true;
    if (this.busy.peek() || !this.card.peek()) return;
    void this.play(askHint());
  }

  tap(x: number, y: number): void {
    if (this.skip) {
      // heard enough: the voice stops with the wait
      hush();
      this.skip();
      return;
    }
    const scope = this.scope;
    if (!scope || this.busy.peek()) return;
    const v = this.card.peek();
    if (v && this.mech === 'cut') {
      if (this.cut.tap(x, y) === 'ladder') markTool('ladder');
      return;
    }
    if (v && this.mech === 'share' && this.share.hand(scope, x, y, this.shareHooks)) {
      markTool('hand');
      return;
    }
    if (v && this.mech === 'stamp' && this.stamp.handStamp(scope, x, y, this.hooks, v.firstStamp)) {
      markTool('hand');
      if (v.firstStamp && this.stamp.handLeft === 0) {
        say('play.howmany');
        this.pulse.value = true;
      }
      return;
    }
    for (const s of [this.hero, this.helper]) {
      if (s && Math.abs(x - s.x) < s.width * 0.6 && y < s.y + 10 && y > s.y - s.height - 10) {
        void s.react(scope, 'cheer');
        return;
      }
    }
  }

  // ---------- acting out what happened ----------

  private async play(events: PlayEvent[]): Promise<void> {
    if (!events.length) return;
    this.busy.value = true;
    const t0 = awakeNow();
    for (const e of events) {
      if (!this.scope) return;
      await this.act(e, this.scope);
    }
    addMathsTime(awakeNow() - t0);
    if (this.done.peek() || !this.scope) return;
    if (this.pendingStep) {
      this.pendingStep = false;
      this.nextStep();
    }
    this.ready();
    // Now that Stip can be asked again: the first wrong number since the game was opened is where he says
    // so, behind whatever he has just said about it. The question mark beside him is all that says it
    // otherwise. Not where he is helping already, and not in the tower, where a line has to be short.
    const helping = events.some(
      (e) => e.type === 'hint' || e.type === 'smallSteps' || e.type === 'smallShown' || e.type === 'shown',
    );
    if (!tipOffered && !this.towerClimb && !helping && events.some((e) => e.type === 'wrong')) {
      tipOffered = true;
      inTurn(() => addToLine('play.hint.offer'));
    }
  }

  private async act(e: PlayEvent, scope: Scope): Promise<void> {
    switch (e.type) {
      case 'next':
        this.showSum();
        break;
      case 'right': {
        this.verdict.value = 'right';
        this.mood.value = 'wow';
        sfx('right');
        const pictured = this.pictured;
        const cutting = this.mech === 'cut';
        const longer = this.mech === 'split' || this.mech === 'ladder' || this.mech === 'model';
        const stays = cutting || (longer ? await this.stepDone(e.step, e.typed, scope) : false);
        if (cutting) this.pendingStep = true;
        if (pictured && !longer && !cutting) await this.actRight(scope);
        if (this.boss) await this.tickle(e.typed, scope);
        this.rights++;
        if (this.rights % 3 === 1 && !stays) sayFresh(this.towerClimb ? UP : YES);
        if (this.rights % 2 === 0) void this.helper.react(scope, 'cheer');
        else void (this.hero ?? this.helper).react(scope, 'cheer');
        if (cutting) {
          if (e.tidy) say('play.cut.tidy');
        } else if (stays) this.nextStep();
        else if (pictured) await this.actLeave(scope, true);
        else await scope.wait(450);
        this.mood.value = 'happy';
        break;
      }
      case 'accepted':
        // A quotient that may be too small is taken as typed and judged when its rest is typed. It gets no
        // tick and no sound of being right: Stip may have to say a moment later that it was not.
        this.pendingStep = true;
        break;
      case 'division':
        await this.cut.play(scope, e.effect, this.cutHooks);
        if (e.effect.effect === 'solved') await this.cut.leave(scope);
        break;
      case 'reopened': {
        const text = say('play.reopened');
        this.pendingStep = true;
        await this.line(text);
        break;
      }
      case 'chunkReopened': {
        const text = say('play.chunkReopened', { x: e.chunk });
        this.pendingStep = true;
        await this.line(text);
        break;
      }
      case 'backToAnswer':
        this.pendingStep = true;
        break;
      case 'problemDone':
        if (this.page.id === 'c5boss' && this.climb < CLIMB) {
          // one stair climbed, or one lock open
          this.climb++;
          sfx('pop');
          await scope.run(320, (k) => (this.climbPop = 1 - k));
        }
        if (this.bossLook?.tower) await this.rollWheel(scope);
        if (this.twin) {
          // the hat changes heads
          const from = this.hat;
          const to = from < 0.5 ? 1 : 0;
          sfx('pop');
          await scope.run(420, (k) => (this.hat = from + (to - from) * k), ease.inOutQuad);
        }
        await this.paint(e.dab, scope);
        if (this.towerClimb) await this.climbed(scope);
        break;
      case 'dabs':
        // the tower has floors, not dabs
        if (!this.towerClimb) this.dabs.value = { planned: e.planned, filled: e.filled };
        break;
      case 'guess':
        this.shake.value++;
        this.mood.value = 'oops';
        sfx('wrong');
        say('play.guess');
        this.typed.value = '';
        await scope.wait(350);
        this.mood.value = 'happy';
        break;
      case 'wrong': {
        this.verdict.value = 'wrong';
        this.mood.value = 'oops';
        sfx('wrong');
        const v = this.card.peek();
        if (this.mech === 'cut') {
          const rest =
            v?.step === 'rest'
              ? { size: Number(v.tokens[0]) || 0, share: Number(v.tokens[4]) || 0 }
              : undefined;
          await this.cut.playWrong(scope, e.actOut, e.typed, this.cutHooks, rest);
          const d = v?.division;
          // a chunk that cannot be shared: Stip points at the help that is on the page, a dotted line or the ladder
          const unfair: Key = d?.notches.length
            ? 'play.wrong.chunkNotFair.line'
            : d?.ladder.length
              ? 'play.wrong.chunkNotFair'
              : 'play.wrong.chunkNotFair.plain';
          const key =
            e.actOut === 'chunkNotFair'
              ? unfair
              : (WRONG[e.actOut as ErrorType] ?? WRONG[e.error] ?? 'play.wrong.other');
          const y = d?.divisor ?? 0;
          // a wrong rest behind a right answer: the balance has just shown it, and the line names its numbers
          const restKey: Key | null =
            rest && e.actOut === 'wrongLeft'
              ? e.typed >= y
                ? 'play.wrong.rest.rule'
                : 'play.wrong.rest.balance'
              : null;
          const text = say(restKey ?? (SLIPS.has(e.error) ? (WRONG[e.error] ?? key) : key), {
            typed: e.typed,
            x: restKey && rest ? rest.size : (d?.monster.left ?? 0),
            y,
            q: rest?.share ?? 0,
          });
          await this.line(text);
          this.refresh();
          const now = this.card.peek();
          if (now) this.syncCut(now);
          this.mood.value = 'happy';
          break;
        }
        if (this.mech === 'model') {
          // a wrong number the exercise knows by name gets its own line; any other gets a nudge
          this.shake.value++;
          const named = e.step === 'skill' ? v?.skill?.slips.find((s) => same(s.typed, e.typed)) : undefined;
          const text = named ? tell(named.say) : say('play.wrong.other');
          await this.line(text);
          this.refresh();
          this.mood.value = 'happy';
          break;
        }
        const pictured = this.pictured && e.step === 'fact';
        if (pictured && this.mech === 'share') {
          await this.share.playWrong(scope, e.actOut, e.typed, this.shareHooks);
        } else if (pictured) {
          if (e.actOut === 'tooFew') await this.stamp.playTooFew(scope, e.typed, this.hooks);
          else if (e.actOut === 'tooMany') await this.stamp.playTooMany(scope, e.typed, this.hooks);
          else await this.stamp.playWild(scope, this.hooks);
        } else this.shake.value++;
        // what was just acted out is what Stip talks about, unless the slip has a name of its own
        const seen = pictured && this.mech === 'share' && !SLIPS.has(e.error) ? WRONG[e.actOut] : undefined;
        // the seats of a tens sum hold stacks of ten or of a hundred, also when they only come to act a mistake out
        const stacks = this.mech === 'stamp' && (this.stamp.setupNow.unit ?? 1) > 1;
        const named = pictured
          ? e.error === 'lostZero' && stacks
            ? 'play.wrong.lostZero.stacks'
            : WRONG[e.error]
          : (UNSEEN[e.error] ?? WRONG[e.error]);
        const text = say(seen ?? named ?? 'play.wrong.other', {
          typed: e.typed,
          x: v?.x ?? 0,
          y: v?.y ?? 0,
        });
        await this.line(text);
        if (pictured && this.mech === 'share') await this.share.again(scope);
        else if (pictured) await this.stamp.walkOff(scope);
        this.refresh();
        this.mood.value = 'happy';
        break;
      }
      case 'hint': {
        sfx('hint');
        if (this.mech === 'model') {
          // Stip's line for this step, and the first small sum to begin with. The rest of the way is the
          // player's: what the small sums come to is not given away.
          const sk = this.card.peek()?.skill;
          const first = e.steps.length > 1 ? e.steps[0] : undefined;
          this.hint.value = first ? [sumText(first.tokens, '?')] : null;
          if (sk?.hint) tell(sk.hint);
          else say(first ? 'play.hint.lead' : 'play.hint.plain');
          this.refresh();
          break;
        }
        const last = e.steps.length - 1;
        const lines = e.steps.map((s, i) => sumText(s.tokens, i < last ? s.expected : '?'));
        this.hint.value = lines.length ? lines : null;
        // "count row by row" is only said where rows are on the page
        const rowsShown =
          this.mech === 'stamp' && !this.stamp.empty && this.stamp.setupNow.support !== 'bare';
        const v = this.card.peek();
        // the rungs of a cut need a word on what they are for: an easy chunk is so many times the divisor
        const lead: Key =
          e.move === 'rungs' && this.mech === 'cut' ? 'play.hint.lead.rungs' : 'play.hint.lead';
        say(lines.length ? lead : rowsShown ? 'play.hint.none' : 'play.hint.plain', {
          y: v?.division?.divisor ?? 0,
        });
        const rows = v?.x ? anchorRows(e.move, v.x) : 0;
        if (this.mech === 'stamp' && !this.stamp.empty && rows > 0)
          await this.stamp.showTints(scope, rows, this.hooks);
        this.refresh();
        break;
      }
      case 'smallSteps':
        say('play.small');
        this.refresh();
        break;
      case 'smallRight':
        sfx('pop');
        this.verdict.value = 'right';
        await scope.wait(380);
        this.refresh();
        break;
      case 'smallShown': {
        const v = this.card.peek();
        const text = sumText(v?.tokens ?? [], e.expected);
        this.typed.value = typedText(e.expected);
        void sayText(text);
        await this.line(text, 500);
        this.refresh();
        break;
      }
      case 'sumReturns':
        inTurn(() => say('play.sumReturns'));
        this.hint.value = null;
        this.refresh();
        break;
      case 'shown': {
        this.refresh();
        const v = this.card.peek();
        const text = say('play.shown', {
          sum: sumText(v?.tokens ?? [], e.expected),
          answer: typedText(e.expected),
        });
        if (this.pictured && (this.mech === 'stamp' || this.mech === 'share')) await this.actRight(scope);
        else await this.beat(readingMs(text) * 0.5);
        break;
      }
      case 'completed': {
        this.typed.value = typedText(e.written);
        this.verdict.value = 'right';
        const longer = this.mech === 'split' || this.mech === 'ladder' || this.mech === 'model';
        if (this.mech === 'cut') this.pendingStep = true;
        else if (longer && (await this.stepDone(e.step, e.written, scope))) this.nextStep();
        else if (this.pictured) await this.actLeave(scope, true);
        else await scope.wait(400);
        break;
      }
      case 'easeOff': {
        const text = say('play.easeOff');
        await this.line(text);
        break;
      }
      case 'pageFinished':
        // the tower ends with a fall, not with a painted page: that is told by its own event
        if (!this.towerClimb) await this.payoff(e.cutShort, scope);
        break;
      case 'dropSpent': {
        sfx('tumble');
        await this.towerClimb?.spend(scope, e.left);
        const text = say(e.left > 0 ? 'tower.drop' : 'tower.drop.last', { n: e.left });
        await this.line(text);
        break;
      }
      case 'towerEnded':
        await this.fell(e.height, scope);
        break;
      default:
        break;
    }
  }

  /** A dab of colour spreads over a new part of the page. */
  private async paint(dab: 1 | 0.5, scope: Scope): Promise<void> {
    if (!this.layers || !this.spotPlan.length) return;
    const p = this.spotPlan[this.spots.length % this.spotPlan.length] as Spot;
    const spot = { x: p.x, y: p.y, r: p.r * (dab === 1 ? 1 : 0.72) };
    this.spots.push(spot);
    sfx('dab');
    this.bits.splash(spot.x, spot.y, this.paintColour, dab === 1 ? 10 : 6);
    void this.layers.reveal(scope, spot.x, spot.y, spot.r, 800);
    await scope.wait(220);
  }

  /** The page is painted: colour washes over all of it, and everyone on it celebrates. */
  private async payoff(cutShort: boolean, scope: Scope): Promise<void> {
    this.card.value = null;
    this.hint.value = null;
    this.stamp.clear();
    this.share.clear();
    this.split.clear();
    this.ladder.clear();
    this.cut.clear();
    this.model.clear();
    this.strip = null;
    this.mech = 'stamp';
    this.mood.value = 'wow';
    if (this.boss) await this.bossWakes(scope);
    if (this.sleeper) await this.wakes(this.sleeper, scope);
    if (this.foe) await this.tamed(this.foe, scope);
    sfx('win');
    // at the castle gate the line starts with the click of the key: `unlockTheGate` says it; and on the cable
    // car when they are at the top: `rideToTheTop`
    const riding = this.page.id === 'c3p2';
    if (this.page.id !== 'c5p1' && !riding) this.closingLine();
    const crowning = this.page.id === 'c5boss';
    if (!crowning && !riding) void this.hero?.react(scope, 'cheer');
    if (!riding) void this.helper.react(scope, 'cheer');
    // on a mini page the woken drawing has the page to itself, and so has a tamed monster
    // and the fleet of the lock needs the water; at the cable car the crowd comes to wave them off
    if (!this.sleeper && !this.foe && this.page.id !== 'c2p3' && !riding)
      void this.stamp.celebrate(
        scope,
        this.page.theme === 'cows' ? 'herd' : 'crowd',
        // where what was drawn has a part of its own to play, the helpers dance: there is one flag, and it is on the
        // summit. So it is in the whole castle, where a key or a crown is a thing
        this.page.chapter === 5 || this.page.id in PLACED ? this.helper.drawing : undefined,
      );
    this.bits.confetti(CONFETTI);
    // the page is over when what was drawn for it has done what it was drawn for
    await Promise.all([
      this.layers?.revealAll(scope, 1500),
      crowning
        ? this.crownTheHero(scope)
        : this.page.id === 'c5p1'
          ? this.unlockTheGate(scope)
          : this.page.id === 'c2p3'
            ? this.openTheLock(scope)
            : riding
              ? this.rideToTheTop(scope)
              : this.putInPlace(scope),
    ]);
    this.done.value = { cutShort };
  }

  /** What the page ends on: a line of its own where it has one. */
  private closingLine(): void {
    const own = `page.${this.page.id}.done`;
    inTurn(() =>
      say(
        this.foe
          ? 'workshop.done'
          : this.bossLook
            ? this.bossLook.done
            : own in tableOf('en')
              ? (own as Key)
              : 'play.done',
      ),
    );
  }

  /** What was drawn for this page drops into the place that was kept for it, larger than the crowd in front of it. */
  private async putInPlace(scope: Scope): Promise<void> {
    const at = PLACED[this.page.id];
    if (!at) return;
    const it = new Living(this.asked, this.frames);
    it.alive = true;
    it.size = at.size;
    it.x = at.x - (at.planted ? footOf(this.asked) * it.fit : 0);
    it.y = at.y;
    it.held = !!at.planted;
    it.alpha = 0;
    this.placed = it;
    await scope.wait(500);
    await scope.run(
      420,
      (k) => {
        it.alpha = Math.min(1, k * 2);
        it.lift = (1 - k) * 200;
      },
      ease.outBack,
    );
    it.lift = 0;
    sfx('stamp');
    this.stage?.thump(3);
    if (at.planted) await it.pop(scope, 0.24);
    else await it.react(scope, 'cheer');
  }

  /** The player's key flies to the lock and turns in it, and the castle gate swings open. */
  private async unlockTheGate(scope: Scope): Promise<void> {
    const it = new Living(this.asked, this.frames);
    it.alive = true;
    it.held = true;
    // it turns about its middle, so it is placed by its middle
    it.turn = 0;
    const put = (x: number, y: number, size: number): void => {
      it.size = size;
      it.x = x;
      it.y = y + size / 2;
    };
    put(500, 470, 240);
    it.alpha = 0;
    this.placed = it;
    await scope.wait(300);
    sfx('pop');
    await scope.run(300, (k) => {
      it.alpha = k;
      put(500, 470, 180 + 60 * k);
    });
    // the open gate is drawn over the painted one: the paint comes first
    await scope.wait(1000);
    await scope.run(
      750,
      (k) => put(500 + (LOCK.x - 500) * k, 470 + (LOCK.y - 470) * k, 240 - 160 * k),
      ease.inOutCubic,
    );
    sfx('key');
    this.closingLine();
    await scope.wait(140);
    await scope.run(420, (k) => (it.turn = (Math.PI / 2) * k), ease.inOutCubic);
    sfx('stamp');
    this.stage?.thump(3);
    this.gate = new OpenGate();
    const gate = this.gate;
    // the lock lets go of it: it hops down beside the gate while the doors swing
    void scope.run(700, (k) => (gate.open = k), ease.outBack);
    await scope.run(560, (k) => {
      put(LOCK.x - 172 * k, LOCK.y + 84 * k - 130 * k * (1 - k), 80 + 50 * k);
      it.turn = (Math.PI / 2) * (1 - k);
    });
    await it.pop(scope);
  }

  /** The lock opens, and the boats sail out of it. What the player drew stands in the first one. */
  private async openTheLock(scope: Scope): Promise<void> {
    const voyage = new Voyage(this.boat, this.asked, this.frames);
    // the open gates are drawn over the painted ones: the paint comes first
    await scope.wait(1300);
    this.voyage = voyage;
    await voyage.sail(scope, { open: () => sfx('key'), boat: (n) => sfx('row', n - 1) });
    sfx('win');
    this.bits.splash(500, 800, CHAPTER_COLOUR[2] ?? C.blue, 14);
    await voyage.cheer(scope);
  }

  /** The cheese goes up the mountain, and then the hero and the helper, in what the player drew to hang on the cable. */
  private async rideToTheTop(scope: Scope): Promise<void> {
    const riders = this.hero ? [this.hero, this.helper] : [this.helper];
    // the cable is drawn over the page: the paint comes first
    await scope.wait(700);
    const ride = new CableRide(this.boat, riders, this.frames);
    this.ride = ride;
    await ride.go(scope, {
      cabin: (n) => sfx('row', n - 1),
      board: () => sfx('pop'),
      // once the cabin is off the ground there is room for a crowd to wave it off: helpers, for all the cheese is up
      leave: () => void this.stamp.celebrate(scope, 'crowd', this.helper.drawing),
    });
    sfx('win');
    this.closingLine();
    const top = ride.own.body;
    this.bits.splash(top.x, top.y - top.height, CHAPTER_COLOUR[3] ?? C.yellow, 14);
    await Promise.all(riders.map((r) => r.react(scope, 'cheer')));
  }

  /** The hero comes to the middle of the page, and the crown the player drew comes down on their head. */
  private async crownTheHero(scope: Scope): Promise<void> {
    // a game that has no hero yet crowns the helper
    const who = this.hero ?? this.helper;
    const from = who.size;
    await Promise.all([
      who.travel(scope, 500, 660, 1.5),
      scope.run(900, (k) => (who.size = from + (300 - from) * k), ease.inOutCubic),
    ]);
    who.facing = 1;
    const crown = crowned(who, this.asked, this.frames);
    this.crown = crown;
    crown.alpha = 0;
    sfx('hint');
    // its height is counted in the hero's own units
    const drop = 300 / who.fit;
    await scope.run(
      800,
      (k) => {
        crown.alpha = Math.min(1, k * 3);
        crown.lift = (1 - k) * drop;
      },
      ease.inQuad,
    );
    crown.lift = 0;
    sfx('win');
    this.stage?.thump(3);
    this.bits.splash(who.x, who.y - who.height, CHAPTER_COLOUR[5] ?? C.yellow, 14);
    await who.react(scope, 'cheer');
  }

  // ---------- the two verbs ----------

  /** True when the sum in hand has a picture on the page that can act a number out. */
  private get pictured(): boolean {
    if (this.mech === 'share') return !this.share.empty;
    if (this.mech === 'split') return !this.split.empty;
    if (this.mech === 'ladder') return !this.ladder.empty;
    if (this.mech === 'cut') return !this.cut.empty;
    if (this.mech === 'model') return !this.model.empty;
    return !this.stamp.empty;
  }

  private actRight(scope: Scope): Promise<void> {
    return this.mech === 'share'
      ? this.share.playRight(scope, this.shareHooks)
      : this.stamp.playRight(scope, this.hooks);
  }

  private actLeave(scope: Scope, happy: boolean): Promise<void> {
    if (this.mech === 'share') return this.share.leave(scope, happy);
    if (this.mech === 'split') return this.split.leave(scope);
    if (this.mech === 'ladder') return this.ladder.leave(scope);
    // the finished picture is looked at for a moment before the sheet goes
    if (this.mech === 'model') return scope.wait(700).then(() => this.model.leave(scope));
    return happy ? this.stamp.runOff(scope) : this.stamp.walkOff(scope);
  }

  // ---------- bring to life ----------

  /** The still picture walks to the middle of the page, draws itself again and opens its eyes. */
  private async wakes(w: Living, scope: Scope): Promise<void> {
    // that it is alive was kept with the last answer (src/app/flow.ts): this is only the show
    const s0 = w.size;
    const y0 = w.y;
    await scope.run(
      700,
      (k) => {
        w.size = s0 + (430 - s0) * k;
        w.y = y0 + (800 - y0) * k;
      },
      ease.inOutQuad,
    );
    sfx('wake');
    await w.drawItself(scope);
    w.alive = true;
    sfx('pop');
    await w.react(scope, 'cheer');
  }

  // ---------- the Ink Tower ----------

  /** One floor up. Stip has a word for the round numbers, and for the moment the old record is passed. */
  private async climbed(scope: Scope): Promise<void> {
    const height = tower.peek()?.height ?? 0;
    sfx('row', Math.min(8, height % 9));
    await this.towerClimb?.climb(scope, height);
    // behind "Up we go!", not through it
    inTurn(() => {
      if (this.towerBest > 0 && height === this.towerBest + 1) say('tower.record', { n: height });
      else if (height in TOWER_LINES) say(TOWER_LINES[height] as Key);
    });
  }

  /** The drops are used up: the hero floats down under a parachute, and the height reached is told. */
  private async fell(height: number, scope: Scope): Promise<void> {
    this.card.value = null;
    this.hint.value = null;
    this.stamp.clear();
    this.share.clear();
    this.split.clear();
    this.ladder.clear();
    this.cut.clear();
    this.strip = null;
    this.mech = 'stamp';
    this.mood.value = 'oops';
    sfx('flap');
    const text = say('tower.fall');
    await Promise.all([this.towerClimb?.fall(scope), this.line(text)]);
    const record = height > this.towerBest;
    this.mood.value = record ? 'wow' : 'happy';
    sfx(record ? 'win' : 'pop');
    say(height === 0 ? 'tower.ended.zero' : record ? 'tower.ended.record' : 'tower.ended', {
      n: height,
      best: Math.max(this.towerBest, height),
    });
    void this.helper.react(scope, 'cheer');
    if (record) this.bits.confetti(CONFETTI);
    this.done.value = { cutShort: false };
  }

  // ---------- the Monster Workshop ----------

  /** The monster's cake is all shared out: it hops down to the middle of the page and cheers. */
  private async tamed(f: Living, scope: Scope): Promise<void> {
    this.foeFed = 0;
    const s0 = f.size;
    await f.jump(scope, 500, 780, 260, 620);
    await scope.run(
      360,
      (k) => {
        f.size = s0 + (240 - s0) * k;
      },
      ease.outBack,
    );
    sfx('pop');
    await f.react(scope, 'cheer');
  }

  // ---------- Snurk ----------

  private async snoring(): Promise<void> {
    const scope = this.scope;
    while (scope && this.scope === scope && this.boss?.mood === 'asleep') {
      await scope.run(2400, (k) => (this.snore.k = k));
      this.snore.k = 0;
      await scope.wait(500);
    }
  }

  /** An army tickles Snurk: he giggles in his sleep and snores the number back. */
  private async tickle(product: number, scope: Scope): Promise<void> {
    const b = this.boss;
    if (!b) return;
    const before = b.mood;
    b.mood = 'giggle';
    if (this.bossLook?.snores) this.snore.text = `z z … ${product} …`;
    else if (this.page.chapter === 2) {
      // every share drains a bucket of the bath he sits in
      b.ry = Math.max(40, b.ry - 3);
      b.y += 2;
      this.bits.splash(b.x + (this.rights % 2 ? 150 : -150), b.y + 60, C.blue, 12, 1.3);
    }
    await scope.run(520, (k) => (b.sy = 1 + Math.sin(k * Math.PI * 3) * 0.08));
    b.sy = 1;
    b.mood = before;
  }

  /** The top wheel of the Kaasbaas's tower rolls down to the market, and he sinks a little. */
  private async rollWheel(scope: Scope): Promise<void> {
    const b = this.boss;
    const tower = this.tower;
    if (!b || !tower || this.wheels <= 0) return;
    const from = tower.next(this.wheels);
    this.wheels--;
    const dir = from.x === b.x ? (this.wheels % 2 ? 1 : -1) : Math.sign(from.x - b.x);
    const wheel = { x: from.x, y: from.y, rot: 0 };
    this.rolling = wheel;
    sfx('tumble');
    const by = b.y;
    const to = tower.top(this.wheels) - b.ry * 0.82;
    await scope.run(
      640,
      (k) => {
        wheel.x = from.x + dir * k * 640;
        wheel.y = from.y + (TOWER_BASE + 50 - from.y) * Math.min(1, k * 1.8) ** 2;
        wheel.rot = dir * k * 10;
        b.y = by + (to - by) * Math.min(1, k * 3);
      },
      ease.inQuad,
    );
    this.rolling = null;
  }

  /** Four stairs and three locks under the castle wall: the done ones in colour. */
  private drawClimb(ctx: CanvasRenderingContext2D): void {
    const slot = 50;
    const x0 = 500 - ((CLIMB - 1) * slot) / 2;
    const base = 282;
    ctx.save();
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let i = 0; i < CLIMB; i++) {
      const done = i < this.climb;
      const pop = i === this.climb - 1 ? 1 + this.climbPop * 0.35 : 1;
      ctx.save();
      ctx.translate(x0 + i * slot, base);
      ctx.scale(pop, pop);
      ctx.strokeStyle = done ? C.ink : C.pencil;
      if (i < STAIRS) {
        const h = 12 + i * 8;
        ctx.fillStyle = done ? C.yellow : C.white;
        ctx.fillRect(-19, -h, 38, h);
        ctx.strokeRect(-19, -h, 38, h);
      } else {
        // a padlock: shut and grey, or open and green
        ctx.beginPath();
        if (done) ctx.arc(9, -24, 9, Math.PI, Math.PI * 2.1);
        else ctx.arc(0, -22, 9, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = done ? C.green : C.greyWash;
        ctx.fillRect(-14, -22, 28, 22);
        ctx.strokeRect(-14, -22, 28, 22);
        ctx.fillStyle = done ? C.ink : C.pencil;
        ctx.beginPath();
        ctx.arc(0, -11, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** He says it himself, in a bubble under him. Of the twins, one after the other. */
  private async bossSays(scope: Scope, first: Blot): Promise<void> {
    for (const [i, key] of (this.bossLook?.wakes ?? []).entries()) {
      const b = i > 0 && this.twin ? this.twin : first;
      b.mood = 'giggle';
      const text = sayFrom(key, { x: b.x, y: b.y + b.ry });
      await scope.run(900, (k) => (b.sy = 1 + Math.sin(k * Math.PI * 5) * 0.12 * (1 - k)));
      if (!(b instanceof Eraser)) b.mood = 'awake';
      await this.line(text);
    }
    // his bubble goes before he does
    clearCaption();
  }

  private async bossWakes(scope: Scope): Promise<void> {
    const b = this.boss;
    if (!b) return;
    b.mood = 'giggle';
    sfx('wake');
    if (this.page.chapter === 5) {
      // cut down to size: small, tame, and relieved
      b.belly = '';
      b.rx = 86;
      b.ry = 52;
      b.y = 156;
      b.alpha = 1;
      if (b instanceof Eraser) b.tamed = true;
      await this.bossSays(scope, b);
      return;
    }
    await this.bossSays(scope, b);
    if (this.twin) {
      // they leave together, the hat between them
      const t = this.twin;
      const bx = b.x;
      const tx = t.x;
      this.hat = 0.5;
      await scope.run(
        900,
        (k) => {
          b.x = bx + k * 800;
          t.x = tx + k * 800;
        },
        ease.inQuad,
      );
      b.alpha = 0;
      t.alpha = 0;
      return;
    }
    const x0 = b.x;
    await scope.run(
      900,
      (k) => {
        b.x = x0 + k * 900;
        b.rot = k * 1.2;
      },
      ease.inQuad,
    );
    b.alpha = 0;
  }

  // ---------- frame by frame ----------

  update(dt: number): void {
    this.stamp.update(dt);
    this.share.update(dt);
    this.split.update(dt);
    this.cut.update(dt);
    this.model.update(dt);
    this.hero?.update(dt);
    this.helper.update(dt);
    this.placed?.update(dt);
    this.voyage?.update(dt);
    this.ride?.update(dt);
    this.sleeper?.update(dt);
    this.towerClimb?.update(dt);
    this.foe?.update(dt);
    this.boss?.update(dt);
    this.twin?.update(dt);
    this.bits.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.layers?.draw(ctx);
    this.gate?.draw(ctx);
    this.voyage?.draw(ctx, stage.pagePixelScale);
    this.ride?.draw(ctx, stage.pagePixelScale);
    this.placed?.draw(ctx, stage.pagePixelScale);
    this.towerClimb?.draw(ctx, stage.pagePixelScale);
    const b = this.boss;
    // the way up to him is drawn while he is up there; when he comes down to be cut, the board is his alone
    if (this.page.id === 'c5boss' && (b?.alpha ?? 1) > 0) this.drawClimb(ctx);
    if (b) {
      if (b.alpha > 0) this.tower?.draw(ctx, this.wheels);
      b.draw(ctx);
      const t = this.twin;
      if (t && t.alpha > 0) {
        t.draw(ctx);
        // their one hat, on whoever has it now
        const hx = b.x + (t.x - b.x) * this.hat;
        const hy = b.y - b.ry - 8 - Math.sin(this.hat * Math.PI) * 60;
        ctx.save();
        ctx.fillStyle = C.ink;
        ctx.fillRect(hx - 34, hy - 6, 68, 9);
        ctx.fillRect(hx - 22, hy - 46, 44, 42);
        ctx.fillStyle = C.yellow;
        ctx.fillRect(hx - 22, hy - 18, 44, 8);
        ctx.restore();
      }
      if (b.mood !== 'awake' && b.alpha > 0 && this.snore.k > 0) {
        const k = this.snore.k;
        drawText(ctx, this.snore.text, this.snore.x + k * 30, this.snore.y - k * 46, {
          size: 30 + k * 10,
          weight: 700,
          font: FONT_NUM,
          color: C.ink,
          alpha: Math.sin(k * Math.PI) * 0.85,
        });
      }
    }
    this.sleeper?.draw(ctx, stage.pagePixelScale);
    this.foe?.draw(ctx, stage.pagePixelScale);
    if (this.rolling) {
      const w = this.rolling;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rot);
      ctx.fillStyle = C.yellow;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.orange;
      for (const [hx, hy, r] of [
        [-9, -6, 5],
        [8, 4, 6],
        [-3, 12, 3.5],
      ] as const) {
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    this.stamp.draw(ctx, stage.pagePixelScale);
    this.share.draw(ctx, stage.pagePixelScale);
    this.split.draw(ctx, stage.pagePixelScale);
    this.ladder.draw(ctx);
    this.cut.draw(ctx, stage.pagePixelScale);
    this.model.draw(ctx);
    if (this.strip && this.mech === 'stamp') drawStrip(ctx, this.strip, AREA.x + AREA.w - 18, AREA.y + 20);
    // on the cable car they are drawn in their cabin
    if (!this.ride) {
      this.helper.draw(ctx, stage.pagePixelScale);
      this.hero?.draw(ctx, stage.pagePixelScale);
    }
    this.bits.draw(ctx);
  }
}
