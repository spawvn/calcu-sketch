/**
 * The picture of a skill's exercise on the page (docs/GROUPS.md §3): a sheet of paper taped over the scene,
 * with the story of the sum written on it and its picture under that. Numbers that are typed land in their
 * places in the picture. What the picture is, is data (src/core/skills/types.ts); how each kind is drawn is in
 * src/mechanics/models.
 */
import type { Rect } from '../core/layout';
import type { Model, Say } from '../core/skills/types';
import { FONT_TALK, roundRectPath } from '../engine/paper';
import { C } from '../engine/sketch';
import { ease, type Scope } from '../engine/tween';
import { painterOf } from './models';
import { type ModelState, wrap } from './models/kit';

export interface ModelSetup {
  model: Model | null;
  /** The story of the sum, as text. */
  story: string | null;
  /** The slots of all the steps of the exercise, in order. */
  slots: readonly (string | null)[];
  /** The numbers typed for the steps that are done. */
  values: readonly number[];
  /** Which step is in hand, from 0. */
  at: number;
}

const STORY_SIZE = 31;
const STORY_LINE = 38;

export class ModelView {
  empty = true;
  private model: Model | null = null;
  private story: string | null = null;
  private lines: string[] | null = null;
  private slots: readonly (string | null)[] = [];
  private values: Record<string, number> = {};
  private active: string | null = null;
  private asked = new Set<string>();
  private pop: { slot: string; k: number } | null = null;
  private time = 0;
  private appear = 1;
  private away = 0;

  constructor(
    private area: Rect,
    private words: (say: Say) => string,
  ) {}

  /** Puts an exercise on the page as it stands: the steps that are done have their numbers in place. */
  setup(s: ModelSetup): void {
    this.model = s.model;
    this.story = s.story;
    this.lines = null;
    this.slots = s.slots;
    this.asked = new Set(s.slots.filter((x): x is string => x !== null));
    this.values = {};
    s.values.forEach((v, i) => {
      const name = s.slots[i];
      if (name) this.values[name] = v;
    });
    this.active = s.slots[s.at] ?? null;
    this.pop = null;
    this.time = 0;
    this.away = 0;
    this.appear = 1;
    this.empty = !s.model && !s.story;
  }

  clear(): void {
    this.model = null;
    this.story = null;
    this.lines = null;
    this.empty = true;
    this.values = {};
    this.active = null;
    this.pop = null;
  }

  /** The sheet slides onto the page. */
  async enter(scope: Scope): Promise<void> {
    if (this.empty) return;
    this.appear = 0;
    await scope.run(300, (k) => (this.appear = k), ease.outCubic);
    this.appear = 1;
  }

  /** The step in hand is another one now: its place in the picture is the one that asks. */
  point(at: number): void {
    this.active = this.slots[at] ?? null;
  }

  /** A step was done: its number lands in its place. True when the picture has a place for it. */
  async land(scope: Scope, at: number, value: number): Promise<boolean> {
    const name = this.slots[at];
    this.active = null;
    if (!name || this.empty || !this.model) return false;
    this.values = { ...this.values, [name]: value };
    const pop = { slot: name, k: 0 };
    this.pop = pop;
    await scope.run(300, (k) => (pop.k = k));
    if (this.pop === pop) this.pop = null;
    return true;
  }

  /** The sheet is taken off the page. */
  async leave(scope: Scope): Promise<void> {
    if (this.empty) return;
    await scope.run(360, (k) => (this.away = k), ease.inQuad);
    this.clear();
    this.away = 0;
  }

  update(dt: number): void {
    this.time += dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.empty) return;
    const a = this.area;
    const pad = 26;
    if (this.story && !this.lines) this.lines = wrap(ctx, this.story, a.w - 2 * pad - 20, STORY_SIZE);
    const lines = this.lines ?? [];
    const storyH = lines.length ? lines.length * STORY_LINE + 14 : 0;
    // a story alone needs a small sheet; a picture takes the room there is
    const h = this.model ? a.h : Math.min(a.h, storyH + 2 * pad);
    const sheet: Rect = { x: a.x, y: a.y + (this.model ? 0 : 40), w: a.w, h };
    const state: ModelState = {
      values: this.values,
      active: this.active,
      asked: this.asked,
      time: this.time,
      pop: this.pop,
      words: this.words,
    };
    ctx.save();
    // it comes down from above, a little crooked, and leaves to the right
    const k = this.appear;
    ctx.globalAlpha *= Math.min(1, k * 1.4) * (1 - this.away);
    ctx.translate(this.away * (a.w + 200), (1 - k) * -60);
    const cx = sheet.x + sheet.w / 2;
    const cy = sheet.y + sheet.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((-0.35 + (1 - k) * -2) * (Math.PI / 180));
    ctx.translate(-cx, -cy);
    // the sheet, with the shadow of paper that lies on paper
    ctx.save();
    ctx.shadowColor = 'rgba(34, 29, 43, 0.22)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    roundRectPath(ctx, sheet.x, sheet.y, sheet.w, sheet.h, 20);
    ctx.fillStyle = C.white;
    ctx.fill();
    ctx.restore();
    roundRectPath(ctx, sheet.x, sheet.y, sheet.w, sheet.h, 20);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(34, 29, 43, 0.55)';
    ctx.stroke();
    // two bits of tape
    ctx.fillStyle = 'rgba(255, 201, 60, 0.75)';
    for (const tx of [sheet.x + 70, sheet.x + sheet.w - 150]) {
      ctx.save();
      ctx.translate(tx, sheet.y - 2);
      ctx.rotate(tx < cx ? -0.06 : 0.05);
      ctx.fillRect(0, -11, 80, 22);
      ctx.restore();
    }
    ctx.font = `400 ${STORY_SIZE}px ${FONT_TALK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.ink;
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, sheet.y + pad + STORY_LINE / 2 + i * STORY_LINE);
    });
    if (this.model) {
      const paint = painterOf(this.model);
      const inner: Rect = {
        x: sheet.x + pad,
        y: sheet.y + pad + storyH,
        w: sheet.w - 2 * pad,
        h: sheet.h - 2 * pad - storyH,
      };
      paint?.(ctx, this.model, inner, state);
    }
    ctx.restore();
  }
}
