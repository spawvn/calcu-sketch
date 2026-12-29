/**
 * Sound effects, made in code: no files to load, nothing to licence, a few hundred bytes in all.
 * Everything here fails quietly. The game is complete without sound.
 */
export type Sfx =
  | 'key'
  | 'del'
  | 'stamp'
  | 'row'
  | 'right'
  | 'wrong'
  | 'flap'
  | 'tumble'
  | 'dab'
  | 'page'
  | 'win'
  | 'pop'
  | 'hint'
  | 'wake'
  | 'splash';

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let on = true;
let noiseBuf: AudioBuffer | null = null;
/** For tests and the device report: how many effects were asked for. */
export const played: Sfx[] = [];

export function setSound(v: boolean): void {
  on = v;
}

/** The one audio clock of the game, for the music. Null where there is no sound. */
export const audioContext = (): AudioContext | null => context();

/** How the audio clock stands, for the device report. Asking makes no clock. */
export const audioClock = (): string => ctx?.state ?? 'not started';

let touched = false;
const waiting: (() => void)[] = [];

/** Runs something once the player has touched the screen: no sound may start before that. */
export function afterFirstTouch(run: () => void): void {
  if (touched) run();
  else waiting.push(run);
}

function context(): Ctx | null {
  if (ctx) return ctx;
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Sound may only start from a touch: call once at start, and the first touch wakes the audio up. */
export function initAudio(): void {
  const wake = () => {
    const c = context();
    if (c && c.state !== 'running') void c.resume().catch(() => {});
    if (!touched) {
      touched = true;
      for (const run of waiting.splice(0)) run();
    }
  };
  // Not every browser counts the landing of a finger as a touch that may start sound; the lift and the click
  // always are. Asking again costs nothing, and it is also what wakes the sound after the game was away.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const)
    window.addEventListener(type, wake, { capture: true, passive: true });
}

function tone(
  c: Ctx,
  freq: number,
  dur: number,
  o: { type?: OscillatorType; gain?: number; at?: number; to?: number; attack?: number } = {},
): void {
  if (!master) return;
  const t0 = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'triangle';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(
  c: Ctx,
  dur: number,
  o: { gain?: number; at?: number; from?: number; to?: number; q?: number } = {},
): void {
  if (!master) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
  }
  const t0 = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = o.q ?? 0.8;
  f.frequency.setValueAtTime(o.from ?? 1200, t0);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** A pentatonic scale, so any run of notes sounds friendly. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (step: number, base = 392): number => base * 2 ** ((SCALE[step % SCALE.length] ?? 0) / 12);

/** Plays one effect. `n` varies it: the row that was filled, the stamp that landed. */
export function sfx(name: Sfx, n = 0): void {
  if (played.length < 2000) played.push(name);
  if (!on) return;
  const c = context();
  if (!c || !master || c.state !== 'running') return;
  try {
    switch (name) {
      case 'key':
        tone(c, 620, 0.05, { gain: 0.18 });
        break;
      case 'del':
        tone(c, 330, 0.07, { gain: 0.16, to: 250 });
        break;
      case 'stamp':
        tone(c, 150 + (n % 5) * 9, 0.09, { type: 'sine', gain: 0.34, to: 70 });
        noise(c, 0.035, { gain: 0.1, from: 900 });
        break;
      case 'row':
        tone(c, note(n), 0.22, { gain: 0.24 });
        break;
      case 'right':
        tone(c, 523, 0.14, { gain: 0.26 });
        tone(c, 784, 0.28, { gain: 0.26, at: 0.1 });
        tone(c, 1568, 0.2, { gain: 0.08, at: 0.2, type: 'sine' });
        break;
      case 'wrong':
        tone(c, 300, 0.14, { type: 'sine', gain: 0.22, to: 250 });
        tone(c, 236, 0.2, { type: 'sine', gain: 0.22, at: 0.14, to: 200 });
        break;
      case 'flap':
        noise(c, 0.3, { gain: 0.16, from: 500, to: 2600, q: 1.2 });
        break;
      case 'tumble':
        for (let i = 0; i < 7; i++) tone(c, 700 - i * 70, 0.07, { gain: 0.12, at: i * 0.06, type: 'square' });
        break;
      case 'dab':
        tone(c, 520, 0.09, { type: 'sine', gain: 0.3, to: 240 });
        break;
      case 'page':
        noise(c, 0.34, { gain: 0.14, from: 2400, to: 700, q: 0.6 });
        break;
      case 'win':
        for (const [i, s] of [0, 2, 3, 5].entries()) tone(c, note(s, 523), 0.3, { gain: 0.24, at: i * 0.12 });
        tone(c, note(5, 1046), 0.5, { gain: 0.1, at: 0.48, type: 'sine' });
        break;
      case 'pop':
        tone(c, 700, 0.06, { type: 'sine', gain: 0.22, to: 1300 });
        break;
      case 'hint':
        tone(c, 660, 0.12, { type: 'sine', gain: 0.18 });
        tone(c, 880, 0.18, { type: 'sine', gain: 0.18, at: 0.1 });
        break;
      case 'splash':
        noise(c, 0.26, { gain: 0.16, from: 1900, to: 420, q: 0.8 });
        tone(c, 340, 0.12, { type: 'sine', gain: 0.16, to: 720 });
        break;
      case 'wake':
        for (let i = 0; i < 6; i++) tone(c, note(i, 440), 0.16, { gain: 0.16, at: i * 0.05, type: 'sine' });
        break;
    }
  } catch {
    // an effect that cannot play is skipped
  }
}
