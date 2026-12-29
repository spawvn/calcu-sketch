/**
 * A cow whose body is the box a group of spots lies in. She stands sideways and looks at the player. There are five
 * of them, each with a face and a habit of her own: a dreamer with a flower, a cheeky one, a lady with a tulip
 * behind her ear, a goofy one, and one that is surprised by everything.
 */
import { isCalm } from '../../engine/calm';
import { C } from '../../engine/sketch';

export interface CowBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PINK = '#f7a8b8';
const HORN = '#ecd9a6';
const HOOF = '#5b4a4a';
const COWS = 5;

/** `who` picks the cow, `time` is the clock in milliseconds, `hidden` (0 to 1) greys her out while she is covered. */
export function drawCow(
  ctx: CanvasRenderingContext2D,
  box: CowBox,
  who: number,
  time: number,
  hidden = 0,
): void {
  const u = Math.min(box.w, box.h) / 100;
  const { x, y, w, h } = box;
  const t = isCalm() ? 0 : time + who * 1700;
  const kind = who % COWS;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.ink;
  const paint = (fill: string): void => {
    ctx.fillStyle = hidden > 0 ? C.greyWash : fill;
    ctx.fill();
    ctx.stroke();
  };
  // the tail swishes, with a tuft at its end
  const swish = Math.sin(t / 620) * 7 * u;
  const tx = x + w + 15 * u + swish;
  const ty = y + h * 0.6;
  ctx.beginPath();
  ctx.moveTo(x + w - 2 * u, y + h * 0.16);
  ctx.bezierCurveTo(x + w + 24 * u, y + h * 0.1, x + w + 6 * u, y + h * 0.42, tx, ty);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(tx + swish * 0.15, ty + 7 * u, 4.5 * u, 9 * u, -swish * 0.02, 0, Math.PI * 2);
  paint(HOOF);
  // legs with hooves: the far pair a little shorter; every cow stands her own way
  const ground = y + h + 21 * u;
  const stance = [0, 3, -2, 5, 1][kind] as number;
  for (const [fx, near] of [
    [0.28, false],
    [0.74, false],
    [0.15, true],
    [0.86, true],
  ] as const) {
    const lx = x + w * fx + (near ? stance : -stance) * u;
    const foot = ground - (near ? 0 : 4 * u);
    ctx.beginPath();
    ctx.moveTo(lx - 7 * u, y + h - 8 * u);
    ctx.lineTo(lx - 6 * u, foot);
    ctx.lineTo(lx + 6 * u, foot);
    ctx.lineTo(lx + 7 * u, y + h - 8 * u);
    ctx.closePath();
    paint(near ? C.white : '#ece6dc');
    ctx.beginPath();
    ctx.moveTo(lx - 6.4 * u, foot - 6 * u);
    ctx.lineTo(lx + 6.4 * u, foot - 6 * u);
    ctx.lineTo(lx + 8 * u, foot);
    ctx.lineTo(lx - 8 * u, foot);
    ctx.closePath();
    paint(HOOF);
  }
  // the udder
  ctx.beginPath();
  ctx.ellipse(x + w * 0.6, y + h + 1 * u, 13 * u, 8 * u, 0, 0, Math.PI * 2);
  paint(PINK);
  for (const dx of [-5, 5]) {
    ctx.beginPath();
    ctx.ellipse(x + w * 0.6 + dx * u, y + h + 9 * u, 2.4 * u, 3.6 * u, 0, 0, Math.PI * 2);
    paint(PINK);
  }
  // the body: round shoulders, a back that sags a little, a full belly. It is never smaller than the box.
  const r = Math.min(60, h * 0.34, w * 0.3);
  ctx.beginPath();
  ctx.moveTo(x + r, y - 2 * u);
  ctx.quadraticCurveTo(x + w * 0.5, y + 4 * u, x + w - r, y - 3 * u);
  ctx.quadraticCurveTo(x + w + 3 * u, y - 2 * u, x + w + 2 * u, y + r);
  ctx.lineTo(x + w + 1 * u, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h + 1 * u);
  ctx.quadraticCurveTo(x + w * 0.5, y + h + 6 * u, x + r, y + h + 1 * u);
  ctx.quadraticCurveTo(x, y + h, x - 1 * u, y + h - r);
  ctx.lineTo(x - 2 * u, y + r);
  ctx.quadraticCurveTo(x - 2 * u, y - 1 * u, x + r, y - 2 * u);
  ctx.closePath();
  paint(C.white);
  ctx.translate(x + 7 * u, y - 10 * u);
  ctx.rotate(Math.sin(t / 1300) * 0.04 + ([-0.08, 0.1, -0.03, 0.14, 0][kind] as number));
  ctx.scale(u, u);
  ctx.lineWidth = 3 / u;
  head(ctx, kind, t, paint);
  ctx.restore();
}

/** Her head, drawn round its middle in hundredths of the box. */
function head(ctx: CanvasRenderingContext2D, kind: number, t: number, paint: (fill: string) => void): void {
  const oval = (x: number, y: number, rx: number, ry: number, rot = 0): void => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  };
  // horns, ears (one of them flicks now and then), and a tuft of hair
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 7, -20);
    ctx.quadraticCurveTo(s * 10, -34, s * 19, -33);
    ctx.quadraticCurveTo(s * 17, -24, s * 14, -17);
    ctx.closePath();
    paint(HORN);
  }
  const flick = Math.max(0, Math.sin(t / 900) - 0.86) * 3 * Math.sin(t / 45);
  for (const s of [-1, 1]) {
    oval(s * 24, -9, 9.5, 5.5, s * (0.35 + (s > 0 ? flick : 0)));
    paint(C.white);
    oval(s * 24, -8.6, 5.5, 2.8, s * (0.35 + (s > 0 ? flick : 0)));
    ctx.fillStyle = PINK;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-17, -12);
  ctx.bezierCurveTo(-16, -29, 16, -29, 17, -12);
  ctx.bezierCurveTo(18, 0, 16, 8, 15, 16);
  ctx.lineTo(-15, 16);
  ctx.bezierCurveTo(-16, 8, -18, 0, -17, -12);
  ctx.closePath();
  paint(C.white);
  // a dark patch round one eye, on every other cow
  if (kind % 2 === 0) {
    oval(8.5, -7, 8, 9.5, 0.2);
    ctx.fillStyle = HOOF;
    ctx.fill();
  }
  ctx.beginPath();
  for (const [dx, up] of [
    [-6, 7],
    [0, 10],
    [6, 7],
  ] as const) {
    ctx.moveTo(dx * 0.4, -22);
    ctx.quadraticCurveTo(dx * 0.7, -26, dx, -23 - up);
  }
  ctx.stroke();
  // the muzzle, with nostrils
  oval(0, 15, 18, 11);
  paint(PINK);
  ctx.fillStyle = '#b8586c';
  for (const s of [-1, 1]) {
    oval(s * 7, 11.5, 2.3, 3, s * 0.4);
    ctx.fill();
  }
  // big eyes. A blink now and then; the dreamer's lids hang half over them
  const blink = t > 0 && t % 3900 < 130;
  const eye = (x: number, r: number, lookX: number, lookY: number, lid: number): void => {
    ctx.lineWidth *= 0.8;
    if (blink) {
      // shut: a lid as large as the eye it covers, with the lashes lying along its lower edge
      oval(x, -7, r, r * 1.15);
      paint('#f3d9d3');
      ctx.beginPath();
      ctx.ellipse(x, -8.4, r * 0.72, r * 0.62, 0, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    } else {
      oval(x, -7, r, r * 1.15);
      paint(C.white);
      oval(x + lookX, -7 + lookY, r * 0.52, r * 0.58);
      ctx.fillStyle = C.ink;
      ctx.fill();
      oval(x + lookX + r * 0.18, -7 + lookY - r * 0.22, r * 0.18, r * 0.18);
      ctx.fillStyle = C.white;
      ctx.fill();
      if (lid > 0) {
        ctx.beginPath();
        ctx.ellipse(x, -7, r, r * 1.15, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        paint('#f3d9d3');
      }
    }
    ctx.lineWidth /= 0.8;
  };
  const mouth = (draw: () => void): void => {
    ctx.beginPath();
    draw();
    ctx.stroke();
  };
  if (kind === 0) {
    eye(-8, 6.4, 1, 2.6, 0.5);
    eye(8, 6.4, 1, 2.6, 0.5);
    mouth(() => ctx.arc(0, 14, 8, 0.2 * Math.PI, 0.8 * Math.PI));
    // a daisy in the corner of her mouth
    ctx.strokeStyle = C.greenDark;
    mouth(() => {
      ctx.moveTo(5, 21);
      ctx.quadraticCurveTo(15, 25, 24, 18);
    });
    ctx.fillStyle = C.white;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth *= 0.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      oval(25 + Math.cos(a) * 4.4, 17 + Math.sin(a) * 4.4, 2.8, 2.8);
      ctx.fill();
      ctx.stroke();
    }
    oval(25, 17, 2.8, 2.8);
    ctx.fillStyle = C.yellow;
    ctx.fill();
  } else if (kind === 1) {
    eye(-8, 6.8, 1.6, -0.6, 0);
    // the other one winks: squeezed shut into a bow by the cheek under it
    const w0 = ctx.lineWidth;
    ctx.lineWidth = w0 * 1.25;
    mouth(() => {
      ctx.moveTo(2.4, -4.4);
      ctx.quadraticCurveTo(8.2, -13.4, 14, -4.8);
    });
    ctx.lineWidth = w0 * 0.8;
    mouth(() => {
      ctx.moveTo(12.4, -7.8);
      ctx.lineTo(16, -10.2);
      ctx.moveTo(10.2, -9.6);
      ctx.lineTo(12.4, -13);
    });
    ctx.lineWidth = w0;
    // her tongue hangs out of her smile: it begins on the line of the mouth, and the mouth is drawn over it
    const lip = { x: 0, y: 11.5, r: 10 };
    const on = (a: number): [number, number] => [
      lip.x + Math.cos(a * Math.PI) * lip.r,
      lip.y + Math.sin(a * Math.PI) * lip.r,
    ];
    const [rx, ry] = on(0.3);
    const [lx, ly] = on(0.62);
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.bezierCurveTo(lx - 1, ly + 7, lx - 0.4, ly + 13.4, (lx + rx) / 2 + 0.3, ly + 13.4);
    ctx.bezierCurveTo(rx + 1.2, ly + 13.4, rx + 1.4, ry + 7, rx, ry);
    ctx.arc(lip.x, lip.y, lip.r, 0.3 * Math.PI, 0.62 * Math.PI);
    ctx.closePath();
    paint('#ef6f86');
    ctx.lineWidth *= 0.7;
    mouth(() => {
      ctx.moveTo((lx + rx) / 2, ly + 2.4);
      ctx.lineTo((lx + rx) / 2 + 0.2, ly + 8);
    });
    ctx.lineWidth /= 0.7;
    mouth(() => ctx.arc(lip.x, lip.y, lip.r, 0.12 * Math.PI, 0.88 * Math.PI));
  } else if (kind === 2) {
    eye(-8, 6.4, -1.6, 0.4, 0);
    eye(8, 6.4, -1.6, 0.4, 0);
    // long lashes, and a tulip behind her ear
    ctx.lineWidth *= 0.8;
    for (const s of [-1, 1])
      mouth(() => {
        for (const [a, b, c, d] of [
          [11.5, -12, 16, -16],
          [13.4, -9.4, 18.6, -11.6],
        ] as const) {
          ctx.moveTo(s * a, b);
          ctx.lineTo(s * c, d);
        }
      });
    mouth(() => ctx.arc(-2, 16, 5, 0.1 * Math.PI, 0.75 * Math.PI));
    ctx.beginPath();
    ctx.moveTo(17, -17);
    ctx.bezierCurveTo(12, -27, 16, -33, 16, -33);
    ctx.lineTo(20, -28);
    ctx.lineTo(24, -34);
    ctx.lineTo(27, -27);
    ctx.lineTo(32, -31);
    ctx.bezierCurveTo(32, -20, 25, -15, 17, -17);
    ctx.closePath();
    paint(C.red);
  } else if (kind === 3) {
    // both eyes on the fly that sits on her nose, and two teeth
    eye(-7.5, 7.8, 2.8, 2.6, 0);
    eye(8, 6.2, -2.2, 2.2, 0);
    ctx.fillStyle = C.white;
    for (const dx of [-4.4, 0.4]) {
      ctx.beginPath();
      ctx.rect(dx, 19.4, 4.4, 5.6);
      ctx.fill();
      ctx.stroke();
    }
    mouth(() => ctx.arc(0, 11, 11, 0.16 * Math.PI, 0.84 * Math.PI));
    ctx.lineWidth *= 0.5;
    for (const s of [-1, 1]) {
      oval(s * 2.4, 3.4, 2.6, 1.5, s * -0.6);
      ctx.fillStyle = '#d8ecf6';
      ctx.fill();
      ctx.stroke();
    }
    oval(0, 5.2, 1.9, 2.4);
    ctx.fillStyle = C.ink;
    ctx.fill();
  } else {
    eye(-8, 7.2, 0, -0.6, 0);
    eye(8, 7.2, 0, -0.6, 0);
    oval(0, 20, 3.4, 4);
    ctx.fillStyle = '#8c2438';
    ctx.fill();
    ctx.stroke();
  }
}
