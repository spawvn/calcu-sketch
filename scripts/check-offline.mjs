// After a build: is everything the game needs on the offline list, and is nothing on it too big?
// A file that is missing from the list works on the Mac and fails on an iPad with no network, which is
// the one place nobody is looking. So the build fails here instead. See docs/PLAN.md §6.5.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const MAX = 2 * 1024 * 1024;

/** Files that are not meant to be on the list. */
const exempt = (f) =>
  f === 'sw.js' || // the service worker itself
  /^workbox-[\w-]+\.js$/.test(f) || // its runtime, loaded by the service worker
  f.endsWith('.map') || // source maps, for debugging only
  f === 'version.json' || // always fetched fresh: it says what the server has right now
  f.startsWith('launch/') || // launch pictures: the iPad fetches its own one when the game goes on the Home Screen
  /^voice\/\w+\/[\w.-]+\.aac$/.test(f); // the recorded voice: fetched by the game itself and kept in its own cache

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(relative(DIST, p).split('\\').join('/'));
  }
  return out;
}

const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
const listed = new Set([...sw.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1]));
if (listed.size === 0) {
  console.error('check-offline: no offline list found in dist/sw.js');
  process.exit(1);
}

const files = walk(DIST);
const problems = [];
let total = 0;
for (const f of files) {
  if (exempt(f)) continue;
  const size = statSync(join(DIST, f)).size;
  if (!listed.has(f)) problems.push(`not on the offline list: ${f}`);
  else total += size;
  if (size > MAX) problems.push(`over 2 MB: ${f} (${(size / 1048576).toFixed(1)} MB)`);
}
for (const url of listed) {
  if (!files.includes(url)) problems.push(`on the offline list but not in the build: ${url}`);
}
for (const must of ['index.html', 'manifest.webmanifest', 'version.json']) {
  if (!files.includes(must)) problems.push(`missing from the build: ${must}`);
}
try {
  const v = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8'));
  if (typeof v.version !== 'string' || typeof v.built !== 'string' || typeof v.commit !== 'string')
    problems.push('version.json does not carry version, commit and build time');
} catch {
  problems.push('version.json cannot be read');
}

if (problems.length) {
  console.error(`check-offline: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `check-offline: ${listed.size} files on the offline list, ${(total / 1024).toFixed(0)} KB in all, none over 2 MB`,
);
