/**
 * The music (docs/PLAN.md §5.3): one quiet loop of eight bars that gains an instrument with every colour won
 * back. This file is the score, as data: which note, when, how long, on which instrument. Nothing in here
 * makes a sound; src/platform/music.ts plays it.
 */

export type Voice = 'box' | 'bass' | 'pad' | 'pluck' | 'bell' | 'shake';

/**
 * The instruments in the order they join. The grey world has the music box alone; each place painted back
 * brings the next one in.
 */
export const LAYERS: readonly Voice[] = ['box', 'bass', 'pad', 'pluck', 'bell', 'shake'];

export interface Note {
  /** Index into LAYERS: the note is played once that many colours are back. */
  layer: number;
  voice: Voice;
  /** When it starts, in beats from the start of the loop. */
  at: number;
  /** How long it is held, in beats. */
  len: number;
  /** Its pitch as a MIDI note number (60 is middle C). The shaker has none: 0. */
  midi: number;
  /** How loud, 0 to 1, before the instrument's own level. */
  vel: number;
}

export const BPM = 84;
export const BEAT_S = 60 / BPM;
export const BARS = 8;
export const LOOP_BEATS = BARS * 4;

export const freqOf = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Two bars each of C, A minor, F and G: root, third and fifth, as MIDI notes around middle C. */
const CHORDS: readonly (readonly [number, number, number])[] = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
];

/** The tune, bar by bar, as [pitch, beats]. Five notes only (C D E G A), so nothing in it can clash. */
const TUNE: readonly (readonly [number, number])[][] = [
  [
    [76, 1],
    [79, 1],
    [81, 1],
    [79, 1],
  ],
  [
    [76, 2],
    [74, 1],
    [72, 1],
  ],
  [
    [69, 1],
    [72, 1],
    [76, 1],
    [74, 1],
  ],
  [
    [72, 2],
    [69, 2],
  ],
  [
    [69, 1],
    [72, 1],
    [74, 1],
    [72, 1],
  ],
  [
    [69, 2],
    [72, 2],
  ],
  [
    [74, 1],
    [76, 1],
    [79, 1],
    [76, 1],
  ],
  [
    [74, 2],
    [67, 2],
  ],
];

/** One high note a bar for the bells: on the third beat, or just before the bar ends. */
const BELLS: readonly number[] = [91, 88, 93, 88, 84, 81, 86, 91];

function write(): Note[] {
  const out: Note[] = [];
  const layer = (v: Voice): number => LAYERS.indexOf(v);
  const add = (voice: Voice, at: number, len: number, midi: number, vel: number): void => {
    out.push({ layer: layer(voice), voice, at, len, midi, vel });
  };
  for (let bar = 0; bar < BARS; bar++) {
    const b0 = bar * 4;
    const chord = CHORDS[Math.floor(bar / 2)] as readonly [number, number, number];
    const [root, third, fifth] = chord;
    // the music box: the tune
    let at = b0;
    for (const [midi, len] of TUNE[bar] as readonly (readonly [number, number])[]) {
      add('box', at, len, midi, len >= 2 ? 0.9 : 0.75);
      at += len;
    }
    // the bass: the root on one and three, an octave down. No lower: a tablet's speakers have no notes there.
    add('bass', b0, 1.8, root - 12, 0.9);
    add('bass', b0 + 2, 1.6, root - 12 + (bar % 2 === 1 ? 7 : 0), 0.7);
    // the pad: the whole chord, held for two bars
    if (bar % 2 === 0) for (const midi of chord) add('pad', b0, 7.6, midi, 0.6);
    // the plucked strings: the chord broken up in eighths, root, fifth, third, fifth
    const run = [root, fifth, third, fifth, root + 12, fifth, third, fifth];
    run.forEach((midi, i) => {
      add('pluck', b0 + i / 2, 0.45, midi, i % 2 === 0 ? 0.7 : 0.45);
    });
    // the bells: one high note
    add('bell', b0 + (bar % 2 === 0 ? 2 : 3.5), 2, BELLS[bar] as number, 0.6);
    // the shaker: two and four, with a lighter touch between
    for (const [beat, vel] of [
      [1, 0.8],
      [1.5, 0.35],
      [3, 0.8],
      [3.5, 0.35],
    ] as const)
      add('shake', b0 + beat, 0.1, 0, vel);
  }
  return out.sort((a, b) => a.at - b.at || a.layer - b.layer);
}

/** Every note of the loop, in the order it is played. */
export const SCORE: readonly Note[] = write();

/** How many instruments play: the music box, and one more for every boss that gave a colour back. */
export function musicLayers(done: readonly string[]): number {
  let colours = 0;
  for (let chapter = 1; chapter < LAYERS.length; chapter++) if (done.includes(`c${chapter}boss`)) colours++;
  return 1 + colours;
}

/** The notes that sound with this many instruments. */
export const notesFor = (layers: number): Note[] => SCORE.filter((n) => n.layer < layers);
