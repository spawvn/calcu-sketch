/**
 * Stip's own voice: recorded lines, played from sound files (docs/PLAN.md §5.3, docs/VOICE.md).
 *
 * A language's lines are in a few files of about 1.5 MB under `voice/<lang>/`, and `index.json` beside them
 * says which run of bytes is which line. The list comes with the game. The files are far bigger than the
 * game itself, so they are not on the offline list: they are fetched after the start, one after another,
 * and kept in a cache of their own. A line whose file is not there yet is fetched when it is first needed.
 *
 * Like every sound here it fails quietly: a line that cannot be played is a caption without a voice.
 */
import { signal } from '@preact/signals';
import { audioContext } from './audio';
import type { SpokenEnd } from './speech';

interface Clip {
  /** Which file. */
  pack: number;
  /** Where in it, in bytes. */
  at: number;
  bytes: number;
  /** How long the line takes to say, in milliseconds. */
  ms: number;
}

interface Voice {
  lang: string;
  /** The address of the folder, ending in a slash. */
  base: string;
  files: string[];
  clips: Map<string, Clip>;
}

const CACHE = 'cs-voice-1';
/** Files kept in memory: the lines of one page are nearly always in one or two of them. */
const HELD = 4;
/** Lines kept decoded: "Well done!" comes back often. */
const DECODED = 10;
/** A breath between two pieces of one line, in milliseconds. */
export const GAP_MS = 160;
/** How long a line waits for a file that is not there yet. After that the caption has to do. */
const WAIT_MS = 2500;
const VOLUME = 1;

const voices = new Map<string, Voice | null>();
const loading = new Map<string, Promise<boolean>>();
/** The languages whose sound is wanted on the device, those being fetched now, and those that are complete. */
const wanted = new Set<string>();
const keeping = new Set<string>();
const kept = new Set<string>();

/** How much of a language's voice is on the device: for the grown-ups page. Null until it is known. */
export const voiceStored = signal<{ lang: string; have: number; total: number } | null>(null);
/**
 * The count of every language that was looked at, and the language that talks now. The page for grown-ups
 * tells about that one: two languages can be fetching at once, and one that is whole is not counted again.
 */
const counts = new Map<string, { have: number; total: number }>();
let talking = '';

function tell(lang: string, have: number, total: number): void {
  counts.set(lang, { have, total });
  if (lang === talking) voiceStored.value = { lang, have, total };
}

/** For tests and the device report: the clips that were started, by name. */
export const saidClips: string[] = [];

const folder = (lang: string): string => `${import.meta.env.BASE_URL}voice/${lang}/`;

function parse(lang: string, raw: unknown): Voice | null {
  const packs = (raw as { packs?: unknown })?.packs;
  if (!Array.isArray(packs)) return null;
  const voice: Voice = { lang, base: folder(lang), files: [], clips: new Map() };
  for (const p of packs as { f?: unknown; c?: unknown }[]) {
    if (typeof p.f !== 'string' || !Array.isArray(p.c)) return null;
    const pack = voice.files.push(p.f) - 1;
    let at = 0;
    for (let i = 0; i + 2 < p.c.length; i += 3) {
      const [id, bytes, ms] = [p.c[i], p.c[i + 1], p.c[i + 2]];
      if (typeof id !== 'string' || typeof bytes !== 'number' || typeof ms !== 'number') return null;
      voice.clips.set(id, { pack, at, bytes, ms });
      at += bytes;
    }
  }
  return voice.clips.size ? voice : null;
}

/**
 * Looks up which lines the recorded voice has in this language: the list, not the sound. True when it has
 * any. The game asks at its start for both languages, so that it knows before the first line is said.
 */
export function loadVoice(lang: string): Promise<boolean> {
  const had = loading.get(lang);
  if (had) return had;
  const job = (async () => {
    try {
      const res = await fetch(`${folder(lang)}index.json`);
      const voice = res.ok ? parse(lang, await res.json()) : null;
      voices.set(lang, voice);
      return voice !== null;
    } catch {
      // no list: no recorded voice in this language, or no way to ask. Asked again at the next start.
      loading.delete(lang);
      return false;
    }
  })();
  loading.set(lang, job);
  return job;
}

/**
 * Fetches the sound of a language in the background and keeps it on the device, so that the voice is there
 * without a network too. What is there already is not fetched again. A game on an iPad stays open for days,
 * so what could not be fetched is tried again when the network comes back and when the game is looked at again.
 */
export function keepVoice(lang: string): void {
  if (wanted.size === 0 && typeof window !== 'undefined') {
    const again = (): void => {
      if (!document.hidden) for (const l of wanted) keep(l);
    };
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
  }
  // after a change of language and back, the count is that of this language again
  talking = lang;
  const count = counts.get(lang);
  if (count) voiceStored.value = { lang, ...count };
  keep(lang);
}

function keep(lang: string): void {
  wanted.add(lang);
  if (keeping.has(lang) || kept.has(lang)) return;
  keeping.add(lang);
  void loadVoice(lang)
    .then((ok) => {
      const voice = voices.get(lang);
      return ok && voice ? keepAll(voice) : false;
    })
    .then((all) => {
      keeping.delete(lang);
      if (all) kept.add(lang);
    });
}

/** True when the recorded voice has lines in this language. Known once `loadVoice` is over. */
export const recorded = (lang: string): boolean => !!voices.get(lang);

export const hasClip = (lang: string, id: string): boolean => !!voices.get(lang)?.clips.has(id);

/** How long a line takes to say, in milliseconds. Zero for a line the voice does not have. */
export const clipMs = (lang: string, id: string): number => voices.get(lang)?.clips.get(id)?.ms ?? 0;

// ---------- the files

/** The whole address of a file of a voice: one spelling of it everywhere, so that a file is known by one name. */
const fileUrl = (voice: Voice, file: string): string => new URL(voice.base + file, location.href).href;

const store = (): Promise<Cache | null> =>
  typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(CACHE).catch(() => null);

/** Files being read right now. A line that is said and the fetching in the background can want the same one. */
const coming = new Map<string, Promise<ArrayBuffer | null>>();

/** The bytes of a file from the cache, or else from the network, and then it is put in the cache. Asked for once. */
function fetched(url: string): Promise<ArrayBuffer | null> {
  const had = coming.get(url);
  if (had) return had;
  const job = (async () => {
    try {
      const cache = await store();
      const hit = await cache?.match(url);
      if (hit) return await hit.arrayBuffer();
      const res = await fetch(url);
      if (!res.ok) return null;
      const copy = res.clone();
      const bytes = await res.arrayBuffer();
      // in the cache before anyone hears of it: whoever asks next finds it there
      await cache?.put(url, copy).catch(() => {});
      return bytes;
    } catch {
      return null;
    }
  })();
  coming.set(url, job);
  void job.then(() => coming.delete(url));
  return job;
}

const held = new Map<string, Promise<ArrayBuffer | null>>();

/** The bytes of a file: from memory, from the cache, or from the network. */
function fileBytes(url: string): Promise<ArrayBuffer | null> {
  const had = held.get(url);
  if (had) {
    // the one used last is the last to go
    held.delete(url);
    held.set(url, had);
    return had;
  }
  const job = fetched(url);
  held.set(url, job);
  void job.then((bytes) => {
    // a file that could not be had is asked for again next time
    if (!bytes && held.get(url) === job) held.delete(url);
  });
  for (const old of held.keys()) {
    if (held.size <= HELD) break;
    if (old !== url) held.delete(old);
  }
  return job;
}

/**
 * Fetches every file of a voice that is not on the device yet, one after another, and drops old ones.
 * True when all of them are there.
 */
async function keepAll(voice: Voice): Promise<boolean> {
  const cache = await store();
  if (!cache) return false;
  const urls = voice.files.map((f) => fileUrl(voice, f));
  try {
    const mine = fileUrl(voice, '');
    for (const req of await cache.keys())
      if (req.url.startsWith(mine) && !urls.includes(req.url)) await cache.delete(req);
    let have = 0;
    const missing: string[] = [];
    for (const url of urls) {
      if (await cache.match(url)) have++;
      else missing.push(url);
    }
    tell(voice.lang, have, urls.length);
    for (const url of missing) {
      // a line that was said in the meantime may have fetched its file already, or be fetching it now
      if (!(await cache.match(url))) {
        if (!(await fetched(url))) return false;
        // no room on the device: what is there is used
        if (!(await cache.match(url))) return false;
      }
      tell(voice.lang, ++have, urls.length);
    }
    return true;
  } catch {
    // no network, or no room: what is there is used, and the rest is tried again later
    return false;
  }
}

// ---------- the sound

const decoded = new Map<string, AudioBuffer>();

function decode(ctx: AudioContext, bytes: ArrayBuffer): Promise<AudioBuffer | null> {
  return new Promise((resolve) => {
    try {
      // the callbacks are for Safari before 14.1, which hands back no promise
      const p = ctx.decodeAudioData(
        bytes,
        (b) => resolve(b),
        () => resolve(null),
      ) as Promise<AudioBuffer> | undefined;
      p?.then?.(resolve, () => resolve(null));
    } catch {
      resolve(null);
    }
  });
}

async function buffer(ctx: AudioContext, voice: Voice, id: string): Promise<AudioBuffer | null> {
  const key = `${voice.lang}:${id}`;
  const had = decoded.get(key);
  if (had) return had;
  const clip = voice.clips.get(id);
  const file = clip && voice.files[clip.pack];
  if (!clip || !file) return null;
  const bytes = await fileBytes(fileUrl(voice, file));
  if (!bytes || bytes.byteLength < clip.at + clip.bytes) return null;
  const buf = await decode(ctx, bytes.slice(clip.at, clip.at + clip.bytes));
  if (buf) {
    decoded.set(key, buf);
    for (const old of decoded.keys()) {
      if (decoded.size <= DECODED) break;
      decoded.delete(old);
    }
  }
  return buf;
}

let token = 0;
let stopNow: (() => void) | null = null;

/** Stops the line that is being said. */
export function stopClips(): void {
  token++;
  stopNow?.();
  stopNow = null;
}

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function play(ctx: AudioContext, buf: AudioBuffer): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    const finish = (): void => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      if (stopNow === cut) stopNow = null;
      src.onended = null;
      resolve();
    };
    const cut = (): void => {
      try {
        // a few milliseconds of fade: a voice cut dead makes a click
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
        src.stop(ctx.currentTime + 0.06);
      } catch {
        // already over
      }
      finish();
    };
    // a sound whose end is never reported (the game went to the background) must not hold the game up
    const guard = setTimeout(cut, buf.duration * 1000 + 1500);
    try {
      src.buffer = buf;
      gain.gain.value = VOLUME;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.onended = finish;
      stopNow = cut;
      src.start();
    } catch {
      finish();
    }
  });
}

/**
 * Says these clips one after another. Resolves when they are over, were cut off, or could not be said, with
 * which of those it was; it never rejects. Sound can only start once the player has touched the screen.
 */
export async function playClips(lang: string, ids: readonly string[]): Promise<SpokenEnd> {
  stopClips();
  const mine = token;
  const voice = voices.get(lang);
  const ctx = audioContext();
  if (!voice || !ctx || ids.length === 0) return 'none';
  if (ctx.state !== 'running') {
    // The tap that opened this screen is also what wakes the sound, and waking takes a moment: a line said
    // right behind the tap waits for it. Without a touch there is nothing to wait for, and the wait is short.
    await Promise.race([ctx.resume().catch(() => {}), pause(400)]);
    if (mine !== token) return 'cut';
    // the state can have changed over the wait, which the type checker does not know
    if ((ctx.state as AudioContextState) !== 'running') return 'none';
  }
  // all of them are fetched and decoded at once, so that no piece waits for the one before it
  const bufs = ids.map((id) => Promise.race([buffer(ctx, voice, id), pause(WAIT_MS).then(() => null)]));
  let said = false;
  for (let i = 0; i < ids.length; i++) {
    const buf = await bufs[i];
    if (mine !== token) return 'cut';
    if (!buf) continue;
    if (said) {
      await pause(GAP_MS);
      if (mine !== token) return 'cut';
    }
    saidClips.push(ids[i] as string);
    if (saidClips.length > 200) saidClips.shift();
    await play(ctx, buf);
    if (mine !== token) return 'cut';
    said = true;
  }
  return said ? 'said' : 'silent';
}
