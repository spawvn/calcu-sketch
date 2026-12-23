/** The Ink Castle (chapter 5): dark walls, towers with pointed roofs, and ink in every corner. */
import { C, ellipsePts, type Pt } from '../../engine/sketch';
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

function throne(art: Art): void {
  art.sky(FLOOR, C.violet);
  wall(art, 0, 1000, 150);
  // the throne: a high back and a seat
  art.shape(box(440, FLOOR - 190, 560, FLOOR - 40), { fill: C.red, gap: 9, w: 8, angle: 80, smooth: false });
  art.shape(box(420, FLOOR - 60, 580, FLOOR - 4), { fill: C.yellow, gap: 8, w: 8, angle: 0, smooth: false });
  for (const x of [180, 820]) {
    art.shape(box(x - 34, FLOOR - 150, x + 34, FLOOR - 40), {
      fill: C.yellow,
      gap: 8,
      w: 7,
      angle: 90,
      smooth: false,
    });
  }
  art.ground(FLOOR, '#cdbfe6');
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
