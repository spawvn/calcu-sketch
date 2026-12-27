/** The Canals (chapter 2): water where the Polder had grass, tall narrow houses on the quay. */
import { C, ellipsePts, type Pt, smoothPath } from '../../engine/sketch';
import type { Art } from './scenery';

/** The quay: where the houses stand and the water begins. */
const QUAY = 236;

const WALLS = ['#ffd9a0', '#f7b9a0', '#cfe3f5', '#ffe29a', '#e3cfee', '#d9ecc7'];
const ROOFS = [C.roof, '#7a4a3a', '#b5483e', '#56607a'];

/** A row of canal houses, each a little different, standing on the quay. */
function houses(art: Art, from: number, to: number, base = QUAY): void {
  let x = from;
  let i = 0;
  while (x < to) {
    const w = 78 + art.sk.rnd(34);
    const h = 104 + art.sk.rnd(70);
    art.house(x + w / 2, base, w, h, WALLS[i % WALLS.length] as string, ROOFS[i % ROOFS.length] as string);
    x += w + 6 + art.sk.rnd(10);
    i++;
  }
}

function water(art: Art, y = QUAY): void {
  art.ground(y, C.blue);
  const edge: Pt[] = [
    [-10, y - 12],
    [1010, y - 12],
    [1010, y + 4],
    [-10, y + 4],
  ];
  art.shape(edge, { fill: '#c9a27a', gap: 6, w: 6, angle: 20, smooth: false });
}

/** A humpback bridge over the water. */
function bridge(art: Art, cx: number, y: number, w: number, rise = 90): void {
  const pts: Pt[] = [];
  for (let i = 0; i <= 14; i++) {
    const k = i / 14;
    pts.push([cx - w / 2 + k * w, y - Math.sin(k * Math.PI) * rise - 26]);
  }
  for (let i = 14; i >= 0; i--) {
    const k = i / 14;
    pts.push([cx - w * 0.36 + k * w * 0.72, y - Math.sin(k * Math.PI) * rise * 0.62 + 18]);
  }
  art.shape(pts, { fill: '#c96a4a', gap: 8, w: 8, angle: 35 });
}

function gate(art: Art, x: number, y: number, h: number): void {
  const pts: Pt[] = [
    [x - 16, y - h],
    [x + 16, y - h],
    [x + 16, y],
    [x - 16, y],
  ];
  art.shape(pts, { fill: '#7a5a3a', gap: 6, w: 7, angle: 80, smooth: false });
}

/** A market stall on the quay: two poles and a striped awning. */
function stall(art: Art, x: number, y: number, color: string): void {
  const awning: Pt[] = [
    [x - 52, y - 74],
    [x + 52, y - 74],
    [x + 66, y - 40],
    [x - 66, y - 40],
  ];
  art.shape(awning, { fill: color, gap: 9, w: 9, angle: 90, smooth: false });
  const table: Pt[] = [
    [x - 46, y - 22],
    [x + 46, y - 22],
    [x + 46, y],
    [x - 46, y],
  ];
  art.shape(table, { fill: '#c9a27a', gap: 6, w: 6, angle: 10, smooth: false });
}

function boats(art: Art): void {
  art.sky(QUAY);
  art.cloud(170, 70, 0.6);
  art.sun(900, 70, 34);
  houses(art, 20, 760);
  art.tree(880, QUAY - 10, 110);
  water(art);
}

function bridgePage(art: Art): void {
  art.sky(QUAY);
  art.cloud(640, 64, 0.7);
  houses(art, 10, 300);
  houses(art, 700, 990);
  water(art);
  bridge(art, 500, QUAY + 4, 420);
}

function lock(art: Art): void {
  art.sky(QUAY);
  art.cloud(220, 80, 0.7);
  art.sun(840, 80, 38);
  houses(art, 300, 720);
  art.tree(110, QUAY - 10, 120);
  art.tree(900, QUAY - 10, 100);
  water(art);
  gate(art, 40, QUAY + 150, 150);
  gate(art, 960, QUAY + 150, 150);
}

function market(art: Art): void {
  art.sky(QUAY);
  art.cloud(120, 60, 0.5);
  art.cloud(760, 84, 0.7);
  houses(art, 30, 420);
  water(art);
  stall(art, 560, QUAY - 12, C.red);
  stall(art, 720, QUAY - 12, C.yellow);
  stall(art, 880, QUAY - 12, C.green);
}

/** Kapitein Plons's bath: a tub on the quay, big enough for all the blue of the canals, and a duck. */
function plons(art: Art): void {
  art.sky(QUAY);
  art.cloud(130, 70, 0.6);
  art.cloud(870, 90, 0.6);
  houses(art, 20, 180);
  houses(art, 830, 990);
  water(art);
  const tub: Pt[] = [
    [250, 150],
    [750, 150],
    [716, 262],
    [284, 262],
  ];
  art.shape(tub, { fill: C.white, gap: 9, w: 9, angle: 60 });
  duckCaptain(art, 716, 152);
}

/**
 * The rubber duck on the rim of the bath, in a captain's cap: it was the real captain all along. `x` and `y` are the
 * middle of where it sits.
 */
function duckCaptain(art: Art, x: number, y: number): void {
  const at = (pts: readonly Pt[]): Pt[] => pts.map(([a, b]) => [x + a, y + b]);
  // the body, with its tail flicked up
  art.shape(
    at([
      [-58, -44],
      [-42, -30],
      [-14, -34],
      [18, -36],
      [44, -24],
      [46, -4],
      [30, 10],
      [-4, 14],
      [-36, 8],
      [-54, -14],
    ]),
    { fill: C.yellow, gap: 6, w: 7, angle: 30, smooth: true },
  );
  art.shape(
    at([
      [-34, -20],
      [-8, -22],
      [12, -14],
      [2, 0],
      [-20, 0],
    ]),
    { fill: '#ffb62e', gap: 5, w: 5, angle: 10, smooth: true, thin: true },
  );
  // the head, a raised eyebrow, one big eye and a rosy cheek
  art.shape(ellipsePts(x + 32, y - 56, 27, 26, 16), {
    fill: C.yellow,
    gap: 6,
    w: 7,
    angle: 30,
    smooth: true,
  });
  art.shape(ellipsePts(x + 38, y - 58, 8, 10, 12), { smooth: true, thin: true, amp: 0.4 });
  const face = art.prop();
  face.solid.push({ d: smoothPath(ellipsePts(x + 40, y - 56, 4.2, 5, 10), true), fill: C.ink });
  face.solid.push({ d: smoothPath(ellipsePts(x + 25, y - 43, 6, 4, 10), true), fill: C.pink, op: 0.7 });
  // a smug beak
  art.shape(
    at([
      [54, -60],
      [70, -58],
      [84, -61],
      [76, -48],
      [62, -42],
      [54, -46],
    ]),
    { fill: C.orange, gap: 4, w: 5, angle: 0, smooth: true },
  );
  const smile = art.prop();
  smile.thin.push(
    art.sk.smooth(
      at([
        [56, -52],
        [68, -51],
        [79, -57],
      ]),
      { amp: 0.4, passes: 1, step: 10 },
    ),
  );
  // the cap: white top, dark band with a gold badge, and a peak
  art.shape(
    at([
      [2, -76],
      [-4, -94],
      [14, -106],
      [42, -106],
      [60, -94],
      [56, -76],
    ]),
    { fill: C.white, gap: 7, w: 6, angle: 60, smooth: true },
  );
  art.shape(
    at([
      [4, -82],
      [57, -82],
      [57, -72],
      [4, -72],
    ]),
    { fill: '#24407a', gap: 4, w: 5, angle: 0 },
  );
  art.shape(
    at([
      [40, -73],
      [70, -72],
      [64, -65],
      [42, -67],
    ]),
    { fill: C.ink, gap: 3, w: 4, angle: 0, thin: true },
  );
  art.shape(ellipsePts(x + 32, y - 88, 6.5, 6.5, 10), {
    fill: C.yellow,
    gap: 3,
    w: 4,
    smooth: true,
    thin: true,
  });
}

function detour(art: Art): void {
  art.sky(QUAY);
  art.cloud(420, 70, 0.7);
  houses(art, 560, 990);
  water(art);
  bridge(art, 230, QUAY + 4, 360, 76);
  bridge(art, 700, 960, 420, 70);
}

export const CANAL_THEMES: Record<string, (art: Art) => void> = {
  boats,
  bridge: bridgePage,
  lock,
  'floating-market': market,
  'kapitein-plons': plons,
  'shortcut-canals': detour,
};
