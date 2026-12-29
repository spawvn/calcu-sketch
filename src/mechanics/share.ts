/**
 * Cut & Share for small numbers (docs/PLAN.md §3.3): a division fact is a pile that needs no cut, a
 * bucket of fish or, where it comes in tens and hundreds, a wheel of cheese. Sharing out: it goes to y
 * boats in equal loads, how much in each? Measuring: every boat takes y, how many boats? The picture never
 * shows a count before the answer; afterwards the game acts out exactly the number that was typed.
 *
 * In the places after the Canals the pile is something else (src/scenes/art/goods.ts), and where there is no water
 * the player's boat gives way to a vase, a box or a basket; in the mountains it is what the player drew to hang on the
 * cable. They are all called boats here.
 *
 * The pile is called the monster here and in the maths core, from the time it was one.
 */
import type { ActOut } from '../core/errors';
import type { Rect } from '../core/layout';
import { standIn } from '../draw/doodles';
import { type FrameCache, Living } from '../draw/living';
import type { Box, Drawing, Mark } from '../draw/model';
import { isCalm } from '../engine/calm';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';
import { drawGood, FISH_ONE_BY_ONE, Food, foodColour, isGoods } from '../scenes/art/food';
import { type Goods, RISE } from '../scenes/art/goods';
import { drawCard, drawStack, drawStrip } from './props';

export interface ShareSetup {
  /** The number on the pile: 42 in 42 : 7. */
  whole: number;
  /** The divisor: how many boats (sharing out), or how much every boat takes (measuring). */
  by: number;
  meaning: 'sharing' | 'measuring';
  support: 'see' | 'half' | 'bare';
  /** The player may deal by hand: one fish to every boat, or one boat at a time. */
  hand?: boolean;
  /** The strip shown at Half-see: ▢ × 7 = 42. */
  strip?: string[] | null;
  /** The times sum of the same family, stamped just before: its picture stays beside the pile. */
  family?: { rows: number; perRow: number } | null;
  /** 10 or 100: the cheese is dealt in stacks that count for that many (120 : 4 is 12 stacks of ten). */
  unit?: number;
  /** What the boats lie on: water, the cable they hang from in the mountains, or a cloth. */
  look?: 'water' | 'cable' | 'cloth';
  /** What the pile is made of, when it does not come in tens. */
  goods?: Goods;
}

/** Called as things happen, for sound. */
export interface ShareHooks {
  lump?(n: number): void;
  boat?(n: number): void;
  tumble?(): void;
}

interface Boat {
  x: number;
  y: number;
  body: Living;
  /** Fish (or stacks of cheese) in it, shown one by one. */
  drops: number;
  /** The number on its load once the answer is acted out. */
  label: string | null;
  labelK: number;
}

interface Lump {
  x: number;
  y: number;
  r: number;
  /** Which fish it is, and how it is turned as it leaps. */
  n: number;
  rot: number;
}

/** Where fish sit in a drawing of a boat: as shares of its box, from its left and from its top. */
export interface Seat {
  /** The rim they look over. */
  rim: number;
  /** The middle of the hull, and how wide it is. */
  mid: number;
  wide: number;
}

/**
 * Finds the rim of the player's own boat. The hull is the widest part of the lower half, and its rim is where the
 * drawing gets narrow above it: under a mast, a sail or a chimney. A drawing that stays wide all the way up (a
 * tub, a circle, a house) gets its rim a little above the middle, and the fish are never lower than a fifth.
 */
export function seatIn(marks: readonly Mark[], box: Box): Seat {
  const N = 40;
  const lo = new Array<number>(N).fill(Number.POSITIVE_INFINITY);
  const hi = new Array<number>(N).fill(Number.NEGATIVE_INFINITY);
  const touch = (x: number, y: number, half: number): void => {
    const row = Math.min(N - 1, Math.max(0, Math.floor(((y - box.y) / box.h) * N)));
    lo[row] = Math.min(lo[row] as number, x - half);
    hi[row] = Math.max(hi[row] as number, x + half);
  };
  for (const m of marks) {
    if (m.k !== 's' || m.tool === 'eraser') continue;
    for (let i = 0; i + 2 < m.p.length; i += 3) {
      const x = m.p[i] as number;
      const y = m.p[i + 1] as number;
      // a long straight stroke has few points: every row it crosses counts
      const x0 = i > 0 ? (m.p[i - 3] as number) : x;
      const y0 = i > 0 ? (m.p[i - 2] as number) : y;
      const steps = Math.max(1, Math.ceil((Math.abs(y - y0) / box.h) * N * 2));
      for (let k = 1; k <= steps; k++)
        touch(x0 + ((x - x0) * k) / steps, y0 + ((y - y0) * k) / steps, m.w / 2);
    }
  }
  const width = (row: number): number => Math.max(0, (hi[row] as number) - (lo[row] as number));
  let hull = N - 1;
  for (let row = N - 1; row >= N / 2; row--) if (width(row) > width(hull)) hull = row;
  if (width(hull) === 0) return { rim: 0.5, mid: 0.5, wide: 1 };
  let rim = hull;
  while (rim > N * 0.42 && width(rim - 1) >= width(hull) * 0.7) rim--;
  return {
    rim: Math.min(0.8, rim / N),
    mid: ((lo[hull] as number) + width(hull) / 2 - box.x) / box.w,
    wide: width(hull) / box.w,
  };
}

/** Where the two lines from a cable are tied to a drawing: as shares of its box, from its left and from its top. */
export type Hooks = { x: number; y: number }[];

/**
 * Finds what the lines of a cable can be tied to in the player's own drawing: the highest ink a little left and a
 * little right of its middle. Where there is none (a stick, a ring that is open there), the middle of the drawing is.
 */
export function hooksIn(marks: readonly Mark[], box: Box): Hooks {
  return [0.24, 0.76].map((x) => {
    const at = box.x + box.w * x;
    let top = Number.POSITIVE_INFINITY;
    for (const m of marks) {
      if (m.k !== 's' || m.tool === 'eraser') continue;
      for (let i = 3; i + 2 < m.p.length; i += 3) {
        const [x0, y0, x1, y1] = [m.p[i - 3], m.p[i - 2], m.p[i], m.p[i + 1]] as [
          number,
          number,
          number,
          number,
        ];
        if (Math.min(x0, x1) > at || Math.max(x0, x1) < at) continue;
        top = Math.min(top, x0 === x1 ? Math.min(y0, y1) : y0 + ((y1 - y0) * (at - x0)) / (x1 - x0));
      }
    }
    return Number.isFinite(top) ? { x, y: (top - box.y) / box.h } : { x: 0.5, y: 0.5 };
  });
}

/** The lines a drawing hangs by, from one point of the cable, with the wheel that runs on it. */
export function drawHangers(
  ctx: CanvasRenderingContext2D,
  body: Living,
  hooks: Hooks,
  from: { x: number; y: number },
): void {
  ctx.save();
  ctx.globalAlpha *= body.alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(34, 29, 43, 0.7)';
  ctx.lineWidth = Math.max(2.5, body.size * 0.013);
  ctx.beginPath();
  for (const h of hooks) {
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(body.x + (h.x - 0.5) * body.width, body.y - body.height * (1 - h.y));
  }
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(from.x, from.y, Math.max(6, body.size * 0.03), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a boat with someone in it: what is above the rim, then who sits there, then the hull in front of them.
 * `rim` is the height of the rim on the page; `load` gets it on a whole pixel, so that no seam shows between the halves.
 */
export function inBoat(
  ctx: CanvasRenderingContext2D,
  boat: Living,
  rim: number,
  pagePx: number,
  load: (cut: number) => void,
): void {
  const m = ctx.getTransform();
  const cut = m.d ? (Math.round(m.d * rim + m.f) - m.f) / m.d : rim;
  const half = (top: number): void => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(boat.x - 1000, top, 2000, 1000);
    ctx.clip();
    boat.draw(ctx, pagePx);
    ctx.restore();
  };
  half(cut - 1000);
  load(cut);
  half(cut);
}

/** What the goods of a place go into where there is no water for a boat, and where its rim is. */
const HOLDER: Partial<Record<Goods, { id: string; seat: Seat }>> = {
  tulips: { id: 'vase', seat: { rim: 0.06, mid: 0.5, wide: 0.86 } },
  chocolates: { id: 'box', seat: { rim: 0.08, mid: 0.5, wide: 0.9 } },
  rolls: { id: 'basket', seat: { rim: 0.08, mid: 0.5, wide: 0.9 } },
};

/** The most boats that are ever drawn: a wildly large number of boats is cut off here. */
const MAX_BOATS = 12;

/** How much higher a cable of the mountains ends than it begins: one cable, or two with less room for each. */
const CLIMB = [120, 76] as const;

export class ShareView {
  setupNow: ShareSetup | null = null;
  /** True when nothing is set up: the page shows no pile. */
  empty = true;
  private monster = new Food('fish');
  /** How much of the pile is still there, 0 to 1. */
  private ink = 1;
  private boats: Boat[] = [];
  private lumps: Lump[] = [];
  private sample: Living | null = null;
  /** What is loaded: the player's boat, or the holder of the place. */
  private vessel: Drawing;
  private seat: Seat = { rim: 0.5, mid: 0.5, wide: 1 };
  private hooks: Hooks = [];
  /** Rounds dealt by hand (sharing out), or boats filled by hand (measuring). */
  private dealt = 0;
  private dealing = false;
  /** At See, a cheese of tens or hundreds shows its stacks beside it: how many are still there. */
  private hoard = 0;
  private size = 100;
  private t = 0;

  constructor(
    private frames: FrameCache,
    private drawing: Drawing,
    private area: Rect,
  ) {
    this.vessel = drawing;
  }

  setDrawing(d: Drawing): void {
    this.drawing = d;
  }

  get answer(): number {
    const s = this.setupNow;
    return s ? s.whole / s.by : 0;
  }

  /** How many rounds dealing by hand takes: one for every one in the answer, or for every stack in it. */
  private get rounds(): number {
    return Math.max(1, Math.round(this.answer / (this.setupNow?.unit ?? 1)));
  }

  /** How many stacks stand beside the cheese at See: 12 for 120 : 4. */
  private get hoardSize(): number {
    const s = this.setupNow;
    const unit = s?.unit ?? 1;
    return s && unit > 1 && s.support === 'see' ? Math.round(s.whole / unit) : 0;
  }

  /** How many more times the player can deal by hand. */
  get handLeft(): number {
    const s = this.setupNow;
    return s?.hand && s.support === 'see' ? Math.max(0, this.rounds - this.dealt) : 0;
  }

  // ---------- setting up ----------

  setup(s: ShareSetup): void {
    this.setupNow = s;
    this.empty = false;
    this.boats = [];
    this.lumps = [];
    this.dealt = 0;
    this.dealing = false;
    this.ink = 1;
    this.hoard = this.hoardSize;
    const a = this.area;
    const m = this.monster;
    // a cheese with its stacks beside it stands a little to the right
    m.kind = (s.unit ?? 1) > 1 ? 'cheese' : (s.goods ?? 'fish');
    const holder = isGoods(m.kind) ? HOLDER[m.kind] : undefined;
    this.vessel = holder ? standIn(holder.id, 'prop') : this.drawing;
    m.x = a.x + a.w / 2 + (this.hoard > 0 ? 50 : 0);
    m.y = a.y + 118;
    m.mood = 'awake';
    m.alpha = 1;
    m.sx = 1;
    m.sy = 1;
    m.rot = 0;
    m.belly = String(s.whole);
    this.shape();
    const probe = new Living(this.vessel, this.frames);
    if (holder) this.seat = holder.seat;
    else this.seat = probe.box ? seatIn(probe.marks, probe.box) : { rim: 0.5, mid: 0.5, wide: 1 };
    this.hooks = s.look === 'cable' && probe.box ? hooksIn(probe.marks, probe.box) : [];
    const count = s.meaning === 'sharing' ? s.by : Math.min(MAX_BOATS, Math.max(this.answer, 1));
    this.size = this.slots(count).size;
    if (s.meaning === 'sharing') {
      for (let i = 0; i < s.by; i++) this.addBoat(i, s.by);
      this.sample = null;
    } else {
      // one boat beside the pile shows what every boat takes
      const b = new Living(this.vessel, this.frames);
      b.alive = false;
      b.size = 88;
      b.x = a.x + a.w - 96;
      b.y = a.y + 226;
      this.sample = b;
    }
  }

  clear(): void {
    this.setupNow = null;
    this.empty = true;
    this.boats = [];
    this.lumps = [];
    this.sample = null;
  }

  /** The pile is as big as what is left of it. */
  private shape(): void {
    const k = Math.sqrt(Math.max(0, this.ink));
    this.monster.rx = 56 + 96 * k;
    this.monster.ry = 36 + 56 * k;
    this.monster.count = Math.ceil((this.setupNow?.whole ?? 0) * this.ink - 0.01);
  }

  /** Where `count` boats go: up to six in a row, two rows at most. */
  private slots(count: number): { size: number; at(i: number): { x: number; y: number } } {
    const a = this.area;
    const perRow = count <= 6 ? Math.max(count, 1) : Math.ceil(count / 2);
    const rows = count <= 6 ? 1 : 2;
    // a few boats on the water are drawn larger, so that the fish in them are too
    const hung = this.setupNow?.look === 'cable';
    const roomy = rows === 1 && !hung;
    const cell = Math.min(roomy ? 200 : 168, a.w / perRow);
    // two cables one above the other: a cabin of the upper one must end where the lower one runs
    const size = Math.min(roomy ? 152 : hung && rows === 2 ? 100 : 128, cell * (roomy ? 0.78 : 0.74));
    const left = a.x + (a.w - cell * perRow) / 2;
    const top = a.y + (rows === 1 ? 430 : hung ? 400 : 368);
    return {
      size,
      at: (i) => ({
        x: left + cell * ((i % perRow) + 0.5),
        y: top + Math.floor(i / perRow) * (hung ? 176 : 158),
      }),
    };
  }

  /** How far the cable has climbed at `x`, from the height it has in the middle of the page; 0 where there is none. */
  private climb(x: number, count: number): number {
    if (this.setupNow?.look !== 'cable') return 0;
    return ((x - this.area.x) / this.area.w - 0.5) * CLIMB[count <= 6 ? 0 : 1];
  }

  private addBoat(i: number, count: number): Boat {
    const p = this.slots(count).at(i);
    p.y -= this.climb(p.x, count);
    const body = new Living(this.vessel, this.frames);
    body.alive = false;
    body.size = this.size;
    body.x = p.x;
    body.y = p.y;
    const boat: Boat = { x: p.x, y: p.y, body, drops: 0, label: null, labelK: 0 };
    this.boats.push(boat);
    return boat;
  }

  // ---------- small movements ----------

  /** Where the fish sit in a boat, on the page: the height of the rim, the middle of the hull and room for one. */
  private rimOf(boat: Boat): { x: number; y: number; step: number } {
    const b = boat.body;
    const wide = Math.max(b.width * this.seat.wide * 0.96, this.size * 0.6);
    return {
      x: b.x + (this.seat.mid - 0.5) * b.width,
      y: b.y - b.height * (1 - this.seat.rim),
      step: wide / 5,
    };
  }

  /**
   * How many fish a boat with `n` on its label holds: exactly that many while they can be counted. More than
   * that is left to the number: a boat with a dozen fish and a 24 on it would say something false.
   */
  private aboard(n: number): number {
    return isGoods(this.monster.kind) && n <= FISH_ONE_BY_ONE ? Math.max(0, n) : 0;
  }

  /** A load leaves the pile and lands in a boat. */
  private async fly(scope: Scope, boat: Boat, r: number, ms = 300): Promise<void> {
    const m = this.monster;
    // it leaves from the edge of the pile that is nearest its boat: two loads side by side in the middle of
    // the pile would look like a pair of eyes, and nothing with a face is shared out
    const x0 = m.x + Math.max(-m.rx, Math.min(m.rx, (boat.x - m.x) * 0.5));
    const y0 = m.y + m.ry;
    const lump: Lump = { x: x0, y: y0, r, n: boat.drops, rot: 0 };
    this.lumps.push(lump);
    const fish = isGoods(m.kind);
    const x1 = fish ? this.rimOf(boat).x : boat.x;
    const y1 = fish ? this.rimOf(boat).y - r * 0.5 : boat.y - boat.body.height - r * 0.4;
    await scope.run(
      ms,
      (k) => {
        lump.x = x0 + (x1 - x0) * k;
        lump.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 70;
        // nose up as it leaps, nose down as it lands
        lump.rot = -0.6 + k * 1.1;
      },
      ease.inOutQuad,
    );
    this.lumps = this.lumps.filter((l) => l !== lump);
  }

  private async label(scope: Scope, boat: Boat, text: string): Promise<void> {
    boat.label = text;
    boat.labelK = 0;
    await scope.run(180, (k) => (boat.labelK = k), ease.outBack);
  }

  private async drain(scope: Scope, to: number, ms = 260): Promise<void> {
    const from = this.ink;
    await scope.run(ms, (k) => {
      this.ink = from + (to - from) * k;
      this.shape();
    });
  }

  private async sailIn(scope: Scope, i: number, count: number, ms = 320): Promise<Boat> {
    const boat = this.addBoat(i, count);
    const x1 = boat.x;
    boat.body.x = this.area.x - 140;
    await scope.run(
      ms,
      (k) => (boat.body.x = this.area.x - 140 + (x1 - (this.area.x - 140)) * k),
      ease.outCubic,
    );
    return boat;
  }

  private async wobble(scope: Scope, ms = 520): Promise<void> {
    const m = this.monster;
    await scope.run(ms, (k) => (m.rot = Math.sin(k * Math.PI * 4) * 0.09 * (1 - k)));
    m.rot = 0;
  }

  /** Everything goes back to how it was before the number was typed: the same sum is asked again. */
  async again(scope: Scope): Promise<void> {
    const s = this.setupNow;
    if (!s) return;
    for (const b of this.boats) {
      b.label = null;
      b.drops = 0;
    }
    if (s.meaning === 'measuring') this.boats = [];
    this.dealt = 0;
    this.hoard = this.hoardSize;
    this.monster.mood = 'awake';
    this.monster.belly = String(s.whole);
    await this.drain(scope, 1, 360);
  }

  // ---------- dealing by hand (See) ----------

  /**
   * A tap while the sum waits. Sharing out: one fish goes to every boat and the heap shrinks.
   * Measuring: one boat sails in and takes its load. No number is shown: the player counts.
   */
  hand(scope: Scope, x: number, y: number, hooks: ShareHooks = {}): boolean {
    const s = this.setupNow;
    const a = this.area;
    if (!s || this.dealing || this.handLeft <= 0) return false;
    if (x < a.x || x > a.x + a.w || y < a.y || y > a.y + a.h) return false;
    this.dealing = true;
    this.monster.belly = '';
    const n = this.dealt + 1;
    const left = 1 - n / this.rounds;
    void (async () => {
      if (s.meaning === 'sharing') {
        hooks.lump?.(n);
        await Promise.all(
          this.boats.map((b, i) =>
            scope.wait(i * 35).then(async () => {
              await this.fly(scope, b, 9, 220);
              b.drops = n;
              this.hoard = Math.max(0, this.hoard - 1);
            }),
          ),
        );
      } else {
        hooks.boat?.(n);
        const boat = await this.sailIn(scope, n - 1, Math.min(MAX_BOATS, this.rounds), 260);
        await this.fly(scope, boat, 16, 220);
        boat.drops = s.by;
      }
      await this.drain(scope, left, 160);
      this.dealt = n;
      this.dealing = false;
    })();
    return true;
  }

  // ---------- acting out the typed number ----------

  /** The right number: the pile is shared out to the last one, and nothing is left of it. */
  async playRight(scope: Scope, hooks: ShareHooks = {}): Promise<void> {
    const s = this.setupNow;
    if (!s) return;
    const answer = this.answer;
    while (this.dealing) await scope.wait(30);
    this.monster.belly = '';
    this.monster.mood = 'giggle';
    this.hoard = 0;
    if (s.meaning === 'sharing') {
      for (const b of this.boats) b.drops = 0;
      const each = 1 / this.boats.length;
      await Promise.all(
        this.boats.map((b, i) =>
          scope.wait(i * 110).then(async () => {
            hooks.lump?.(i + 1);
            await this.fly(scope, b, 26);
            this.ink = Math.max(0, this.ink - each);
            this.shape();
            b.drops = this.aboard(answer);
            await this.label(scope, b, String(answer));
          }),
        ),
      );
    } else {
      this.boats = [];
      const shown = Math.min(MAX_BOATS, answer);
      for (let i = 0; i < shown; i++) {
        hooks.boat?.(i + 1);
        const boat = await this.sailIn(scope, i, shown, 200);
        await this.fly(scope, boat, 24, 200);
        boat.drops = this.aboard(s.by);
        await Promise.all([
          this.label(scope, boat, String(s.by)),
          this.drain(scope, 1 - (i + 1) / shown, 120),
        ]);
      }
    }
    await scope.run(220, (k) => (this.monster.alpha = 1 - k));
    this.ink = 0;
    await scope.wait(260);
  }

  /** A wrong number, acted out: some is left over, or it runs out before every boat has its share. */
  async playWrong(scope: Scope, actOut: ActOut, typed: number, hooks: ShareHooks = {}): Promise<void> {
    const s = this.setupNow;
    if (!s) return;
    while (this.dealing) await scope.wait(30);
    for (const b of this.boats) b.drops = 0;
    this.monster.belly = '';
    this.hoard = 0;
    const tooBig = actOut === 'shareTooBig' || actOut === 'tooMany' || actOut === 'wild';
    if (s.meaning === 'sharing') {
      // every boat is to get `typed`: how many boats can the pile fill?
      const full = typed > 0 ? Math.min(this.boats.length, Math.floor(s.whole / typed)) : 0;
      if (full === 0) {
        hooks.tumble?.();
        await this.wobble(scope, 700);
      } else {
        const used = (typed * full) / s.whole;
        for (let i = 0; i < full; i++) {
          const b = this.boats[i] as Boat;
          hooks.lump?.(i + 1);
          await this.fly(scope, b, tooBig ? 30 : 20, 200);
          b.drops = this.aboard(typed);
          await Promise.all([
            this.label(scope, b, String(typed)),
            this.drain(scope, Math.max(0, 1 - (used * (i + 1)) / full), 110),
          ]);
        }
        if (tooBig) {
          // it has run out: the boats that got nothing are not pleased
          hooks.tumble?.();
          await Promise.all(this.boats.slice(full).map((b) => b.body.react(scope, 'oops')));
        } else {
          // there is still some on the pile
          this.monster.mood = 'giggle';
          await this.wobble(scope, 800);
        }
      }
    } else {
      // `typed` boats sail in, and every boat takes `by`
      this.boats = [];
      const fit = this.answer;
      const shown = Math.min(MAX_BOATS, Math.max(typed, 0));
      if (shown === 0) {
        hooks.tumble?.();
        await this.wobble(scope, 700);
      }
      for (let i = 0; i < shown; i++) {
        hooks.boat?.(i + 1);
        const boat = await this.sailIn(scope, i, Math.max(shown, 1), 180);
        if (i < fit) {
          await this.fly(scope, boat, 24, 180);
          boat.drops = this.aboard(s.by);
          await Promise.all([
            this.label(scope, boat, String(s.by)),
            this.drain(scope, 1 - (i + 1) / fit, 100),
          ]);
        }
      }
      if (shown > fit) {
        hooks.tumble?.();
        await Promise.all(this.boats.slice(fit).map((b) => b.body.react(scope, 'oops')));
      } else if (shown > 0) {
        this.monster.mood = 'giggle';
        await this.wobble(scope, 800);
      }
    }
    await scope.wait(400);
  }

  /** The boats sail away with their loads (after a right answer), or just drift off. */
  async leave(scope: Scope, happy: boolean): Promise<void> {
    const away = this.area.x + this.area.w + 240;
    const boats = this.boats;
    // a boat sails; a vase or a basket hops; a cabin goes up along its cable
    const hops = happy && this.vessel !== this.drawing;
    await Promise.all(
      boats.map((b, i) => {
        const x0 = b.body.x;
        const y0 = b.y + this.climb(x0, boats.length);
        return scope.wait(happy ? i * 50 : 0).then(() =>
          scope.run(
            happy ? 620 : 420,
            (k) => {
              b.body.x = x0 + (away - x0) * k;
              b.x = b.body.x;
              b.y = y0 - this.climb(b.x, boats.length);
              b.body.y = b.y;
              if (hops && !isCalm()) b.body.y = b.y - Math.abs(Math.sin(k * Math.PI * 4)) * 24;
              if (!happy) b.body.alpha = 1 - k;
            },
            ease.inQuad,
          ),
        );
      }),
    );
    this.clear();
  }

  // ---------- frame by frame ----------

  update(dt: number): void {
    if (this.empty) return;
    this.t += dt;
    this.monster.update(dt);
    for (const b of this.boats) b.body.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    const s = this.setupNow;
    if (!s || this.empty) return;
    const a = this.area;
    if (s.look === 'cable') this.cable(ctx);
    else if (s.look === 'cloth') this.cloth(ctx);
    else if (this.boats.length || s.meaning === 'measuring') this.water(ctx);
    this.stacks(ctx);
    // the strip of Half-see, taped beside the pile: ▢ × 7 = 42
    if (s.support === 'half' && s.strip?.length) drawStrip(ctx, s.strip, a.x + a.w - 18, a.y + 20);
    // the family's times sum, as it was stamped: x rows of y, and what they came to
    if (s.family) {
      const { rows, perRow } = s.family;
      const step = Math.min(20, 150 / Math.max(rows, perRow));
      const w = Math.max(170, perRow * step + 40);
      const h = rows * step + 76;
      ctx.save();
      ctx.translate(a.x + 18 + w / 2, a.y + 14 + h / 2);
      ctx.rotate(0.025);
      drawCard(ctx, w, h);
      ctx.fillStyle = C.coral;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < perRow; c++) {
          ctx.beginPath();
          ctx.arc((c - (perRow - 1) / 2) * step, -h / 2 + 22 + r * step, step * 0.33, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawText(ctx, `${rows} × ${perRow} = ${rows * perRow}`, 0, h / 2 - 26, {
        size: 28,
        weight: 700,
        font: FONT_NUM,
        color: C.ink,
      });
      ctx.restore();
    }
    if (this.sample) {
      this.sample.draw(ctx, pagePx);
      this.tag(ctx, this.sample.x, this.sample.y - this.sample.height - 26, String(s.by), 1);
    }
    if (this.ink > 0.001 && this.monster.alpha > 0) this.monster.draw(ctx);
    for (const b of this.boats) {
      const top = b.body.y - b.body.height;
      const unit = s.unit ?? 1;
      if (b.drops > 0 && isGoods(this.monster.kind)) this.drawAboard(ctx, b, pagePx);
      else b.body.draw(ctx, pagePx);
      if (b.drops > 0 && unit > 1 && s.meaning === 'sharing') {
        // stacks of ten or a hundred, side by side over the boat
        const each = Math.min(44, (this.size * 1.25) / b.drops);
        for (let i = 0; i < b.drops; i++)
          drawStack(ctx, b.body.x + (i - (b.drops - 1) / 2) * each, top - 6, each * 1.15, unit);
      }
      if (b.label) {
        // over the boat, and over the fish where they stand higher than a low boat does
        const { y, step } = this.rimOf(b);
        const kind = this.monster.kind;
        const heads =
          b.drops > 0 && isGoods(kind)
            ? y - step * (0.7 + RISE[kind] * 0.44 + 0.75 * Math.floor((b.drops - 1) / 5))
            : top;
        this.tag(ctx, b.body.x, Math.min(top, heads) - 30, b.label, b.labelK);
      }
    }
    ctx.save();
    ctx.fillStyle = '#ffd75e';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    for (const l of this.lumps) {
      if (isGoods(this.monster.kind)) {
        drawGood(ctx, this.monster.kind, l.x, l.y, l.r * 0.72, l.n, 1, l.rot);
        continue;
      }
      ctx.beginPath();
      ctx.ellipse(l.x, l.y, l.r, l.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * A boat with fish in it. The sail is behind them and the hull in front, so they sit in the boat and look over
   * its rim; whatever the player drew, most of every fish shows. Five in a row, noses the same way, to be counted.
   */
  private drawAboard(ctx: CanvasRenderingContext2D, b: Boat, pagePx: number): void {
    const kind = this.monster.kind;
    if (!isGoods(kind)) return;
    const { x, y, step } = this.rimOf(b);
    inBoat(ctx, b.body, y, pagePx, (cut) => {
      const r = step * 0.44;
      const perRow = 5;
      ctx.save();
      ctx.globalAlpha *= b.body.alpha;
      for (let row = Math.ceil(b.drops / perRow) - 1; row >= 0; row--) {
        const inRow = Math.min(perRow, b.drops - row * perRow);
        // from the right, so that no tail lies over a face
        for (let i = inRow - 1; i >= 0; i--) {
          const n = row * perRow + i;
          // fish bob on the water; a bread roll lies still
          const bob = isCalm() || kind !== 'fish' ? 0 : Math.sin(this.t / 260 + n * 1.9 + b.x) * r * 0.09;
          drawGood(
            ctx,
            kind,
            x + (i - (inRow - 1) / 2) * step + r * 0.2,
            cut - r * (RISE[kind] + row * 1.7) + bob,
            r,
            n,
            1,
            -0.1,
          );
        }
      }
      ctx.restore();
    });
  }

  /** The checked cloth that vases, boxes and baskets stand on. */
  private cloth(ctx: CanvasRenderingContext2D): void {
    const a = this.area;
    const top = a.y + 250;
    const w = a.w - 20;
    const h = a.h - 250;
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = '#fffaf0';
    roundRectPath(ctx, a.x + 10, top, w, h, 28);
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = foodColour(this.monster.kind, C.red);
    // No square is painted twice: Safari on the iPad does not darken the second of two stripes that cross.
    const side = 28;
    for (const both of [false, true]) {
      ctx.globalAlpha = both ? 0.24 : 0.13;
      for (let i = 0; i * side < w; i++) {
        for (let j = 0; j * side < h; j++) {
          const lines = Number(i % 2 === 0) + Number(j % 2 === 0);
          if (lines === (both ? 2 : 1)) ctx.fillRect(a.x + 10 + i * side, top + j * side, side, side);
        }
      }
    }
    ctx.restore();
  }

  /** The water the boats lie on. */
  private water(ctx: CanvasRenderingContext2D): void {
    const a = this.area;
    const top = a.y + 250;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#f4f8fb';
    roundRectPath(ctx, a.x + 10, top, a.w - 20, a.h - 250, 28);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let row = 0; row < 3; row++) {
      const y = top + 70 + row * 110;
      if (y > a.y + a.h - 20) break;
      ctx.beginPath();
      for (let x = a.x + 40; x < a.x + a.w - 60; x += 86) {
        const dx = Math.sin(this.t / 900 + row + x / 200) * 6;
        ctx.moveTo(x + dx + row * 30, y);
        ctx.quadraticCurveTo(x + dx + row * 30 + 14, y - 9, x + dx + row * 30 + 28, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** In the mountains the cabins hang from a cable: one cable for every row of them. */
  private cable(ctx: CanvasRenderingContext2D): void {
    const s = this.setupNow;
    if (!s) return;
    const a = this.area;
    const count = s.meaning === 'sharing' ? s.by : Math.min(MAX_BOATS, Math.max(this.rounds, 1));
    const slots = this.slots(count);
    const rows = count <= 6 ? 1 : 2;
    ctx.save();
    ctx.lineCap = 'round';
    for (let row = 0; row < rows; row++) {
      const y = slots.at(row * Math.ceil(count / rows)).y - this.size * 0.78 - 84;
      // two posts and the cable between them, going up to the right and sagging a little
      ctx.strokeStyle = '#8a5a34';
      ctx.lineWidth = 9;
      const [x0, x1] = [a.x + 14, a.x + a.w - 14];
      const [y0, y1] = [y - this.climb(x0, count), y - this.climb(x1, count)];
      for (const [px, py] of [
        [x0, y0],
        [x1, y1],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(px, py - 14);
        ctx.lineTo(px, py + 44);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(34, 29, 43, 0.75)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(a.x + a.w / 2, y + 16, x1, y1);
      ctx.stroke();
    }
    ctx.restore();
    // every cabin hangs from its cable by two lines
    for (const b of this.boats) {
      const k = (b.body.x - a.x) / a.w;
      const cy = b.y - this.size * 0.78 - 84 + 16 * 4 * k * (1 - k) * 0.5;
      drawHangers(ctx, b.body, this.hooks, { x: b.body.x, y: cy });
    }
  }

  /** The stacks of cheese at See, in rows of one for every boat: 120 : 4 is 12 stacks of ten, 4 in a row. */
  private stacks(ctx: CanvasRenderingContext2D): void {
    const s = this.setupNow;
    const total = this.hoardSize;
    if (!s || total === 0) return;
    const a = this.area;
    const unit = s.unit ?? 1;
    const w = 270;
    const h = 150;
    // rows of one stack for every boat, or of a few times that many when the rows would get too small
    let cols = Math.min(s.by, total);
    let cell = 0;
    for (let k = 1; k <= 6; k++) {
      const c = Math.min(s.by * k, total);
      const size = Math.min(46, w / c, h / Math.ceil(total / c));
      if (size > cell + 0.5) {
        cell = size;
        cols = c;
      }
    }
    const rows = Math.ceil(total / cols);
    const x0 = a.x + 20 + (w - cols * cell) / 2;
    const y0 = a.y + 34;
    for (let i = 0; i < this.hoard; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      drawStack(ctx, x0 + (c + 0.5) * cell, y0 + (r + 1) * cell, cell * 0.96, unit);
    }
    drawText(ctx, `${total} × ${unit}`, a.x + 20 + w / 2, y0 + rows * cell + 26, {
      size: 28,
      weight: 700,
      font: FONT_NUM,
      color: C.ink,
    });
  }

  /** A load with a number on it. */
  private tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, k: number): void {
    if (k <= 0) return;
    const r = (22 + text.length * 7) * k;
    ctx.save();
    ctx.fillStyle = foodColour(this.monster.kind, C.red);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.15, r, 0, 0, Math.PI * 2);
    ctx.fill();
    drawText(ctx, text, x, y + 1, { size: 32 * k, weight: 700, font: FONT_NUM, color: '#ffffff' });
    ctx.restore();
  }
}
