/**
 * A page of the adventure being played. The picture starts grey; every finished sum paints a dab of it back.
 * This scene is the director: it takes what the maths core says happened (src/core/events.ts) and acts it out
 * in order, one thing at a time, while the panel beside the page shows the sum, the numpad and Stip.
 */
import { signal } from '@preact/signals';
import { addMathsTime, askHint, beginPage, giveAnswer, markTool, session, view } from '../app/game';
import { saveDrawing } from '../app/services';
import { newPage as newTalkPage, readingMs, say, sayFresh, sayText } from '../app/talk';
import type { ErrorType } from '../core/errors';
import type { SessionEvent } from '../core/events';
import type { HintMove } from '../core/hints';
import { PAGE_H, PAGE_W, type Rect } from '../core/layout';
import type { PageDef } from '../core/pages';
import { createRng } from '../core/rng';
import type { StepView } from '../core/session';
import { FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { drawText, FONT_NUM } from '../engine/paper';
import { Particles } from '../engine/particles';
import { RevealLayers } from '../engine/reveal';
import { C } from '../engine/sketch';
import type { Scene, Stage } from '../engine/stage';
import { ease, type Scope } from '../engine/tween';
import { type Key, tableOf } from '../i18n';
import { type ShareHooks, ShareView } from '../mechanics/share';
import { type StampHooks, StampView } from '../mechanics/stamp';
import { sfx } from '../platform/audio';
import { Blot } from './art/blot';
import { CHAPTER_COLOUR, pageArt } from './art/polder';

const AREA: Rect = { x: 70, y: 286, w: 860, h: 560 };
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
  { color: string; snores: boolean; wakes: Key; done: Key; rx: number; ry: number }
> = {
  1: {
    color: C.violetDark,
    snores: true,
    wakes: 'boss.snurk.wakes',
    done: 'play.done.boss',
    rx: 250,
    ry: 78,
  },
  2: {
    color: C.blueDark,
    snores: false,
    wakes: 'boss.plons.wakes',
    done: 'boss.plons.done',
    rx: 170,
    ry: 74,
  },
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

/** The sum of a step as text, with the given number where the answer goes. */
export function sumText(tokens: readonly string[], answer: number | string): string {
  return tokens.includes('?')
    ? tokens.map((tk) => (tk === '?' ? String(answer) : tk)).join(' ')
    : `${tokens.join(' ')} = ${answer}`;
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
  /** What the ink of a small monster is shared out to: the player's boat. Defaults to the stamp. */
  boat?: Drawing;
}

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
  /** Cut & Share for small monsters. */
  share: ShareView;
  /** Which verb the sum in hand uses. */
  private mech: 'stamp' | 'share' = 'stamp';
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
  /** The drawing a mini page wakes up. */
  private sleeper: Living | null = null;
  private snore = { text: 'z z z', k: 0, x: 0, y: 0 };
  private spots: Spot[] = [];
  private bits = new Particles(17);
  private spotPlan: Spot[] = [];
  private shownAt = 0;
  private rights = 0;
  private prompts = 0;
  private skip: (() => void) | null = null;
  private hooks: StampHooks = {
    stamp: (n) => sfx('stamp', n),
    row: (count) => sfx('row', Math.round(count / Math.max(1, this.stamp.setupNow.perRow)) - 1),
    flap: () => sfx('flap'),
    tumble: () => sfx('tumble'),
  };

  constructor(page: PageDef, drawings: PlayDrawings) {
    this.page = page;
    if (drawings.wake) {
      const w = new Living(drawings.wake, this.frames);
      w.alive = drawings.wake.alive;
      w.size = 212;
      w.x = 500;
      w.y = 262;
      this.sleeper = w;
    }
    this.stamp = new StampView(this.frames, drawings.stamp, AREA);
    this.stamp.clear();
    this.share = new ShareView(this.frames, drawings.boat ?? drawings.stamp, AREA);
    this.hero = drawings.hero ? new Living(drawings.hero, this.frames) : null;
    this.helper = new Living(drawings.helper, this.frames);
    if (this.hero) {
      this.hero.size = 124;
      this.hero.x = 92;
      this.hero.y = 1004;
    }
    this.helper.size = 96;
    this.helper.x = 912;
    this.helper.y = 1006;
    this.helper.facing = -1;
    const bossLook = this.page.kind === 'boss' ? BOSSES[this.page.chapter] : undefined;
    if (bossLook) {
      const b = new Blot(11 * this.page.chapter);
      b.x = 500;
      b.y = 160;
      b.rx = bossLook.rx;
      b.ry = bossLook.ry;
      b.color = bossLook.color;
      b.mood = bossLook.snores ? 'asleep' : 'grumpy';
      this.bossLook = bossLook;
      this.boss = b;
      this.snore.x = b.x + b.rx * 0.7;
      this.snore.y = b.y - 10;
    }
  }

  // ---------- coming and going ----------

  enter(stage: Stage): void {
    const scope = stage.scope.child();
    this.scope = scope;
    this.frames.pagePx = stage.pagePixelScale;
    this.layers = new RevealLayers(stage, pageArt(this.page.theme).props, 3 + this.page.chapter);
    const open = session.peek();
    const resumed = !!open && open.page.id === this.page.id && !open.finished;
    const events = beginPage(this.page);
    const s = session.peek();
    const filled = s ? s.dabs.halves / 2 : 0;
    this.dabs.value = { planned: s?.dabs.planned ?? 0, filled };
    this.spotPlan = planSpots(this.dabs.peek().planned, this.page.id);
    for (let i = 0; i < Math.round(filled); i++)
      this.spots.push(this.spotPlan[i % this.spotPlan.length] as Spot);
    this.layers.restore(this.spots);
    newTalkPage();
    void this.start(events, resumed);
  }

  private async start(events: SessionEvent[], resumed: boolean): Promise<void> {
    if (this.boss) void this.snoring();
    if (!resumed) {
      const own = `page.${this.page.id}.intro`;
      const text = say(own in tableOf('en') ? (own as Key) : 'play.intro');
      await this.beat(readingMs(text));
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
    this.skip = null;
    this.layers = null;
    this.frames.clear();
  }

  relayout(stage: Stage): void {
    this.frames.pagePx = stage.pagePixelScale;
    this.frames.clear();
    this.layers?.rebuild(stage);
  }

  /** Time to take something in: it ends by itself, and a tap on the page ends it sooner. */
  private beat(ms: number): Promise<void> {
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
      void scope.wait(ms).then(end);
    });
  }

  private ready(): void {
    this.shownAt = performance.now();
    this.busy.value = false;
  }

  // ---------- the sum on the page ----------

  /** Puts the step in hand on the page: its picture, and for a new sum what Stip says about it. */
  private showSum(): void {
    const v = view.peek();
    this.card.value = v;
    this.typed.value = '';
    this.verdict.value = 'none';
    this.hint.value = null;
    // A times sum always has its ground, even when no picture is shown before the answer: the typed number
    // is acted out on it afterwards.
    if (v?.kind === 'fact' && v.x !== null && v.y !== null && v.problem.startsWith('d:')) {
      // a division fact is a small monster: x shared by y
      this.stamp.clear();
      this.mech = 'share';
      const meaning =
        v.picture === 'sharing' || v.picture === 'measuring' ? v.picture : this.page.pictures.div;
      this.share.setup({
        whole: v.x,
        by: v.y,
        meaning,
        support: v.support ?? 'bare',
        hand: v.tools.includes('hand'),
        strip: v.strip,
        family: familyOf(v.beside),
      });
      if (v.support !== 'bare') {
        this.prompts++;
        const byHand = v.support === 'see' && v.tools.includes('hand');
        say(
          byHand ? `prompt.${meaning}.see` : `prompt.${meaning}`,
          { x: v.x, y: v.y },
          'stip',
          this.prompts > 2 && v.support !== 'see',
        );
      }
      return;
    }
    this.share.clear();
    this.mech = 'stamp';
    if (v?.kind !== 'fact' || v.x === null || v.y === null || !v.problem.startsWith('m:')) {
      this.stamp.clear();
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
    if (this.typed.peek().length >= v.maxDigits) return;
    this.typed.value = this.typed.peek() + String(d);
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
    const typed = text === '' ? v.expected : Number(text);
    this.pulse.value = false;
    void this.play(giveAnswer(typed, PlayScene.answerMs ?? performance.now() - this.shownAt));
  }

  /** A tap on Stip: a hint, at any time. */
  askStip(): void {
    if (this.busy.peek() || !this.card.peek()) return;
    void this.play(askHint());
  }

  tap(x: number, y: number): void {
    if (this.skip) {
      this.skip();
      return;
    }
    const scope = this.scope;
    if (!scope || this.busy.peek()) return;
    const v = this.card.peek();
    if (v && this.mech === 'share' && this.share.hand(scope, x, y, this.shareHooks)) {
      markTool('hand');
      return;
    }
    if (v && this.stamp.handStamp(scope, x, y, this.hooks, v.firstStamp)) {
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

  private async play(events: SessionEvent[]): Promise<void> {
    if (!events.length) return;
    this.busy.value = true;
    const t0 = performance.now();
    for (const e of events) {
      if (!this.scope) return;
      await this.act(e, this.scope);
    }
    addMathsTime(performance.now() - t0);
    if (this.done.peek() || !this.scope) return;
    this.ready();
  }

  private async act(e: SessionEvent, scope: Scope): Promise<void> {
    switch (e.type) {
      case 'next':
        this.showSum();
        break;
      case 'right': {
        this.verdict.value = 'right';
        this.mood.value = 'wow';
        sfx('right');
        const pictured = this.pictured;
        if (pictured) await this.actRight(scope);
        if (this.boss) await this.tickle(e.typed, scope);
        this.rights++;
        if (this.rights % 3 === 1) sayFresh(YES);
        if (this.rights % 2 === 0) void this.helper.react(scope, 'cheer');
        else void (this.hero ?? this.helper).react(scope, 'cheer');
        if (pictured) await this.actLeave(scope, true);
        else await scope.wait(450);
        this.mood.value = 'happy';
        break;
      }
      case 'problemDone':
        await this.paint(e.dab, scope);
        break;
      case 'dabs':
        this.dabs.value = { planned: e.planned, filled: e.filled };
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
        const text = say(seen ?? WRONG[e.error] ?? 'play.wrong.other', {
          typed: e.typed,
          x: v?.x ?? 0,
          y: v?.y ?? 0,
        });
        await this.beat(readingMs(text));
        if (pictured && this.mech === 'share') await this.share.again(scope);
        else if (pictured) await this.stamp.walkOff(scope);
        this.refresh();
        this.mood.value = 'happy';
        break;
      }
      case 'hint': {
        sfx('hint');
        const last = e.steps.length - 1;
        const lines = e.steps.map((s, i) => sumText(s.tokens, i < last ? s.expected : '?'));
        this.hint.value = lines.length ? lines : null;
        say(lines.length ? 'play.hint.lead' : 'play.hint.none');
        const v = this.card.peek();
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
        this.typed.value = String(e.expected);
        void sayText(text);
        await this.beat(readingMs(text) + 500);
        this.refresh();
        break;
      }
      case 'sumReturns':
        say('play.sumReturns');
        this.hint.value = null;
        this.refresh();
        break;
      case 'shown': {
        this.refresh();
        const v = this.card.peek();
        const text = say('play.shown', { sum: sumText(v?.tokens ?? [], e.expected), answer: e.expected });
        if (this.pictured) await this.actRight(scope);
        else await this.beat(readingMs(text) * 0.5);
        break;
      }
      case 'completed':
        this.typed.value = String(e.written);
        this.verdict.value = 'right';
        if (this.pictured) await this.actLeave(scope, true);
        else await scope.wait(400);
        break;
      case 'easeOff': {
        const text = say('play.easeOff');
        await this.beat(readingMs(text));
        break;
      }
      case 'pageFinished':
        await this.payoff(e.cutShort, scope);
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
    this.mech = 'stamp';
    this.mood.value = 'wow';
    if (this.boss) await this.bossWakes(scope);
    if (this.sleeper) await this.wakes(this.sleeper, scope);
    sfx('win');
    const own = `page.${this.page.id}.done`;
    say(this.bossLook ? this.bossLook.done : own in tableOf('en') ? (own as Key) : 'play.done');
    void this.hero?.react(scope, 'cheer');
    void this.helper.react(scope, 'cheer');
    // on a mini page the woken drawing has the page to itself
    if (!this.sleeper) void this.stamp.celebrate(scope);
    this.bits.confetti(CONFETTI);
    await this.layers?.revealAll(scope, 1500);
    this.done.value = { cutShort };
  }

  // ---------- the two verbs ----------

  /** True when the sum in hand has a picture on the page that can act a number out. */
  private get pictured(): boolean {
    return this.mech === 'share' ? !this.share.empty : !this.stamp.empty;
  }

  private actRight(scope: Scope): Promise<void> {
    return this.mech === 'share'
      ? this.share.playRight(scope, this.shareHooks)
      : this.stamp.playRight(scope, this.hooks);
  }

  private actLeave(scope: Scope, happy: boolean): Promise<void> {
    if (this.mech === 'share') return this.share.leave(scope, happy);
    return happy ? this.stamp.runOff(scope) : this.stamp.walkOff(scope);
  }

  // ---------- bring to life ----------

  /** The still picture walks to the middle of the page, draws itself again and opens its eyes. */
  private async wakes(w: Living, scope: Scope): Promise<void> {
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
    if (!w.drawing.alive)
      saveDrawing({ ...w.drawing, alive: true, updated: Date.now(), rev: w.drawing.rev + 1 });
    sfx('pop');
    await w.react(scope, 'cheer');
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
    else {
      // every share drains a bucket of the bath he sits in
      b.ry = Math.max(40, b.ry - 3);
      b.y += 2;
      this.bits.splash(b.x + (this.rights % 2 ? 150 : -150), b.y + 60, C.blue, 12, 1.3);
    }
    await scope.run(520, (k) => (b.sy = 1 + Math.sin(k * Math.PI * 3) * 0.08));
    b.sy = 1;
    b.mood = before;
  }

  private async bossWakes(scope: Scope): Promise<void> {
    const b = this.boss;
    if (!b) return;
    b.mood = 'giggle';
    sfx('wake');
    const text = say(this.bossLook?.wakes ?? 'boss.snurk.wakes');
    await scope.run(900, (k) => (b.sy = 1 + Math.sin(k * Math.PI * 5) * 0.12 * (1 - k)));
    b.mood = 'awake';
    await this.beat(readingMs(text));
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
    this.hero?.update(dt);
    this.helper.update(dt);
    this.sleeper?.update(dt);
    this.boss?.update(dt);
    this.bits.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, stage: Stage): void {
    this.layers?.draw(ctx);
    const b = this.boss;
    if (b) {
      b.draw(ctx);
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
    this.stamp.draw(ctx, stage.pagePixelScale);
    this.share.draw(ctx, stage.pagePixelScale);
    this.helper.draw(ctx, stage.pagePixelScale);
    this.hero?.draw(ctx, stage.pagePixelScale);
    this.bits.draw(ctx);
  }
}
