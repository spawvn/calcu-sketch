/**
 * The Cheese Mountains (chapter 3). "This land has no mountains. So we made some. From cheese."
 * Every mountain is a wedge with holes in it.
 */
import { C, ellipsePts, type Pt } from '../../engine/sketch';
import type { Art } from './scenery';

/** Where the mountains stand. */
const FOOT = 236;
const RIND = '#ffb62e';

/** A mountain: a wedge of cheese with a few holes, and a paler rind along the bottom. */
function wedge(art: Art, x: number, w: number, h: number, base = FOOT, color: string = C.yellow): void {
  const top: Pt = [x + w * 0.12, base - h];
  art.shape([[x - w / 2, base], top, [x + w / 2, base]], {
    fill: color,
    gap: 10,
    w: 9,
    angle: 40,
    smooth: false,
  });
  for (const { x: hx, y: hy, r } of holesIn(art, [[x - w / 2, base], top, [x + w / 2, base]], w))
    art.shape(ellipsePts(hx, hy, r, r * 0.8, 10), {
      fill: RIND,
      gap: 5,
      w: 4,
      angle: -30,
      smooth: true,
      thin: true,
    });
}

/** Clear cheese between a hole and the edge of the mountain, on top of the wobble of the hand. */
const EDGE = 9;

/** Places for the holes of a mountain: whole holes, inside its three edges, and clear of one another. */
export function holesIn(
  art: Pick<Art, 'sk'>,
  [left, top, right]: readonly [Pt, Pt, Pt],
  w: number,
): { x: number; y: number; r: number }[] {
  const depth = (px: number, py: number, a: Pt, b: Pt): number =>
    ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const holes: { x: number; y: number; r: number }[] = [];
  const want = Math.max(3, Math.round(w / 70));
  for (let tries = 0; tries < 400 && holes.length < want; tries++) {
    const r = 8 + art.sk.rnd(12);
    const x = left[0] + art.sk.rnd(right[0] - left[0]);
    const y = top[1] + art.sk.rnd(left[1] - top[1]);
    const inside = Math.min(depth(x, y, left, top), depth(x, y, top, right), left[1] - y);
    if (inside < r + EDGE) continue;
    if (holes.some((h) => Math.hypot(h.x - x, h.y - y) < h.r + r + 16)) continue;
    holes.push({ x, y, r });
  }
  return holes;
}

/** A round cheese lying flat, seen from the side: a drum with a full belly. Used for boards and shelves too. */
function wheel(art: Art, x: number, y: number, w: number, h: number, color: string = C.yellow): void {
  const belly = h > 12 ? h * 0.2 : 0;
  art.shape(
    belly
      ? [
          [x - w / 2 + belly, y - h],
          [x + w / 2 - belly, y - h],
          [x + w / 2, y - h * 0.68],
          [x + w / 2, y - h * 0.32],
          [x + w / 2 - belly, y],
          [x - w / 2 + belly, y],
          [x - w / 2, y - h * 0.32],
          [x - w / 2, y - h * 0.68],
        ]
      : [
          [x - w / 2, y - h],
          [x + w / 2, y - h],
          [x + w / 2, y],
          [x - w / 2, y],
        ],
    { fill: color, gap: 7, w: 7, angle: 0, smooth: false },
  );
}

/** A market stall with wheels of cheese stacked on it. */
function cheeseStall(art: Art, x: number, y: number, color: string): void {
  const awning: Pt[] = [
    [x - 56, y - 96],
    [x + 56, y - 96],
    [x + 70, y - 62],
    [x - 70, y - 62],
  ];
  art.shape(awning, { fill: color, gap: 9, w: 9, angle: 90, smooth: false });
  wheel(art, x, y, 96, 20, '#c9a27a');
  wheel(art, x - 20, y - 20, 44, 14);
  wheel(art, x - 20, y - 34, 40, 14, C.orange);
  wheel(art, x + 26, y - 20, 40, 14, C.orange);
}

function range(art: Art): void {
  art.sky(FOOT);
  wedge(art, 180, 330, 150);
  wedge(art, 520, 420, 196, FOOT, '#ffd76a');
  wedge(art, 850, 320, 140);
}

function market(art: Art): void {
  art.sky(FOOT);
  art.cloud(140, 60, 0.6);
  art.sun(900, 66, 34);
  wedge(art, 240, 420, 170, FOOT, '#ffd76a');
  wedge(art, 600, 300, 120);
  art.ground(FOOT, C.sand);
  cheeseStall(art, 640, FOOT - 6, C.red);
  cheeseStall(art, 810, FOOT - 6, C.green);
  art.house(930, FOOT - 4, 84, 96);
}

function cableCar(art: Art): void {
  art.sky(FOOT);
  art.cloud(480, 56, 0.7);
  wedge(art, 150, 300, 120);
  wedge(art, 800, 440, 210, FOOT, '#ffd76a');
  art.ground(FOOT, C.sand);
  // the valley station: a hut with the cable running up from its roof
  art.house(110, FOOT - 4, 96, 80, '#f7b9a0');
  art.shape(
    [
      [150, 116],
      [832, 34],
      [834, 40],
      [152, 122],
    ],
    { fill: C.ink, gap: 3, w: 2, angle: 0, smooth: false, thin: true },
  );
  // one gondola on its way up
  art.shape(
    [
      [430, 98],
      [500, 90],
      [504, 132],
      [434, 140],
    ],
    { fill: C.red, gap: 7, w: 7, angle: 80, smooth: false },
  );
}

/** Inside the mountain: shelves full of wheels, and a lantern. */
function cave(art: Art): void {
  art.sky(FOOT, '#e9c46a');
  const arch: Pt[] = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    arch.push([20 + k * 960, FOOT - 6 - Math.sin(k * Math.PI) * 200]);
  }
  art.shape([...arch, [980, FOOT], [20, FOOT]], {
    fill: '#c98f3c',
    gap: 11,
    w: 10,
    angle: 60,
    smooth: false,
  });
  for (const [sx, sy] of [
    [240, 130],
    [500, 96],
    [760, 130],
  ] as const) {
    wheel(art, sx, sy + 26, 190, 8, '#8a5a34');
    for (let i = 0; i < 3; i++) wheel(art, sx - 60 + i * 60, sy + 18, 50, 22, i % 2 ? C.orange : C.yellow);
    for (let i = 0; i < 2; i++) wheel(art, sx - 30 + i * 60, sy - 4, 50, 22, i % 2 ? C.yellow : C.orange);
  }
  art.ground(FOOT, '#d9b06a');
}

/** The top of the last mountain, low enough for the player's flag to stand clear of the row of stars above it. */
export const SUMMIT = { x: 700, y: FOOT - 88 };

function summit(art: Art): void {
  const [cx, w] = [616, 700];
  art.sky(FOOT);
  art.sun(140, 86, 36);
  art.cloud(330, 130, 0.7);
  art.cloud(910, 80, 0.6);
  wedge(art, cx, w, FOOT - SUMMIT.y, FOOT, '#ffd76a');
  art.ground(FOOT, C.sand);
  // a path of rungs up the last stretch
  const left = cx - w / 2;
  for (let i = 0; i < 6; i++) {
    const k = 0.42 + i * 0.09;
    const y = FOOT - k * (FOOT - SUMMIT.y);
    wheel(art, left + k * (SUMMIT.x - left) + 34, y + 10, 44 - i * 4, 5, '#8a5a34');
  }
}

/** De Kaasbaas's place: the market below, and room in the middle for his tower. */
function kaasbaas(art: Art): void {
  art.sky(FOOT);
  art.cloud(130, 64, 0.6);
  art.cloud(880, 80, 0.6);
  wedge(art, 130, 260, 150);
  wedge(art, 880, 260, 150);
  art.ground(FOOT, C.sand);
  cheeseStall(art, 110, 330, C.red);
  cheeseStall(art, 890, 330, C.green);
}

function detour(art: Art): void {
  range(art);
  art.ground(FOOT, C.sand);
  for (let i = 0; i < 6; i++)
    wheel(art, 130 + i * 150, 330 + (i % 2) * 520, 70, 26, i % 2 ? C.orange : C.yellow);
}

export const CHEESE_THEMES: Record<string, (art: Art) => void> = {
  'cheese-market': market,
  'cable-car': cableCar,
  'cheese-cave': cave,
  summit,
  kaasbaas,
  'shortcut-cheese': detour,
};
