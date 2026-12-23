/**
 * The stage: one full-window canvas showing a desk, a sketchbook page and whatever scene is on the page.
 * It owns time (a root Scope), the layout, and pointer input translated into page units.
 */

import { BINDING_OUT, computeLayout, type Insets, type Layout, PAGE_H, PAGE_W } from '../core/layout';
import { isCalm } from './calm';
import { applyGrain, ctx2d, makeCanvas, roundRectPath } from './paper';
import { C } from './sketch';
import { ease, flushMicrotasks, Scope } from './tween';

/** How long a page takes to turn. */
const TURN_MS = 460;
/** How long a thump takes to settle. */
const JOLT_MS = 240;

export type PointerKind = 'pen' | 'touch' | 'mouse';

export interface PointerSample {
  /** Page units. */
  x: number;
  y: number;
  /** 0 to 1 as the device reports it. A device without pressure reports the same value all the time. */
  pressure: number;
  /** Milliseconds, from the event. */
  t: number;
}

export interface PagePointer extends PointerSample {
  type: 'down' | 'move' | 'up' | 'cancel';
  id: number;
  kind: PointerKind;
  /** Every sample since the last event, oldest first; the last one is this event. */
  samples: PointerSample[];
  /** True when the point is on the page. */
  inPage: boolean;
  /** How wide the contact is on screen, in points. A fingertip is small; a resting palm is not. */
  contact: number;
}

export interface Scene {
  enter?(stage: Stage): void;
  exit?(): void;
  update?(dt: number): void;
  /** Draws in page units (PAGE_W × PAGE_H), clipped to the page. */
  draw(ctx: CanvasRenderingContext2D, stage: Stage): void;
  /** Draws in points over everything, binding included. Rarely needed. */
  drawOverlay?(ctx: CanvasRenderingContext2D, stage: Stage): void;
  pointer?(ev: PagePointer): void;
  /** A quick press and release without much movement. */
  tap?(x: number, y: number, kind: PointerKind): void;
  /** The window changed size or turned: rebuild anything cached in pixels. */
  relayout?(stage: Stage): void;
}

export interface StageOptions {
  leftHanded?: boolean;
  /** Reads the system insets (status bar and so on). */
  insets?: () => Partial<Insets>;
}

export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly scope = new Scope();
  layout: Layout;
  dpr = 1;
  /** Milliseconds of game time since the stage was made. */
  time = 0;
  /** Multiplies time. The bot and the tests run fast; a player never notices this exists. */
  speed = 1;
  scene: Scene | null = null;
  /** True once a pen has touched the screen. Drawing surfaces then ignore fingers and palms. */
  penSeen = false;
  leftHanded: boolean;
  /** Called after every layout change. */
  onLayout: ((layout: Layout) => void) | null = null;
  /** Frame times of the last couple of seconds, for the debug panel. */
  readonly frameTimes: number[] = [];

  private desk: HTMLCanvasElement | null = null;
  private raf = 0;
  private last = 0;
  private pending = 0;
  private pumping = false;
  /**
   * Draws one frame in this many. For bots, which only want things to finish: on a slow renderer the
   * drawing is what game time waits for.
   */
  drawEvery = 1;
  private frameNo = 0;
  private insets: () => Partial<Insets>;
  private downs = new Map<number, { x: number; y: number; t: number; moved: boolean }>();
  /** The window size and insets the layout was last computed with, and when they were last looked at. */
  private insetsUsed = '';
  private insetsAt = 0;

  private windowNow(insets: Partial<Insets>): string {
    return `${window.innerWidth}x${window.innerHeight} ${JSON.stringify(insets)}`;
  }

  constructor(canvas: HTMLCanvasElement, options: StageOptions = {}) {
    this.canvas = canvas;
    this.ctx = ctx2d(canvas, true);
    this.leftHanded = options.leftHanded ?? false;
    this.insets = options.insets ?? (() => ({}));
    this.layout = computeLayout(window.innerWidth, window.innerHeight, {
      leftHanded: this.leftHanded,
      insets: this.insets(),
    });
    this.resize();
    this.listen();
  }

  // ---------- size ----------

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const insets = this.insets();
    this.insetsUsed = this.windowNow(insets);
    this.layout = computeLayout(w, h, { leftHanded: this.leftHanded, insets });
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.desk = null;
    this.turning = null;
    this.scene?.relayout?.(this);
    this.onLayout?.(this.layout);
    this.draw();
  }

  setLeftHanded(v: boolean): void {
    if (v === this.leftHanded) return;
    this.leftHanded = v;
    this.resize();
  }

  /** Device pixels per page unit: the resolution scene caches should be built at. */
  get pagePixelScale(): number {
    return this.layout.scale * this.dpr;
  }

  /** A canvas the size of the page in device pixels, with its context already scaled to page units. */
  makePageLayer(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const s = this.pagePixelScale;
    const canvas = makeCanvas(PAGE_W * s, PAGE_H * s);
    const ctx = ctx2d(canvas);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    return { canvas, ctx };
  }

  // ---------- scenes ----------

  /**
   * Shows another scene. With `turn` the page that was showing is turned over the binding like a sheet of the
   * sketchbook, and the new scene is found underneath.
   */
  setScene(scene: Scene | null, turn = false): void {
    this.turning = null;
    if (turn && this.scene && scene && !Stage.calm) {
      const { dpr, layout: l } = this;
      const w = Math.round(l.page.w * dpr);
      const h = Math.round(l.page.h * dpr);
      const snap = makeCanvas(w, h);
      ctx2d(snap).drawImage(
        this.canvas,
        Math.round(l.page.x * dpr),
        Math.round(l.page.y * dpr),
        w,
        h,
        0,
        0,
        w,
        h,
      );
      this.turning = { snap, k: 0 };
    }
    this.scene?.exit?.();
    this.scene = scene;
    scene?.enter?.(this);
    this.draw();
  }

  /** The sheet that is being turned away, and how far it is (0 to 1). */
  private turning: { snap: HTMLCanvasElement; k: number } | null = null;
  /** A thump: how far the page jolts, in points, and how long ago it began. */
  private jolt = { by: 0, t: 0 };

  /**
   * A thump the whole page feels: it jolts down by a few points and settles within a quarter of a second.
   * Not in calm mode. The buttons over the page stay where they are, so this is kept small.
   */
  thump(points = 2.5): void {
    if (isCalm()) return;
    this.jolt = { by: Math.min(5, Math.max(points, this.jolt.by * (1 - this.jolt.t / JOLT_MS))), t: 0 };
  }

  /** Where the jolt has the page now, in points below its place. */
  get joltNow(): number {
    const { by, t } = this.jolt;
    if (by === 0) return 0;
    const k = t / JOLT_MS;
    return by * Math.cos(k * Math.PI * 2.5) * (1 - k) * (1 - k);
  }
  /** True when the player's device asks for less motion: pages change without turning. */
  static get calm(): boolean {
    return isCalm();
  }

  private drawTurn(ctx: CanvasRenderingContext2D): void {
    const turn = this.turning;
    if (!turn) return;
    const { dpr, layout: l } = this;
    const { snap } = turn;
    const k = ease.inOutQuad(Math.min(1, turn.k));
    const x = Math.round(l.page.x * dpr);
    const y = Math.round(l.page.y * dpr);
    const across = Math.cos((k * Math.PI) / 2);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // the shadow the lifted sheet throws on the page underneath
    const edge = x + snap.width * across;
    const reach = Math.min(70 * dpr, x + snap.width - edge);
    if (reach > 1) {
      const g = ctx.createLinearGradient(edge, 0, edge + reach, 0);
      g.addColorStop(0, `rgba(11, 26, 32, ${0.3 * (1 - k)})`);
      g.addColorStop(1, 'rgba(11, 26, 32, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(edge, y, reach, snap.height);
    }
    // the sheet itself: hinged on the binding, its free edge lifting as it comes over
    ctx.transform(across, -0.05 * Math.sin(k * Math.PI), 0, 1, x, y);
    ctx.drawImage(snap, 0, 0);
    ctx.fillStyle = `rgba(11, 26, 32, ${0.3 * k})`;
    ctx.fillRect(0, 0, snap.width, snap.height);
    ctx.restore();
  }

  // ---------- time ----------

  start(): void {
    if (this.raf) return;
    this.last = 0;
    const frame = (ts: number) => {
      const real = this.last ? Math.min(100, ts - this.last) : 16;
      this.last = ts;
      this.frameTimes.push(real);
      if (this.frameTimes.length > 120) this.frameTimes.shift();
      // the system can report its status bar or the window's size late, without a resize event
      if (ts - this.insetsAt > 500) {
        this.insetsAt = ts;
        if (this.windowNow(this.insets()) !== this.insetsUsed) this.resize();
      }
      this.advance(real * this.speed);
      if (++this.frameNo % this.drawEvery === 0) this.draw();
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Moves game time on. Big jumps are cut into frame-sized steps so scripts keep their order. */
  advance(dt: number): void {
    if (dt <= 34) {
      this.step(dt);
      return;
    }
    this.pending = Math.min(this.pending + dt, 4000);
    void this.pump();
  }

  /**
   * Runs game time forward by `ms`, in order, as fast as the machine allows. For tests and the bot.
   * A bot that only wants things to finish can take bigger steps than a frame. `each` is called after every
   * step, so a test can watch something move without asking for a picture of every step.
   */
  async fastForward(ms: number, stepMs = 33, each?: () => void): Promise<void> {
    let left = ms;
    while (left > 0) {
      const d = Math.min(stepMs, left);
      left -= d;
      this.step(d);
      each?.();
      await flushMicrotasks();
    }
    this.draw();
  }

  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    // The frame that asked for this draws first. Its drawing time must not come out of the budget below,
    // or a slow renderer (a test browser at 2×) gets almost no game time per frame.
    await flushMicrotasks();
    const t0 = performance.now();
    const budget = this.speed > 1 ? 30 : 12;
    while (this.pending > 0 && performance.now() - t0 < budget) {
      const d = Math.min(this.pending, 33);
      this.pending -= d;
      this.step(d);
      await flushMicrotasks();
    }
    this.pumping = false;
  }

  private step(dt: number): void {
    this.time += dt;
    if (this.jolt.by !== 0) {
      this.jolt.t += dt;
      if (this.jolt.t >= JOLT_MS) this.jolt = { by: 0, t: 0 };
    }
    if (this.turning) {
      this.turning.k += dt / TURN_MS;
      if (this.turning.k >= 1) this.turning = null;
    }
    this.scope.update(dt);
    this.scene?.update?.(dt);
  }

  // ---------- drawing ----------

  private buildDesk(): HTMLCanvasElement {
    const { dpr, layout: l } = this;
    const c = makeCanvas(this.canvas.width, this.canvas.height);
    const ctx = ctx2d(c, true);
    ctx.fillStyle = C.desk;
    ctx.fillRect(0, 0, c.width, c.height);
    applyGrain(ctx, 0.3);
    // vignette
    const g = ctx.createRadialGradient(
      c.width / 2,
      c.height * 0.45,
      Math.min(c.width, c.height) * 0.45,
      c.width / 2,
      c.height * 0.45,
      Math.max(c.width, c.height) * 0.78,
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    // the page: a soft shadow, then paper
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.shadowColor = 'rgba(11,26,32,0.5)';
    ctx.shadowBlur = 24 * dpr;
    ctx.shadowOffsetY = 8 * dpr;
    ctx.fillStyle = C.paper;
    roundRectPath(ctx, l.page.x, l.page.y, l.page.w, l.page.h, 16 * l.scale);
    ctx.fill();
    ctx.restore();
    return c;
  }

  private drawBinding(ctx: CanvasRenderingContext2D): void {
    const n = Math.floor((PAGE_H - 60) / 54);
    const y0 = (PAGE_H - n * 54) / 2 + 27;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const cy = y0 + i * 54;
      ctx.fillStyle = C.deskDark;
      ctx.beginPath();
      ctx.ellipse(17, cy, 7, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [color, w, dy] of [
        ['#8d9aa1', 6.2, 1.6],
        ['#dfe5e8', 5, 0],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(19, cy + 1 + dy);
        ctx.bezierCurveTo(6, cy - 15 + dy, -(BINDING_OUT - 4), cy - 13 + dy, -(BINDING_OUT - 6), cy + 3 + dy);
        ctx.stroke();
      }
    }
  }

  draw(): void {
    const { ctx, dpr, layout: l } = this;
    if (!this.desk) this.desk = this.buildDesk();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.desk, 0, 0);
    const s = l.scale * dpr;
    ctx.setTransform(s, 0, 0, s, l.page.x * dpr, (l.page.y + this.joltNow) * dpr);
    if (this.scene) {
      ctx.save();
      roundRectPath(ctx, 0, 0, PAGE_W, PAGE_H, 16);
      ctx.clip();
      this.scene.draw(ctx, this);
      ctx.restore();
    }
    this.drawTurn(ctx);
    this.drawBinding(ctx);
    if (this.scene?.drawOverlay) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.scene.drawOverlay(ctx, this);
    }
  }

  // ---------- input ----------

  toPage(clientX: number, clientY: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [
      (clientX - r.left - this.layout.page.x) / this.layout.scale,
      (clientY - r.top - this.layout.page.y) / this.layout.scale,
    ];
  }

  private listen(): void {
    const c = this.canvas;
    const kindOf = (e: PointerEvent): PointerKind =>
      e.pointerType === 'pen' ? 'pen' : e.pointerType === 'touch' ? 'touch' : 'mouse';
    const sample = (e: PointerEvent): PointerSample => {
      const [x, y] = this.toPage(e.clientX, e.clientY);
      return { x, y, pressure: e.pressure, t: e.timeStamp };
    };
    const send = (type: PagePointer['type'], e: PointerEvent) => {
      const kind = kindOf(e);
      if (kind === 'pen') this.penSeen = true;
      const s = sample(e);
      let samples: PointerSample[] = [s];
      if (type === 'move' && typeof e.getCoalescedEvents === 'function') {
        const more = e.getCoalescedEvents();
        if (more.length > 1) samples = more.map(sample);
      }
      const inPage = s.x >= 0 && s.y >= 0 && s.x <= PAGE_W && s.y <= PAGE_H;
      const contact = kind === 'touch' ? Math.max(e.width || 0, e.height || 0) : 0;
      this.scene?.pointer?.({ ...s, type, id: e.pointerId, kind, samples, inPage, contact });

      // taps
      if (type === 'down')
        this.downs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false });
      const d = this.downs.get(e.pointerId);
      if (d && type === 'move' && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) d.moved = true;
      if (type === 'up' || type === 'cancel') {
        this.downs.delete(e.pointerId);
        if (d && type === 'up' && !d.moved && e.timeStamp - d.t < 450) this.scene?.tap?.(s.x, s.y, kind);
      }
    };
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        // a pointer that is already gone cannot be captured; nothing to do
      }
      send('down', e);
    });
    c.addEventListener('pointermove', (e) => {
      if (this.downs.has(e.pointerId)) send('move', e);
    });
    c.addEventListener('pointerup', (e) => send('up', e));
    c.addEventListener('pointercancel', (e) => send('cancel', e));
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 60));
  }
}
