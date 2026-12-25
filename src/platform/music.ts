/**
 * Plays the score of src/core/music.ts, quietly, a little ahead of the clock so that a busy frame never
 * makes it stumble. A new game starts with it on; the note on the cover switches it, and so does the page
 * for grown-ups (docs/PLAN.md §5.3).
 * Like every sound in the game it fails quietly, and it waits for the first touch: a browser lets no sound
 * start before one.
 */
import { BEAT_S, freqOf, LAYERS, LOOP_BEATS, type Note, SCORE } from '../core/music';
import { afterFirstTouch, audioContext } from './audio';

/** The level of all the music together. Sound effects are several times louder. */
const VOLUME = 0.5;
/** How far ahead notes are handed to the audio clock, and how often that is done. */
const AHEAD_S = 0.7;
const EVERY_MS = 220;

let want = false;
let layers = 1;
let bus: GainNode | null = null;
let timer: number | null = null;
let loopStart = 0;
let next = 0;
let noiseBuf: AudioBuffer | null = null;

/** For tests and the device report. */
export const musicState = { on: false, layers: 1, scheduled: 0 };

/** Switches the music on or off and says how many instruments play. A new instrument joins with its next note. */
export function setMusic(on: boolean, instruments: number): void {
  layers = Math.max(1, Math.min(LAYERS.length, Math.round(instruments) || 1));
  musicState.layers = layers;
  if (on === want) return;
  want = on;
  musicState.on = on;
  if (on) afterFirstTouch(start);
  else stop();
}

function start(): void {
  if (!want || timer !== null) return;
  const c = audioContext();
  if (!c) return;
  try {
    if (!bus) {
      bus = c.createGain();
      bus.gain.value = 0.0001;
      bus.connect(c.destination);
    }
    bus.gain.cancelScheduledValues(c.currentTime);
    bus.gain.setTargetAtTime(VOLUME, c.currentTime, 0.5);
    loopStart = c.currentTime + 0.15;
    next = 0;
    timer = window.setInterval(pump, EVERY_MS);
    pump();
  } catch {
    stop();
  }
}

function stop(): void {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  // nothing has played yet: there is nothing to fade, and no audio clock is made before the first touch
  if (!bus) return;
  const c = audioContext();
  try {
    // what was already handed to the clock fades out instead of being cut off
    if (c) bus.gain.setTargetAtTime(0.0001, c.currentTime, 0.12);
  } catch {
    // no sound is no problem
  }
}

/** Hands the audio clock every note that starts within the next moment. */
function pump(): void {
  const c = audioContext();
  if (!c || !bus || SCORE.length === 0) return;
  // nothing is queued while the game is out of sight; it picks up at the start of a bar when it is back
  if (document.visibilityState !== 'visible') return;
  try {
    const now = c.currentTime;
    const due = loopStart + ((SCORE[next] as Note | undefined)?.at ?? 0) * BEAT_S;
    if (due < now - 0.25) {
      loopStart = now + 0.12;
      next = 0;
    }
    for (let guard = 0; guard < 400; guard++) {
      if (next >= SCORE.length) {
        loopStart += LOOP_BEATS * BEAT_S;
        next = 0;
      }
      const n = SCORE[next] as Note;
      const t = loopStart + n.at * BEAT_S;
      if (t > now + AHEAD_S) break;
      if (n.layer < layers) {
        play(c, bus, n, t);
        musicState.scheduled++;
      }
      next++;
    }
  } catch {
    stop();
  }
}

function osc(
  c: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  freq: number,
  t: number,
  peak: number,
  attack: number,
  hold: number,
  release: number,
): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.setValueAtTime(Math.max(0.0002, peak), t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + attack + hold + release + 0.05);
}

/** One note on its instrument. Every instrument is a sine or a triangle with its own shape of loudness. */
function play(c: AudioContext, out: AudioNode, n: Note, t: number): void {
  const f = n.midi > 0 ? freqOf(n.midi) : 0;
  const len = n.len * BEAT_S;
  switch (n.voice) {
    case 'box':
      // a music box: a clear tone with a little of the octave above it, dying away
      osc(c, out, 'sine', f, t, 0.11 * n.vel, 0.006, 0.02, Math.max(0.5, len * 1.3));
      osc(c, out, 'sine', f * 2, t, 0.025 * n.vel, 0.004, 0.01, 0.3);
      break;
    case 'bass':
      osc(c, out, 'triangle', f, t, 0.13 * n.vel, 0.02, len * 0.5, len * 0.5);
      break;
    case 'pad':
      // swells in and out under everything else
      osc(c, out, 'sine', f, t, 0.035 * n.vel, 0.9, Math.max(0.1, len - 2.2), 1.3);
      break;
    case 'pluck':
      osc(c, out, 'triangle', f, t, 0.05 * n.vel, 0.004, 0.01, 0.32);
      break;
    case 'bell':
      osc(c, out, 'sine', f, t, 0.04 * n.vel, 0.004, 0.02, 1.7);
      osc(c, out, 'sine', f * 2.01, t, 0.012 * n.vel, 0.004, 0.01, 0.9);
      break;
    case 'shake': {
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate);
        const data = noiseBuf.getChannelData(0);
        let seed = 7654321;
        for (let i = 0; i < data.length; i++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          data[i] = (seed / 0xffffffff) * 2 - 1;
        }
      }
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const band = c.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 6200;
      band.Q.value = 1.4;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03 * n.vel, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(band);
      band.connect(g);
      g.connect(out);
      src.start(t);
      src.stop(t + 0.1);
      break;
    }
  }
}
