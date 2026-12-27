/** The Ink Castle (chapter 5): dark walls, towers with pointed roofs, and ink in every corner. */
import { C, ellipsePts, type Pt, smoothPath } from '../../engine/sketch';
import type { Art } from './scenery';

const FLOOR = 236;
const WALL = '#b9a6dd';
const DARK = '#6a4fb0';

const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** A tower: a tall box with a pointed roof and one window. */
function tower(art: Art, x: number, w: number, h: number, base = FLOOR): void {
  art.shape(box(x - w / 2, base - h, x + w / 2, base), {
    fill: WALL,
    gap: 9,
    w: 8,
    angle: 70,
    smooth: false,
  });
  art.shape(
    [
      [x - w / 2 - 10, base - h],
      [x, base - h - w * 0.9],
      [x + w / 2 + 10, base - h],
    ],
    { fill: DARK, gap: 8, w: 8, angle: 30, smooth: false },
  );
  art.shape(ellipsePts(x, base - h * 0.6, w * 0.16, w * 0.24, 10), {
    fill: C.yellow,
    gap: 5,
    w: 4,
    angle: 0,
    smooth: true,
    thin: true,
  });
}

/** A stretch of wall with battlements along the top. */
function wall(art: Art, x0: number, x1: number, h: number, base = FLOOR): void {
  art.shape(box(x0, base - h, x1, base), { fill: WALL, gap: 10, w: 8, angle: 60, smooth: false });
  for (let x = x0 + 6; x + 22 < x1; x += 44)
    art.shape(box(x, base - h - 18, x + 22, base - h), {
      fill: WALL,
      gap: 6,
      w: 5,
      angle: 60,
      smooth: false,
    });
}

/** A puddle of ink on the floor. */
function puddle(art: Art, x: number, y: number, r: number): void {
  art.shape(ellipsePts(x, y, r, r * 0.34, 12), { fill: '#3b2a8c', gap: 5, w: 5, angle: 10, smooth: true });
}

function gate(art: Art): void {
  art.sky(FLOOR, C.violet);
  art.cloud(150, 60, 0.6);
  tower(art, 330, 90, 150);
  tower(art, 670, 90, 150);
  wall(art, 375, 625, 96);
  // the gate itself: a dark arch in the wall
  const arch: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    arch.push([450 + k * 100, FLOOR - 4 - Math.sin(k * Math.PI) * 70]);
  }
  art.shape([...arch, [550, FLOOR], [450, FLOOR]], { fill: C.ink, gap: 5, w: 5, angle: 90, smooth: false });
  art.ground(FLOOR, '#cdbfe6');
}

function stairs(art: Art): void {
  art.sky(FLOOR, C.violet);
  wall(art, 0, 1000, 170);
  for (let i = 0; i < 7; i++)
    art.shape(box(120 + i * 110, FLOOR - 22 - i * 22, 240 + i * 110, FLOOR - i * 22), {
      fill: '#d9cdef',
      gap: 7,
      w: 6,
      angle: 0,
      smooth: false,
    });
  art.ground(FLOOR, '#cdbfe6');
}

function cellar(art: Art): void {
  art.sky(FLOOR, '#7a68a8');
  // barrels of ink along the wall
  for (let i = 0; i < 5; i++) {
    const x = 130 + i * 185;
    art.shape(ellipsePts(x, FLOOR - 56, 56, 52, 14), {
      fill: '#8a5a34',
      gap: 8,
      w: 8,
      angle: 90,
      smooth: true,
    });
    art.shape(box(x - 58, FLOOR - 62, x + 58, FLOOR - 52), {
      fill: C.ink,
      gap: 4,
      w: 4,
      angle: 0,
      smooth: false,
      thin: true,
    });
  }
  art.ground(FLOOR, '#b9a6dd');
  puddle(art, 300, 960, 90);
  puddle(art, 820, 330, 60);
}

/** A banner on the wall with the house rule on it: a pencil, crossed out. */
function banner(art: Art, x: number): void {
  const top = FLOOR - 166;
  art.shape(box(x - 48, top - 8, x + 48, top + 2), { fill: C.yellow, gap: 4, w: 5, angle: 0 });
  art.shape(
    [
      [x - 40, top],
      [x + 40, top],
      [x + 40, top + 116],
      [x, top + 94],
      [x - 40, top + 116],
    ],
    { fill: DARK, gap: 7, w: 7, angle: 80 },
  );
  // the pencil, leaning
  const on = (a: number, b: number): Pt => [x + a * 0.96 + b * 1.1, top + 48 - a * 1.1 + b * 0.96];
  art.shape([on(-26, -6), on(14, -6), on(14, 6), on(-26, 6)], { fill: C.yellow, gap: 4, w: 5, angle: -48 });
  art.shape([on(14, -6), on(27, 0), on(14, 6)], { fill: '#f7c59f', gap: 3, w: 4, thin: true });
  const cross = art.prop();
  for (const s of [-1, 1])
    cross.strokes.push({
      d: art.sk.seg([x - 28, top + 48 - s * 28], [x + 28, top + 48 + s * 28], 1, 0),
      color: C.red,
      w: 7,
    });
}

/**
 * The throne room. The throne is the Evil Eraser's taste through and through: horns on top, two gems that glare like
 * eyes, a row of teeth under them, armrests that end in claws, and a cushion as soft as he pretends not to like.
 */
function throne(art: Art): void {
  art.sky(FLOOR, C.violet);
  wall(art, 0, 1000, 176);
  banner(art, 170);
  banner(art, 330);
  banner(art, 670);
  banner(art, 830);
  art.ground(FLOOR, '#cdbfe6');
  // the carpet, up two steps
  art.shape(
    [
      [430, FLOOR + 8],
      [570, FLOOR + 8],
      [650, 1040],
      [350, 1040],
    ],
    { fill: '#d9475b', gap: 13, w: 9, angle: 12, op: 0.5, thin: true, paper: false },
  );
  art.shape(box(372, FLOOR - 8, 628, FLOOR + 14), { fill: '#d9cdef', gap: 7, w: 6, angle: 0 });
  art.shape(box(400, FLOOR - 26, 600, FLOOR - 8), { fill: '#d9cdef', gap: 7, w: 6, angle: 0 });
  const seat = FLOOR - 26;
  // horns first, so that the back stands in front of them
  for (const s of [-1, 1])
    art.shape(
      [
        [500 + s * 22, seat - 150],
        [500 + s * 38, seat - 186],
        [500 + s * 82, seat - 196],
        [500 + s * 68, seat - 172],
        [500 + s * 62, seat - 138],
      ],
      { fill: C.yellow, gap: 6, w: 6, angle: 40, smooth: true },
    );
  // the back: wide at the top, with buttons in its red cloth
  art.shape(
    [
      [438, seat],
      [430, seat - 90],
      [436, seat - 148],
      [470, seat - 166],
      [530, seat - 166],
      [564, seat - 148],
      [570, seat - 90],
      [562, seat],
    ],
    { fill: C.yellow, gap: 7, w: 7, angle: 80, smooth: true },
  );
  art.shape(
    [
      [452, seat - 6],
      [446, seat - 88],
      [452, seat - 138],
      [476, seat - 152],
      [524, seat - 152],
      [548, seat - 138],
      [554, seat - 88],
      [548, seat - 6],
    ],
    { fill: C.red, gap: 7, w: 7, angle: 70, smooth: true },
  );
  // gems that glare, under heavy brows
  const glare = art.prop();
  for (const s of [-1, 1]) {
    art.shape(ellipsePts(500 + s * 21, seat - 118, 13, 11, 12), {
      fill: C.green,
      gap: 4,
      w: 5,
      angle: 20,
      smooth: true,
    });
    glare.solid.push({ d: smoothPath(ellipsePts(500 + s * 18, seat - 116, 4, 6, 10), true), fill: C.ink });
    art.shape(
      [
        [500 + s * 6, seat - 126],
        [500 + s * 10, seat - 134],
        [500 + s * 40, seat - 142],
        [500 + s * 38, seat - 132],
      ],
      { fill: C.yellow, gap: 4, w: 4, angle: 0 },
    );
  }
  // teeth
  for (let i = 0; i < 5; i++)
    art.shape(
      [
        [470 + i * 12, seat - 96],
        [482 + i * 12, seat - 96],
        [476 + i * 12, seat - 82],
      ],
      { fill: C.white, gap: 5, w: 4, thin: true },
    );
  // the cushion with a tassel at each corner, and armrests that end in claws
  art.shape(
    [
      [436, seat - 40],
      [500, seat - 46],
      [564, seat - 40],
      [568, seat - 18],
      [500, seat - 12],
      [432, seat - 18],
    ],
    { fill: C.pink, gap: 6, w: 6, angle: 10, smooth: true },
  );
  art.shape(box(430, seat - 18, 570, seat + 2), { fill: C.yellow, gap: 6, w: 6, angle: 0 });
  for (const s of [-1, 1]) {
    const x = 500 + s * 82;
    art.shape(box(x - 13, seat - 62, x + 13, seat + 2), { fill: C.yellow, gap: 6, w: 6, angle: 85 });
    art.shape(ellipsePts(x, seat - 66, 20, 13, 14), { fill: C.yellow, gap: 5, w: 6, angle: 0, smooth: true });
    for (const c of [-1, 0, 1])
      art.shape(
        [
          [x + c * 12 - 5, seat - 60],
          [x + c * 12 + 5, seat - 60],
          [x + c * 13, seat - 45],
        ],
        { fill: C.white, gap: 4, w: 4, thin: true },
      );
  }
}

/** The Evil Eraser's own page: the top of the castle, with room for all of him. */
function eraserRoof(art: Art): void {
  art.sky(FLOOR, C.violet);
  art.cloud(120, 56, 0.6);
  art.cloud(880, 70, 0.6);
  tower(art, 90, 80, 130);
  tower(art, 910, 80, 130);
  wall(art, 130, 870, 40);
  art.ground(FLOOR, '#cdbfe6');
  puddle(art, 160, 980, 70);
  puddle(art, 860, 990, 80);
}

export const CASTLE_THEMES: Record<string, (art: Art) => void> = {
  'castle-gate': gate,
  'castle-stairs': stairs,
  'ink-cellar': cellar,
  'throne-room': throne,
  'evil-eraser': eraserRoof,
};
