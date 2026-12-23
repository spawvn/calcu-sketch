import { describe, expect, it } from 'vitest';
import { BARS, BEAT_S, freqOf, LAYERS, LOOP_BEATS, musicLayers, notesFor, SCORE } from '../../src/core/music';

/** The white keys: C D E F G A B. */
const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** The five notes of the tune: C D E G A. */
const PENTATONIC = [0, 2, 4, 7, 9];

describe('the music', () => {
  it('is one loop of eight bars, in the order it is played, with every note inside it', () => {
    expect(LOOP_BEATS).toBe(BARS * 4);
    // a loop of well under half a minute, at a walking pace
    expect(LOOP_BEATS * BEAT_S).toBeGreaterThan(15);
    expect(LOOP_BEATS * BEAT_S).toBeLessThan(30);
    let last = 0;
    for (const n of SCORE) {
      expect(n.at).toBeGreaterThanOrEqual(last);
      last = n.at;
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.at).toBeLessThan(LOOP_BEATS);
      expect(n.len).toBeGreaterThan(0);
      expect(n.vel).toBeGreaterThan(0);
      expect(n.vel).toBeLessThanOrEqual(1);
      expect(LAYERS[n.layer]).toBe(n.voice);
    }
  });

  it('has six instruments, and every one of them plays in every bar or holds a note through it', () => {
    expect(LAYERS).toEqual(['box', 'bass', 'pad', 'pluck', 'bell', 'shake']);
    for (const voice of LAYERS)
      for (let bar = 0; bar < BARS; bar++) {
        const sounding = SCORE.some(
          (n) => n.voice === voice && n.at < (bar + 1) * 4 && n.at + n.len > bar * 4,
        );
        expect(sounding, `${voice} in bar ${bar + 1}`).toBe(true);
      }
  });

  it('cannot clash: the tune keeps to five notes, everything else to the white keys', () => {
    for (const n of SCORE) {
      if (n.voice === 'shake') {
        expect(n.midi).toBe(0);
        continue;
      }
      expect(C_MAJOR, `${n.voice} at ${n.at}`).toContain(n.midi % 12);
      if (n.voice === 'box' || n.voice === 'bell') expect(PENTATONIC).toContain(n.midi % 12);
      // nothing is too low for a tablet's speakers, and nothing squeaks
      expect(freqOf(n.midi)).toBeGreaterThan(80);
      expect(freqOf(n.midi)).toBeLessThan(2200);
    }
    // the tune fills every bar exactly, one note after the other
    const tune = SCORE.filter((n) => n.voice === 'box');
    let at = 0;
    for (const n of tune) {
      expect(n.at).toBe(at);
      at += n.len;
    }
    expect(at).toBe(LOOP_BEATS);
    expect(freqOf(69)).toBe(440);
  });

  it('is never crowded: a handful of notes start in any one beat', () => {
    for (let beat = 0; beat < LOOP_BEATS; beat++) {
      const starting = SCORE.filter((n) => n.at >= beat && n.at < beat + 1).length;
      expect(starting).toBeLessThanOrEqual(10);
    }
    expect(SCORE.length).toBeLessThan(260);
  });

  it('starts with the music box alone and gains one instrument for every colour won back', () => {
    expect(musicLayers([])).toBe(1);
    expect(musicLayers(['c1p1', 'c1p2'])).toBe(1);
    expect(musicLayers(['c1p1', 'c1boss'])).toBe(2);
    expect(musicLayers(['c1boss', 'c2boss', 'c3boss'])).toBe(4);
    expect(musicLayers(['c1boss', 'c2boss', 'c3boss', 'c4boss', 'c5boss'])).toBe(6);
    // the Leftovers and anything unknown add nothing
    expect(musicLayers(['c1boss', 'c2boss', 'c3boss', 'c4boss', 'c5boss', 'c6boss', 'c9boss'])).toBe(6);
    expect(notesFor(1).every((n) => n.voice === 'box')).toBe(true);
    for (let k = 1; k < LAYERS.length; k++) {
      const fewer = notesFor(k);
      const more = notesFor(k + 1);
      expect(more.length).toBeGreaterThan(fewer.length);
      // what played before still plays: an instrument is added, nothing is taken away
      expect(more.filter((n) => n.layer < k)).toEqual(fewer);
    }
    expect(notesFor(LAYERS.length)).toEqual([...SCORE]);
  });
});
