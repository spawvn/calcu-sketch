#!/usr/bin/env node
// Draws the app icons and the launch pictures with the game's own art kit and saves them as PNG through a
// headless browser. It also writes the launch pictures' link tags into index.html.
// Run: npm run build:icons   (the PNG files are committed; this only needs running when the icon changes)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'icons');
mkdirSync(out, { recursive: true });

const INK = '#221d2b';
const PAPER = '#fbf5e6';
const CORAL = '#ff6a3d';
const DESK = '#2f4b57';

/**
 * iPad screens in points (short side, long side); every one of them has two pixels to the point.
 * A Home Screen app shows a white screen while it starts unless a picture of exactly its screen's size is
 * named in the page, so each size gets one picture per way of holding the iPad. The first is the iPad (A16).
 */
const SCREENS = [
  [820, 1180],
  [810, 1080],
  [768, 1024],
  [744, 1133],
  [834, 1112],
  [834, 1194],
  [834, 1210],
  [1024, 1366],
  [1032, 1376],
];

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A zigzag marker scribble across a band, like the fills in the game. */
function scribble(R, x0, y0, x1, y1, rows, color, w) {
  let d = '';
  for (let i = 0; i < rows; i++) {
    const y = y0 + ((y1 - y0) * (i + 0.5)) / rows + (R() - 0.5) * 4;
    const a = [x0 + (R() - 0.5) * 14, y - 6];
    const b = [x1 + (R() - 0.5) * 14, y + 6];
    d += `${i === 0 ? 'M' : 'L'}${(i % 2 ? b : a).map((n) => n.toFixed(1)).join(' ')}L${(i % 2 ? a : b).map((n) => n.toFixed(1)).join(' ')}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
}

/** Stip, the last drop of colour: the face of the game. Drawn on a 512 grid; `pad` is the safe margin. */
function icon(pad) {
  const R = makeRng(7);
  const s = (512 - pad * 2) / 512;
  const blobPts = [];
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * Math.PI * 2;
    const k = 1 + 0.03 * Math.sin(2 * t + 1) + 0.025 * Math.sin(3 * t + 2);
    blobPts.push([256 + Math.cos(t) * 122 * k, 262 + Math.sin(t) * 122 * k]);
  }
  const blob = `M${blobPts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
  const wobble = `M${blobPts.map((p) => [p[0] + (R() - 0.5) * 5, p[1] + (R() - 0.5) * 5].map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<rect width="512" height="512" fill="${PAPER}"/>
<g transform="translate(${pad} ${pad}) scale(${s})">
  ${scribble(R, 40, 44, 472, 150, 5, '#8fd0f4', 26)}
  ${scribble(R, 40, 372, 472, 470, 5, '#6fc24c', 26)}
  <path d="M40 366 C150 360 360 372 472 364" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
  <path d="M214 372 l-8 44 M298 372 l8 44" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>
  <ellipse cx="190" cy="424" rx="30" ry="15" fill="${INK}"/><ellipse cx="322" cy="424" rx="30" ry="15" fill="${INK}"/>
  <path d="${blob}" fill="${CORAL}"/>
  <path d="M176 214 q20 -44 68 -56" fill="none" stroke="#ffb79e" stroke-width="18" stroke-linecap="round" opacity=".9"/>
  <path d="${blob}" fill="none" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
  <path d="${wobble}" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round" opacity=".7"/>
  <ellipse cx="220" cy="236" rx="34" ry="40" fill="#fff" stroke="${INK}" stroke-width="7"/>
  <ellipse cx="300" cy="232" rx="34" ry="40" fill="#fff" stroke="${INK}" stroke-width="7"/>
  <circle cx="230" cy="226" r="15" fill="${INK}"/><circle cx="310" cy="222" r="15" fill="${INK}"/>
  <path d="M236 306 q32 36 64 -4" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
</g>
</svg>`;
}

/** The launch picture: the desk, and Stip's card in the middle of it. Flat colours keep the files small. */
function launch(w, h) {
  const side = Math.round(Math.min(w, h) * 0.3);
  const x = Math.round((w - side) / 2);
  const y = Math.round((h - side) / 2);
  const r = Math.round(side * 0.18);
  const card = icon(0).replace(
    'width="512" height="512">',
    `x="${x}" y="${y}" width="${side}" height="${side}" clip-path="url(#card)">`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs><clipPath id="card"><rect width="512" height="512" rx="${Math.round((r * 512) / side)}"/></clipPath></defs>
<rect width="${w}" height="${h}" fill="${DESK}"/>
<rect x="${x + 6}" y="${y + 10}" width="${side}" height="${side}" rx="${r}" fill="#000" opacity=".22"/>
${card}
<rect x="${x}" y="${y}" width="${side}" height="${side}" rx="${r}" fill="none" stroke="${INK}" stroke-width="${Math.max(4, Math.round(side / 90))}"/>
</svg>`;
}

const plain = icon(0);
const maskable = icon(64);
writeFileSync(join(out, 'icon.svg'), plain);

const browser = await chromium.launch();
const page = await browser.newPage();
const shots = [
  ['icon-192.png', plain, 192],
  ['icon-512.png', plain, 512],
  ['icon-maskable-512.png', maskable, 512],
  ['apple-touch-icon.png', icon(18), 180],
];
for (const [name, svg, size] of shots) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  await page.screenshot({ path: join(out, name), omitBackground: false });
  console.log(`wrote public/icons/${name}`);
}

const launchOut = join(root, 'public', 'launch');
mkdirSync(launchOut, { recursive: true });
const links = [];
for (const [short, long] of SCREENS) {
  for (const turn of ['portrait', 'landscape']) {
    const w = (turn === 'portrait' ? short : long) * 2;
    const h = (turn === 'portrait' ? long : short) * 2;
    const name = `launch-${w}x${h}.png`;
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<style>html,body{margin:0}svg{display:block}</style>${launch(w, h)}`);
    await page.screenshot({ path: join(launchOut, name), omitBackground: false });
    console.log(`wrote public/launch/${name}`);
    links.push(
      `    <link rel="apple-touch-startup-image" href="launch/${name}" media="(device-width: ${short}px) and (device-height: ${long}px) and (-webkit-device-pixel-ratio: 2) and (orientation: ${turn})" />`,
    );
  }
}
await browser.close();

// the page names each picture with the screen it is for: written between two marks in index.html
const htmlPath = join(root, 'index.html');
const html = readFileSync(htmlPath, 'utf8');
const marks =
  /( {4}<!-- launch pictures: written by scripts\/make-icons\.mjs -->\n)[\s\S]*?( {4}<!-- end of launch pictures -->\n)/;
if (!marks.test(html)) throw new Error('index.html has lost the marks around the launch pictures');
writeFileSync(htmlPath, html.replace(marks, `$1${links.join('\n')}\n$2`));
console.log(`wrote ${links.length} launch picture links into index.html`);
