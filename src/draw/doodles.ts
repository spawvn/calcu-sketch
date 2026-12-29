/**
 * Ready-made doodles, drawn by code as ordinary strokes.
 * They stand in wherever the player has not drawn something yet ("surprise me", a skipped prompt), and they
 * are what tests and screenshots use. Because they are plain marks, they behave exactly like a player's
 * drawing: they redraw themselves, shimmer, blink and move.
 *
 * Every prompt of the adventure has a doodle of its own: asked for a boat, "surprise me" draws a boat. Each
 * has a few looks. The stand-in for a drawing that was never made is always the first of them, so a page
 * looks the same every time it is opened; a surprise takes any of them, so one differs from the next.
 */
import { createRng, type Rng } from '../core/rng';
import { ellipsePts, type Pt, resample, rrectPts } from '../engine/sketch';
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

/** What a doodle looks like, leaving out the wobble of the hand: which tools and colours, in which order. */
export const lookOf = (d: Doodle): string =>
  d.marks.map((m) => (m.k === 's' ? `${m.tool}${m.c}` : m.k)).join(' ');

/** Chooses among the looks of a doodle: the first for the stand-in, any of them for a surprise. */
const chooser =
  (rng: Rng, vary: boolean) =>
  <T>(looks: readonly T[]): T =>
    vary ? rng.pick(looks) : (looks[0] as T);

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
  // two feet, always. The number drawn here once chose between two and three; it is still drawn, so that every
  // stand-in made from a seed keeps the rest of its looks.
  rng.next();
  for (const side of [-1, 1]) {
    const fx = cx + side * rx * 0.45;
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
export function hero(seed: number | string = 'hero', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const [skin, hairC] = pick([
    [14, 2],
    [14, 5],
    [14, 4],
    [14, 0],
    [2, 0],
  ] as const);
  const [jumperC, stripeC] = pick([
    [3, 15],
    [10, 5],
    [7, 15],
    [11, 12],
    [4, 15],
    [13, 5],
  ] as const);
  const legC = pick([10, 8, 11, 1]);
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
  marks.push(scribble(rng, head, skin, 40, -0.4));
  marks.push(line(rng, hair, 'marker', hairC, 34));
  marks.push(scribble(rng, jumper, jumperC, 40, 0));
  marks.push(
    line(
      rng,
      [
        [cx - 96, 560],
        [cx + 96, 560],
      ],
      'marker',
      stripeC,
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
      stripeC,
      20,
    ),
  );
  marks.push(line(rng, legL, 'marker', legC, 34), line(rng, legR, 'marker', legC, 34));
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
export function nameDoodle(seed: number | string = 'name', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const starC = pick([5, 4, 12, 9, 6]);
  const waveC = pick([3, 10, 11, 7, 13]);
  const star: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 46 : 110;
    star.push([400 + Math.cos(a) * r, 470 + Math.sin(a) * r]);
  }
  const wave: Pt[] = [];
  for (let i = 0; i <= 24; i++) wave.push([250 + i * 22, 640 + Math.sin(i * 0.9) * 22]);
  return {
    marks: [scribble(rng, star, starC, 30, 0.3), loop(rng, star, INK, 10), line(rng, wave, 'pen', waveC, 12)],
    move: 'wiggle',
  };
}

/** A little sailing boat, for the canals. */
export function boat(seed: number | string = 'boat', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const [hullC, sailC] = pick([
    [2, 3],
    [10, 5],
    [3, 15],
    [4, 9],
    [11, 12],
  ] as const);
  // a surprise may fly a pennant from the mast
  const pennant: Pt[] | null =
    vary && rng.chance(0.5)
      ? [
          [496, 268],
          [410, 296],
          [496, 326],
        ]
      : null;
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
      scribble(rng, hull, hullC, 34, 0.1),
      scribble(rng, sail, sailC, 30, 0.9),
      ...(pennant ? [scribble(rng, pennant, hullC, 20, 0.2)] : []),
      loop(rng, hull, INK, 11),
      line(rng, mast, 'pen', INK, 11),
      loop(rng, sail, INK, 10),
      ...(pennant ? [loop(rng, pennant, INK, 8)] : []),
    ],
    move: 'float',
  };
}

/** A fat little fish. */
export function fish(seed: number | string = 'fish', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const [bodyC, tailC] = pick([
    [4, 4],
    [5, 4],
    [9, 10],
    [12, 13],
    [11, 12],
    [8, 10],
    [3, 5],
  ] as const);
  // a surprise may have stripes
  const stripes: Pt[][] =
    vary && rng.chance(0.5)
      ? [
          [
            [480, 408],
            [474, 592],
          ],
          [
            [560, 416],
            [556, 584],
          ],
        ]
      : [];
  const body = blobRing(rng, 470, 500, 200, 118, 0.04);
  const tail: Pt[] = [
    [650, 500],
    [800, 400],
    [800, 600],
  ];
  return {
    marks: [
      scribble(rng, body, bodyC, 34, 0.4),
      scribble(rng, tail, tailC, 30, 0.4),
      ...stripes.map((st) => line(rng, st, 'marker', tailC, 22)),
      loop(rng, body, INK, 11),
      loop(rng, tail, INK, 10),
      eye(370, 470, 24),
    ],
    move: 'wiggle',
  };
}

/** An apple with a stem and a leaf. */
function apple(rng: Rng): Doodle {
  const colour = rng.pick([3, 6, 5]);
  const body = blobRing(rng, 500, 570, 195, 185, 0.04);
  const stem: Pt[] = [
    [500, 410],
    [510, 345],
    [536, 300],
  ];
  const leaf: Pt[] = [
    [518, 352],
    [590, 296],
    [668, 312],
    [596, 366],
  ];
  return {
    marks: [
      scribble(rng, body, colour, 40, -0.4),
      scribble(rng, leaf, 7, 22, 0.5),
      loop(rng, body, INK, 11),
      line(rng, stem, 'pen', INK, 12),
      loop(rng, leaf, INK, 9),
    ],
    move: 'wiggle',
  };
}

/** A round biscuit with chips in it. */
function cookie(rng: Rng): Doodle {
  const [dough, chip] = rng.pick([
    [4, 2],
    [2, 0],
    [5, 2],
  ] as const);
  const body = blobRing(rng, 500, 540, 215, 205, 0.03);
  // each chip is one dab of the marker
  const chips: Pt[][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const d = i % 2 ? rng.range(40, 70) : rng.range(110, 140);
    const x = 500 + Math.cos(a) * d;
    const y = 540 + Math.sin(a) * d;
    chips.push([
      [x - 8, y - 3],
      [x + 8, y + 3],
    ]);
  }
  return {
    marks: [
      scribble(rng, body, dough, 40, 0.3),
      ...chips.map((c) => line(rng, c, 'marker', chip, rng.range(30, 40), 0.6)),
      loop(rng, body, INK, 11),
    ],
    move: 'roll',
  };
}

/**
 * Something tasty for the climb. The stand-in is a wedge of cheese with holes, as befits the Cheese
 * Mountains; a surprise can also be an apple or a biscuit.
 */
export function snack(seed: number | string = 'snack', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const kind = pick(['cheese', 'apple', 'cookie'] as const);
  if (kind === 'apple') return apple(rng);
  if (kind === 'cookie') return cookie(rng);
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

/**
 * What hangs on the cable up the mountain: a plain cabin with a window, or for a surprise a bathtub full of foam, a
 * shoe or a teapot. All of them have room to look out of at the top.
 */
export function cabin(seed: number | string = 'cabin', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const kind = pick(['cabin', 'tub', 'shoe', 'teapot'] as const);
  const color = pick([3, 10, 7, 11, 4]);
  const foam = (x: number, y: number, r: number): StrokeMark => loop(rng, ellipsePts(x, y, r, r, 16), INK, 8);
  if (kind === 'tub') {
    const tub: Pt[] = [
      [220, 470],
      [780, 470],
      [745, 620],
      [670, 690],
      [330, 690],
      [255, 620],
    ];
    const foot = (x: number): StrokeMark =>
      line(
        rng,
        [
          [x, 690],
          [x - 10, 740],
          [x + 26, 740],
        ],
        'pen',
        INK,
        13,
      );
    return {
      marks: [
        scribble(rng, tub, color === 4 ? 12 : 9, 34, 0.1),
        foam(330, 430, 36),
        foam(400, 415, 44),
        foam(610, 424, 40),
        foam(684, 436, 30),
        loop(rng, tub, INK, 11),
        foot(350),
        foot(640),
      ],
      move: 'float',
    };
  }
  if (kind === 'shoe') {
    const shoe: Pt[] = [
      [260, 330],
      [500, 330],
      [512, 500],
      [640, 545],
      [756, 610],
      [768, 690],
      [256, 690],
    ];
    const sole: Pt[] = [
      [250, 722],
      [772, 722],
    ];
    const laces = [0, 1, 2].map((i) =>
      line(
        rng,
        [
          [410 + i * 14, 400 + i * 52],
          [506 + i * 22, 384 + i * 58],
        ],
        'pen',
        INK,
        9,
      ),
    );
    return {
      marks: [
        scribble(rng, shoe, color, 34, 0.3),
        loop(rng, shoe, INK, 11),
        line(rng, sole, 'pen', 2, 30),
        ...laces,
      ],
      move: 'float',
    };
  }
  if (kind === 'teapot') {
    const pot = ellipsePts(490, 560, 190, 150, 28);
    const spout: Pt[] = [
      [664, 600],
      [740, 540],
      [770, 440],
      [806, 446],
      [780, 580],
      [668, 650],
    ];
    const handle: Pt[] = [
      [310, 500],
      [216, 480],
      [204, 600],
      [316, 640],
    ];
    const lid: Pt[] = [
      [388, 426],
      [430, 386],
      [550, 386],
      [592, 426],
    ];
    return {
      marks: [
        scribble(rng, pot, color, 34, 0.4),
        line(rng, handle, 'pen', INK, 18),
        loop(rng, spout, INK, 10),
        loop(rng, pot, INK, 11),
        line(rng, lid, 'pen', INK, 12),
        loop(rng, ellipsePts(490, 360, 22, 22, 14), INK, 10),
      ],
      move: 'float',
    };
  }
  const body: Pt[] = [
    [270, 330],
    [730, 330],
    [744, 690],
    [712, 730],
    [288, 730],
    [256, 690],
  ];
  const glass: Pt[] = [
    [312, 376],
    [688, 376],
    [688, 520],
    [312, 520],
  ];
  return {
    marks: [
      scribble(rng, glass, 9, 28, 0.6),
      scribble(
        rng,
        [
          [262, 540],
          [738, 540],
          [736, 716],
          [264, 716],
        ],
        color,
        34,
        0.1,
      ),
      loop(rng, body, INK, 11),
      loop(rng, glass, INK, 9),
      line(
        rng,
        [
          [226, 326],
          [774, 326],
        ],
        'pen',
        INK,
        22,
      ),
      line(
        rng,
        [
          [266, 624],
          [734, 624],
        ],
        'pen',
        15,
        18,
      ),
    ],
    move: 'float',
  };
}

/** A flag on a pole, for the summit. */
export function flag(seed: number | string = 'flag', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const clothC = pick([3, 10, 5, 7, 11, 12, 4]);
  const cloth: Pt[] = pick([
    // a pennant, or a banner with a swallowtail
    [
      [420, 250],
      [720, 320],
      [420, 420],
    ],
    [
      [420, 250],
      [730, 250],
      [650, 335],
      [730, 420],
      [420, 420],
    ],
  ] as const).map(([x, y]) => [x, y] as Pt);
  const pole: Pt[] = [
    [410, 720],
    [410, 230],
  ];
  return {
    marks: [
      scribble(rng, cloth, clothC, 32, 0.3),
      line(rng, pole, 'pen', INK, 13),
      loop(rng, cloth, INK, 10),
    ],
    move: 'float',
  };
}

/** A tulip: a cup of petals on a stem with one leaf. */
export function tulip(seed: number | string = 'tulip', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const cupC = pick([3, 12, 5, 11, 4, 13]);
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
      scribble(rng, cup, cupC, 34, 0.3),
      scribble(rng, leaf, 7, 26, 0.8),
      line(rng, stem, 'pen', 7, 14),
      loop(rng, cup, INK, 10),
      loop(rng, leaf, INK, 9),
    ],
    move: 'wiggle',
  };
}

/** A scarecrow: a round head, a hat, and a coat on a cross of sticks. */
export function scarecrow(seed: number | string = 'scarecrow', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const [coatC, hatC] = pick([
    [4, 2],
    [10, 2],
    [3, 1],
    [7, 2],
    [11, 1],
  ] as const);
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
      scribble(rng, coat, coatC, 34, 0.2),
      scribble(rng, hat, hatC, 30, 0.1),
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
export function key(seed: number | string = 'key', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const ringC = pick([5, 1, 4, 9, 12]);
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
      scribble(rng, ring, ringC, 34, 0.4),
      loop(rng, ring, INK, 11),
      loop(rng, hole, INK, 9),
      line(rng, shaft, 'pen', INK, 14),
      line(rng, teeth, 'pen', INK, 12),
    ],
    move: 'float',
  };
}

/** A crown with three points and a jewel. */
export function crown(seed: number | string = 'crown', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const [bandC, jewelC] = pick([
    [5, 3],
    [5, 10],
    [5, 7],
    [4, 11],
    [1, 9],
  ] as const);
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
      scribble(rng, band, bandC, 36, 0.2),
      scribble(rng, jewel, jewelC, 20, 0.6),
      loop(rng, band, INK, 11),
      loop(rng, jewel, INK, 8),
    ],
    move: 'wiggle',
  };
}

/** A cow's spot: a lumpy blot, no two alike. */
export function spot(seed: number | string = 'spot', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const colour = pick([0, 2, 1, 0, 11]);
  const ring = blobRing(rng, 500, 520, rng.range(205, 250), rng.range(165, 200), 0.13);
  return {
    marks: [scribble(rng, ring, colour, 44, rng.range(-0.6, 0.6)), loop(rng, ring, INK, 11)],
    move: 'wiggle',
  };
}

/** A carrot, point down, with its green on top. */
function carrot(rng: Rng): Doodle {
  const body: Pt[] = [
    [392, 420],
    [440, 382],
    [500, 370],
    [560, 382],
    [608, 420],
    [590, 520],
    [545, 680],
    [505, 800],
    [465, 680],
    [410, 520],
  ];
  const leaves: Pt[][] = [
    [
      [492, 378],
      [466, 300],
      [416, 226],
    ],
    [
      [500, 376],
      [503, 288],
      [498, 192],
    ],
    [
      [508, 378],
      [538, 300],
      [590, 230],
    ],
  ];
  const ridges: Pt[][] = [
    [
      [428, 498],
      [490, 510],
    ],
    [
      [506, 602],
      [550, 592],
    ],
    [
      [478, 692],
      [510, 699],
    ],
  ];
  return {
    marks: [
      ...leaves.map((l) => line(rng, l, 'marker', 6, 30)),
      scribble(rng, body, 4, 36, 0.3),
      ...leaves.map((l) => line(rng, l, 'pen', 7, 10)),
      loop(rng, body, INK, 11),
      ...ridges.map((r) => line(rng, r, 'pen', INK, 7)),
    ],
    move: 'hop',
  };
}

/** A tomato with its little green crown. */
function tomato(rng: Rng): Doodle {
  const body = blobRing(rng, 500, 575, 215, 185, 0.03);
  const crownOf: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 30 : 92;
    crownOf.push([500 + Math.cos(a) * r, 408 + Math.sin(a) * r * 0.55]);
  }
  const stem: Pt[] = [
    [500, 402],
    [509, 336],
  ];
  return {
    marks: [
      scribble(rng, body, 3, 42, -0.4),
      scribble(rng, crownOf, 7, 18, 0.2),
      loop(rng, body, INK, 11),
      loop(rng, crownOf, INK, 8),
      line(rng, stem, 'pen', INK, 12),
    ],
    move: 'roll',
  };
}

/** A pumpkin: wide, ribbed, with a stub of a stalk. */
function pumpkin(rng: Rng): Doodle {
  const body = blobRing(rng, 500, 585, 250, 178, 0.03);
  const rib = (side: number): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 4 - 1;
      pts.push([500 + side * (78 + 56 * (1 - k * k)), 585 + k * 152]);
    }
    return pts;
  };
  const stalk: Pt[] = [
    [476, 412],
    [526, 412],
    [534, 336],
    [494, 326],
  ];
  return {
    marks: [
      scribble(rng, stalk, 7, 22, 0.1),
      scribble(rng, body, rng.pick([4, 4, 5]), 44, 0.2),
      loop(rng, stalk, INK, 9),
      loop(rng, body, INK, 11),
      line(rng, rib(-1), 'pen', INK, 8),
      line(rng, rib(1), 'pen', INK, 8),
    ],
    move: 'roll',
  };
}

/** An ellipse turned about its middle, as a ring of points. */
const tiltedEllipse = (cx: number, cy: number, rx: number, ry: number, tilt: number): Pt[] =>
  ellipsePts(0, 0, rx, ry, 16).map(
    ([x, y]) =>
      [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)] as Pt,
  );

/**
 * The part of a ring that lies outside an ellipse, as one open line. Ink lies on top of all colour, so a line
 * that runs behind something has to stop where that something begins.
 */
function outsideOf(ring: readonly Pt[], cx: number, cy: number, rx: number, ry: number): Pt[] {
  const out = ring.map(([x, y]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1);
  const n = ring.length;
  // start just after a point that is inside, and walk round until the line goes inside again
  const first = out.findIndex((o, i) => o && !out[(i + n - 1) % n]);
  if (first < 0) return [...ring, ring[0] as Pt];
  const run: Pt[] = [];
  for (let i = 0; i < n && out[(first + i) % n]; i++) run.push(ring[(first + i) % n] as Pt);
  return run;
}

/** The cow's body: a box with round corners, and where it stands. Her spots are laid on it (COW_SPOTS). */
export const COW_BODY = { x: 230, y: 338, w: 566, h: 322, r: 104 };
/** Her head, in front of a corner of her body. */
export const COW_HEAD = { x: 790, y: 330, rx: 76, ry: 92 };

/**
 * Where a cow wears her spots: the middle of each, its longest side and how it is turned, in the units of the
 * cow below. They keep clear of her head and of each other.
 */
export const COW_SPOTS: readonly { x: number; y: number; size: number; turn: number }[] = [
  { x: 588, y: 528, size: 168, turn: 0.5 },
  { x: 422, y: 440, size: 150, turn: -0.9 },
  { x: 336, y: 574, size: 118, turn: 2.2 },
];

/**
 * A cow who has no spots yet: white, her face turned to us, as the cows on their own page are. She is what a
 * cow's spot is shown on wherever it would otherwise stand alone (src/draw/shown.ts). Her head is on the right:
 * a living drawing is taken to look to the right as it was drawn, and is turned over to walk to the left, so a
 * cow with her head on the left would walk tail first.
 */
export function cow(seed: number | string = 'cow'): Doodle {
  const rng = createRng(seed);
  const b = COW_BODY;
  const h = COW_HEAD;
  const body = rrectPts(b.x, b.y, b.w, b.h, b.r, 30);
  const legs = [0.15, 0.31, 0.69, 0.85].map((fx): Pt[] => {
    const x = b.x + b.w * fx;
    const top = b.y + b.h - 8;
    return [
      [x - 27, top],
      [x - 25, top + 128],
      [x + 25, top + 128],
      [x + 27, top],
    ];
  });
  const tail: Pt[] = [
    [b.x + 6, b.y + 74],
    [b.x - 52, b.y + 92],
    [b.x - 66, b.y + 150],
    [b.x - 46, b.y + 214],
  ];
  const tuft = blobRing(rng, b.x - 44, b.y + 232, 17, 22, 0.08);
  const head = ellipsePts(h.x, h.y, h.rx, h.ry, 26);
  const ears = [-1, 1].map((side) => tiltedEllipse(h.x + side * 84, h.y - 50, 40, 21, side * 0.45));
  const snout = ellipsePts(h.x, h.y + 50, 52, 33, 20);
  return {
    marks: [
      ...legs.map((leg) => scribble(rng, leg, 15, 26, 1.2)),
      scribble(rng, body, 15, 44, -0.4),
      ...ears.map((ear) => scribble(rng, ear, 15, 18, 0.2)),
      scribble(rng, head, 15, 32, 0.5),
      scribble(rng, snout, 12, 22, 0.1),
      scribble(rng, tuft, 2, 14, 0.6),
      ...legs.map((leg) => line(rng, leg, 'pen', INK, 10)),
      line(rng, outsideOf(body, h.x, h.y, h.rx + 4, h.ry + 4), 'pen', INK, 11),
      line(rng, tail, 'pen', INK, 9),
      loop(rng, tuft, INK, 8),
      ...ears.map((ear) => line(rng, outsideOf(ear, h.x, h.y, h.rx + 2, h.ry + 2), 'pen', INK, 9)),
      loop(rng, head, INK, 11),
      loop(rng, snout, INK, 9),
      line(
        rng,
        [
          [h.x - 20, h.y + 46],
          [h.x - 18, h.y + 54],
        ],
        'pen',
        INK,
        8,
        0.4,
      ),
      line(
        rng,
        [
          [h.x + 20, h.y + 46],
          [h.x + 18, h.y + 54],
        ],
        'pen',
        INK,
        8,
        0.4,
      ),
      eye(h.x - 30, h.y - 22, 17),
      eye(h.x + 30, h.y - 22, 17),
    ],
    move: 'waddle',
  };
}

/** Something from the vegetable garden. The stand-in is a carrot; a surprise can also be a tomato or a pumpkin. */
export function vegetable(seed: number | string = 'vegetable', vary = false): Doodle {
  const rng = createRng(seed);
  const pick = chooser(rng, vary);
  const kind = pick(['carrot', 'tomato', 'pumpkin'] as const);
  if (kind === 'tomato') return tomato(rng);
  if (kind === 'pumpkin') return pumpkin(rng);
  return carrot(rng);
}

/** A closed outline, coloured in twice so that little shows through, with `more` drawn on it. */
const holder = (rng: Rng, ring: readonly Pt[], color: number, more: Mark[]): Doodle => ({
  marks: [
    scribble(rng, ring, color, 34, 0.1),
    scribble(rng, ring, color, 34, 1.5),
    ...more,
    loop(rng, ring, INK, 11),
  ],
  move: 'float',
});

/** A wide vase for tulips. */
function vase(seed: number | string): Doodle {
  const rng = createRng(seed);
  const ring: Pt[] = [
    [290, 440],
    [710, 440],
    [676, 500],
    [716, 580],
    [670, 690],
    [600, 740],
    [400, 740],
    [330, 690],
    [284, 580],
    [324, 500],
  ];
  const band: Pt[] = Array.from({ length: 13 }, (_, i): Pt => [318 + i * 30, 600 + (i % 2 ? 24 : -14)]);
  return holder(rng, ring, 9, [line(rng, band, 'pen', 10, 13)]);
}

/** An open box for chocolates, with a ribbon round it. */
function box(seed: number | string): Doodle {
  const rng = createRng(seed);
  const ring: Pt[] = [
    [260, 470],
    [740, 470],
    [716, 730],
    [284, 730],
  ];
  const across: Pt[] = [
    [276, 604],
    [724, 604],
  ];
  const bow: Pt[] = [
    [500, 604],
    [420, 556],
    [414, 650],
    [500, 604],
    [586, 556],
    [580, 650],
    [500, 604],
  ];
  return holder(rng, ring, 12, [line(rng, across, 'pen', 3, 18), line(rng, bow, 'pen', 3, 16)]);
}

/** A low basket for bread rolls. */
function basket(seed: number | string): Doodle {
  const rng = createRng(seed);
  const ring: Pt[] = [
    [250, 480],
    [750, 480],
    [690, 730],
    [310, 730],
  ];
  const weave = [0, 1, 2].map((row) => {
    const half = 222 - row * 18;
    const pts = Array.from({ length: 15 }, (_, i): Pt => {
      return [500 - half + (half * 2 * i) / 14, 532 + row * 68 + (i % 2 ? 14 : -14)];
    });
    return line(rng, pts, 'pen', 2, 10);
  });
  return holder(rng, ring, 5, weave);
}

/** The prompts that have a doodle of their own. Anything else (the helper, a free page, a monster) is a creature. */
const OWN: Record<string, (seed: number | string, vary: boolean) => Doodle> = {
  hero,
  name: nameDoodle,
  'c1.spot': spot,
  'c1.vegetable': vegetable,
  'c2.boat': boat,
  'c2.fish': fish,
  'c3.snack': snack,
  'c3.cabin': cabin,
  'c3.flag': flag,
  'c4.tulip': tulip,
  'c4.scarecrow': scarecrow,
  'c5.key': key,
  'c5.crown': crown,
  // never asked for: what the game shares things out into where no boat can go
  vase,
  box,
  basket,
};

/** True when the prompt has a doodle of its own, so "surprise me" draws what the prompt asks for. */
export const hasOwnDoodle = (id: string): boolean => Object.hasOwn(OWN, id);

/**
 * The built-in doodle for a prompt of the adventure, or a creature when the prompt has none of its own.
 * `vary` is for a surprise: any of the doodle's looks instead of its first.
 */
export function doodleFor(id: string, seed: number | string = id, vary = false): Doodle {
  const own = Object.hasOwn(OWN, id) ? OWN[id] : undefined;
  return own ? own(seed, vary) : creature(seed);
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
