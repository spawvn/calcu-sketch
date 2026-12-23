/**
 * Small things that fly: drops of paint from a dab, confetti at a payoff. They live in page units, fall
 * with a little gravity and fade out. Deterministic from the seed they are made with.
 */

import { createRng, type Rng } from '../core/rng';
import { isCalm } from './calm';

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  age: number;
  color: string;
  spin: number;
  rot: number;
  shape: 'drop' | 'paper';
}

const MAX = 90;

export class Particles {
  private bits: Bit[] = [];
  private rng: Rng;

  constructor(seed = 5) {
    this.rng = createRng(seed);
  }

  get count(): number {
    return this.bits.length;
  }

  /** Drops of paint thrown out from a point. */
  splash(x: number, y: number, color: string, n = 9, power = 1): void {
    for (let i = 0; i < n; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const v = (0.12 + this.rng.next() * 0.32) * power;
      this.add({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 0.18 * power,
        r: 4 + this.rng.next() * 7,
        life: 480 + this.rng.next() * 380,
        age: 0,
        color,
        spin: 0,
        rot: 0,
        shape: 'drop',
      });
    }
  }

  /** Scraps of coloured paper falling over the page from above. */
  confetti(colors: readonly string[], n = 36, width = 1000): void {
    // calm mode: a third of the paper
    const count = isCalm() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      this.add({
        x: this.rng.next() * width,
        y: -20 - this.rng.next() * 240,
        vx: (this.rng.next() - 0.5) * 0.08,
        vy: 0.16 + this.rng.next() * 0.22,
        r: 9 + this.rng.next() * 8,
        life: 2400 + this.rng.next() * 1600,
        age: 0,
        color: colors[i % colors.length] as string,
        spin: (this.rng.next() - 0.5) * 0.012,
        rot: this.rng.next() * Math.PI,
        shape: 'paper',
      });
    }
  }

  private add(b: Bit): void {
    if (this.bits.length >= MAX) this.bits.shift();
    this.bits.push(b);
  }

  update(dt: number): void {
    if (!this.bits.length) return;
    for (const b of this.bits) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.shape === 'drop') b.vy += 0.0011 * dt;
      else {
        b.rot += b.spin * dt;
        b.vx += Math.sin(b.age / 260 + b.rot) * 0.00012 * dt;
      }
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.bits.length) return;
    ctx.save();
    for (const b of this.bits) {
      const k = b.age / b.life;
      ctx.globalAlpha = k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
      ctx.fillStyle = b.color;
      if (b.shape === 'drop') {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * (1 - k * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        // a scrap seen edge-on now and then, the way falling paper turns
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(b.age / 210 + b.rot)));
        ctx.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
