/**
 * Cut & Share for small monsters (docs/PLAN.md §3.3): a division fact is an ink monster that needs no cut.
 * Sharing out: its ink goes to y boats in equal lumps, how much in each? Measuring: every boat takes y,
 * how many boats? The picture never shows a count before the answer; afterwards the game acts out exactly
 * the number that was typed.
 */
import type { ActOut } from '../core/errors';
import type { Rect } from '../core/layout';
import { type FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';
import { Blot } from '../scenes/art/blot';

export interface ShareSetup {
  /** The number in the monster: 42 in 42 : 7. */
  whole: number;
  /** The divisor: how many boats (sharing out), or how much every boat takes (measuring). */
  by: number;
  meaning: 'sharing' | 'measuring';
  support: 'see' | 'half' | 'bare';
  /** The player may deal by hand: a round of drops, or one boat at a time. */
  hand?: boolean;
  /** The strip shown at Half-see: ▢ × 7 = 42. */
  strip?: string[] | null;
  /** The times sum of the same family, stamped just before: its picture stays beside the monster. */
  family?: { rows: number; perRow: number } | null;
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
  /** Drops dealt by hand, shown as dots. */
  drops: number;
  /** The number on its load once the answer is acted out. */
  label: string | null;
  labelK: number;
}

interface Lump {
  x: number;
  y: number;
  r: number;
}

/** The most boats that are ever drawn: a wildly large number of boats is cut off here. */
const MAX_BOATS = 12;
const INK = '#3b2a8c';

export class ShareView {
  setupNow: ShareSetup | null = null;
  /** True when nothing is set up: the page shows no monster. */
  empty = true;
  private monster = new Blot(42);
  /** How much of its ink the monster still has, 0 to 1. */
  private ink = 1;
  private boats: Boat[] = [];
  private lumps: Lump[] = [];
  private sample: Living | null = null;
  /** Rounds dealt by hand (sharing out), or boats filled by hand (measuring). */
  private dealt = 0;
  private dealing = false;
  private size = 100;
  private t = 0;

  constructor(
    private frames: FrameCache,
    private drawing: Drawing,
    private area: Rect,
  ) {}

  setDrawing(d: Drawing): void {
    this.drawing = d;
  }

  get answer(): number {
    const s = this.setupNow;
    return s ? s.whole / s.by : 0;
  }

  /** How many more times the player can deal by hand. */
  get handLeft(): number {
    const s = this.setupNow;
    return s?.hand && s.support === 'see' ? Math.max(0, this.answer - this.dealt) : 0;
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
    const a = this.area;
    const m = this.monster;
    m.x = a.x + a.w / 2;
    m.y = a.y + 118;
    m.color = INK;
    m.mood = 'grumpy';
    m.alpha = 1;
    m.sx = 1;
    m.sy = 1;
    m.rot = 0;
    m.belly = String(s.whole);
    this.shape();
    const count = s.meaning === 'sharing' ? s.by : Math.min(MAX_BOATS, Math.max(this.answer, 1));
    this.size = this.slots(count).size;
    if (s.meaning === 'sharing') {
      for (let i = 0; i < s.by; i++) this.addBoat(i, s.by);
      this.sample = null;
    } else {
      // one boat beside the monster shows what every boat takes
      const b = new Living(this.drawing, this.frames);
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

  /** The monster is as big as the ink it has left. */
  private shape(): void {
    const k = Math.sqrt(Math.max(0, this.ink));
    this.monster.rx = 56 + 96 * k;
    this.monster.ry = 36 + 56 * k;
  }

  /** Where `count` boats go: up to six in a row, two rows at most. */
  private slots(count: number): { size: number; at(i: number): { x: number; y: number } } {
    const a = this.area;
    const perRow = count <= 6 ? Math.max(count, 1) : Math.ceil(count / 2);
    const rows = count <= 6 ? 1 : 2;
    const cell = Math.min(168, a.w / perRow);
    const size = Math.min(128, cell * 0.74);
    const left = a.x + (a.w - cell * perRow) / 2;
    const top = a.y + (rows === 1 ? 430 : 368);
    return {
      size,
      at: (i) => ({
        x: left + cell * ((i % perRow) + 0.5),
        y: top + Math.floor(i / perRow) * 158,
      }),
    };
  }

  private addBoat(i: number, count: number): Boat {
    const p = this.slots(count).at(i);
    const body = new Living(this.drawing, this.frames);
    body.alive = false;
    body.size = this.size;
    body.x = p.x;
    body.y = p.y;
    const boat: Boat = { x: p.x, y: p.y, body, drops: 0, label: null, labelK: 0 };
    this.boats.push(boat);
    return boat;
  }

  // ---------- small movements ----------

  /** A lump of ink leaves the monster and lands in a boat. */
  private async fly(scope: Scope, boat: Boat, r: number, ms = 300): Promise<void> {
    const m = this.monster;
    const lump: Lump = { x: m.x, y: m.y, r };
    this.lumps.push(lump);
    const x0 = m.x;
    const y0 = m.y + m.ry * 0.4;
    const x1 = boat.x;
    const y1 = boat.y - boat.body.height - r * 0.4;
    await scope.run(
      ms,
      (k) => {
        lump.x = x0 + (x1 - x0) * k;
        lump.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 70;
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
    this.monster.mood = 'grumpy';
    this.monster.belly = String(s.whole);
    await this.drain(scope, 1, 360);
  }

  // ---------- dealing by hand (See) ----------

  /**
   * A tap while the sum waits. Sharing out: one drop goes to every boat and the monster shrinks.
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
    const left = 1 - n / this.answer;
    void (async () => {
      if (s.meaning === 'sharing') {
        hooks.lump?.(n);
        await Promise.all(
          this.boats.map((b, i) =>
            scope.wait(i * 35).then(async () => {
              await this.fly(scope, b, 9, 220);
              b.drops = n;
            }),
          ),
        );
      } else {
        hooks.boat?.(n);
        const boat = await this.sailIn(scope, n - 1, Math.min(MAX_BOATS, this.answer), 260);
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

  /** The right number: the ink is shared out to the last drop, and the monster is gone. */
  async playRight(scope: Scope, hooks: ShareHooks = {}): Promise<void> {
    const s = this.setupNow;
    if (!s) return;
    const answer = this.answer;
    while (this.dealing) await scope.wait(30);
    this.monster.belly = '';
    this.monster.mood = 'giggle';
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

  /** A wrong number, acted out: ink is left over, or it runs out before every boat has its share. */
  async playWrong(scope: Scope, actOut: ActOut, typed: number, hooks: ShareHooks = {}): Promise<void> {
    const s = this.setupNow;
    if (!s) return;
    while (this.dealing) await scope.wait(30);
    for (const b of this.boats) b.drops = 0;
    this.monster.belly = '';
    const tooBig = actOut === 'shareTooBig' || actOut === 'tooMany' || actOut === 'wild';
    if (s.meaning === 'sharing') {
      // every boat is to get `typed`: how many boats can the monster fill?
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
          await Promise.all([
            this.label(scope, b, String(typed)),
            this.drain(scope, Math.max(0, 1 - (used * (i + 1)) / full), 110),
          ]);
        }
        if (tooBig) {
          // the ink has run out: the boats that got nothing are not pleased
          hooks.tumble?.();
          await Promise.all(this.boats.slice(full).map((b) => b.body.react(scope, 'oops')));
        } else {
          // there is still ink in the monster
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
    await Promise.all(
      boats.map((b, i) => {
        const x0 = b.body.x;
        return scope.wait(happy ? i * 50 : 0).then(() =>
          scope.run(
            happy ? 620 : 420,
            (k) => {
              b.body.x = x0 + (away - x0) * k;
              b.x = b.body.x;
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
    // the water the boats lie on
    if (this.boats.length || s.meaning === 'measuring') {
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
    // the strip of Half-see, taped beside the monster: ▢ × 7 = 42
    if (s.support === 'half' && s.strip?.length) {
      const widths = s.strip.map((t) => (t === '?' ? 40 : t.length * 23));
      const gap = 12;
      const inner = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
      const w = inner + 44;
      ctx.save();
      ctx.translate(a.x + a.w - w / 2 - 18, a.y + 52);
      ctx.rotate(-0.03);
      this.card(ctx, w, 64);
      let x = -inner / 2;
      s.strip.forEach((t, i) => {
        const tw = widths[i] as number;
        if (t === '?') {
          ctx.strokeStyle = C.coral;
          ctx.lineWidth = 3.5;
          roundRectPath(ctx, x + 2, -19, 36, 38, 7);
          ctx.stroke();
        } else drawText(ctx, t, x + tw / 2, 2, { size: 38, weight: 700, font: FONT_NUM, color: C.ink });
        x += tw + gap;
      });
      ctx.restore();
    }
    // the family's times sum, as it was stamped: x rows of y, and what they came to
    if (s.family) {
      const { rows, perRow } = s.family;
      const step = Math.min(20, 150 / Math.max(rows, perRow));
      const w = Math.max(170, perRow * step + 40);
      const h = rows * step + 76;
      ctx.save();
      ctx.translate(a.x + 18 + w / 2, a.y + 14 + h / 2);
      ctx.rotate(0.025);
      this.card(ctx, w, h);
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
      b.body.draw(ctx, pagePx);
      const top = b.body.y - b.body.height;
      if (b.drops > 0) {
        ctx.save();
        ctx.fillStyle = INK;
        const perRow = 5;
        for (let i = 0; i < b.drops; i++) {
          const col = i % perRow;
          const row = Math.floor(i / perRow);
          const inRow = Math.min(perRow, b.drops - row * perRow);
          ctx.beginPath();
          ctx.arc(b.body.x + (col - (inRow - 1) / 2) * 18, top - 12 - row * 18, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (b.label) this.tag(ctx, b.body.x, top - 30, b.label, b.labelK);
    }
    ctx.save();
    ctx.fillStyle = INK;
    for (const l of this.lumps) {
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** A paper card taped to the page, drawn around the origin. */
  private card(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#fffdf2';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 201, 60, 0.75)';
    ctx.fillRect(-26, -h / 2 - 10, 52, 18);
  }

  /** A lump of ink with a number on it. */
  private tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, k: number): void {
    if (k <= 0) return;
    const r = (22 + text.length * 7) * k;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.15, r, 0, 0, Math.PI * 2);
    ctx.fill();
    drawText(ctx, text, x, y + 1, { size: 32 * k, weight: 700, font: FONT_NUM, color: '#ffffff' });
    ctx.restore();
  }
}
