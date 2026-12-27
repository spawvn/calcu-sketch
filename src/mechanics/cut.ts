/**
 * Cut & Share in full (docs/PLAN.md §3.3): something long to eat holds a number, the pencil cuts chunks off
 * it, every chunk is shared out to the player's creatures, who each hold up a plate, and the shares are added
 * up. Beside it the written layout fills in, line by line, the way it would stand in a school workbook.
 *
 * What is cut is food: a thing without a face. The one exception is the Evil Eraser at the end of the story,
 * who is rubber. The maths core calls the number being cut the "monster" (`scene.monster`), from the time it
 * was one; that name is the save format's and stays.
 *
 * The picture always follows the maths core's state (`sync`); the effects of a right answer and the
 * acting-out of a wrong one are movements on top of it.
 */
import type { DivEffect, LayoutLine } from '../core/division';
import type { ActOut } from '../core/errors';
import type { Rect } from '../core/layout';
import type { DivisionScene } from '../core/problems';
import { type FrameCache, Living } from '../draw/living';
import type { Drawing } from '../draw/model';
import { drawText, FONT_NUM, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';
import { Eraser, RUBBER } from '../scenes/art/eraser';
import { deep, drawPiece, drawSlice, Food, type FoodKind, foodColour } from '../scenes/art/food';
import { drawCard } from './props';

export interface CutHooks {
  cut?(): void;
  lump?(n: number): void;
  /** Every plate has its whole share. */
  feast?(): void;
  oops?(): void;
  /** Leftovers went into the jar: how many. */
  jar?(n: number): void;
}

/** How many chunks the row under the food holds at its ordinary spacing. */
const ROW = 5;
/** The width of that row, from its first chunk to its last. */
const ROW_WIDTH = 396;

/** The size the number above a dotted line is written at, and the smallest it is ever squeezed to. */
const LABEL = 31;
const LABEL_MIN = 22;

/** How wide the slip of paper behind a number is, at a text size. */
export const slipWidth = (n: number, size: number): number => String(n).length * size * 0.613 + size * 0.52;

/**
 * Where the numbers above the dotted lines go. Lines can lie closer together than a number is wide, so each
 * number takes the lowest of three rows in which it is clear of the number before it, and where even three
 * rows are not enough the numbers are written a little smaller. `xs` are the lines from left to right.
 */
export function labelRows(xs: readonly number[], ns: readonly number[]): { size: number; rows: number[] } {
  let gap = Number.POSITIVE_INFINITY;
  for (let i = 1; i < xs.length; i++) gap = Math.min(gap, (xs[i] as number) - (xs[i - 1] as number));
  const widest = Math.max(1, ...ns.map((n) => String(n).length));
  const size = Math.max(LABEL_MIN, Math.min(LABEL, (3 * gap - 6) / (widest * 0.613 + 0.52)));
  const ends = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const rows = xs.map((x, i) => {
    const half = slipWidth(ns[i] ?? 0, size) / 2;
    let row = ends.findIndex((end) => end + 5 <= x - half);
    if (row < 0) row = i % 3;
    ends[row] = x + half;
    return row;
  });
  return { size, rows };
}

/**
 * How far along the row chunk `i` lies when the row has `places` places. Five lie 99 apart; a number cut into
 * more keeps the same row, and its chunks lie closer together instead of on top of each other.
 */
export function chunkOffset(i: number, places: number): number {
  const n = Math.max(ROW, places);
  return (Math.min(Math.max(i, 0), n - 1) * ROW_WIDTH) / (n - 1);
}

interface Piece {
  /** Its place in the list of chunks, as the maths has it. */
  slot: number;
  size: number;
  x: number;
  y: number;
  k: number;
  rot: number;
}

interface Tag {
  text: string;
  k: number;
}

/** One who gets a share: a creature of the player's, holding up a plate. */
interface Seat {
  x: number;
  /** Where the plate is; the shares pile up above it, the creature stands under it. */
  y: number;
  w: number;
  tags: Tag[];
  total: Tag | null;
  eater: Living;
  /** How far apart the shares lie on the plate, and how large they are written. */
  step: number;
  scale: number;
  shake: number;
}

interface Lump {
  x: number;
  y: number;
  r: number;
}

/** A leftover crumb: too small to share. */
interface Drop {
  x: number;
  y: number;
  k: number;
}

/** How wide the part with the food is; the written layout has the rest. */
const SCENE_W = 520;

export class CutView {
  empty = true;
  private scene: DivisionScene | null = null;
  /** What is cut: food, or the Evil Eraser on the last sum of the story. */
  private monster: Food | Eraser = new Food();
  private pieces: Piece[] = [];
  private seats: Seat[] = [];
  private lumps: Lump[] = [];
  /** The pencil while it cuts: where its tip is. */
  private pencil: { x: number; y: number; alpha: number } | null = null;
  /** A wrong subtraction on the balance: what lies on each side, and how far it has tipped. */
  private balance: { left: string; right: string; tilt: number } | null = null;
  /** A note under the food while something is acted out: "2 left over". */
  private note: { text: string; x: number; y: number; k: number } | null = null;
  ladderOpen = false;
  /** The colour of this place: the icing on its cake, and the colour a finished share turns. */
  colour: string = C.red;
  /** What is cut on this page. */
  food: FoodKind = 'cake';
  private away = 0;
  private key = '';
  /** The word between the answer and what is left over, in the player's language. */
  restWord = 'rest';
  /** False when the grown-ups page asked for the written layout only once the method is on paper (level 4). */
  showLayout = true;
  /** Stip's jar: how many leftovers have gone into it on this page. */
  jar = 0;
  private jarPop = 0;
  /** Leftovers nobody can share, waiting beside the jar. */
  private drops: Drop[] = [];
  /** True for a sum that may leave something over: the jar stands ready. */
  private hasRest = false;
  /** How many places the row of chunks has now. */
  private places = ROW;

  constructor(
    private frames: FrameCache,
    private drawing: Drawing,
    private area: Rect,
  ) {}

  setDrawing(d: Drawing): void {
    this.drawing = d;
  }

  clear(): void {
    this.scene = null;
    this.empty = true;
    this.pieces = [];
    this.places = ROW;
    this.seats = [];
    this.lumps = [];
    this.pencil = null;
    this.balance = null;
    this.note = null;
    this.ladderOpen = false;
    this.key = '';
    this.away = 0;
    if (this.monster instanceof Eraser) this.monster = new Food();
    this.drops = [];
    this.hasRest = false;
  }

  /** What is cut is the Evil Eraser himself: the last sum of the story. What is cut off him is rubber. */
  villain(): void {
    this.monster = new Eraser(77);
  }

  /** True while what is cut is the Evil Eraser: his pieces are colour for paint pots, not food for plates. */
  get rubber(): boolean {
    return this.monster instanceof Eraser;
  }

  /** The colour of the pieces, of the lumps that fly to the plates and of the crumbs: the food's, or rubber. */
  private get ink(): string {
    return this.monster instanceof Eraser ? RUBBER : foodColour(this.food, this.colour);
  }

  // ---------- where things are ----------

  /** The food lies a little to the right while Stip's ladder has its corner (levels 2 and 3). */
  private get mx(): number {
    const s = this.scene;
    const ladder = !!s && s.depth === 0 && (s.level === 2 || s.level === 3);
    return this.area.x + SCENE_W / 2 + (ladder ? 76 : 0);
  }

  private get my(): number {
    return this.area.y + 112;
  }

  private slot(i: number): { x: number; y: number } {
    return { x: this.area.x + 62 + chunkOffset(i, this.places), y: this.area.y + 268 };
  }

  /** Makes room in the row for this many chunks: the ones that lie there move closer together. */
  private makeRoom(n: number): void {
    if (n <= this.places) return;
    this.places = n;
    for (const p of this.pieces) if (p.slot >= 0) p.x = this.slot(p.slot).x;
  }

  /** Where Stip's jar stands: under the ladder's corner. */
  private get jarAt(): { x: number; y: number } {
    return { x: this.area.x + 46, y: this.area.y + 152 };
  }

  /** Leftovers waiting beside the jar, three in a row. */
  private loose(n: number, k = 1): Drop[] {
    return Array.from({ length: Math.min(n, 12) }, (_, i) => ({
      x: this.area.x + 106 + (i % 3) * 25,
      y: this.area.y + 126 + Math.floor(i / 3) * 25,
      k,
    }));
  }

  private radius(size: number, whole: number): number {
    return 26 + 20 * Math.sqrt(Math.min(1, size / Math.max(1, whole)));
  }

  /**
   * How big what is left is drawn. Food is long, and as much shorter as there is less of it: half of it is
   * about half as long, with enough kept for its number to be read. The Eraser shrinks all round.
   */
  private shape(left: number, whole: number): void {
    const part = Math.max(0, Math.min(1, left / Math.max(1, whole)));
    if (this.monster instanceof Eraser) {
      const k = Math.sqrt(part);
      this.monster.rx = 54 + 96 * k;
      this.monster.ry = 36 + 44 * k;
      return;
    }
    this.monster.rx = 50 + 100 * part;
    this.monster.ry = 60;
  }

  /**
   * The ones who get a share: a creature for every one the food is shared between, each holding up a plate.
   * Up to five stand in one row; more stand in two, and their shares are written a little smaller.
   */
  private makeSeats(divisor: number): void {
    const a = this.area;
    const perRow = divisor <= 5 ? divisor : Math.ceil(divisor / 2);
    const rows = divisor <= 5 ? 1 : 2;
    const cell = Math.min(118, (SCENE_W - 10) / perRow);
    const w = cell - 12;
    this.seats = [];
    for (let i = 0; i < divisor; i++) {
      const row = Math.floor(i / perRow);
      const inRow = row === rows - 1 ? divisor - perRow * (rows - 1) : perRow;
      const eater = new Living(this.drawing, this.frames);
      eater.alive = true;
      eater.size = rows === 1 ? Math.min(92, w * 0.86) : Math.min(54, w * 0.62);
      const x = a.x + SCENE_W / 2 + ((i % perRow) - (inRow - 1) / 2) * cell;
      // in two rows, three shares on a plate of the lower row end just under the feet of the upper row, and
      // the lower row stands clear of the hero in the corner of the page
      const y = a.y + (rows === 1 ? 446 : 364 + row * 150);
      eater.x = x;
      // its head is under the plate whatever its shape: a wide drawing is not as tall as its size
      eater.y = y + 13 + eater.height;
      // every other one looks the other way, so that it is a party and not a parade
      eater.facing = i % 2 ? -1 : 1;
      this.seats.push({
        x,
        y,
        w,
        tags: [],
        total: null,
        eater,
        step: rows === 1 ? 38 : 27,
        scale: rows === 1 ? 0.9 : 0.78,
        shake: 0,
      });
    }
  }

  /** Where share number `i` lies above a plate. */
  private tagY(b: Seat, i: number): number {
    return b.y - 22 * (b.scale / 0.9) - i * b.step;
  }

  // ---------- following the maths ----------

  /**
   * Puts the picture where the maths is: after every step, and when a page is picked up again.
   * `pending` is a chunk that is cut off while what is left has still to be typed.
   */
  sync(scene: DivisionScene, pending = 0): void {
    const key = `${scene.whole}:${scene.divisor}:${scene.depth}:${scene.monster.whole}`;
    const fresh = key !== this.key;
    this.key = key;
    this.scene = scene;
    this.empty = false;
    this.away = 0;
    this.pencil = null;
    this.balance = null;
    this.note = null;
    this.lumps = [];
    if (fresh || this.seats.length !== scene.divisor) this.makeSeats(scene.divisor);
    const mon = scene.monster;
    const m = this.monster;
    m.x = this.mx;
    m.y = this.my;
    if (m instanceof Food) {
      m.kind = this.food;
      m.color = deep(this.colour);
    } else m.color = RUBBER;
    m.mood = 'grumpy';
    m.sx = 1;
    m.sy = 1;
    m.rot = 0;
    m.alpha = mon.left > 0 ? 1 : 0;
    m.belly = pending > 0 ? '?' : mon.left > 0 ? String(mon.left) : '';
    this.shape(mon.left - pending, mon.whole);
    this.pieces = [];
    this.places = Math.max(ROW, mon.chunks.length + (pending > 0 ? 1 : 0));
    const shares: number[] = [];
    mon.chunks.forEach((c, i) => {
      if (c.share === null) {
        const p = this.slot(i);
        this.pieces.push({ slot: i, size: c.size, x: p.x, y: p.y, k: 1, rot: 0 });
      } else shares.push(c.share);
    });
    if (pending > 0) {
      const slot = mon.chunks.length;
      const p = this.slot(slot);
      this.pieces.push({ slot, size: pending, x: p.x, y: p.y, k: 1, rot: 0 });
    }
    const done = scene.layout.some(
      (l) =>
        l.type === 'head' &&
        l.sub === 0 &&
        l.cells.includes('=') &&
        !l.cells.includes('?') &&
        !l.cells.includes('_'),
    );
    this.hasRest = scene.layout.some((l) => 'cells' in l && (l.cells as string[]).includes('rest'));
    // leftovers in sight: what the cuts left that is too small to share, and what a shared chunk could not share
    let over = 0;
    if (!done && scene.depth === 0) {
      const cut = mon.chunks.reduce((n, c) => n + c.size, 0);
      if (mon.left === 0 && pending === 0) over += mon.whole - cut;
      for (const c of mon.chunks) if (c.share !== null) over += c.size - c.share * scene.divisor;
    }
    this.drops = this.loose(Math.max(0, over));
    for (const b of this.seats) {
      b.shake = 0;
      if (done && scene.depth === 0) continue;
      b.tags = shares.map((s) => ({ text: String(s), k: 1 }));
      b.total = null;
    }
    if (!scene.ladder.length) this.ladderOpen = false;
  }

  /** A tap on the page: opens or closes Stip's ladder when it is on offer. */
  tap(x: number, y: number): 'ladder' | null {
    const s = this.scene;
    if (!s?.ladder.length) return null;
    const a = this.area;
    const onButton = x > a.x && x < a.x + 96 && y > a.y && y < a.y + 96;
    if (!onButton && !this.ladderOpen) return null;
    this.ladderOpen = !this.ladderOpen;
    return this.ladderOpen ? 'ladder' : null;
  }

  // ---------- what a right step changes ----------

  async play(scope: Scope, e: DivEffect, hooks: CutHooks = {}): Promise<void> {
    const s = this.scene;
    if (!s || this.empty) return;
    const mon = s.monster;
    const m = this.monster;
    switch (e.effect) {
      case 'cut': {
        this.ladderOpen = false;
        const before = Number(m.belly) || mon.left;
        const cutX = m.x - m.rx + (e.chunk / Math.max(1, before)) * 2 * m.rx;
        hooks.cut?.();
        await this.slice(scope, cutX);
        const slot = this.pieces.filter((p) => p.slot >= 0).length;
        this.makeRoom(slot + 1);
        const piece: Piece = { slot, size: e.chunk, x: m.x - m.rx * 0.5, y: m.y, k: 0.6, rot: 0 };
        this.pieces.push(piece);
        m.belly = '';
        const to = this.slot(slot);
        const x0 = piece.x;
        const y0 = piece.y;
        const left = before - e.chunk;
        const rx0 = m.rx;
        const ry0 = m.ry;
        this.shape(left, mon.whole);
        const rx1 = m.rx;
        const ry1 = m.ry;
        await scope.run(
          420,
          (k) => {
            piece.x = x0 + (to.x - x0) * k;
            piece.y = y0 + (to.y - y0) * k - Math.sin(k * Math.PI) * 40;
            piece.k = 0.6 + 0.4 * k;
            m.rx = rx0 + (rx1 - rx0) * k;
            m.ry = ry0 + (ry1 - ry0) * k;
          },
          ease.inOutQuad,
        );
        // what is left is not known yet when the player works it out
        m.belly = '?';
        if (e.tidy) await scope.run(260, (k) => (piece.rot = Math.sin(k * Math.PI * 2) * 0.2));
        piece.rot = 0;
        break;
      }
      case 'left': {
        m.belly = String(e.left);
        await scope.run(240, (k) => (m.sy = 1 + Math.sin(k * Math.PI) * 0.12));
        m.sy = 1;
        break;
      }
      case 'cuttingOver': {
        // what is left of the food is the last chunk
        const rest = e.chunks[e.chunks.length - 1] ?? 0;
        const slot = e.chunks.length - 1;
        if (this.pieces.some((p) => p.slot === slot) && m.alpha > 0 && e.rest > 0) {
          // what is left is too small to share: it falls apart into crumbs
          const drops = this.loose(e.rest, 0);
          const from = { x: m.x, y: m.y };
          const to = drops.map((d) => ({ x: d.x, y: d.y }));
          this.drops = drops;
          m.belly = '';
          await scope.run(
            420,
            (k) => {
              m.alpha = 1 - k;
              drops.forEach((d, i) => {
                const t = to[i] as { x: number; y: number };
                d.k = k;
                d.x = from.x + (t.x - from.x) * k;
                d.y = from.y + (t.y - from.y) * k - Math.sin(k * Math.PI) * 40;
              });
            },
            ease.inOutQuad,
          );
          break;
        }
        if (this.pieces.some((p) => p.slot === slot) || m.alpha === 0) break;
        this.makeRoom(slot + 1);
        const piece: Piece = { slot, size: rest, x: m.x, y: m.y, k: 1, rot: 0 };
        const to = this.slot(slot);
        m.alpha = 0;
        m.belly = '';
        this.pieces.push(piece);
        await scope.run(
          380,
          (k) => {
            piece.x = m.x + (to.x - m.x) * k;
            piece.y = m.y + (to.y - m.y) * k;
          },
          ease.inOutQuad,
        );
        break;
      }
      case 'shared': {
        const piece = this.pieces.find((p) => p.size === e.chunk);
        if (!piece) break;
        const tags: Tag[] = [];
        this.pieces = this.pieces.filter((p) => p !== piece);
        await Promise.all(
          this.seats.map((b, i) =>
            scope.wait(i * 70).then(async () => {
              hooks.lump?.(i + 1);
              await this.fly(scope, piece.x, piece.y, b.x, this.tagY(b, b.tags.length), 15);
              const tag: Tag = { text: String(e.share), k: 0 };
              tags.push(tag);
              b.tags.push(tag);
              await scope.run(180, (k) => (tag.k = k), ease.outBack);
            }),
          ),
        );
        if (e.rest > 0 && e.depth === 0) {
          // a few crumbs are left that nobody can share
          const drops = this.loose(e.rest, 0);
          const to = drops.map((d) => ({ x: d.x, y: d.y }));
          this.drops = drops;
          await scope.run(
            380,
            (k) => {
              drops.forEach((d, i) => {
                const t = to[i] as { x: number; y: number };
                d.k = k;
                d.x = piece.x + (t.x - piece.x) * k;
                d.y = piece.y + (t.y - piece.y) * k - Math.sin(k * Math.PI) * 40;
              });
            },
            ease.inOutQuad,
          );
        }
        await scope.wait(160);
        break;
      }
      case 'subDone':
        await scope.wait(200);
        break;
      case 'total':
        if (e.depth === 0) await this.feast(scope, e.total, hooks);
        break;
      case 'solved':
        // level 5: one answer, and the food goes straight to the plates
        if (this.seats.some((b) => !b.total)) {
          if (m.alpha > 0) {
            m.belly = '';
            await Promise.all(
              this.seats.map((b, i) =>
                scope.wait(i * 60).then(() => this.fly(scope, m.x, m.y, b.x, this.tagY(b, 0), 15)),
              ),
            );
            if (e.rest > 0 && !this.drops.length) {
              this.drops = this.loose(e.rest, 0);
              const drops = this.drops;
              await scope.run(
                260,
                (k) => {
                  for (const d of drops) d.k = k;
                },
                ease.outBack,
              );
            }
            await scope.run(200, (k) => (m.alpha = 1 - k));
          }
          await this.feast(scope, e.quotient, hooks);
        }
        if (this.drops.length) await this.collect(scope, hooks);
        break;
      default:
        break;
    }
  }

  /** The leftovers hop into Stip's jar, one after the other. */
  private async collect(scope: Scope, hooks: CutHooks): Promise<void> {
    const jar = this.jarAt;
    const drops = this.drops.slice();
    await Promise.all(
      drops.map((d, i) =>
        scope.wait(i * 110).then(async () => {
          const from = { x: d.x, y: d.y };
          await scope.run(
            320,
            (k) => {
              d.x = from.x + (jar.x - from.x) * k;
              d.y = from.y + (jar.y - 34 - from.y) * k - Math.sin(k * Math.PI) * 46;
            },
            ease.inOutQuad,
          );
          this.drops = this.drops.filter((x) => x !== d);
          this.jar++;
          hooks.lump?.(i + 1);
        }),
      ),
    );
    await scope.run(260, (k) => (this.jarPop = Math.sin(k * Math.PI)));
    this.jarPop = 0;
    hooks.jar?.(drops.length);
  }

  /** The shares become one number on every plate, and everyone who got one cheers. */
  private async feast(scope: Scope, total: number, hooks: CutHooks): Promise<void> {
    hooks.feast?.();
    for (const b of this.seats) {
      b.total = { text: String(total), k: 0 };
    }
    await scope.run(
      460,
      (k) => {
        for (const b of this.seats) {
          for (const t of b.tags) t.k = 1 - k;
          (b.total as Tag).k = k;
        }
      },
      ease.outBack,
    );
    for (const b of this.seats) b.tags = [];
    this.seats.forEach((b, i) => {
      void scope.wait(i * 45).then(() => b.eater.react(scope, 'cheer'));
    });
    await scope.wait(300);
  }

  private async slice(scope: Scope, x: number): Promise<void> {
    const m = this.monster;
    const pencil = { x, y: m.y - m.ry - 40, alpha: 1 };
    this.pencil = pencil;
    await scope.run(260, (k) => (pencil.y = m.y - m.ry - 40 + k * (2 * m.ry + 60)), ease.inQuad);
    await scope.run(120, (k) => (pencil.alpha = 1 - k));
    this.pencil = null;
  }

  private async fly(scope: Scope, x0: number, y0: number, x1: number, y1: number, r: number): Promise<void> {
    const lump: Lump = { x: x0, y: y0, r };
    this.lumps.push(lump);
    await scope.run(
      300,
      (k) => {
        lump.x = x0 + (x1 - x0) * k;
        lump.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 50;
      },
      ease.inOutQuad,
    );
    this.lumps = this.lumps.filter((l) => l !== lump);
  }

  // ---------- a wrong number, acted out ----------

  async playWrong(
    scope: Scope,
    actOut: ActOut,
    typed: number,
    hooks: CutHooks = {},
    /** When the number typed was a rest: the number that was shared and what every plate got. */
    rest?: { size: number; share: number },
  ): Promise<void> {
    const s = this.scene;
    if (!s || this.empty) return;
    const m = this.monster;
    const mon = s.monster;
    hooks.oops?.();
    switch (actOut) {
      case 'chunkTooBig': {
        // the pencil slides off: there is not that much of it
        const pencil = { x: m.x - m.rx, y: m.y - m.ry - 30, alpha: 1 };
        this.pencil = pencil;
        await scope.run(520, (k) => {
          pencil.x = m.x - m.rx + k * (2 * m.rx + 160);
          pencil.y = m.y - m.ry - 30 + k * k * 120;
          pencil.alpha = 1 - k * k;
        });
        this.pencil = null;
        m.mood = 'giggle';
        await scope.run(400, (k) => (m.rot = Math.sin(k * Math.PI * 3) * 0.06));
        m.rot = 0;
        break;
      }
      case 'chunkNotFair': {
        // it comes off, tries to split, and some crumbs are left over: back on it goes
        const piece: Piece = { slot: -1, size: typed, x: m.x - m.rx * 0.4, y: m.y, k: 0.7, rot: 0 };
        this.pieces.push(piece);
        const x1 = this.mx;
        const y1 = this.area.y + 268;
        const x0 = piece.x;
        const y0 = piece.y;
        await scope.run(
          320,
          (k) => {
            piece.x = x0 + (x1 - x0) * k;
            piece.y = y0 + (y1 - y0) * k;
            piece.k = 0.7 + 0.3 * k;
          },
          ease.outQuad,
        );
        await scope.run(480, (k) => (piece.rot = Math.sin(k * Math.PI * 4) * 0.22));
        piece.rot = 0;
        const over = typed % s.divisor;
        const note = { text: `${over} …`, x: x1 + 96, y: y1, k: 0 };
        this.note = note;
        await scope.run(220, (k) => (note.k = k), ease.outBack);
        await scope.wait(900);
        await scope.run(
          300,
          (k) => {
            piece.x = x1 + (x0 - x1) * k;
            piece.y = y1 + (y0 - y1) * k;
            piece.k = 1 - 0.5 * k;
            note.k = 1 - k;
          },
          ease.inQuad,
        );
        this.note = null;
        this.pieces = this.pieces.filter((p) => p !== piece);
        break;
      }
      case 'shareTooSmall':
      case 'shareTooBig': {
        const piece = this.pieces.find((p) => p.size > 0 && p.slot >= 0);
        const size = piece?.size ?? mon.left;
        const from = piece ?? { x: m.x, y: m.y };
        const full = typed > 0 ? Math.min(this.seats.length, Math.floor(size / typed)) : 0;
        const temp: Tag[] = [];
        for (let i = 0; i < full; i++) {
          const b = this.seats[i] as Seat;
          hooks.lump?.(i + 1);
          await this.fly(scope, from.x, from.y, b.x, this.tagY(b, b.tags.length), 15);
          const tag: Tag = { text: String(typed), k: 1 };
          temp.push(tag);
          b.tags.push(tag);
        }
        if (full < this.seats.length) {
          // it ran out: the ones whose plates stayed empty are not pleased
          const dry = this.seats.slice(full);
          for (const b of dry) void b.eater.react(scope, 'oops');
          await scope.run(700, (k) => {
            for (const b of dry) b.shake = Math.sin(k * Math.PI * 5) * 6 * (1 - k);
          });
        } else if (piece) {
          // every plate has its share and there is still some of the chunk left
          await scope.run(700, (k) => (piece.rot = Math.sin(k * Math.PI * 4) * 0.2 * (1 - k)));
          piece.rot = 0;
        }
        await scope.wait(500);
        for (const b of this.seats) b.tags = b.tags.filter((t) => !temp.includes(t));
        break;
      }
      case 'restTooBig': {
        // that many could still be shared: one more crumb hops onto every plate, and the plates shake for more
        const drops = this.loose(typed, 0);
        this.drops = drops;
        await scope.run(
          240,
          (k) => {
            for (const d of drops) d.k = k;
          },
          ease.outBack,
        );
        await Promise.all(
          this.seats.map((b, i) => {
            const d = drops[i];
            if (!d) return Promise.resolve();
            const from = { x: d.x, y: d.y };
            return scope.wait(i * 80).then(() =>
              scope.run(
                320,
                (k) => {
                  d.x = from.x + (b.x - from.x) * k;
                  d.y = from.y + (b.y - 12 - from.y) * k - Math.sin(k * Math.PI) * 50;
                },
                ease.inOutQuad,
              ),
            );
          }),
        );
        await scope.run(500, (k) => {
          for (const b of this.seats) b.shake = Math.sin(k * Math.PI * 5) * 5 * (1 - k);
        });
        await scope.wait(500);
        this.drops = [];
        break;
      }
      case 'wrongLeft': {
        // the chunk and the number typed for what is left, against the food as it was: it tips
        const last = this.pieces[this.pieces.length - 1];
        const chunk = rest ? rest.share * s.divisor : (last?.size ?? 0);
        const whole = rest ? rest.size : mon.left;
        if (!rest) m.belly = String(typed);
        const balance = {
          left: rest ? `${rest.share} × ${s.divisor} + ${typed}` : `${chunk} + ${typed}`,
          right: String(whole),
          tilt: 0,
        };
        this.balance = balance;
        const way = chunk + typed > whole ? -1 : 1;
        await scope.run(700, (k) => (balance.tilt = way * 0.16 * Math.sin((k * Math.PI) / 2)), ease.outBack);
        await scope.wait(1100);
        this.balance = null;
        break;
      }
      case 'wrongTotal': {
        // the count goes on past the typed number, or stops short of it. The number stands above the plates,
        // clear of the shares it is about: the food is gone by now, and that part of the page is empty
        const note = { text: String(typed), x: this.mx, y: this.area.y + 250, k: 0 };
        this.note = note;
        await scope.run(220, (k) => (note.k = k), ease.outBack);
        await scope.run(600, (k) => (note.x = this.mx + Math.sin(k * Math.PI * 5) * 8 * (1 - k)));
        note.text = `${typed} …`;
        await scope.wait(700);
        this.note = null;
        break;
      }
      default: {
        // nothing, or all of it: the pencil taps the food and nothing comes off
        const pencil = { x: m.x, y: m.y - m.ry - 60, alpha: 1 };
        this.pencil = pencil;
        for (let i = 0; i < 2; i++) {
          await scope.run(160, (k) => (pencil.y = m.y - m.ry - 60 + k * 46), ease.inQuad);
          await scope.run(160, (k) => (pencil.y = m.y - m.ry - 14 - k * 46), ease.outQuad);
        }
        this.pencil = null;
      }
    }
    await scope.wait(200);
  }

  /** The sum is done: the plates stay a moment, then everything leaves. */
  async leave(scope: Scope): Promise<void> {
    await scope.wait(700);
    await scope.run(420, (k) => (this.away = k), ease.inQuad);
    this.clear();
  }

  // ---------- frame by frame ----------

  update(dt: number): void {
    if (this.empty) return;
    this.monster.update(dt);
    for (const b of this.seats) b.eater.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, pagePx: number): void {
    const s = this.scene;
    if (!s || this.empty) return;
    const a = this.area;
    ctx.save();
    ctx.globalAlpha = 1 - this.away;
    // the ones who get a share: each holds up a plate, and the shares pile up on it
    const villain = this.monster instanceof Eraser;
    for (const b of this.seats) {
      const x = b.x + b.shake;
      b.eater.x = x;
      b.eater.draw(ctx, pagePx);
      const half = Math.min(b.w * 0.46, 15 + b.eater.size * 0.5);
      ctx.save();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      if (villain) {
        // what comes off the Eraser is colour, not cake: it goes into a paint pot
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.moveTo(x - half * 0.8, b.y - 12);
        ctx.lineTo(x + half * 0.8, b.y - 12);
        ctx.lineTo(x + half * 0.64, b.y + 8);
        ctx.lineTo(x - half * 0.64, b.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = this.colour;
        ctx.beginPath();
        ctx.ellipse(x, b.y - 12, half * 0.8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        this.plate(ctx, x, b.y, half, b.eater.size);
      }
      ctx.restore();
      b.tags.forEach((t, i) => {
        this.portion(ctx, x, this.tagY(b, i), t.text, t.k, b.scale);
      });
      if (b.total) this.portion(ctx, x, this.tagY(b, 0) - 2, b.total.text, b.total.k, 0.9, true);
    }
    // what is cut, with its dotted lines while a guided cut is asked
    const m = this.monster;
    if (m.alpha > 0) {
      m.draw(ctx);
      const left = s.monster.left;
      if (s.notches.length && left > 0 && m.belly !== '?') {
        ctx.save();
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        /** Where each line leaves the top of what is cut. */
        const tops: number[] = [];
        s.notches.forEach((n) => {
          const x = m.x - m.rx + (n / left) * 2 * m.rx;
          if (m instanceof Eraser) {
            // white does not show on rubber: the line is dark there, and white across the sleeve
            const h = m.ry;
            const sleeve = [m.y + m.ry * 0.07, m.y + m.ry * 0.81] as const;
            ctx.strokeStyle = C.ink;
            ctx.beginPath();
            ctx.moveTo(x, m.y - h);
            ctx.lineTo(x, sleeve[0]);
            ctx.moveTo(x, sleeve[1]);
            ctx.lineTo(x, m.y + h);
            ctx.stroke();
            // faint, so that the number on the sleeve still reads through it
            ctx.strokeStyle = 'rgba(255, 253, 246, 0.5)';
            ctx.beginPath();
            ctx.moveTo(x, sleeve[0]);
            ctx.lineTo(x, sleeve[1]);
            ctx.stroke();
            tops.push(m.y - h);
          } else {
            // food is light in one place and dark in another: a white line with a dark one under it shows on both
            const { top, bottom } = m.span(x - m.x);
            // across the number the line goes faint, so that the number still reads through it
            const band = m.band ?? { top: bottom, bottom };
            for (const [colour, width] of [
              ['rgba(34, 29, 43, 0.5)', 5.5],
              [C.white, 3],
            ] as const) {
              ctx.strokeStyle = colour;
              ctx.lineWidth = width;
              ctx.beginPath();
              ctx.moveTo(x, m.y + top);
              ctx.lineTo(x, m.y + Math.max(top, band.top));
              ctx.moveTo(x, m.y + Math.min(bottom, band.bottom));
              ctx.lineTo(x, m.y + bottom);
              ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(255, 253, 246, 0.42)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(x, m.y + Math.max(top, band.top));
            ctx.lineTo(x, m.y + Math.min(bottom, band.bottom));
            ctx.stroke();
            tops.push(m.y + top);
          }
        });
        ctx.restore();
        // The number is what the line is for, so it is written large, on a slip of paper that reads on any
        // page and over the horns of the Evil Eraser. Lines can lie closer together than a number is
        // wide: the numbers then stand in rows, each with a thread down to its own line.
        const xs = s.notches.map((n) => m.x - m.rx + (n / left) * 2 * m.rx);
        const { size, rows } = labelRows(xs, s.notches);
        const k = size / LABEL;
        const slipY = (i: number) => m.y - m.ry - 7 - 36 * k - (rows[i] ?? 0) * 40 * k;
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 29, 43, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        xs.forEach((x, i) => {
          const from = slipY(i) + 36 * k;
          const to = (tops[i] ?? from) - 3;
          if (to - from > 6) {
            ctx.moveTo(x, from);
            ctx.lineTo(x, to);
          }
        });
        ctx.stroke();
        ctx.fillStyle = C.white;
        ctx.strokeStyle = 'rgba(34, 29, 43, 0.55)';
        xs.forEach((x, i) => {
          const wide = slipWidth(s.notches[i] ?? 0, size);
          roundRectPath(ctx, x - wide / 2, slipY(i), wide, 36 * k, 10 * k);
          ctx.fill();
          ctx.stroke();
        });
        ctx.restore();
        xs.forEach((x, i) => {
          drawText(ctx, String(s.notches[i]), x, slipY(i) + 19 * k, {
            size,
            weight: 700,
            font: FONT_NUM,
            color: C.ink,
          });
        });
      }
    }
    for (const p of this.pieces) {
      const r = this.radius(p.size, s.monster.whole) * p.k;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = this.ink;
      if (m instanceof Eraser) {
        // a block cut off the Eraser, with the colour he rubbed out showing on the cut face
        roundRectPath(ctx, -r * 1.2, -r * 0.86, r * 2.4, r * 1.72, r * 0.26);
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = this.colour;
        ctx.fillRect(-r * 1.2, -r, r * 0.5, r * 2);
        ctx.restore();
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else drawPiece(ctx, this.food, this.colour, r);
      ctx.restore();
      drawText(ctx, String(p.size), p.x + r * 0.12, p.y + 1, {
        size: Math.min(30, r * 0.8),
        weight: 700,
        font: FONT_NUM,
        color: '#ffffff',
      });
    }
    ctx.fillStyle = this.ink;
    for (const l of this.lumps) {
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.note) this.tag(ctx, this.note.x, this.note.y, this.note.text, this.note.k, 1);
    if (this.pencil) this.drawPencil(ctx, this.pencil.x, this.pencil.y, this.pencil.alpha);
    if (this.balance) this.drawBalance(ctx);
    if (s.ladder.length) this.drawLadder(ctx, s);
    this.drawJar(ctx);
    if (this.showLayout || s.level >= 4)
      this.drawLayout(ctx, s.layout, a.x + SCENE_W + 14, a.y + 6, a.w - SCENE_W - 14);
    ctx.restore();
  }

  /** A plate seen a little from above, with a blue rim and a foot, and the two arms that hold it up. */
  private plate(ctx: CanvasRenderingContext2D, x: number, y: number, half: number, size: number): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.ink;
    for (const s of [-1, 1]) {
      // from the side of the creature up to the rim, and a round hand under it
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x + s * size * 0.3, y + 14 + size * 0.42);
      ctx.quadraticCurveTo(x + s * half * 1.06, y + 14 + size * 0.36, x + s * half * 0.74, y + 11);
      ctx.stroke();
    }
    ctx.lineWidth = 2.5;
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.bezierCurveTo(x - half * 0.8, y + 12, x - half * 0.42, y + 13, x - half * 0.36, y + 14);
    ctx.lineTo(x + half * 0.36, y + 14);
    ctx.bezierCurveTo(x + half * 0.42, y + 13, x + half * 0.8, y + 12, x + half, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.ellipse(x, y, half, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, half * 0.82, 5.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.white;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + s * half * 0.74, y + 10, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /** A share on a plate, or in a paint pot: a slice of what is cut, or a lump of the Eraser. */
  private portion(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    k: number,
    scale: number,
    total = false,
  ): void {
    if (this.rubber) this.tag(ctx, x, y, text, k, scale, total ? deep(this.colour) : this.ink);
    else if (k > 0) drawSlice(ctx, this.food, deep(this.colour), x, y, 37 * k * scale, text);
  }

  private tag(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    k: number,
    scale: number,
    color: string = this.ink,
  ): void {
    if (k <= 0) return;
    // a piece with its number on it: a slab, like what it was cut from
    const w = (16 + text.length * 7) * k * scale * 2.3;
    const h = (17 * k * scale + 2) * 1.86;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.6)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, x - w / 2, y - h / 2, w, h, Math.min(h * 0.34, 12));
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawText(ctx, text, x, y + 1, { size: 27 * k * scale, weight: 700, font: FONT_NUM, color: '#ffffff' });
  }

  private drawPencil(ctx: CanvasRenderingContext2D, x: number, y: number, alpha: number): void {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = C.yellow;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.rect(-7, -74, 14, 60);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f7c59f';
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(0, 0);
    ctx.lineTo(7, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.pink;
    ctx.fillRect(-7, -84, 14, 10);
    ctx.strokeRect(-7, -84, 14, 10);
    ctx.restore();
  }

  private drawBalance(ctx: CanvasRenderingContext2D): void {
    const b = this.balance;
    if (!b) return;
    const x = this.mx;
    const y = this.area.y + 330;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 62);
    ctx.moveTo(-34, 62);
    ctx.lineTo(34, 62);
    ctx.stroke();
    ctx.rotate(b.tilt);
    ctx.beginPath();
    ctx.moveTo(-150, 0);
    ctx.lineTo(150, 0);
    ctx.stroke();
    ctx.restore();
    const dy = Math.sin(b.tilt) * 150;
    this.tag(ctx, x - 150, y - dy - 24, b.left, 1, 0.9);
    this.tag(ctx, x + 150, y + dy - 24, b.right, 1, 0.9);
  }

  /** Stip's jar of leftovers, and the ones still waiting beside it. */
  private drawJar(ctx: CanvasRenderingContext2D): void {
    if (!this.hasRest && this.jar === 0 && !this.drops.length) return;
    const j = this.jarAt;
    const pop = 1 + this.jarPop * 0.12;
    ctx.save();
    ctx.translate(j.x, j.y);
    ctx.scale(pop, pop);
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.ink;
    ctx.fillStyle = 'rgba(255, 253, 246, 0.72)';
    roundRectPath(ctx, -30, -26, 60, 70, 14);
    ctx.fill();
    ctx.stroke();
    // what is in it: a heap of crumbs, as many as fit
    ctx.fillStyle = this.ink;
    const shown = Math.min(this.jar, 18);
    for (let i = 0; i < shown; i++) {
      const row = Math.floor(i / 4);
      ctx.beginPath();
      ctx.arc(-18 + (i % 4) * 12 + (row % 2) * 4, 34 - row * 11, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = C.yellow;
    roundRectPath(ctx, -34, -38, 68, 14, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (this.jar > 0)
      drawText(ctx, String(this.jar), j.x, j.y + 62, { size: 24, weight: 700, font: FONT_NUM, color: C.ink });
    for (const d of this.drops) {
      if (d.k <= 0) continue;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.k, d.k);
      // a crumb: a small lump, a little lighter on one side
      ctx.fillStyle = this.ink;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.beginPath();
      ctx.arc(-3, -3, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** Stip's ladder: a button in the corner, and the rungs when it is open. */
  private drawLadder(ctx: CanvasRenderingContext2D, s: DivisionScene): void {
    const a = this.area;
    ctx.save();
    ctx.translate(a.x + 44, a.y + 44);
    ctx.fillStyle = this.ladderOpen ? '#ffe9b0' : '#fffdf2';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    roundRectPath(ctx, -38, -38, 76, 76, 14);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -26);
    ctx.lineTo(-14, 26);
    ctx.moveTo(14, -26);
    ctx.lineTo(14, 26);
    for (const y of [-16, 0, 16]) {
      ctx.moveTo(-14, y);
      ctx.lineTo(14, y);
    }
    ctx.stroke();
    ctx.restore();
    if (!this.ladderOpen) return;
    const rungs = [...s.ladder].reverse();
    const step = Math.min(44, 330 / rungs.length);
    const w = 250;
    const h = rungs.length * step + 30;
    ctx.save();
    ctx.translate(a.x + 14 + w / 2, a.y + 96 + h / 2);
    drawCard(ctx, w, h);
    rungs.forEach((r, i) => {
      drawText(ctx, `${r.times} × ${s.divisor} = ${r.value}`, 0, -h / 2 + 15 + (i + 0.5) * step, {
        size: Math.min(28, step * 0.66),
        weight: 700,
        font: FONT_NUM,
        color: C.ink,
      });
    });
    ctx.restore();
  }

  /**
   * The written layout: the sum, the roof of every cut with its two numbers, a line for every share and
   * the total. '?' is the box being asked, '_' a blank still to come.
   */
  private drawLayout(
    ctx: CanvasRenderingContext2D,
    lines: LayoutLine[],
    x: number,
    y: number,
    w: number,
  ): void {
    if (!lines.length) return;
    // a sum that needs no cut: the sum and its one share are the same line, so it is written once
    const [head, only] = lines;
    if (
      lines.length === 2 &&
      head?.type === 'head' &&
      only?.type === 'share' &&
      head.cells.slice(0, 3).join(' ') === only.cells.slice(0, 3).join(' ')
    )
      lines = [only];
    const lh = Math.min(46, 500 / Math.max(lines.length, 6));
    let size = Math.min(31, lh * 0.7);
    const h = lines.length * lh + 44;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2 + 8);
    drawCard(ctx, w, h);
    ctx.restore();
    ctx.save();
    const word = (t: string): string => (t === 'rest' ? this.restWord : t);
    const width = (t: string): number =>
      t === '?' || t === '_' ? size * 1.5 : ctx.measureText(word(t)).width;
    /** How far the lines reach to the left and to the right of the '=' column, at the size in hand. */
    const sides = (): { left: number; after: number; gap: number } => {
      ctx.font = `700 ${size}px ${FONT_NUM}`;
      const gap = size * 0.34;
      let left = 0;
      let after = 0;
      let headBefore = 0;
      let first = 0;
      let part = 0;
      for (const line of lines) {
        if (line.type === 'parts' && line.depth === 0) part = Math.max(part, width(line.cells[0]));
        if (line.type !== 'head' && line.type !== 'share' && line.type !== 'total') continue;
        const at = line.cells.indexOf('=');
        const before = at < 0 ? line.cells : line.cells.slice(0, at);
        const right = at < 0 ? [] : line.cells.slice(at + 1);
        const reach = before.reduce((sum, c) => sum + width(c) + gap, 0) + line.sub * 12;
        if (line.type === 'head') {
          headBefore = reach;
          first = width(before[0] ?? '');
        }
        left = Math.max(left, reach + gap * 2);
        after = Math.max(
          after,
          right.reduce((sum, c) => sum + width(c) + gap, 0),
        );
      }
      // the first roof hangs under the sum's first number: its left number must stay on the card too
      if (part > 0) left = Math.max(left, gap * 2 + headBefore - first / 2 + size * 1.5 + part / 2);
      return { left, after, gap };
    };
    // a line too long for the card is written smaller, all lines with it
    let m = sides();
    const need = m.left + m.after + m.gap * 2 + 30;
    if (need > w) {
      size *= w / need;
      m = sides();
    }
    const gap = m.gap;
    // the '=' column: at three fifths of the card, or wherever the longest line needs it
    const eq = Math.min(Math.max(x + w * 0.6, x + 14 + m.left), x + w - 15 - m.after - gap * 2);
    const cell = (text: string, cx: number, cy: number, align: 'left' | 'right' | 'center'): number => {
      const tw = width(text);
      const left = align === 'left' ? cx : align === 'right' ? cx - tw : cx - tw / 2;
      if (text === '?') {
        ctx.strokeStyle = C.coral;
        ctx.lineWidth = 3;
        roundRectPath(ctx, left, cy - size * 0.58, tw, size * 1.16, 6);
        ctx.stroke();
      } else if (text === '_') {
        ctx.strokeStyle = 'rgba(34, 29, 43, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(left + 3, cy + size * 0.5);
        ctx.lineTo(left + tw - 3, cy + size * 0.5);
        ctx.stroke();
      } else {
        const rest = text === 'rest';
        drawText(ctx, word(text), left + tw / 2, cy + 1, {
          size,
          weight: 700,
          font: FONT_NUM,
          color: rest ? C.pencil : C.ink,
        });
      }
      return tw;
    };
    /** An equation with its '=' on the shared column. Returns the middle of its first number. */
    const equation = (cells: string[], cy: number, dx: number): number => {
      const at = cells.indexOf('=');
      const before = at < 0 ? cells : cells.slice(0, at);
      const after = at < 0 ? [] : cells.slice(at + 1);
      let right = eq + dx - gap * 2;
      let first = right;
      for (let i = before.length - 1; i >= 0; i--) {
        const tw = cell(before[i] as string, right, cy, 'right');
        if (i === 0) first = right - tw / 2;
        right -= tw + gap;
      }
      if (at >= 0) drawText(ctx, '=', eq + dx, cy + 1, { size, weight: 700, font: FONT_NUM, color: C.ink });
      let left = eq + dx + gap * 2;
      for (const c of after) left += cell(c, left, cy, 'left') + gap;
      return first;
    };
    let cy = y + 30 + lh / 2;
    /** Where the roofs hang: the middle of the number each one is under, by depth. */
    const anchor: number[] = [];
    const spread = size * 1.5;
    for (const line of lines) {
      const dx = line.sub * 12;
      if (line.type === 'head') {
        anchor.length = 0;
        anchor[0] = equation(line.cells, cy, dx);
      } else if (line.type === 'roof') {
        const ax = anchor[line.depth] ?? eq - 60;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax - spread * 0.7, cy + lh * 0.3);
        ctx.lineTo(ax, cy - lh * 0.3);
        ctx.lineTo(ax + spread * 0.7, cy + lh * 0.3);
        ctx.stroke();
      } else if (line.type === 'parts') {
        const ax = anchor[line.depth] ?? eq - 60;
        cell(line.cells[0], ax - spread, cy, 'center');
        cell(line.cells[1], ax + spread, cy, 'center');
        anchor[line.depth + 1] = ax + spread;
      } else equation(line.cells, cy, dx);
      cy += lh;
    }
    ctx.restore();
  }
}
