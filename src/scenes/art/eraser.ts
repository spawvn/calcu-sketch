/**
 * The Evil Eraser: the one who rubbed the colour out of Scribbleland. A block of rubber in a paper sleeve, with
 * horns, a scowl, a pointed tail and a purple mist round him. He stands wherever the story's villain stands, in a
 * blot's place, so he has a blot's handles: where he is, how big, his mood, and the number on his belly, which is
 * printed on his sleeve. Cut down to size he is tame: the mist and the tail are gone, the horns are stubs, and he
 * smiles.
 */
import { isCalm } from '../../engine/calm';
import { drawText, FONT_NUM, roundRectPath } from '../../engine/paper';
import { C } from '../../engine/sketch';
import { Blot } from './blot';

/** The rubber he is made of, and the lumps cut off him. */
export const RUBBER = '#e0566e';
const SLEEVE = '#3d2466';
const HORN = '#3a2168';
const MIST = '128, 62, 196';

export class Eraser extends Blot {
  /** True once he is cut down to size: no mist, no tail, stubs for horns, and no scowl. */
  tamed = false;
  /** The crumbs he has rubbed off, lying under him. Off where something else is drawn right under him. */
  crumbs = true;
  private clock = 0;

  constructor(seed = 5) {
    super(seed);
    this.color = RUBBER;
  }

  override update(dt: number): void {
    super.update(dt);
    this.clock += dt;
  }

  override draw(ctx: CanvasRenderingContext2D): void {
    if (this.alpha <= 0) return;
    const { rx, ry } = this;
    const t = this.clock;
    const slow = this.mood === 'asleep';
    const breath = Math.sin(t / (slow ? 900 : 420)) * (slow ? 0.04 : 0.018);
    const jig = this.mood === 'giggle' ? Math.sin(t / 45) * 0.03 : 0;
    const line = Math.max(2.5, Math.min(rx, ry) * 0.05);
    ctx.save();
    ctx.globalAlpha *= this.alpha;
    ctx.translate(this.x, this.y + ry);
    ctx.rotate(this.rot + jig);
    ctx.scale(this.sx * (1 - breath), this.sy * (1 + breath));
    ctx.translate(0, -ry);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (!this.tamed) {
      this.mist(ctx, t);
      this.tail(ctx, t, line);
    }
    this.horns(ctx, line);
    if (this.crumbs) {
      ctx.fillStyle = this.color;
      for (const [dx, dy, r] of [
        [-0.62, 1.13, 0.07],
        [-0.2, 1.2, 0.05],
        [0.34, 1.12, 0.06],
        [0.7, 1.19, 0.045],
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(dx * rx, dy * ry, ry * r * 1.5, ry * r, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // the block of rubber
    const corner = Math.min(rx, ry) * 0.3;
    roundRectPath(ctx, -rx, -ry, rx * 2, ry * 2, corner);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // grey along the edge he rubs with
    ctx.fillStyle = 'rgba(34, 29, 43, 0.2)';
    ctx.fillRect(-rx, ry * 0.84, rx * 2, ry * 0.2);
    // a shine along the top
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = Math.max(4, ry * 0.08);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.8, -ry * 0.8);
    ctx.lineTo(-rx * 0.2, -ry * 0.8);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = line;
    roundRectPath(ctx, -rx, -ry, rx * 2, ry * 2, corner);
    ctx.stroke();
    // the paper sleeve round his belly
    const top = ry * 0.07;
    const sleeveH = ry * 0.74;
    roundRectPath(ctx, -rx * 1.03, top, rx * 2.06, sleeveH, Math.min(6, sleeveH * 0.12));
    ctx.fillStyle = SLEEVE;
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = Math.max(1.5, ry * 0.025);
    for (const y of [top + sleeveH * 0.14, top + sleeveH * 0.86]) {
      ctx.beginPath();
      ctx.moveTo(-rx * 0.96, y);
      ctx.lineTo(rx * 0.96, y);
      ctx.stroke();
    }
    if (this.belly) {
      drawText(ctx, this.belly, 0, top + sleeveH / 2, {
        size: Math.min(sleeveH * 0.74, (rx * 1.5) / Math.max(2, this.belly.length)),
        weight: 700,
        font: FONT_NUM,
        color: C.white,
        alpha: 0.95,
      });
    }
    this.face(ctx, t);
    ctx.restore();
  }

  /** His malice, as a mist: puffs of purple that drift round him and rise off him. With the calm setting they hang still. */
  private mist(ctx: CanvasRenderingContext2D, time: number): void {
    const { rx, ry } = this;
    const t = isCalm() ? 0 : time;
    const size = Math.max(ry, rx * 0.4);
    const puff = (x: number, y: number, r: number, strength: number): void => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${MIST}, ${strength})`);
      g.addColorStop(0.55, `rgba(${MIST}, ${strength * 0.45})`);
      g.addColorStop(1, `rgba(${MIST}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const round = 11;
    for (let i = 0; i < round; i++) {
      const way = (i / round) * Math.PI * 2 + t / 5200;
      const swell = 0.5 + 0.5 * Math.sin(t / 760 + i * 1.9);
      puff(
        Math.cos(way) * rx * 1.08,
        Math.sin(way) * ry * 1.12 + ry * 0.08,
        size * (0.66 + 0.2 * swell),
        0.42 + 0.16 * swell,
      );
    }
    // wisps that rise off him and thin out
    for (let i = 0; i < 4; i++) {
      const k = (t / 2600 + i / 4) % 1;
      puff(
        (i - 1.5) * rx * 0.46 + Math.sin(t / 900 + i * 2.3) * rx * 0.07,
        -ry * (1.05 + k * 0.95),
        size * (0.36 - 0.12 * k),
        0.46 * (1 - k),
      );
    }
  }

  /** A thin tail with a point on it, which flicks. */
  private tail(ctx: CanvasRenderingContext2D, time: number, line: number): void {
    const { rx, ry } = this;
    const flick = isCalm() ? 0 : Math.sin(time / 520) * ry * 0.14;
    const tx = rx * 1.34;
    const ty = -ry * 0.5 + flick;
    ctx.strokeStyle = HORN;
    ctx.lineWidth = Math.max(3, ry * 0.075);
    ctx.beginPath();
    ctx.moveTo(rx * 0.9, ry * 0.5);
    ctx.bezierCurveTo(rx * 1.3, ry * 0.75, rx * 1.48, ry * 0.05, tx, ty);
    ctx.stroke();
    const s = Math.max(7, ry * 0.19);
    ctx.fillStyle = HORN;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = line * 0.7;
    ctx.beginPath();
    ctx.moveTo(tx - s * 0.2, ty - s * 1.35);
    ctx.lineTo(tx + s * 0.85, ty + s * 0.1);
    ctx.lineTo(tx - s * 0.9, ty + s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  /** Two horns that curl outwards; stubs once he is tame. */
  private horns(ctx: CanvasRenderingContext2D, line: number): void {
    const { rx, ry } = this;
    const h = ry * (this.tamed ? 0.2 : 0.62);
    const w = ry * (this.tamed ? 0.16 : 0.2);
    const at = Math.min(rx * 0.66, rx - w * 1.3);
    ctx.fillStyle = HORN;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = line;
    for (const side of [-1, 1]) {
      const x = side * at;
      ctx.beginPath();
      ctx.moveTo(x - side * w, -ry * 0.92);
      ctx.quadraticCurveTo(x - side * w * 0.4, -ry - h * 0.75, x + side * w * 1.5, -ry - h);
      ctx.quadraticCurveTo(x + side * w * 1.25, -ry - h * 0.35, x + side * w, -ry * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  private face(ctx: CanvasRenderingContext2D, time: number): void {
    const { rx, ry } = this;
    const evil = !this.tamed;
    const e = Math.min(rx, ry) * 0.2;
    const ey = -ry * 0.5;
    const gap = Math.min(rx * 0.3, e * 1.9);
    const my = ey + e * 1.75;
    const pen = Math.max(3, e * 0.24);
    ctx.lineWidth = pen;
    for (const side of [-1, 1]) {
      const ex = side * gap;
      if (this.mood === 'asleep' || this.mood === 'giggle') {
        // shut: curved down in sleep, up in a laugh
        ctx.strokeStyle = C.ink;
        ctx.beginPath();
        if (this.mood === 'asleep') ctx.arc(ex, ey - e * 0.3, e * 0.7, 0.15 * Math.PI, 0.85 * Math.PI);
        else ctx.arc(ex, ey + e * 0.45, e * 0.7, 1.15 * Math.PI, 1.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = evil ? '#fff3b0' : C.white;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = pen * 0.6;
        ctx.beginPath();
        ctx.ellipse(ex, ey, e * 0.85, e, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(ex - side * e * (evil ? 0.22 : 0), ey + e * 0.18, e * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = pen;
      }
      if (evil) {
        // a heavy brow, low over the nose and high at the side, also in his sleep
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = pen * 1.5;
        ctx.beginPath();
        ctx.moveTo(ex + side * e * 1.25, ey - e * 1.55);
        ctx.lineTo(ex - side * e * 0.8, ey - e * 0.62);
        ctx.stroke();
        ctx.lineWidth = pen;
      }
    }
    ctx.strokeStyle = C.ink;
    ctx.beginPath();
    if (this.mood === 'asleep') {
      ctx.ellipse(0, my, e * 0.35, e * (0.3 + 0.18 * Math.sin(time / 900)), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (evil) {
      // a scowl with two fangs
      ctx.arc(0, my + e * 1.05, e * 1.25, 1.22 * Math.PI, 1.78 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = C.white;
      ctx.lineWidth = pen * 0.5;
      for (const side of [-1, 1]) {
        const fx = side * e * 0.52;
        const fy = my - e * 0.08;
        ctx.beginPath();
        ctx.moveTo(fx - e * 0.2, fy);
        ctx.lineTo(fx + e * 0.2, fy);
        ctx.lineTo(fx, fy + e * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.arc(0, my - e * 0.55, e * (this.mood === 'giggle' ? 1.1 : 0.85), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
}
