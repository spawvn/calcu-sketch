#!/usr/bin/env node
// Art-direction spike for Calcu-Sketch (planning stage, not game code).
//
// Renders ONE mock game screen to SVG using the same procedural tricks the game
// will use on canvas, so the picture is honest about what the code can produce:
//   - seeded, wobbly, double-stroked outlines (nothing is a perfect line)
//   - marker-style zigzag hachure fills that run a little outside the lines
//   - every prop rendered twice (grey pencil / ink + colour) and split by a reveal mask
//
// Run:  node docs/art/style-frame.gen.mjs   ->  docs/art/style-frame.svg
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 1366; // iPad landscape, CSS px
const H = 1024;
const PX = 58; // sketchbook page rectangle
const PY = 36;
const PW = 930;
const PH = 952;
const HZ = 292; // horizon, in page coordinates

const C = {
  desk: '#2f4b57',
  paper: '#fbf5e6',
  white: '#fffdf6',
  ink: '#221d2b',
  pencil: '#85817b',
  green: '#6fc24c',
  greenDark: '#3d9a4b',
  sky: '#8fd0f4',
  yellow: '#ffc93c',
  orange: '#ff9f1c',
  red: '#ef4d5a',
  pink: '#ff7fb0',
  brick: '#dc6b43',
  roof: '#e2504c',
  violet: '#8f5be8',
  coral: '#ff6a3d',
  sand: '#fff1c4',
  wood: '#a9744f',
};
const F = {
  num: "'Arial Rounded MT Bold','Fredoka','Nunito',sans-serif",
  talk: "'Chalkboard SE','Comic Neue','Comic Sans MS',sans-serif",
  hand: "'Bradley Hand','Chalkboard SE',cursive",
};

// ---------- seeded randomness ----------
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let R = makeRng(20261222);
const rnd = (a, b) => (b === undefined ? R() * a : a + R() * (b - a));
const rs = (amp) => (R() * 2 - 1) * amp;
const f = (n) => String(Math.round(n * 10) / 10);

// ---------- geometry ----------
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.round(dist(a, b) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

const jitter = (pts, amp) => pts.map((p) => [p[0] + rs(amp), p[1] + rs(amp)]);

/** Catmull-Rom spline through the points, as SVG cubic beziers. */
function smoothPath(pts, closed = false) {
  const n = pts.length;
  if (n < 2) return '';
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

const polyPath = (pts) => `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;

function ellipse(cx, cy, rx, ry, n = 18) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]);
  }
  return pts;
}

function blob(cx, cy, rx, ry, n = 26, harm = [[2, 0.07], [3, 0.06], [5, 0.04]]) {
  const ph = harm.map(() => rnd(Math.PI * 2));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    let k = 1;
    harm.forEach(([h, a], j) => {
      k += a * Math.sin(h * t + ph[j]);
    });
    pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
  }
  return pts;
}

function rrect(x, y, w, h, r, step = 28) {
  const pts = [];
  const arc = (cx, cy, a0) => {
    for (let k = 0; k <= 3; k++) {
      const a = a0 + ((k / 3) * Math.PI) / 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  arc(x + w - r, y + r, -Math.PI / 2);
  arc(x + w - r, y + h - r, 0);
  arc(x + r, y + h - r, Math.PI / 2);
  arc(x + r, y + r, Math.PI);
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    out.push(a);
    const n = Math.floor(dist(a, b) / step);
    for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// ---------- hand-drawn strokes ----------
/** One straight edge, drawn like a person would: slightly long or short, slightly bent. */
function sketchSeg(a, b, amp = 1.5, over = 3) {
  const d = dist(a, b) || 1;
  const ux = (b[0] - a[0]) / d;
  const uy = (b[1] - a[1]) / d;
  const o1 = rnd(-over * 0.3, over);
  const o2 = rnd(-over * 0.3, over);
  const A = [a[0] - ux * o1, a[1] - uy * o1];
  const B = [b[0] + ux * o2, b[1] + uy * o2];
  const step = Math.max(14, Math.min(34, d / 5));
  return smoothPath(jitter(resample([A, B], step), Math.min(amp, d * 0.05 + 0.4)));
}

/** Polygon / polyline with real corners: each edge is its own stroke, so corners cross a little. */
function sketchPoly(pts, { closed = true, amp = 1.5, over = 3, passes = 2 } = {}) {
  let out = '';
  for (let p = 0; p < passes; p++) {
    const segs = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segs; i++) out += sketchSeg(pts[i], pts[(i + 1) % pts.length], amp, over);
  }
  return out;
}

/** Smooth closed shape (circle, blob, rounded card), drawn twice with different wobble. */
function sketchCurve(pts, { amp = 1.3, passes = 2 } = {}) {
  let out = '';
  for (let p = 0; p < passes; p++) out += smoothPath(jitter(pts, amp), true);
  return out;
}

/** Smooth open line through a few guide points. */
function sketchSmooth(pts, { amp = 1.2, passes = 2, step = 26 } = {}) {
  let out = '';
  for (let p = 0; p < passes; p++) out += smoothPath(jitter(resample(pts, step), amp));
  return out;
}

/**
 * Marker colouring-in: one continuous zigzag across the shape (even-odd, so rings can be holes).
 * Endpoints are jittered so the colour sometimes stops short of, or pokes past, the outline.
 */
function hachure(rings, { angle = -35, gap = 12, jit = 3, inset = 0 } = {}) {
  const a = (angle * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const rot = ([x, y]) => [x * ca + y * sa, -x * sa + y * ca];
  const unrot = ([x, y]) => [x * ca - y * sa, x * sa + y * ca];
  const rr = rings.map((r) => r.map(rot));
  let ymin = Infinity;
  let ymax = -Infinity;
  for (const r of rr) {
    for (const p of r) {
      ymin = Math.min(ymin, p[1]);
      ymax = Math.max(ymax, p[1]);
    }
  }
  const strokes = [];
  let cur = [];
  let k = 0;
  for (let y = ymin + gap * 0.5; y < ymax; y += gap * rnd(0.86, 1.14)) {
    const xs = [];
    for (const r of rr) {
      for (let i = 0; i < r.length; i++) {
        const p = r[i];
        const q = r[(i + 1) % r.length];
        if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x1 = xs[i] + inset + rs(jit);
      const x2 = xs[i + 1] - inset + rs(jit);
      if (x2 - x1 < 2) continue;
      const seg = k % 2 === 0 ? [[x1, y + rs(1)], [x2, y + rs(1)]] : [[x2, y + rs(1)], [x1, y + rs(1)]];
      if (xs.length === 2 && cur.length) cur.push(...seg);
      else {
        if (cur.length) strokes.push(cur);
        cur = [...seg];
      }
    }
    k++;
  }
  if (cur.length) strokes.push(cur);
  return strokes.map((s) => `M${s.map((q) => unrot(q)).map((u) => `${f(u[0])} ${f(u[1])}`).join('L')}`).join('');
}

// ---------- SVG primitives ----------
const line = (d, color, w, op = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;
const ink = (d, w = 3) => line(d, C.ink, w);
const pencil = (d, w = 1.9) => line(d, C.pencil, w, 0.85);
const marker = (d, color, w = 11, op = 0.85) => line(d, color, w, op);

// ---------- scene model ----------
// Each prop contributes occluding paper shapes, marker fills, coloured strokes and outlines.
// The same geometry is rendered twice: grey pencil (colour gone) and ink + marker (colour back).
const scene = [];
function prop() {
  const p = { paper: [], solid: [], fills: [], shade: [], strokes: [], lines: [], thin: [] };
  scene.push(p);
  return p;
}

function renderLayer(mode) {
  let s = '';
  for (const p of scene) {
    for (const d of p.paper) s += `<path d="${d}" fill="${C.paper}"/>`;
    if (mode === 'colour') {
      for (const m of p.solid) s += `<path d="${m.d}" fill="${m.fill}"${m.op ? ` opacity="${m.op}"` : ''}${m.evenodd ? ' fill-rule="evenodd"' : ''}/>`;
      for (const m of p.fills) s += marker(m.d, m.color, m.w, m.op);
      for (const m of p.strokes) s += line(m.d, m.color, m.w, m.op ?? 1);
      for (const d of p.lines) s += ink(d, 3);
      for (const d of p.thin) s += ink(d, 1.8);
    } else {
      for (const m of p.shade) s += line(m.d, C.pencil, 1.3, 0.38);
      for (const m of p.strokes) s += pencil(m.d, 1.6);
      for (const d of p.lines) s += pencil(d, 2.2);
      for (const d of p.thin) s += pencil(d, 1.5);
    }
  }
  return s;
}

// ---------- props ----------
const GROUND = { x: 205, y: 405, w: 670, h: 415 }; // parade ground

function sky() {
  const p = prop();
  const poly = [[-10, -10], [PW + 10, -10], [PW + 10, HZ], [-10, HZ]];
  p.solid.push({ d: polyPath(poly), fill: C.sky, op: 0.4 });
  p.fills.push({ d: hachure([poly], { angle: -12, gap: 15, jit: 16 }), color: C.sky, w: 12, op: 0.42 });
}

function cloud(x, y, s) {
  const base = [[-80, 20], [-40, 30], [0, 32], [45, 30], [80, 18], [86, 0], [70, -16], [50, -18], [42, -38], [16, -48], [-8, -40], [-18, -28], [-42, -36], [-62, -22], [-66, -6], [-84, 4]];
  const pts = base.map(([a, b]) => [x + a * s, y + b * s]);
  const p = prop();
  p.paper.push(smoothPath(pts, true));
  p.strokes.push({ d: sketchSmooth([[x - 44 * s, y + 17 * s], [x, y + 21 * s], [x + 46 * s, y + 16 * s]], { amp: 1, passes: 1 }), color: '#bfe3f7', w: 6 });
  p.lines.push(sketchCurve(pts, { amp: 1.3 }));
}

function sun(x, y, r) {
  const p = prop();
  const c = ellipse(x, y, r, r, 18);
  p.paper.push(smoothPath(c, true));
  p.fills.push({ d: hachure([c], { angle: -45, gap: 9, jit: 3.5 }), color: C.yellow, w: 8, op: 0.95 });
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + 0.2;
    const r1 = r + 13 + rs(2);
    const r2 = r + 31 + rs(7);
    p.strokes.push({ d: sketchSeg([x + Math.cos(a) * r1, y + Math.sin(a) * r1], [x + Math.cos(a) * r2, y + Math.sin(a) * r2], 0.8, 1), color: C.orange, w: 4.5 });
  }
  p.lines.push(sketchCurve(c, { amp: 1.4 }));
}

function meadow() {
  const p = prop();
  const poly = [[-10, HZ], [PW + 10, HZ], [PW + 10, PH + 10], [-10, PH + 10]];
  const hole = rrect(GROUND.x - 4, GROUND.y - 4, GROUND.w + 8, GROUND.h + 8, 30);
  p.solid.push({ d: polyPath(poly) + smoothPath(hole, true), fill: C.green, op: 0.5, evenodd: true });
  p.fills.push({ d: hachure([poly, hole], { angle: -40, gap: 12.5, jit: 5 }), color: C.green, w: 11.5, op: 0.62 });
  p.shade.push({ d: hachure([poly, hole], { angle: -40, gap: 15, jit: 6 }) });
  const hz = [];
  for (let x = -10; x <= PW + 10; x += 40) hz.push([x, HZ + Math.sin(x / 130) * 2.5]);
  p.lines.push(sketchSmooth(hz, { amp: 1.1, passes: 2, step: 40 }));
}

function windmill(x, y) {
  const p = prop();
  const th = 132;
  const tower = [[x - 40, y], [x - 23, y - th], [x + 23, y - th], [x + 40, y]];
  const cap = [[x - 27, y - th + 2], [x - 23, y - th - 17], [x, y - th - 28], [x + 23, y - th - 17], [x + 27, y - th + 2], [x, y - th + 5]];
  p.paper.push(polyPath(tower), smoothPath(cap, true));
  p.fills.push({ d: hachure([tower], { angle: -24, gap: 8.5, jit: 2.5 }), color: C.brick, w: 7, op: 0.9 });
  p.fills.push({ d: hachure([cap], { angle: -24, gap: 6, jit: 1.5 }), color: '#6a5a8a', w: 5, op: 0.92 });
  p.lines.push(sketchPoly(tower, { closed: false, amp: 1.3 }), sketchCurve(cap, { amp: 0.9 }));
  // door + window
  p.thin.push(sketchSmooth([[x - 11, y - 1], [x - 11, y - 26], [x, y - 36], [x + 11, y - 26], [x + 11, y - 1]], { amp: 0.6, passes: 2, step: 14 }));
  p.thin.push(sketchPoly([[x - 8, y - 72], [x + 8, y - 72], [x + 8, y - 90], [x - 8, y - 90]], { amp: 0.5, over: 1.5 }));
  // sails
  const hub = [x, y - th - 8];
  const a0 = (24 * Math.PI) / 180;
  for (let k = 0; k < 4; k++) {
    const a = a0 + (k * Math.PI) / 2;
    const d = [Math.cos(a), Math.sin(a)];
    const n = [-Math.sin(a), Math.cos(a)];
    const at = (t, s) => [hub[0] + d[0] * t + n[0] * s, hub[1] + d[1] * t + n[1] * s];
    p.lines.push(sketchSeg(at(-6, 0), at(112, 0), 1, 2));
    p.thin.push(sketchPoly([at(30, 0), at(112, 0), at(112, 25), at(30, 25)], { amp: 0.7, over: 2, passes: 1 }));
    p.thin.push(sketchSeg(at(30, 12.5), at(112, 12.5), 0.6, 1));
    for (let t = 46; t < 110; t += 17) p.thin.push(sketchSeg(at(t, 0), at(t, 25), 0.4, 1));
  }
  p.solid.push({ d: smoothPath(ellipse(hub[0], hub[1], 6, 6, 8), true), fill: C.ink });
}

function house(x, y, w, h) {
  const p = prop();
  const body = [[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y]];
  const roof = [[x - w / 2 - 9, y - h + 2], [x, y - h - h * 0.78], [x + w / 2 + 9, y - h + 2]];
  p.paper.push(polyPath(body), polyPath(roof));
  p.fills.push({ d: hachure([body], { angle: -30, gap: 7.5, jit: 2 }), color: '#ffe29a', w: 6.5, op: 0.9 });
  p.fills.push({ d: hachure([roof], { angle: -30, gap: 6, jit: 2 }), color: C.roof, w: 5.5, op: 0.92 });
  p.lines.push(sketchPoly(body, { closed: false, amp: 1 }), sketchPoly(roof, { amp: 1 }));
  p.thin.push(sketchPoly([[x - 22, y], [x - 22, y - 24], [x - 8, y - 24], [x - 8, y]], { closed: false, amp: 0.5, over: 1 }));
  p.thin.push(sketchPoly([[x + 6, y - 14], [x + 22, y - 14], [x + 22, y - 30], [x + 6, y - 30]], { amp: 0.5, over: 1.5 }));
}

function tree(x, y, h) {
  const p = prop();
  const crown = blob(x, y - h * 0.68, h * 0.4, h * 0.36, 16, [[2, 0.06], [3, 0.08], [5, 0.05]]);
  const trunk = [[x - 6, y], [x - 4, y - h * 0.44], [x + 4, y - h * 0.44], [x + 6, y]];
  p.paper.push(polyPath(trunk), smoothPath(crown, true));
  p.fills.push({ d: hachure([trunk], { angle: 80, gap: 4.5, jit: 1 }), color: C.wood, w: 4.5, op: 0.95 });
  p.fills.push({ d: hachure([crown], { angle: -40, gap: 8.5, jit: 3.5 }), color: C.greenDark, w: 7.5, op: 0.9 });
  p.lines.push(sketchSeg(trunk[1], trunk[0], 0.7, 1), sketchSeg(trunk[2], trunk[3], 0.7, 1), sketchCurve(crown, { amp: 1.3 }));
}

function tulip(x, y, h, color) {
  const p = prop();
  const top = [x + rs(4), y - h];
  const stem = C.greenDark;
  p.strokes.push({ d: sketchSmooth([[x, y], [x + rs(3), y - h * 0.5], top], { amp: 0.5, passes: 1, step: 20 }), color: stem, w: 3.4 });
  p.strokes.push({ d: sketchSmooth([[x, y - 3], [x - 9, y - h * 0.36], [x - 13, y - h * 0.6]], { amp: 0.5, passes: 1, step: 14 }), color: stem, w: 3.4 });
  p.strokes.push({ d: sketchSmooth([[x, y - 5], [x + 9, y - h * 0.32], [x + 12, y - h * 0.54]], { amp: 0.5, passes: 1, step: 14 }), color: stem, w: 3.4 });
  const s = h / 44;
  const cup = [[-8, 3], [-10, -9], [-9, -19], [-4, -12], [0, -21], [4, -12], [9, -19], [10, -9], [8, 3], [0, 7]].map(([a, b]) => [top[0] + a * s, top[1] + b * s]);
  p.paper.push(polyPath(cup));
  p.fills.push({ d: hachure([cup], { angle: -60, gap: 4.6, jit: 1.8 }), color, w: 4.4, op: 0.92 });
  p.thin.push(sketchPoly(cup, { amp: 0.5, over: 1, passes: 1 }));
}

function tufts() {
  const p = prop();
  const blocked = (x, y) =>
    (x > GROUND.x - 28 && x < GROUND.x + GROUND.w + 26 && y > GROUND.y - 22 && y < GROUND.y + GROUND.h + 22) || (y > 828 && x < 680);
  let made = 0;
  let guard = 0;
  while (made < 34 && guard++ < 600) {
    const x = rnd(14, PW - 14);
    const y = rnd(HZ + 22, PH - 12);
    if (blocked(x, y)) continue;
    for (const dx of [-6, 0, 6]) {
      p.strokes.push({ d: sketchSeg([x + dx * 0.5, y], [x + dx * 1.3 + rs(1.5), y - rnd(9, 15)], 0.4, 0.5), color: C.greenDark, w: 2.6 });
    }
    made++;
  }
}

function paradeGround() {
  const p = prop();
  const pts = rrect(GROUND.x, GROUND.y, GROUND.w, GROUND.h, 28);
  p.paper.push(smoothPath(pts, true));
  p.solid.push({ d: smoothPath(pts, true), fill: C.sand });
  p.thin.push(sketchCurve(pts, { amp: 1.2, passes: 2 }));
}

// ---------- build the scene (order = depth) ----------
sky();
cloud(120, 104, 0.72);
cloud(596, 118, 0.8);
cloud(872, 226, 0.5);
sun(812, 104, 43);
meadow();
tree(70, HZ + 2, 128);
windmill(700, HZ + 2);
house(520, HZ + 2, 74, 46);
tree(596, HZ + 3, 96);
tree(884, HZ + 2, 112);
{
  const colours = [C.red, C.pink, C.yellow, C.red, C.orange, C.pink];
  const xs = [34, 92, 148, 236, 300, 372, 428, 486, 548, 620, 668, 752, 806, 852, 902];
  xs.forEach((x, i) => tulip(x + rs(6), 352 + rs(22), 40 + rnd(10), colours[i % colours.length]));
}
tufts();
paradeGround();

// reveal mask: the top-left corner is still grey (the sleepy blot is lying on it)
R = makeRng(5);
const greyBlob = blob(10, 90, 395, 322, 40, [[2, 0.05], [3, 0.05], [5, 0.035], [8, 0.02]]);
const greyPath = smoothPath(greyBlob, true);

function splatter() {
  let s = '';
  R = makeRng(31);
  for (let i = 0; i < greyBlob.length; i++) {
    if (R() < 0.45) continue;
    const [bx, by] = greyBlob[i];
    const d = Math.hypot(bx - 10, by - 90) || 1;
    const back = rnd(8, 40);
    const x = bx - ((bx - 10) / d) * back + rs(8);
    const y = by - ((by - 90) / d) * back + rs(8);
    if (x < 6 || y < 6 || x > PW - 6 || y > PH - 6) continue;
    const r = rnd(2, 7.5);
    s += `<path d="${smoothPath(blob(x, y, r, r * rnd(0.8, 1.2), 8, [[2, 0.12], [3, 0.1]]), true)}" fill="${y < HZ ? C.sky : C.green}" opacity=".9"/>`;
  }
  return s;
}

// ---------- characters ----------
function blot(cx, cy, rx, ry) {
  R = makeRng(99);
  const floor = HZ + 9;
  let pts = blob(cx, cy, rx, ry, 30, [[2, 0.05], [3, 0.05], [5, 0.03]]);
  pts = pts.map(([x, y]) => {
    // sit on the ground: spread the lower half a little (eased, so there is no notch) and flatten the base
    const t = Math.max(0, Math.min(1, (y - cy) / (ry * 0.8)));
    return [cx + (x - cx) * (1 + 0.12 * t * t), Math.min(y, floor)];
  });
  let s = '';
  for (const [dx, len, w] of [[-52, 30, 8], [-8, 50, 10], [44, 22, 7]]) {
    const x = cx + dx;
    s += `<path d="M${x - w} ${floor - 6}C${x - w} ${floor + len * 0.6} ${x - w * 1.5} ${floor + len} ${x} ${floor + len}C${x + w * 1.5} ${floor + len} ${x + w} ${floor + len * 0.6} ${x + w} ${floor - 6}Z" fill="${C.ink}"/>`;
  }
  s += `<path d="${smoothPath(pts, true)}" fill="${C.ink}"/>`;
  s += line(`M${f(cx - rx * 0.66)} ${f(cy - ry * 0.12)}Q${f(cx - rx * 0.6)} ${f(cy - ry * 0.62)} ${f(cx - rx * 0.16)} ${f(cy - ry * 0.74)}`, '#74659a', 7, 0.6);
  s += `<circle cx="${f(cx + rx * 0.02)}" cy="${f(cy - ry * 0.76)}" r="3.5" fill="#74659a" opacity=".6"/>`;
  for (const [ex, ey] of [[cx - 30, cy - 2], [cx + 20, cy - 5]]) s += line(`M${ex - 12} ${ey}q12 11 24 0`, C.paper, 4);
  s += `<ellipse cx="${cx - 4}" cy="${cy + 26}" rx="7" ry="9" fill="${C.paper}" opacity=".92"/>`;
  const zs = [[rx * 0.72, -ry * 0.92, 24], [rx * 0.98, -ry * 1.32, 32], [rx * 1.34, -ry * 1.84, 44]];
  for (const [dx, dy, size] of zs) {
    s += `<text x="${f(cx + dx)}" y="${f(cy + dy)}" font-family="${F.talk}" font-weight="bold" font-size="${size}" fill="${C.ink}" transform="rotate(-12 ${f(cx + dx)} ${f(cy + dy)})">z</text>`;
  }
  return s;
}

/** The player's drawing: a marker creature, stamped 40 times. Three variants = the line-boil frames. */
function creature(seed) {
  R = makeRng(seed);
  const body = ellipse(0, 4, 21, 19, 14);
  const earL = [[-18, -6], [-16, -27], [-4, -14]];
  const earR = [[18, -6], [16, -27], [4, -14]];
  let s = '';
  s += marker(hachure([earL], { angle: -50, gap: 5, jit: 1.5 }), C.pink, 4.6, 0.95);
  s += marker(hachure([earR], { angle: -50, gap: 5, jit: 1.5 }), C.pink, 4.6, 0.95);
  s += marker(hachure([body], { angle: -52, gap: 6.2, jit: 3.4 }), C.violet, 6.2, 0.92);
  s += ink(sketchSmooth([[19, 10], [29, 6], [31, -4], [25, -8]], { amp: 0.5, passes: 1, step: 10 }), 2.6);
  s += ink(sketchSeg([-9, 21], [-10, 29], 0.4, 0.5) + sketchSeg([-10, 29], [-16, 29], 0.4, 0.5), 2.6);
  s += ink(sketchSeg([9, 21], [10, 29], 0.4, 0.5) + sketchSeg([10, 29], [16, 29], 0.4, 0.5), 2.6);
  s += ink(sketchPoly(earL, { closed: false, amp: 0.6, over: 1, passes: 1 }) + sketchPoly(earR, { closed: false, amp: 0.6, over: 1, passes: 1 }), 2.6);
  s += ink(sketchCurve(body, { amp: 0.9, passes: 2 }), 2.6);
  for (const [ex, ey] of [[-8, -1], [8, -2]]) {
    s += `<circle cx="${ex}" cy="${ey}" r="6.6" fill="#fff" stroke="${C.ink}" stroke-width="1.5"/>`;
    s += `<circle cx="${f(ex + 1.6 + rs(0.9))}" cy="${f(ey + 1 + rs(0.9))}" r="2.9" fill="${C.ink}"/>`;
  }
  s += ink('M-5 11q5 5 10 0', 2);
  return s;
}

function stip(x, y) {
  R = makeRng(404);
  let s = '';
  s += ink(`M${x - 10} ${y + 26}l-3 15M${x + 10} ${y + 26}l3 15`, 3);
  s += `<ellipse cx="${x - 17}" cy="${y + 43}" rx="9" ry="5" fill="${C.ink}"/><ellipse cx="${x + 17}" cy="${y + 43}" rx="9" ry="5" fill="${C.ink}"/>`;
  s += ink(`M${x + 26} ${y - 8}q20 -12 30 -32`, 3);
  s += ink(`M${x - 27} ${y + 2}q-15 7 -9 21`, 3);
  const b = blob(x, y, 30, 30, 18, [[2, 0.03], [3, 0.03]]);
  s += `<path d="${smoothPath(b, true)}" fill="${C.coral}"/>`;
  s += line(`M${x - 19} ${y - 11}q5 -11 17 -14`, '#ffb79e', 5, 0.9);
  s += ink(sketchCurve(b, { amp: 0.8, passes: 2 }), 2.6);
  for (const [ex, ey] of [[x - 9, y - 7], [x + 11, y - 8]]) {
    s += `<ellipse cx="${ex}" cy="${ey}" rx="8.5" ry="10" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>`;
    s += `<circle cx="${ex + 2.6}" cy="${ey - 2.6}" r="3.7" fill="${C.ink}"/>`;
  }
  s += ink(`M${x - 5} ${y + 11}q8 9 16 -1`, 2.6);
  return s;
}

function bubble(x, y, w, h, text) {
  R = makeRng(77);
  const r = 24;
  const pts = rrect(x, y, w, h, r, 44);
  const idx = pts.findIndex((p) => Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - (y + h - r)) < 0.01);
  pts.splice(idx + 1, 0, [x, y + h * 0.64], [x - 26, y + h * 0.6], [x, y + h * 0.42]);
  let s = `<path d="${smoothPath(pts, true)}" fill="${C.white}" filter="url(#sh)"/>`;
  s += ink(sketchCurve(pts, { amp: 0.9, passes: 2 }), 2.6);
  s += `<text x="${x + 26}" y="${y + h / 2 + 10}" font-family="${F.talk}" font-size="28" fill="${C.ink}">${text}</text>`;
  return s;
}

// ---------- the army: 40 was typed, so 40 get stamped ----------
function army() {
  R = makeRng(8);
  const X0 = GROUND.x + 56;
  const Y0 = GROUND.y + 46;
  const DX = 78;
  const DY = 66;
  const typed = 40;
  let shadows = '';
  let bodies = '';
  let labels = '';
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 7; i++) {
      const n = j * 7 + i;
      const x = X0 + i * DX + rs(2.5);
      const y = Y0 + j * DY + rs(2);
      if (n < typed) {
        shadows += `<ellipse cx="${f(x)}" cy="${f(y + 30)}" rx="21" ry="5.5" fill="#6b5326" opacity=".16"/>`;
        bodies += `<use href="#cr${Math.floor(rnd(3))}" transform="translate(${f(x)} ${f(y)}) rotate(${f(rs(5))}) scale(${f(rnd(0.97, 1.06))})"/>`;
      } else {
        const ring = ellipse(x, y + 3, 24, 26, 14);
        bodies += `<path d="${smoothPath(ring, true)}" fill="${C.coral}" opacity=".13"/>`;
        bodies += `<path d="${smoothPath(jitter(ring, 0.8), true)}" fill="none" stroke="${C.coral}" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="7 8"/>`;
      }
    }
    const count = Math.min((j + 1) * 7, typed);
    const lx = X0 + 6 * DX + 66;
    const ly = Y0 + j * DY + 13;
    const last = j === 5;
    if (last) labels += `<path d="${sketchCurve(ellipse(lx + 17, ly - 10, 29, 24, 14), { amp: 1.2, passes: 2 })}" fill="none" stroke="${C.coral}" stroke-width="3" stroke-linecap="round"/>`;
    labels += `<text x="${lx + 17}" y="${ly}" text-anchor="middle" font-family="${F.num}" font-size="${last ? 30 : 27}" fill="${last ? C.coral : C.ink}"${last ? '' : ' opacity=".7"'}>${count}</text>`;
  }
  return shadows + bodies + labels;
}

function progressDabs() {
  R = makeRng(12);
  const tag = rrect(296, 14, 338, 52, 20);
  let s = `<path d="${smoothPath(tag, true)}" fill="${C.white}" filter="url(#sh)"/>${ink(sketchCurve(tag, { amp: 0.9 }), 2.2)}`;
  for (let k = 0; k < 8; k++) {
    const x = 332 + k * 38;
    const c = blob(x, 40, 12.5, 12.5, 12, [[2, 0.08], [3, 0.07]]);
    if (k < 5) s += `<path d="${smoothPath(c, true)}" fill="${C.green}"/>${ink(sketchCurve(c, { amp: 0.6, passes: 1 }), 1.8)}`;
    else s += pencil(sketchCurve(c, { amp: 0.6, passes: 2 }), 1.6);
  }
  return s;
}

function homeButton(x, y) {
  R = makeRng(3);
  const c = ellipse(x, y, 23, 23, 14);
  let s = `<path d="${smoothPath(c, true)}" fill="${C.white}" filter="url(#sh)"/>${ink(sketchCurve(c, { amp: 0.8 }), 2.2)}`;
  s += ink(sketchPoly([[x - 10, y + 10], [x - 10, y - 2], [x, y - 12], [x + 10, y - 2], [x + 10, y + 10]], { amp: 0.4, over: 1, passes: 1 }), 2.2);
  return s;
}

// ---------- right-hand panel ----------
function sumCard(x, y, w, h) {
  R = makeRng(21);
  const pts = rrect(0, 0, w, h, 16);
  let s = `<g transform="translate(${x} ${y}) rotate(-2 ${w / 2} ${h / 2})">`;
  s += `<path d="${smoothPath(pts, true)}" fill="${C.white}" filter="url(#sh)"/>${ink(sketchCurve(pts, { amp: 1.1 }), 2.6)}`;
  s += `<text x="22" y="${h / 2 + 19}" font-family="${F.num}" font-size="52" fill="${C.ink}">6 × 7 =</text>`;
  const bw = 96;
  const bh = 84;
  const bx = w - bw - 18;
  const by = h / 2 - bh / 2;
  const box = rrect(bx, by, bw, bh, 14);
  s += `<path d="${smoothPath(box, true)}" fill="#fff"/>`;
  s += line(sketchCurve(box, { amp: 1 }), C.coral, 3.6);
  s += `<text x="${bx + bw / 2}" y="${h / 2 + 19}" text-anchor="middle" font-family="${F.num}" font-size="52" fill="${C.ink}">40</text>`;
  return `${s}</g>`;
}

function key(x, y, w, h, label, opts = {}) {
  const pts = rrect(0, 0, w, h, 17);
  let s = `<g transform="translate(${x} ${y}) rotate(${f(rs(1.5))} ${w / 2} ${h / 2})">`;
  s += `<path d="${smoothPath(pts, true)}" fill="${opts.fill || C.white}" filter="url(#sh)"/>${ink(sketchCurve(pts, { amp: 1, passes: 2 }), 2.6)}`;
  if (opts.glyph === 'ok') s += ink(`M${w * 0.28} ${h * 0.52}L${w * 0.44} ${h * 0.7}L${w * 0.74} ${h * 0.3}`, 8);
  else if (opts.glyph === 'del') {
    s += ink(sketchPoly([[w * 0.24, h * 0.5], [w * 0.42, h * 0.3], [w * 0.78, h * 0.3], [w * 0.78, h * 0.7], [w * 0.42, h * 0.7]], { amp: 0.5, over: 1, passes: 1 }), 3);
    s += ink(`M${w * 0.5} ${h * 0.41}l${w * 0.16} ${h * 0.18}M${w * 0.66} ${h * 0.41}l${-w * 0.16} ${h * 0.18}`, 3);
  } else s += `<text x="${w / 2}" y="${h / 2 + 17}" text-anchor="middle" font-family="${F.num}" font-size="48" fill="${C.ink}">${label}</text>`;
  return `${s}</g>`;
}

function numpad(x, y) {
  R = makeRng(55);
  const kw = 94;
  const kh = 86;
  const g = 13;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  let s = '';
  keys.forEach((k, i) => {
    const kx = x + (i % 3) * (kw + g);
    const ky = y + Math.floor(i / 3) * (kh + g);
    if (k === 'del') s += key(kx, ky, kw, kh, '', { glyph: 'del', fill: '#ffe0d4' });
    else if (k === 'ok') s += key(kx, ky, kw, kh, '', { glyph: 'ok', fill: '#8fdc78' });
    else s += key(kx, ky, kw, kh, k);
  });
  return s;
}

function stickyNote(x, y) {
  R = makeRng(61);
  let s = `<g transform="translate(${x} ${y}) rotate(4)">`;
  s += `<path d="${smoothPath(rrect(0, 0, 190, 132, 5), true)}" fill="#ffe873" filter="url(#sh)"/>`;
  s += `<text x="16" y="50" font-family="${F.hand}" font-size="29" fill="#5d5868">5 × 7 = 35</text>`;
  s += `<text x="16" y="96" font-family="${F.hand}" font-size="29" fill="#5d5868">35 + 7 = …</text>`;
  return `${s}</g>`;
}

function pen(x, y, len, color, rot) {
  let s = `<g transform="translate(${x} ${y}) rotate(${rot})" filter="url(#sh)">`;
  s += `<rect x="0" y="0" width="${len}" height="26" rx="12" fill="${color}"/>`;
  s += `<rect x="${len * 0.42}" y="0" width="${len * 0.2}" height="26" fill="#fffdf6" opacity=".85"/>`;
  s += `<rect x="${len - 58}" y="-2" width="58" height="30" rx="9" fill="${color}"/><rect x="${len - 58}" y="-2" width="58" height="30" rx="9" fill="#000" opacity=".22"/>`;
  s += `<rect x="0" y="0" width="${len}" height="26" rx="12" fill="none" stroke="${C.ink}" stroke-width="2.2"/>`;
  return `${s}</g>`;
}

function stylus(x, y, len, rot) {
  let s = `<g transform="translate(${x} ${y}) rotate(${rot})" filter="url(#sh)">`;
  s += `<path d="M0 8L16 1H${len}a7 7 0 0 1 0 14H16Z" fill="#fdfdfd" stroke="#b9c0c6" stroke-width="1.5"/>`;
  s += `<path d="M0 8L16 1V15Z" fill="#c9ced3"/>`;
  return `${s}</g>`;
}

function rings() {
  let s = '';
  for (let i = 0; i < 17; i++) {
    const cy = PY + 44 + i * 54;
    s += `<ellipse cx="${PX + 17}" cy="${cy}" rx="7" ry="6" fill="#1f333c"/>`;
    s += `<path d="M${PX + 19} ${cy + 1}C${PX + 6} ${cy - 15} ${PX - 26} ${cy - 13} ${PX - 24} ${cy + 3}" fill="none" stroke="#dfe5e8" stroke-width="5" stroke-linecap="round"/>`;
    s += `<path d="M${PX + 19} ${cy + 1}C${PX + 6} ${cy - 15} ${PX - 26} ${cy - 13} ${PX - 24} ${cy + 3}" fill="none" stroke="#8d9aa1" stroke-width="1.2" stroke-linecap="round" transform="translate(0 2.5)"/>`;
  }
  return s;
}

// ---------- assemble ----------
const greyLayer = renderLayer('grey');
const colourLayer = renderLayer('colour');
const defs = `
<defs>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3.5" flood-color="#0b1a20" flood-opacity=".28"/></filter>
  <filter id="pageSh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#0b1a20" flood-opacity=".45"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="2" seed="4"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.26  1.25 0 0 0 -0.44"/>
  </filter>
  <radialGradient id="vig" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".3"/></radialGradient>
  <clipPath id="pageClip"><rect x="0" y="0" width="${PW}" height="${PH}" rx="16"/></clipPath>
  <clipPath id="greyClip"><path d="${greyPath}"/></clipPath>
  <clipPath id="colourClip"><path clip-rule="evenodd" d="M-20 -20H${PW + 20}V${PH + 20}H-20Z${greyPath}"/></clipPath>
  <g id="cr0">${creature(101)}</g>
  <g id="cr1">${creature(202)}</g>
  <g id="cr2">${creature(303)}</g>
</defs>`;

const page = `
<g transform="translate(${PX} ${PY})">
  <rect x="0" y="0" width="${PW}" height="${PH}" rx="16" fill="${C.paper}" filter="url(#pageSh)"/>
  <g clip-path="url(#pageClip)">
    <g clip-path="url(#greyClip)">${greyLayer}<rect x="-20" y="-20" width="${PW + 40}" height="${PH + 40}" fill="#d3d0cc" opacity=".62" style="mix-blend-mode:multiply"/></g>
    <g clip-path="url(#colourClip)">${colourLayer}</g>
    ${splatter()}
    ${blot(196, 232, 92, 74)}
    ${army()}
    ${progressDabs()}
    ${homeButton(PW - 40, 42)}
    ${stip(70, 884)}
    ${bubble(128, 846, 520, 80, 'Almost! 2 seats are still empty.')}
    <rect x="0" y="0" width="${PW}" height="${PH}" filter="url(#grain)" opacity=".55" style="mix-blend-mode:multiply"/>
  </g>
</g>`;

const panel = `
${sumCard(1022, 64, 312, 146)}
${numpad(1024, 262)}
${stickyNote(1036, 694)}
${pen(1118, 938, 214, C.green, -16)}
${pen(1150, 978, 200, C.sky, -11)}
${stylus(1040, 880, 250, -7)}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<title>Calcu-Sketch style frame: 40 typed for 6 × 7, so the game stamps 40 and two seats stay empty</title>
${defs}
<rect width="${W}" height="${H}" fill="${C.desk}"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".35" style="mix-blend-mode:multiply"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
${page}
${rings()}
${panel}
</svg>
`;

const out = join(dirname(fileURLToPath(import.meta.url)), 'style-frame.svg');
writeFileSync(out, svg);
console.log(`wrote ${out} (${Math.round(svg.length / 1024)} kB)`);
