/**
 * Stamp, the multiplication verb: x rows of y seats (or x groups of y), filled with the player's own helper.
 * Before the answer the picture shows structure and never a count; after it, the game acts out exactly the
 * number that was typed (docs/PLAN.md §3.3).
 */
import type { Rect } from '../core/layout';
import { type FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { isCalm } from '../engine/calm';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { Particles } from '../engine/particles';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';
import { drawStack } from './props';
import { SPOT_SIZE, type SpotPlace, spotPlaces } from './spots';

export type StampSupport = 'see' | 'half' | 'bare';
export type StampPicture = 'rows' | 'groups';

export interface StampSetup {
  /** x: how many rows, or how many groups. */
  rows: number;
  /** y: how many in each. */
  perRow: number;
  support: StampSupport;
  picture: StampPicture;
  /** The first row (or the first group) may be stamped by hand. */
  hand?: boolean;
  /** What a group looks like: a cow with its spots, or a plain pen. */
  look?: 'cow' | 'pen';
  /** 10 or 100: every seat holds a stack that counts for that many (4 × 30 is 4 rows of 3 stacks of ten). */
  unit?: number;
}

/** Called as things happen, for sound. */
export interface StampHooks {
  stamp?(n: number): void;
  row?(count: number): void;
  flap?(): void;
  tumble?(): void;
}

interface Seat {
  /** Where the feet go. */
  x: number;
  y: number;
  row: number;
  col: number;
  taken: boolean;
  /** A cow's spot lies flat and is turned this much; null where a creature stands on its feet. */
  turn: number | null;
}

interface Label {
  x: number;
  y: number;
  text: string;
  k: number;
}

interface Group {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A cow of the herd that comes back when the cows' page is painted. */
interface HerdCow {
  body: Group;
  spots: Living[];
  /** Height above the ground, for her hops. */
  lift: number;
  alpha: number;
  /** She looks the other way. */
  flip: boolean;
}

/** Where the herd stands: the middle of each cow's body, as a part of the picture's area. */
const HERD: readonly { x: number; y: number; flip: boolean }[] = [
  { x: 0.18, y: 0.62, flip: false },
  { x: 0.51, y: 0.42, flip: false },
  { x: 0.84, y: 0.66, flip: true },
];

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** The dust a stamp kicks up. */
const DUST = 'rgba(148, 136, 120, 0.5)';

export class StampView {
  private dust = new Particles(9);
  setupNow: StampSetup = { rows: 1, perRow: 1, support: 'see', picture: 'rows' };
  seats: Seat[] = [];
  stamps: Living[] = [];
  /** How many of the stamps stand outside the frame (the ones too many). */
  outside = 0;
  private labels: Label[] = [];
  private groups: Group[] = [];
  private cell = 80;
  private grid: Rect = { x: 0, y: 0, w: 0, h: 0 };
  /** 1 while the paper flap of Half-see lies over the page, 0 once it has lifted. */
  private flap = 0;
  /** Rows up to this one are drawn in a second tint (Stip's hint: "5 rows, and one more"). 0: no tints. */
  private tintRows = 0;
  /** True when there is nothing to show (a sum with no picture). */
  empty = true;
  /** 0 to 1: how visible the seats are (Bare shows none until something is acted out). */
  private seatsShown = 1;
  private pulse = 0;
  private time = 0;
  private tumblers: { x: number; y: number; vx: number; vy: number; rot: number; spin: number }[] = [];
  private tumbleSprite: Living | null = null;
  private herd: HerdCow[] = [];

  constructor(
    private frames: FrameCache,
    private drawing: Drawing,
    public area: Rect,
  ) {}

  /** Swaps the creature that is stamped (after it was redrawn). */
  setDrawing(d: Drawing): void {
    this.drawing = d;
    for (const s of [...this.stamps, ...this.herd.flatMap((cow) => cow.spots)]) {
      s.drawing = d;
      s.refresh();
    }
  }

  get total(): number {
    return this.setupNow.rows * this.setupNow.perRow;
  }

  /** True when the stacks stand on their seats before the answer (tens and hundreds at See). */
  private get ready(): boolean {
    return this.unit > 1 && this.setupNow.support === 'see';
  }

  /** What one seat counts for: 1, or 10 or 100 when the seats hold stacks. */
  get unit(): number {
    return this.setupNow.unit ?? 1;
  }

  /** Lays out a new sum. Everything from the one before is gone. */
  setup(s: StampSetup): void {
    this.setupNow = s;
    this.stamps = [];
    this.herd = [];
    this.labels = [];
    this.tumblers = [];
    this.outside = 0;
    this.pulse = 0;
    this.flap = s.support === 'half' ? 1 : 0;
    this.seatsShown = s.support === 'bare' ? 0 : 1;
    this.tintRows = 0;
    this.empty = false;
    this.layout();
    // stacks of ten or a hundred stand ready at See: the question is what they come to, not how many fit
    if (this.ready) {
      for (const seat of this.seats) {
        seat.taken = true;
        this.seatStamp(seat);
      }
    }
  }

  private layout(): void {
    const { rows, perRow, picture } = this.setupNow;
    const a = this.area;
    this.seats = [];
    this.groups = [];
    if (picture === 'groups') {
      const cols = rows <= 4 ? rows : Math.ceil(rows / 2);
      const lines = Math.ceil(rows / cols);
      const gw = Math.min(a.w / cols, 300);
      const gh = Math.min(a.h / lines, 300);
      const mc = perRow <= 3 ? perRow : Math.ceil(perRow / 2);
      const mr = Math.ceil(perRow / mc);
      const cell = Math.min((gw * 0.84) / mc, (gh * 0.6) / mr, 110);
      this.cell = cell;
      const spots = this.setupNow.look === 'cow' ? spotPlaces(rows, perRow) : null;
      const left = a.x + (a.w - gw * cols) / 2;
      const top = a.y + (a.h - gh * lines) / 2;
      for (let g = 0; g < rows; g++) {
        const gx = left + (g % cols) * gw;
        const gy = top + Math.floor(g / cols) * gh;
        const box = { x: gx + gw * 0.06, y: gy + gh * 0.05, w: gw * 0.88, h: gh * 0.74 };
        this.groups.push(box);
        const x0 = box.x + (box.w - mc * cell) / 2;
        const y0 = box.y + (box.h - mr * cell) / 2;
        for (let i = 0; i < perRow; i++) {
          // a cow's spots lie loosely, each in its own patch; creatures in a pen stand in line
          const loose = spots?.[g * perRow + i];
          this.seats.push({
            x: x0 + ((i % mc) + 0.5 + (loose?.dx ?? 0)) * cell,
            y: y0 + (Math.floor(i / mc) + 1 + (loose?.dy ?? 0)) * cell - cell * 0.1,
            row: g,
            col: i,
            taken: false,
            turn: loose?.turn ?? null,
          });
        }
      }
      this.grid = { x: left, y: top, w: gw * cols, h: gh * lines };
      return;
    }
    const cell = Math.min((a.w * 0.9) / (perRow + 1), a.h / rows, 124);
    this.cell = cell;
    const w = cell * perRow;
    const h = cell * rows;
    const left = a.x + (a.w - w - cell * 0.9) / 2;
    const top = a.y + (a.h - h) / 2;
    this.grid = { x: left, y: top, w, h };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < perRow; c++) {
        this.seats.push({
          x: left + (c + 0.5) * cell,
          y: top + (r + 1) * cell - cell * 0.1,
          row: r,
          col: c,
          taken: false,
          turn: null,
        });
      }
    }
  }

  private get size(): number {
    // a spot is a little smaller than a creature: it lies off the middle of its patch and must not touch the next
    return this.cell * (this.setupNow.look === 'cow' && this.groups.length > 0 ? SPOT_SIZE : 0.76);
  }

  private newStamp(x: number, y: number): Living {
    const s = new Living(this.drawing, this.frames);
    s.size = this.size;
    s.x = x;
    s.y = y;
    this.stamps.push(s);
    return s;
  }

  /** A stamp on its seat: standing there, or lying there the way that seat is turned. */
  private seatStamp(seat: Seat): Living {
    const s = this.newStamp(seat.x, seat.y);
    s.turn = seat.turn;
    return s;
  }

  /** Puts one creature on a seat with a thump. */
  private async press(scope: Scope, seat: Seat, ms = 150): Promise<void> {
    seat.taken = true;
    const s = this.seatStamp(seat);
    s.alpha = 0;
    await scope.run(
      ms,
      (k) => {
        s.alpha = Math.min(1, k * 2.5);
        s.sx = 1.5 - 0.5 * k;
        s.sy = 1.5 - 0.5 * k;
      },
      ease.outQuad,
    );
    s.sx = 1;
    s.sy = 1;
    // a stamp has weight: a little dust where the feet come down
    if (!isCalm()) this.dust.splash(seat.x, seat.y - 2, DUST, 3, 0.42);
    void s.pop(scope, 0.14);
  }

  private showCount(row: number, count: number, scope: Scope): void {
    const last = this.seats.filter((s) => s.row === row).pop();
    if (!last) return;
    const g = this.groups[row];
    const label: Label = g
      ? { x: g.x + g.w / 2, y: g.y + g.h + this.cell * 0.34, text: String(count * this.unit), k: 0 }
      : { x: last.x + this.cell * 0.95, y: last.y - this.cell * 0.36, text: String(count * this.unit), k: 0 };
    this.labels.push(label);
    void scope.run(260, (k) => (label.k = k), ease.outBack);
  }

  private async liftFlap(scope: Scope, hooks: StampHooks): Promise<void> {
    if (this.flap > 0) {
      hooks.flap?.();
      await scope.run(420, (k) => (this.flap = 1 - k), ease.inOutQuad);
      this.flap = 0;
    }
    if (this.seatsShown < 1) await scope.run(200, (k) => (this.seatsShown = Math.max(this.seatsShown, k)));
  }

  /** Nothing on the page: for a sum that has no picture. */
  clear(): void {
    this.setup({ rows: 0, perRow: 0, support: 'bare', picture: 'rows' });
    this.empty = true;
  }

  /** Stip's hint: the ground opens up and shows its rows in two tints, the first `rows` and the rest. */
  async showTints(scope: Scope, rows: number, hooks: StampHooks = {}): Promise<void> {
    if (this.empty) return;
    await this.liftFlap(scope, hooks);
    this.tintRows = clamp(rows, 0, this.setupNow.rows);
  }

  // ---------- the first stamp, by hand ----------

  /** The seats of the first row that are still empty. */
  get handLeft(): number {
    return this.seats.filter((s) => s.row === 0 && !s.taken).length;
  }

  /** A tap on the page while the first row is being stamped by hand. True when a seat was stamped. */
  handStamp(scope: Scope, x: number, y: number, hooks: StampHooks = {}, anywhere = false): boolean {
    if (!this.setupNow.hand || this.empty) return false;
    const free = this.seats.filter((s) => s.row === 0 && !s.taken);
    if (!free.length) return false;
    // a tap near a seat takes that seat; with `anywhere`, any other tap takes the next one, so nobody gets stuck
    let seat = free.find(
      (s) => Math.abs(x - s.x) < this.cell * 0.6 && Math.abs(y - (s.y - this.cell * 0.4)) < this.cell * 0.7,
    );
    if (!seat && anywhere) seat = free[0];
    if (!seat) return false;
    void this.press(scope, seat);
    hooks.stamp?.(this.stamps.length);
    return true;
  }

  // ---------- acting out the typed number ----------

  /** The product: every seat is filled, row by row, with a running count at the end of each row. */
  async playRight(scope: Scope, hooks: StampHooks = {}): Promise<void> {
    const { rows, perRow, support } = this.setupNow;
    if (support === 'bare' && this.stamps.length === 0) {
      // the army arrives already formed
      for (const seat of this.seats) {
        seat.taken = true;
        const s = this.seatStamp(seat);
        s.alpha = 0;
        const delay = seat.row * 90 + seat.col * 14;
        void scope.wait(delay).then(() =>
          scope.run(
            260,
            (k) => {
              s.alpha = Math.min(1, k * 2);
              s.lift = (1 - k) * this.cell * 1.4;
            },
            ease.outBack,
          ),
        );
      }
      hooks.stamp?.(this.total);
      await scope.wait(Math.min(1500, rows * 90 + perRow * 14 + 300));
      hooks.row?.(this.total);
      return;
    }
    await this.liftFlap(scope, hooks);
    const each = clamp(2600 / this.total, 45, 130);
    for (let r = 0; r < rows; r++) {
      const row = this.seats.filter((s) => s.row === r);
      for (const seat of row) {
        if (seat.taken) continue;
        void this.press(scope, seat);
        hooks.stamp?.(this.stamps.length);
        await scope.wait(each);
      }
      this.showCount(r, (r + 1) * perRow, scope);
      hooks.row?.((r + 1) * perRow);
      await scope.wait(rows > 6 ? 130 : 200);
    }
    await scope.wait(250);
  }

  /** Too few: that many are stamped, and the empty seats show. */
  async playTooFew(scope: Scope, typed: number, hooks: StampHooks = {}): Promise<void> {
    await this.liftFlap(scope, hooks);
    if (this.ready) {
      // the stacks stand there already: the ones the number does not reach turn pale
      const reach = clamp(Math.round(typed / this.unit), 0, this.total);
      const rest = this.stamps.slice(reach);
      hooks.stamp?.(reach);
      await scope.run(420, (k) => {
        for (const st of rest) st.alpha = 1 - 0.72 * k;
      });
      await scope.wait(700);
      return;
    }
    const n = clamp(Math.round(typed / this.unit) - this.stamps.length, 0, this.total);
    const each = clamp(1800 / Math.max(1, n), 30, 110);
    let left = n;
    for (const seat of this.seats) {
      if (left <= 0) break;
      if (seat.taken) continue;
      void this.press(scope, seat);
      hooks.stamp?.(this.stamps.length);
      left--;
      await scope.wait(each);
    }
    await scope.wait(200);
    // the seats nobody sits on
    await scope.run(1100, (k) => (this.pulse = Math.sin(k * Math.PI * 3) ** 2));
    this.pulse = 0.6;
  }

  /** Too many: every seat is filled and the rest stand outside the frame, puzzled. */
  async playTooMany(scope: Scope, typed: number, hooks: StampHooks = {}): Promise<void> {
    await this.liftFlap(scope, hooks);
    const each = clamp(1600 / this.total, 22, 90);
    for (const seat of this.seats) {
      if (seat.taken) continue;
      void this.press(scope, seat);
      hooks.stamp?.(this.stamps.length);
      await scope.wait(each);
    }
    const extra = clamp(Math.round(typed / this.unit) - this.total, 1, 12);
    this.outside = extra;
    const g = this.grid;
    const size = this.size;
    for (let i = 0; i < extra; i++) {
      // along the bottom edge of the ground, outside the last row
      const perLine = Math.max(1, Math.floor(g.w / (size * 0.9)));
      const x = g.x + ((i % perLine) + 0.5) * (g.w / Math.min(extra, perLine));
      const y = Math.min(
        this.area.y + this.area.h + size * 0.5,
        g.y + g.h + size * (1.05 + Math.floor(i / perLine) * 0.9),
      );
      const s = this.newStamp(x, y);
      s.alpha = 0;
      await scope.run(110, (k) => (s.alpha = k));
      hooks.stamp?.(this.stamps.length);
    }
    const lost = this.stamps.slice(-extra);
    await Promise.all(lost.map((s, i) => scope.wait(i * 40).then(() => s.react(scope, 'oops'))));
    await scope.wait(250);
  }

  /** Wildly off: a short tumble of far too many. Meant to be dull. */
  async playWild(scope: Scope, hooks: StampHooks = {}): Promise<void> {
    hooks.tumble?.();
    const a = this.area;
    const sprite = new Living(this.drawing, this.frames);
    sprite.size = Math.min(70, this.size);
    sprite.alive = false;
    this.tumbleSprite = sprite;
    this.tumblers = [];
    for (let i = 0; i < 44; i++) {
      this.tumblers.push({
        x: a.x + ((i * 97) % 100) * 0.01 * a.w,
        y: a.y - 60 - ((i * 53) % 100) * 4,
        vx: (((i * 31) % 100) - 50) * 0.004,
        vy: 0.5 + ((i * 17) % 100) * 0.006,
        rot: (i * 1.3) % 6.28,
        spin: (((i * 71) % 100) - 50) * 0.0002,
      });
    }
    await scope.run(1100, () => {});
    this.tumblers = [];
    this.tumbleSprite = null;
  }

  /** After a wrong number: the stamps walk off and the page is empty again. */
  async walkOff(scope: Scope): Promise<void> {
    if (this.ready) {
      // stacks that stood ready stay: only what the wrong number added goes
      const extra = this.stamps.slice(this.seats.length);
      const pale = this.stamps.filter((st) => st.alpha < 1);
      this.labels = [];
      await scope.run(360, (k) => {
        for (const st of extra) st.alpha = 1 - k;
        for (const st of pale) st.alpha = Math.max(st.alpha, k);
      });
      this.stamps = this.stamps.slice(0, this.seats.length);
      for (const st of this.stamps) st.alpha = 1;
      this.outside = 0;
      this.pulse = 0;
      return;
    }
    const all = this.stamps;
    this.labels = [];
    await scope.run(
      520,
      (k) => {
        for (const s of all) {
          s.alpha = 1 - k;
          s.lift = -k * 26;
        }
      },
      ease.inQuad,
    );
    this.stamps = [];
    this.outside = 0;
    this.pulse = 0;
    for (const seat of this.seats) seat.taken = false;
  }

  /** After the product: a cheer, and the army runs off to paint. */
  async runOff(scope: Scope): Promise<void> {
    const all = this.stamps;
    await Promise.all(
      all.map((s, i) =>
        scope.wait((i % 7) * 30).then(() =>
          scope.run(
            300,
            (k) => {
              s.lift = Math.sin(k * Math.PI) * this.cell * 0.5;
            },
            ease.linear,
          ),
        ),
      ),
    );
    const away = this.area.x + this.area.w + 260;
    await Promise.all(
      all.map((s) => {
        const x0 = s.x;
        const delay = Math.max(0, (away - x0) * 0.12 - 60) * 0.5 + ((s.y * 13) % 90);
        return scope.wait(delay).then(() =>
          scope.run(
            560,
            (k) => {
              s.x = x0 + (away - x0) * k;
              s.lift = Math.abs(Math.sin(k * Math.PI * 4)) * this.cell * 0.22;
            },
            ease.inQuad,
          ),
        );
      }),
    );
    this.stamps = [];
    this.labels = [];
    for (const seat of this.seats) seat.taken = false;
  }

  /** One cow of the herd, whole: her body with its spots on, as high off the ground as her hop has her. */
  private drawCow(ctx: CanvasRenderingContext2D, cow: HerdCow, pagePx: number): void {
    const g = cow.body;
    ctx.save();
    ctx.globalAlpha *= cow.alpha;
    ctx.translate(0, -cow.lift);
    if (cow.flip) {
      ctx.translate(2 * g.x + g.w, 0);
      ctx.scale(-1, 1);
    }
    this.cowParts(ctx, g);
    roundRectPath(ctx, g.x, g.y, g.w, g.h, Math.min(60, g.h * 0.3));
    ctx.fillStyle = C.white;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.pencil;
    ctx.stroke();
    ctx.restore();
    for (const s of cow.spots) {
      s.lift = cow.lift;
      s.alpha = cow.alpha;
      s.draw(ctx, pagePx);
    }
  }

  /** A cow's head, legs and tail around a group's box, which is her body. */
  private cowParts(ctx: CanvasRenderingContext2D, g: Group): void {
    const u = Math.min(g.w, g.h) / 100;
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.pencil;
    ctx.fillStyle = C.white;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // legs
    for (const fx of [0.16, 0.3, 0.7, 0.84]) {
      const x = g.x + g.w * fx;
      ctx.beginPath();
      ctx.rect(x - 7 * u, g.y + g.h - 6 * u, 14 * u, 26 * u);
      ctx.fill();
      ctx.stroke();
    }
    // tail
    ctx.beginPath();
    ctx.moveTo(g.x + g.w - 2 * u, g.y + g.h * 0.22);
    ctx.quadraticCurveTo(g.x + g.w + 22 * u, g.y + g.h * 0.3, g.x + g.w + 14 * u, g.y + g.h * 0.62);
    ctx.stroke();
    // head, with ears, eyes and a pink nose
    const hx = g.x + 4 * u;
    const hy = g.y - 6 * u;
    ctx.beginPath();
    ctx.ellipse(hx - 20 * u, hy - 4 * u, 9 * u, 5 * u, -0.5, 0, Math.PI * 2);
    ctx.ellipse(hx + 20 * u, hy - 4 * u, 9 * u, 5 * u, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(hx, hy + 8 * u, 19 * u, 23 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.pink;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 22 * u, 13 * u, 9 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.ink;
    for (const dx of [-7, 7]) {
      ctx.beginPath();
      ctx.arc(hx + dx * u, hy + 2 * u, 2.6 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * The page is painted: a small crowd comes back and bounces about on it. On the cows' page the stamp is a
   * spot, and spots do not walk about on their own: there a herd comes back, with its spots on.
   */
  async celebrate(scope: Scope, who: 'crowd' | 'herd' = 'crowd', n = 12): Promise<void> {
    this.setup({ rows: 0, perRow: 0, support: 'bare', picture: 'rows' });
    this.empty = false;
    this.seatsShown = 0;
    if (who === 'herd') return this.herdComes(scope);
    const a = this.area;
    const size = 84;
    for (let i = 0; i < n; i++) {
      // scattered, but the same every time: two unrelated sequences for across and down
      const across = (i * 0.618034 + 0.13) % 1;
      const down = Math.abs((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1);
      const s = this.newStamp(a.x + across * a.w, a.y + a.h * (0.3 + down * 0.65));
      s.size = size;
      s.alpha = 0;
      const y0 = s.y;
      void scope.wait(i * 70).then(async () => {
        await scope.run(
          320,
          (k) => {
            s.alpha = Math.min(1, k * 2);
            s.lift = (1 - k) * 160;
          },
          ease.outBack,
        );
        s.y = y0;
        void s.react(scope, 'cheer');
      });
    }
    await scope.wait(n * 70 + 400);
  }

  /** A few cows drop in one after the other, every one with the same six spots lying loosely on her, and hop. */
  private async herdComes(scope: Scope): Promise<void> {
    const a = this.area;
    const w = 230;
    const h = 160;
    const cols = 3;
    const perCow = 6;
    const patch = Math.min((w * 0.86) / cols, (h * 0.8) / (perCow / cols));
    const places = spotPlaces(HERD.length, perCow);
    for (const [i, at] of HERD.entries()) {
      const body = { x: a.x + at.x * a.w - w / 2, y: a.y + at.y * a.h - h / 2, w, h };
      const cow: HerdCow = { body, spots: [], lift: 0, alpha: 0, flip: at.flip };
      const x0 = body.x + (w - cols * patch) / 2;
      const y0 = body.y + (h - (perCow / cols) * patch) / 2;
      for (let j = 0; j < perCow; j++) {
        const p = places[i * perCow + j] as SpotPlace;
        const s = new Living(this.drawing, this.frames);
        s.size = patch * SPOT_SIZE;
        s.x = x0 + ((j % cols) + 0.5 + p.dx) * patch;
        // a spot that lies flat has its middle half its size above its place
        s.y = y0 + (Math.floor(j / cols) + 0.5 + p.dy) * patch + s.size / 2;
        s.turn = p.turn;
        cow.spots.push(s);
      }
      this.herd.push(cow);
      const hop = (up: number, ms: number) => scope.run(ms, (k) => (cow.lift = up * 4 * k * (1 - k)));
      void scope.wait(i * 220).then(async () => {
        await scope.run(
          360,
          (k) => {
            cow.alpha = Math.min(1, k * 2);
            cow.lift = (1 - k) * 180;
          },
          ease.outBack,
        );
        cow.lift = 0;
        await hop(56, 320);
        await hop(34, 260);
        // and she keeps dancing a little, each cow in her own time
        while (this.herd.includes(cow) && !isCalm()) {
          await scope.wait(1100 + i * 310);
          await hop(24, 280);
        }
      });
    }
    await scope.wait(HERD.length * 220 + 500);
  }

  // ---------- frame by frame ----------

  update(dt: number): void {
    this.time += dt;
    this.dust.update(dt);
    for (const s of this.stamps) s.update(dt);
    for (const cow of this.herd) for (const s of cow.spots) s.update(dt);
    for (const t of this.tumblers) {
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.vy += 0.0012 * dt;
      t.rot += t.spin * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    const cell = this.cell;
    if (this.empty) return;
    // a pale pad under the ground, so the seats read on any scenery
    if (this.seatsShown > 0 && !this.groups.length) {
      const g = this.grid;
      const m = cell * 0.22;
      ctx.save();
      ctx.globalAlpha = 0.72 * this.seatsShown;
      ctx.fillStyle = C.paper;
      roundRectPath(ctx, g.x - m, g.y - m, g.w + cell * 1.5 + m, g.h + m * 2, 26);
      ctx.fill();
      ctx.restore();
    }
    // groups: a cow or a pen around each group
    if (this.seatsShown > 0) {
      ctx.save();
      ctx.globalAlpha = this.seatsShown;
      for (const [i, g] of this.groups.entries()) {
        const closed = this.flap > 0 && i > 0;
        ctx.save();
        if (this.setupNow.look === 'cow') this.cowParts(ctx, g);
        roundRectPath(ctx, g.x, g.y, g.w, g.h, Math.min(this.setupNow.look === 'cow' ? 60 : 26, g.h * 0.3));
        ctx.fillStyle = closed ? C.greyWash : this.setupNow.look === 'cow' ? C.white : 'rgba(34,29,43,0.04)';
        ctx.globalAlpha *= closed ? 0.55 + 0.45 * this.flap : 1;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = C.pencil;
        ctx.stroke();
        ctx.restore();
      }
      // seats
      ctx.lineWidth = Math.max(2, cell * 0.03);
      ctx.setLineDash([cell * 0.1, cell * 0.08]);
      for (const s of this.seats) {
        if (s.taken) continue;
        const hidden = this.flap > 0 && (this.groups.length ? s.row > 0 : s.row > 0 && s.col > 0);
        if (hidden && this.flap > 0.5) continue;
        const r = cell * 0.36;
        ctx.strokeStyle =
          this.pulse > 0
            ? C.coral
            : this.tintRows > 0
              ? s.row < this.tintRows
                ? C.blueDark
                : C.coral
              : C.pencil;
        if (this.tintRows > 0 && this.pulse <= 0) {
          ctx.fillStyle = s.row < this.tintRows ? C.blue : C.coral;
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y - cell * 0.36, cell * 0.36, cell * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = this.seatsShown * (this.pulse > 0 ? 0.45 + 0.55 * this.pulse : 0.55);
        ctx.beginPath();
        ctx.ellipse(s.x, s.y - r, r, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // the paper flap of Half-see, over everything but the first row and the first column
    if (this.flap > 0 && !this.groups.length) {
      const g = this.grid;
      const x = g.x + cell * 1.02;
      const y = g.y + cell * 1.02;
      const w = g.w - cell * 1.02 + cell * 0.2;
      const h = g.h - cell * 1.02 + cell * 0.16;
      if (w > 4 && h > 4) {
        const k = 1 - this.flap;
        ctx.save();
        ctx.translate(x + w, y);
        ctx.rotate(-k * 0.9);
        ctx.translate(-w, k * -40);
        ctx.globalAlpha = Math.min(1, this.flap * 1.6);
        ctx.shadowColor = 'rgba(34,29,43,0.28)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = '#f3e9c9';
        roundRectPath(ctx, 0, 0, w, h, 10);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(34,29,43,0.35)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // a strip of tape and a dog-ear
        ctx.fillStyle = 'rgba(255,201,60,0.75)';
        ctx.fillRect(w * 0.42, -12, Math.min(110, w * 0.3), 26);
        ctx.fillStyle = 'rgba(34,29,43,0.1)';
        ctx.beginPath();
        ctx.moveTo(w - 34, h);
        ctx.lineTo(w, h - 34);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    // the herd, the cows at the back first
    for (const cow of [...this.herd].sort((p, q) => p.body.y - q.body.y)) this.drawCow(ctx, cow, pagePx);
    const order = [...this.stamps].sort((a, b) => a.y - b.y);
    const unit = this.unit;
    for (const s of order) {
      if (unit > 1) drawStack(ctx, s.x, s.y - s.lift, s.size * 0.95, unit, s.alpha);
      else s.draw(ctx, pagePx);
    }
    for (const l of this.labels) {
      if (l.k <= 0) continue;
      const size = clamp(cell * 0.5, 26, 54) * l.k;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.font = `700 ${size}px ${FONT_NUM}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = size * 0.28;
      ctx.strokeStyle = C.white;
      ctx.strokeText(l.text, l.x, l.y);
      ctx.restore();
      drawText(ctx, l.text, l.x, l.y, { size, weight: 700, color: C.ink });
    }
    if (this.tumbleSprite) {
      const sp = this.tumbleSprite;
      for (const t of this.tumblers) {
        sp.x = t.x;
        sp.y = t.y;
        sp.rot = t.rot;
        sp.draw(ctx, pagePx);
      }
    }
    this.dust.draw(ctx);
  }
}
