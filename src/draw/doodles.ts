/**
 * Ready-made doodles, drawn by code as ordinary strokes.
 * They stand in wherever the player has not drawn something yet ("surprise me", a skipped prompt), and they
 * are what tests and screenshots use. Because they are plain marks, they behave exactly like a player's
 * drawing: they redraw themselves, shimmer, blink and move.
 */
import { createRng, type Rng } from '../core/rng';
import { ellipsePts, type Pt, resample } from '../engine/sketch';
import { type Drawing, type Mark, type MoveStyle, newDrawing, type StrokeMark, type Tool } from './model';

const INK = 0;

/** A polyline as a hand would draw it: evenly spaced points, a little unsteady, pressed harder in the middle. */
function line(
  rng: Rng,
  pts: readonly Pt[],
  tool: Tool,
  color: number,
  width: number,
  wobble = 1.4,
): StrokeMark {
  const even = resample(pts, tool === 'marker' ? 14 : 7);
  const n = even.length;
  const p: number[] = [];
  const drift = rng.range(0.42, 0.6);
  for (let i = 0; i < n; i++) {
    const [x, y] = even[i] as Pt;
    const k = n > 1 ? i / (n - 1) : 0;
    const ends = Math.min(1, Math.min(k, 1 - k) * 8);
    const pr =
      tool === 'marker' ? 0.55 : (0.26 + 0.34 * ends) * (0.85 + drift * 0.5) + rng.range(-0.04, 0.04);
    p.push(
      Math.round((x + rng.range(-wobble, wobble)) * 10) / 10,
      Math.round((y + rng.range(-wobble, wobble)) * 10) / 10,
      Math.round(Math.max(0.08, Math.min(1, pr)) * 100) / 100,
    );
  }
  return { k: 's', tool, c: color, w: width, p };
}

/** A closed shape drawn in one go, the end running a little past the start as a hand does. */
const loop = (rng: Rng, ring: readonly Pt[], color: number, width: number): StrokeMark => {
  const start = rng.int(0, ring.length - 1);
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  return line(rng, [...turned, turned[0] as Pt, turned[1] as Pt], 'pen', color, width);
};

/** Marker colouring: one zigzag back and forth across the shape, slightly over the edges. */
function scribble(rng: Rng, ring: readonly Pt[], color: number, width: number, angle = -0.5): StrokeMark {
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const turned = ring.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos] as Pt);
  let y0 = Number.POSITIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const [, y] of turned) {
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const gap = width * 0.62;
  const path: Pt[] = [];
  let flip = false;
  for (let y = y0 + gap * 0.4; y < y1; y += gap) {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < turned.length; i++) {
      const a = turned[i] as Pt;
      const b = turned[(i + 1) % turned.length] as Pt;
      if (a[1] <= y === b[1] <= y) continue;
      const x = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
    if (!Number.isFinite(lo)) continue;
    const inset = width * 0.28;
    const l = lo + inset + rng.range(-3, 3);
    const r = Math.max(l + 1, hi - inset + rng.range(-3, 3));
    path.push(flip ? [r, y] : [l, y], flip ? [l, y + gap * 0.5] : [r, y + gap * 0.5]);
    flip = !flip;
  }
  const back = path.map(([x, y]) => [x * cos + y * sin, -x * sin + y * cos] as Pt);
  return line(rng, back.length > 1 ? back : (ring.slice(0, 2) as Pt[]), 'marker', color, width, 2);
}

const blobRing = (rng: Rng, cx: number, cy: number, rx: number, ry: number, bump = 0.06): Pt[] => {
  const n = 28;
  const a = rng.range(0, 6.28);
  const b = rng.range(0, 6.28);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const k = 1 + bump * Math.sin(2 * t + a) + bump * 0.8 * Math.sin(3 * t + b);
    pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
  }
  return pts;
};

const eye = (x: number, y: number, r: number): Mark => ({
  k: 'e',
  x: Math.round(x),
  y: Math.round(y),
  r: Math.round(r),
});

export interface Doodle {
  marks: Mark[];
  move: MoveStyle;
}

// colours by palette index, in pairs that look good together: body, accent
const COATS: readonly (readonly [number, number])[] = [
  [11, 12], // purple, pink
  [9, 4], // light blue, orange
  [6, 3], // light green, red
  [4, 10], // orange, blue
  [12, 11], // pink, purple
  [5, 7], // yellow, green
  [8, 13], // turquoise, magenta
  [3, 5], // red, yellow
];

/** A friendly creature, different for every seed: body, ears or horns, feet, perhaps a tail, two eyes, a mouth. */
export function creature(seed: number | string): Doodle {
  const rng = createRng(seed);
  const [body, accent] = rng.pick(COATS);
  const cx = 500;
  const cy = 540;
  const rx = rng.range(150, 215);
  const ry = rng.range(150, 220);
  const marks: Mark[] = [];
  const ring = blobRing(rng, cx, cy, rx, ry);
  const top = cy - ry;
  const ears = rng.pick(['round', 'pointy', 'stalks', 'none'] as const);
  const earRings: Pt[][] = [];
  if (ears === 'round')
    for (const s of [-1, 1])
      earRings.push(ellipsePts(cx + s * rx * 0.62, top + ry * 0.16, rx * 0.26, rx * 0.3, 14));
  if (ears === 'pointy')
    for (const s of [-1, 1])
      earRings.push([
        [cx + s * rx * 0.82, top + ry * 0.42],
        [cx + s * rx * 0.74, top - ry * 0.26],
        [cx + s * rx * 0.3, top + ry * 0.12],
      ]);
  // colour first, lines on top, as a child who has been told would do it
  for (const r of earRings) marks.push(scribble(rng, r, accent, 26, 0.4));
  const feet: Pt[][] = [];
  const nFeet = rng.pick([2, 2, 3]);
  for (let i = 0; i < nFeet; i++) {
    const fx = cx + (i - (nFeet - 1) / 2) * rx * (nFeet === 2 ? 0.9 : 0.7);
    feet.push(ellipsePts(fx, cy + ry * 0.96, rx * 0.26, ry * 0.13, 12));
  }
  for (const f of feet) marks.push(scribble(rng, f, accent, 22, 0));
  const tail = rng.chance(0.6);
  const tailPts: Pt[] = [
    [cx + rx * 0.9, cy + ry * 0.35],
    [cx + rx * 1.3, cy + ry * 0.3],
    [cx + rx * 1.42, cy - ry * 0.05],
    [cx + rx * 1.25, cy - ry * 0.28],
  ];
  if (tail) marks.push(line(rng, tailPts, 'marker', accent, 30));
  marks.push(scribble(rng, ring, body, 46, rng.range(-0.7, -0.3)));
  if (rng.chance(0.5)) {
    // a few spots
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0.4, 2.6);
      const d = rng.range(0.25, 0.6);
      marks.push(
        scribble(
          rng,
          ellipsePts(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d + ry * 0.1, 24, 20, 10),
          accent,
          18,
          0.2,
        ),
      );
    }
  }
  for (const r of earRings) marks.push(loop(rng, r, INK, 9));
  if (ears === 'stalks')
    for (const s of [-1, 1]) {
      marks.push(
        line(
          rng,
          [
            [cx + s * rx * 0.35, top + ry * 0.08],
            [cx + s * rx * 0.5, top - ry * 0.32],
          ],
          'pen',
          INK,
          9,
        ),
      );
      marks.push(scribble(rng, ellipsePts(cx + s * rx * 0.52, top - ry * 0.4, 20, 20, 10), accent, 18, 0));
      marks.push(loop(rng, ellipsePts(cx + s * rx * 0.52, top - ry * 0.4, 20, 20, 10), INK, 8));
    }
  for (const f of feet) marks.push(loop(rng, f, INK, 9));
  if (tail) marks.push(line(rng, tailPts, 'pen', INK, 9));
  marks.push(loop(rng, ring, INK, 10));
  const smileY = cy + ry * 0.28;
  const smileW = rx * rng.range(0.28, 0.5);
  marks.push(
    line(
      rng,
      [
        [cx - smileW, smileY - 6],
        [cx - smileW * 0.4, smileY + 22],
        [cx + smileW * 0.4, smileY + 22],
        [cx + smileW, smileY - 6],
      ],
      'pen',
      INK,
      9,
    ),
  );
  const er = rng.range(30, 44);
  const eyeY = cy - ry * 0.22;
  const spread = rx * rng.range(0.3, 0.42);
  marks.push(
    eye(cx - spread, eyeY, er),
    eye(cx + spread, eyeY + rng.range(-8, 8), er * rng.range(0.85, 1.1)),
  );
  return { marks, move: rng.pick(['hop', 'hop', 'waddle', 'wiggle', 'float'] as const) };
}

/** The stand-in hero: a small person with a big head, a striped jumper and the Magic Pencil. */
export function hero(seed: number | string = 'hero'): Doodle {
  const rng = createRng(seed);
  const marks: Mark[] = [];
  const cx = 500;
  const head = ellipsePts(cx, 380, 118, 110, 22);
  const jumper: Pt[] = [
    [cx - 92, 500],
    [cx + 92, 500],
    [cx + 106, 690],
    [cx - 106, 690],
  ];
  const legL: Pt[] = [
    [cx - 46, 690],
    [cx - 50, 790],
  ];
  const legR: Pt[] = [
    [cx + 46, 690],
    [cx + 50, 790],
  ];
  const hair: Pt[] = [
    [cx - 112, 352],
    [cx - 96, 268],
    [cx - 40, 300],
    [cx - 8, 252],
    [cx + 34, 300],
    [cx + 92, 268],
    [cx + 112, 352],
  ];
  marks.push(scribble(rng, head, 14, 40, -0.4));
  marks.push(line(rng, hair, 'marker', 2, 34));
  marks.push(scribble(rng, jumper, 3, 40, 0));
  marks.push(
    line(
      rng,
      [
        [cx - 96, 560],
        [cx + 96, 560],
      ],
      'marker',
      15,
      20,
    ),
  );
  marks.push(
    line(
      rng,
      [
        [cx - 100, 620],
        [cx + 100, 620],
      ],
      'marker',
      15,
      20,
    ),
  );
  marks.push(line(rng, legL, 'marker', 10, 34), line(rng, legR, 'marker', 10, 34));
  // the Magic Pencil, held up
  const pencil: Pt[] = [
    [cx + 150, 560],
    [cx + 214, 398],
  ];
  marks.push(line(rng, pencil, 'marker', 5, 26));
  marks.push(loop(rng, head, INK, 10));
  marks.push(line(rng, hair, 'pen', INK, 9));
  marks.push(loop(rng, jumper, INK, 10));
  marks.push(
    line(
      rng,
      [
        [cx - 96, 520],
        [cx - 168, 610],
      ],
      'pen',
      INK,
      11,
    ),
  );
  marks.push(
    line(
      rng,
      [
        [cx + 96, 520],
        [cx + 156, 566],
      ],
      'pen',
      INK,
      11,
    ),
  );
  marks.push(line(rng, legL, 'pen', INK, 10), line(rng, legR, 'pen', INK, 10));
  marks.push(
    line(
      rng,
      [
        [cx - 78, 800],
        [cx - 30, 800],
      ],
      'pen',
      INK,
      12,
    ),
    line(
      rng,
      [
        [cx + 30, 800],
        [cx + 78, 800],
      ],
      'pen',
      INK,
      12,
    ),
  );
  marks.push(
    line(
      rng,
      [
        [cx + 140, 570],
        [cx + 204, 408],
        [cx + 222, 372],
        [cx + 226, 412],
        [cx + 162, 574],
        [cx + 140, 570],
      ],
      'pen',
      INK,
      7,
    ),
  );
  marks.push(
    line(
      rng,
      [
        [cx - 34, 424],
        [cx, 446],
        [cx + 34, 424],
      ],
      'pen',
      INK,
      9,
    ),
  );
  marks.push(eye(cx - 44, 370, 30), eye(cx + 44, 372, 30));
  return { marks, move: 'hop' };
}

/** What stands on the cover when no name was drawn: a star and a flourish. */
export function nameDoodle(seed: number | string = 'name'): Doodle {
  const rng = createRng(seed);
  const star: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 46 : 110;
    star.push([400 + Math.cos(a) * r, 470 + Math.sin(a) * r]);
  }
  const wave: Pt[] = [];
  for (let i = 0; i <= 24; i++) wave.push([250 + i * 22, 640 + Math.sin(i * 0.9) * 22]);
  return {
    marks: [scribble(rng, star, 5, 30, 0.3), loop(rng, star, INK, 10), line(rng, wave, 'pen', 3, 12)],
    move: 'wiggle',
  };
}

/** A little sailing boat, for the canals. */
export function boat(seed: number | string = 'boat'): Doodle {
  const rng = createRng(seed);
  const hull: Pt[] = [
    [240, 560],
    [760, 560],
    [670, 690],
    [330, 690],
  ];
  const sail: Pt[] = [
    [516, 300],
    [700, 520],
    [516, 520],
  ];
  const mast: Pt[] = [
    [500, 560],
    [500, 270],
  ];
  return {
    marks: [
      scribble(rng, hull, 2, 34, 0.1),
      scribble(rng, sail, 3, 30, 0.9),
      loop(rng, hull, INK, 11),
      line(rng, mast, 'pen', INK, 11),
      loop(rng, sail, INK, 10),
    ],
    move: 'float',
  };
}

/** A fat little fish. */
export function fish(seed: number | string = 'fish'): Doodle {
  const rng = createRng(seed);
  const body = blobRing(rng, 470, 500, 200, 118, 0.04);
  const tail: Pt[] = [
    [650, 500],
    [800, 400],
    [800, 600],
  ];
  return {
    marks: [
      scribble(rng, body, 4, 34, 0.4),
      scribble(rng, tail, 4, 30, 0.4),
      loop(rng, body, INK, 11),
      loop(rng, tail, INK, 10),
      eye(370, 470, 24),
    ],
    move: 'wiggle',
  };
}

/** A wedge of cheese with holes: the snack for the climb. */
export function snack(seed: number | string = 'snack'): Doodle {
  const rng = createRng(seed);
  const wedge: Pt[] = [
    [250, 660],
    [760, 660],
    [760, 420],
  ];
  const hole = (x: number, y: number, r: number): Pt[] => blobRing(rng, x, y, r, r * 0.85, 0.03);
  return {
    marks: [
      scribble(rng, wedge, 5, 36, 0.2),
      loop(rng, wedge, INK, 11),
      loop(rng, hole(640, 590, 34), INK, 8),
      loop(rng, hole(540, 620, 20), INK, 8),
      loop(rng, hole(700, 500, 22), INK, 8),
    ],
    move: 'wiggle',
  };
}

/** A flag on a pole, for the summit. */
export function flag(seed: number | string = 'flag'): Doodle {
  const rng = createRng(seed);
  const cloth: Pt[] = [
    [420, 250],
    [720, 320],
    [420, 420],
  ];
  const pole: Pt[] = [
    [410, 720],
    [410, 230],
  ];
  return {
    marks: [scribble(rng, cloth, 3, 32, 0.3), line(rng, pole, 'pen', INK, 13), loop(rng, cloth, INK, 10)],
    move: 'float',
  };
}

/** A tulip: a cup of petals on a stem with one leaf. */
export function tulip(seed: number | string = 'tulip'): Doodle {
  const rng = createRng(seed);
  const cup: Pt[] = [
    [400, 300],
    [450, 380],
    [500, 290],
    [550, 380],
    [600, 300],
    [590, 470],
    [500, 520],
    [410, 470],
  ];
  const stem: Pt[] = [
    [500, 520],
    [496, 640],
    [500, 760],
  ];
  const leaf: Pt[] = [
    [498, 700],
    [600, 600],
    [640, 520],
    [560, 640],
  ];
  return {
    marks: [
      scribble(rng, cup, 3, 34, 0.3),
      scribble(rng, leaf, 7, 26, 0.8),
      line(rng, stem, 'pen', 7, 14),
      loop(rng, cup, INK, 10),
      loop(rng, leaf, INK, 9),
    ],
    move: 'wiggle',
  };
}

/** A scarecrow: a round head, a hat, and a coat on a cross of sticks. */
export function scarecrow(seed: number | string = 'scarecrow'): Doodle {
  const rng = createRng(seed);
  const head = blobRing(rng, 500, 330, 70, 70, 0.03);
  const hat: Pt[] = [
    [410, 280],
    [590, 280],
    [550, 190],
    [450, 190],
  ];
  const coat: Pt[] = [
    [300, 430],
    [700, 430],
    [700, 490],
    [580, 490],
    [600, 680],
    [400, 680],
    [420, 490],
    [300, 490],
  ];
  const pole: Pt[] = [
    [500, 680],
    [500, 800],
  ];
  return {
    marks: [
      scribble(rng, coat, 4, 34, 0.2),
      scribble(rng, hat, 2, 30, 0.1),
      scribble(rng, head, 14, 30, 0.5),
      loop(rng, coat, INK, 10),
      loop(rng, head, INK, 10),
      loop(rng, hat, INK, 10),
      line(rng, pole, 'pen', INK, 13),
      eye(476, 322, 15),
      eye(528, 322, 15),
    ],
    move: 'wiggle',
  };
}

/** A key for the castle gate: a ring, a shaft and two teeth. */
export function key(seed: number | string = 'key'): Doodle {
  const rng = createRng(seed);
  const ring = blobRing(rng, 330, 500, 110, 110, 0.03);
  const hole = blobRing(rng, 330, 500, 48, 48, 0.03);
  const shaft: Pt[] = [
    [440, 500],
    [780, 500],
  ];
  const teeth: Pt[] = [
    [700, 500],
    [700, 590],
    [740, 590],
    [740, 520],
    [780, 520],
    [780, 600],
  ];
  return {
    marks: [
      scribble(rng, ring, 5, 34, 0.4),
      loop(rng, ring, INK, 11),
      loop(rng, hole, INK, 9),
      line(rng, shaft, 'pen', INK, 14),
      line(rng, teeth, 'pen', INK, 12),
    ],
    move: 'float',
  };
}

/** A crown with three points and a jewel. */
export function crown(seed: number | string = 'crown'): Doodle {
  const rng = createRng(seed);
  const band: Pt[] = [
    [280, 640],
    [250, 380],
    [380, 500],
    [500, 330],
    [620, 500],
    [750, 380],
    [720, 640],
  ];
  const jewel = blobRing(rng, 500, 570, 36, 36, 0.03);
  return {
    marks: [
      scribble(rng, band, 5, 36, 0.2),
      scribble(rng, jewel, 3, 20, 0.6),
      loop(rng, band, INK, 11),
      loop(rng, jewel, INK, 8),
    ],
    move: 'wiggle',
  };
}

/** The built-in doodle for a prompt of the adventure, or a creature when the prompt has none of its own. */
export function doodleFor(id: string, seed: number | string = id): Doodle {
  if (id === 'hero') return hero(seed);
  if (id === 'name') return nameDoodle(seed);
  if (id === 'c2.boat') return boat(seed);
  if (id === 'c2.fish') return fish(seed);
  if (id === 'c3.snack') return snack(seed);
  if (id === 'c3.flag') return flag(seed);
  if (id === 'c4.tulip') return tulip(seed);
  if (id === 'c4.scarecrow') return scarecrow(seed);
  if (id === 'c5.key') return key(seed);
  if (id === 'c5.crown') return crown(seed);
  return creature(seed);
}

/** A ready-made drawing for a prompt the player has not drawn yet, so no scene is ever empty. */
export function standIn(id: string, kind: Drawing['kind']): Drawing {
  const d = newDrawing(`builtin-${id}`, kind, 0);
  const doodle = doodleFor(id, id === 'helper' ? 7 : id);
  d.marks = doodle.marks;
  d.move = doodle.move;
  d.builtin = true;
  return d;
}
