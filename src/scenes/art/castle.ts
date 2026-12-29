/** The Ink Castle (chapter 5): dark walls, towers with pointed roofs, and ink in every corner. */
import { C, ellipsePts, type Pt, smoothPath } from '../../engine/sketch';
import { gateDoors } from './gate';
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

/** The gate is shut here; the player's key opens it when the page is painted (gate.ts). */
function gate(art: Art): void {
  art.sky(FLOOR, C.violet);
  art.cloud(150, 60, 0.6);
  tower(art, 330, 90, 150);
  tower(art, 670, 90, 150);
  wall(art, 375, 625, 96);
  gateDoors(art);
  art.ground(FLOOR, '#cdbfe6');
}

/** A portrait of the Evil Eraser in a gold frame, hung a little crooked. `s` is its size, `tilt` in radians. */
function portrait(art: Art, x: number, y: number, s: number, tilt: number): void {
  const at = (pts: readonly Pt[]): Pt[] =>
    pts.map(([a, b]) => [
      x + (a * Math.cos(tilt) - b * Math.sin(tilt)) * s,
      y + (a * Math.sin(tilt) + b * Math.cos(tilt)) * s,
    ]);
  art.shape(at(box(-34, -30, 34, 30)), { fill: C.yellow, gap: 5, w: 6, angle: 40, amp: 0.6 });
  art.shape(at(box(-26, -22, 26, 22)), { fill: '#cfe3f5', gap: 6, w: 6, angle: 20, thin: true, amp: 0.5 });
  for (const k of [-1, 1])
    art.shape(
      at([
        [k * 7, -9],
        [k * 17, -18],
        [k * 15, -7],
      ]),
      { fill: DARK, gap: 3, w: 4, thin: true, amp: 0.3 },
    );
  art.shape(at(box(-18, -9, 18, 16)), { fill: '#e0566e', gap: 4, w: 5, angle: 0, amp: 0.5 });
  art.shape(at(box(-19, 5, 19, 13)), { fill: '#3d2466', gap: 3, w: 4, angle: 0, thin: true, amp: 0.4 });
  // very pleased with himself
  const face = art.prop();
  for (const k of [-1, 1]) {
    face.solid.push({ d: smoothPath(at(ellipsePts(k * 7, -2.5, 1.9, 2.3, 8)), true), fill: C.ink });
    face.thin.push(
      art.sk.seg(
        ...(at([
          [k * 3, -5.4],
          [k * 11, -8],
        ]) as [Pt, Pt]),
        0.2,
        0,
      ),
    );
  }
}

/** A candle on an iron arm. */
function candle(art: Art, x: number, y: number): void {
  art.shape(box(x - 13, y, x + 13, y + 5), { fill: C.yellow, gap: 3, w: 4, angle: 0, thin: true, amp: 0.4 });
  art.shape(box(x - 5, y - 20, x + 5, y), { fill: C.white, gap: 4, w: 4, angle: 80, thin: true, amp: 0.4 });
  art.shape(
    [
      [x, y - 38],
      [x + 6, y - 27],
      [x, y - 21],
      [x - 6, y - 27],
    ],
    { fill: C.orange, gap: 3, w: 4, angle: 80, smooth: true, thin: true, amp: 0.3 },
  );
}

/**
 * The great staircase, grand and a little worn: no two steps are quite alike. A red runner goes up it to the door of
 * the next floor, a horned knob guards the foot of the banister, and the Evil Eraser hangs on the wall three times,
 * larger each time. Under the stairs is a very small door that nobody has explained.
 */
function stairs(art: Art): void {
  const STEPS = 9;
  const [from, tread, rise] = [300, 54, 12];
  const landing = FLOOR - STEPS * rise;
  const end = from + STEPS * tread;
  art.sky(FLOOR, C.violet);
  wall(art, 0, 1000, 170);
  portrait(art, 72, 172, 0.72, -0.06);
  portrait(art, 164, 146, 0.92, 0.05);
  portrait(art, 268, 116, 1.1, -0.05);
  candle(art, 372, 128);
  candle(art, 560, 112);
  // the door on the landing
  const door: Pt[] = [[872, landing]];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (1 - i / 12);
    door.push([904 + Math.cos(a) * 32, landing - 22 - Math.sin(a) * 26]);
  }
  door.push([936, landing]);
  art.shape(door, { fill: '#a86f3f', gap: 5, w: 6, angle: 88, amp: 0.6 });
  art.shape(ellipsePts(924, landing - 20, 3.4, 3.4, 8), {
    fill: C.yellow,
    gap: 2,
    w: 3,
    thin: true,
    amp: 0.2,
  });
  // where every step begins and how high it is: worn, so never quite even
  const step = Array.from({ length: STEPS }, (_, i) => ({
    x: from + i * tread + (i ? art.sk.rs(5) : 0),
    y: i === STEPS - 1 ? landing : FLOOR - (i + 1) * rise + art.sk.rs(1.6),
  }));
  const profile: Pt[] = [[from, FLOOR]];
  step.forEach((p, i) => {
    profile.push([p.x, p.y], [step[i + 1]?.x ?? 1010, p.y]);
  });
  profile.push([1010, FLOOR]);
  art.shape(profile, { fill: '#f1eafb', gap: 7, w: 8, angle: 20, amp: 0.7 });
  // the stones under it
  const stones = art.prop();
  for (let row = 1; row < STEPS; row++) {
    const y = FLOOR - row * rise;
    for (let x = from + (row + 1) * tread + (row % 2) * 24; x < 990; x += 52)
      if (art.sk.rnd(1) > 0.35) stones.thin.push(art.sk.seg([x, y + 2], [x + 25, y + 2], 0.6, 0));
  }
  // the runner, over the edge of every step, with a brass rod in every corner
  const runner = art.prop();
  const line: Pt[] = [];
  step.forEach((p, i) => {
    line.push([p.x - 1, p.y + rise], [p.x - 1, p.y - 1], [(step[i + 1]?.x ?? 860) - 1, p.y - 1]);
  });
  runner.strokes.push({
    d: `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`,
    color: '#d9475b',
    w: 9,
  });
  for (const p of step.slice(1))
    runner.solid.push({ d: smoothPath(ellipsePts(p.x - 5, p.y + rise - 5, 3, 3, 8), true), fill: C.yellow });
  // the banister: turned posts, a rail on top, and the horned knob at the foot
  const HIGH = 36;
  const posts = art.prop();
  for (const [i, p] of step.entries()) {
    const x = p.x + tread * 0.55;
    if (i < STEPS - 1) posts.lines.push(art.sk.seg([x, p.y - 2], [x, p.y - HIGH + 3], 0.5, 0));
  }
  const railFrom: Pt = [from + 6, FLOOR - HIGH - 12];
  const railTo: Pt = [end - tread * 0.4, landing - HIGH + 8];
  art.shape([railFrom, railTo, [railTo[0], railTo[1] + 8], [railFrom[0], railFrom[1] + 8]], {
    fill: '#a86f3f',
    gap: 4,
    w: 5,
    angle: -14,
    amp: 0.8,
  });
  for (const [x, foot, top] of [
    [from - 4, FLOOR, FLOOR - 56],
    [railTo[0] + 4, landing, landing - 40],
  ] as const) {
    art.shape(box(x - 9, top, x + 9, foot), { fill: '#a86f3f', gap: 5, w: 5, angle: 85, amp: 0.6 });
    for (const k of [-1, 1])
      art.shape(
        [
          [x + k * 4, top - 16],
          [x + k * 16, top - 29],
          [x + k * 12, top - 11],
        ],
        { fill: C.yellow, gap: 3, w: 4, thin: true, amp: 0.4 },
      );
    art.shape(ellipsePts(x, top - 9, 13, 12, 12), {
      fill: C.yellow,
      gap: 4,
      w: 5,
      angle: 30,
      smooth: true,
      amp: 0.5,
    });
  }
  // the very small door
  const small: Pt[] = [[770, FLOOR]];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1 - i / 10);
    small.push([786 + Math.cos(a) * 16, FLOOR - 20 - Math.sin(a) * 15]);
  }
  small.push([802, FLOOR]);
  art.shape(small, { fill: '#a86f3f', gap: 4, w: 5, angle: 88, amp: 0.5 });
  art.shape(ellipsePts(796, FLOOR - 15, 2.4, 2.4, 8), { fill: C.yellow, gap: 2, w: 3, thin: true, amp: 0.2 });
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
 * The throne room. The throne is the Evil Eraser's taste through and through: horns on top, buttons of gold in red
 * cloth, armrests that end in claws, and a cushion as soft as he pretends not to like. It has no face: it is a chair.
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
  // buttons in the cloth, with the folds that run between them. They lie in a net and never in a pair: two of
  // anything side by side up here would look back at you
  const buttons: Pt[] = [];
  for (const [n, up] of [
    [3, 134],
    [4, 112],
    [3, 90],
    [4, 68],
  ] as const)
    for (let i = 0; i < n; i++) buttons.push([500 + (i - (n - 1) / 2) * 26, seat - up]);
  const folds = art.prop();
  for (const [i, a] of buttons.entries())
    for (const b of buttons.slice(i + 1))
      if (Math.abs(a[0] - b[0]) === 13 && Math.abs(a[1] - b[1]) === 22)
        folds.thin.push(art.sk.seg(a, b, 0.6, 0));
  for (const [x, y] of buttons)
    art.shape(ellipsePts(x, y, 4, 4, 8), {
      fill: C.yellow,
      gap: 2,
      w: 3,
      smooth: true,
      thin: true,
      amp: 0.3,
    });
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
