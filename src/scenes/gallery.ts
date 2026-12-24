/**
 * The picture gallery (`?debug&screen=gallery`): the pictures of the skills, six to a page, each made from a
 * real exercise. For looking at every kind of picture with real numbers in it; the live game never opens it.
 */
import { signal } from '@preact/signals';
import type { Rect } from '../core/layout';
import { createRng } from '../core/rng';
import { SKILLS } from '../core/skills/registry';
import type { Exercise } from '../core/skills/types';
import { drawText, FONT_NUM } from '../engine/paper';
import type { Scene } from '../engine/stage';
import { tSay } from '../i18n';
import { ModelView } from '../mechanics/model';

const SHEET: Rect = { x: 0, y: 0, w: 860, h: 560 };
export const PER_PAGE = 6;

export interface Shown {
  skill: string;
  level: number;
  support: 'see' | 'bare';
}

/** Every level of every skill that has a picture, in the order of the lines. */
export function galleryList(only: string | null): Shown[] {
  const out: Shown[] = [];
  for (const [id, skill] of SKILLS) {
    if (only && !id.startsWith(only)) continue;
    for (let level = 1; level <= skill.levels; level++) {
      const support = skill.pictured(level) ? 'see' : 'bare';
      const ex = skill.make(level, support, createRng(`gallery:${id}:${level}:1`));
      if (ex.model || ex.story) out.push({ skill: id, level, support });
    }
  }
  return out;
}

export class GalleryScene implements Scene {
  readonly from = signal(0);
  /** How many of the steps are done: 0 none, 1 half of them, 2 all. */
  readonly fill = signal(1);
  readonly seed = signal(1);
  readonly list: Shown[];
  private views: { view: ModelView; label: string }[] = [];

  /** One picture at its real size instead of six small ones. */
  readonly big: boolean;

  constructor(only: string | null, from: number, fill: number, seed: number, big = false) {
    this.big = big;
    this.list = galleryList(only);
    this.from.value = Math.max(0, Math.min(from, Math.max(0, this.list.length - 1)));
    this.fill.value = fill;
    this.seed.value = seed;
    this.build();
  }

  get per(): number {
    return this.big ? 1 : PER_PAGE;
  }

  build(): void {
    this.views = this.list.slice(this.from.value, this.from.value + this.per).map((s) => {
      const skill = SKILLS.get(s.skill);
      const ex: Exercise | undefined = skill?.make(
        s.level,
        s.support,
        createRng(`gallery:${s.skill}:${s.level}:${this.seed.value}`),
      );
      const view = new ModelView(SHEET, tSay);
      if (ex) {
        const steps = ex.steps.length;
        const done = this.fill.value === 0 ? 0 : this.fill.value === 1 ? Math.floor(steps / 2) : steps;
        view.setup({
          model: ex.model,
          story: ex.story ? tSay(ex.story) : null,
          slots: ex.steps.map((x) => x.slot),
          values: ex.steps.slice(0, done).map((x) => x.expected),
          at: done,
        });
      }
      return { view, label: `${s.skill}  ${s.level}  ${s.support}  (${ex?.steps.length ?? 0})` };
    });
  }

  page(by: number): void {
    const next = this.from.value + by * this.per;
    if (next < 0 || next >= this.list.length) return;
    this.from.value = next;
    this.build();
  }

  cycleFill(): void {
    this.fill.value = (this.fill.value + 1) % 3;
    this.build();
  }

  nextSeed(): void {
    this.seed.value += 1;
    this.build();
  }

  update(dt: number): void {
    for (const v of this.views) v.view.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.views.forEach(({ view, label }, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      ctx.save();
      if (this.big) ctx.translate(70, 120);
      else {
        ctx.translate(40 + col * 470, 40 + row * 325);
        ctx.scale(0.52, 0.52);
      }
      view.draw(ctx);
      drawText(ctx, label, 430, 592, { size: 30, weight: 700, font: FONT_NUM });
      ctx.restore();
    });
  }
}
