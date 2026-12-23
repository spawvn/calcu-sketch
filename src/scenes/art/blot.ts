/**
 * A blot: one of the ink creatures that keep the colours for the Evil Eraser. A wobbly body with a face and, for the ones that get cut,
 * an ink number on the belly. Drawn frame by frame, so it can breathe, snore, giggle and wake up.
 */
import { createRng } from '../../core/rng';
import { drawText, FONT_NUM } from '../../engine/paper';
import { C, type Pt, Sketcher, smoothPath } from '../../engine/sketch';

export type BlotMood = 'asleep' | 'awake' | 'giggle' | 'grumpy';

export class Blot {
  x = 500;
  y = 300;
  /** Half the width and half the height of the body. */
  rx = 160;
  ry = 90;
  color: string = C.violetDark;
  mood: BlotMood = 'awake';
  /** The number written on the belly, if any. */
  belly = '';
  /** True for a blot that is only ink: a body and a number, and no face of its own. */
  faceless = false;
  alpha = 1;
  /** Extra squash and stretch, set by tweens. */
  sx = 1;
  sy = 1;
  rot = 0;
  private t = 0;
  private body: Path2D;
  private drips: Pt[];

  constructor(seed = 5) {
    const sk = new Sketcher(createRng(seed));
    const pts = sk.blob(0, 0, 1, 1, 26, [
      [2, 0.05],
      [3, 0.07],
      [5, 0.05],
      [8, 0.03],
    ]);
    this.body = new Path2D(smoothPath(pts, true));
    this.drips = [
      [-0.55, 0.7],
      [0.1, 0.92],
      [0.62, 0.62],
    ];
  }

  update(dt: number): void {
    this.t += dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.alpha <= 0) return;
    const slow = this.mood === 'asleep';
    const breath = Math.sin(this.t / (slow ? 900 : 420)) * (slow ? 0.045 : 0.02);
    const jig = this.mood === 'giggle' ? Math.sin(this.t / 45) * 0.03 : 0;
    ctx.save();
    ctx.globalAlpha *= this.alpha;
    ctx.translate(this.x, this.y + this.ry);
    ctx.rotate(this.rot + jig);
    ctx.scale(this.sx * (1 - breath), this.sy * (1 + breath));
    ctx.translate(0, -this.ry);
    // drips under the body
    ctx.fillStyle = this.color;
    for (const [dx, dy] of this.drips) {
      ctx.beginPath();
      ctx.ellipse(
        dx * this.rx,
        dy * this.ry + this.ry * 0.2,
        this.rx * 0.07,
        this.ry * 0.16,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.save();
    ctx.scale(this.rx, this.ry);
    ctx.fill(this.body);
    ctx.restore();
    // a shine
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(4, this.ry * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(
      -this.rx * 0.3,
      -this.ry * 0.25,
      this.rx * 0.42,
      this.ry * 0.5,
      0,
      Math.PI * 1.08,
      Math.PI * 1.42,
    );
    ctx.stroke();
    if (this.faceless) {
      if (this.belly) {
        drawText(ctx, this.belly, 0, 0, {
          size: Math.min(this.ry * 0.8, (this.rx * 1.5) / Math.max(2, this.belly.length)),
          weight: 700,
          font: FONT_NUM,
          color: C.white,
          alpha: 0.92,
        });
      }
      ctx.restore();
      return;
    }
    // the face
    const e = Math.min(this.rx, this.ry) * 0.2;
    const ey = -this.ry * (this.belly ? 0.46 : 0.28);
    const gap = Math.min(this.rx * 0.3, e * 1.9);
    ctx.lineWidth = Math.max(3, e * 0.2);
    ctx.strokeStyle = C.white;
    for (const side of [-1, 1]) {
      const ex = side * gap;
      if (this.mood === 'asleep' || this.mood === 'giggle') {
        ctx.beginPath();
        if (this.mood === 'asleep') ctx.arc(ex, ey - e * 0.3, e * 0.7, 0.15 * Math.PI, 0.85 * Math.PI);
        else ctx.arc(ex, ey + e * 0.4, e * 0.7, 1.15 * Math.PI, 1.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.ellipse(ex, ey, e * 0.8, e, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(ex + e * 0.2, ey + e * 0.15, e * 0.38, 0, Math.PI * 2);
        ctx.fill();
        if (this.mood === 'grumpy') {
          ctx.strokeStyle = C.white;
          ctx.beginPath();
          ctx.moveTo(ex - side * e * 1.1, ey - e * 1.5);
          ctx.lineTo(ex + side * e * 0.5, ey - e * 1.05);
          ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = C.white;
    ctx.beginPath();
    const my = ey + e * 1.7;
    if (this.mood === 'asleep')
      ctx.ellipse(0, my, e * 0.35, e * (0.35 + 0.2 * Math.sin(this.t / 900)), 0, 0, Math.PI * 2);
    else if (this.mood === 'grumpy') ctx.arc(0, my + e * 0.6, e * 0.8, 1.2 * Math.PI, 1.8 * Math.PI);
    else ctx.arc(0, my - e * 0.5, e * (this.mood === 'giggle' ? 1.1 : 0.8), 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    if (this.belly) {
      drawText(ctx, this.belly, 0, this.ry * 0.42, {
        size: Math.min(this.ry * 0.62, (this.rx * 1.5) / Math.max(2, this.belly.length)),
        weight: 700,
        font: FONT_NUM,
        color: C.white,
        alpha: 0.92,
      });
    }
    ctx.restore();
  }
}
