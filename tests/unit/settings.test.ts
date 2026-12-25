import { describe, expect, it } from 'vitest';
import { readSettings } from '../../src/app/services';

describe('the settings as they are read back', () => {
  it('start from the defaults when nothing was kept', () => {
    expect(readSettings(undefined)).toMatchObject({
      lang: null,
      sound: true,
      voice: true,
      music: true,
      leftHanded: false,
      calm: false,
      notation: true,
      voiceRate: 1,
      yawnAfter: 3,
      tricks: 1,
      dailyDay: 0,
      drawTime: [],
    });
  });

  it('keep what the game writes', () => {
    const kept = readSettings({
      lang: 'en',
      leftHanded: true,
      calm: true,
      notation: false,
      voiceRate: 0.85,
      yawnAfter: 0,
      tricks: 4,
      dailyDay: 20810,
      drawTime: [
        [20808, 60_000],
        [20810, 125_000],
      ],
    });
    expect(kept).toMatchObject({
      lang: 'en',
      leftHanded: true,
      calm: true,
      notation: false,
      voiceRate: 0.85,
      yawnAfter: 0,
      tricks: 4,
      dailyDay: 20810,
    });
    expect(kept.drawTime).toEqual([
      [20808, 60_000],
      [20810, 125_000],
    ]);
  });

  it('fall back to the default for anything that is not what the game writes', () => {
    const odd = readSettings({
      lang: 'fr',
      calm: 'yes',
      notation: 0,
      voiceRate: 9,
      tricks: 0,
      dailyDay: -4,
      drawTime: [[1, 5], 'x', [2, -1], [3], [4, Number.NaN], [5, 7]],
    });
    expect(odd).toMatchObject({
      lang: null,
      calm: false,
      notation: true,
      voiceRate: 1,
      tricks: 1,
      dailyDay: 0,
    });
    expect(odd.drawTime).toEqual([
      [1, 5],
      [5, 7],
    ]);
  });

  it('start a new game with the music on, and leave a game that was saved with it off as it is', () => {
    expect(readSettings(undefined).music).toBe(true);
    expect(readSettings({ lang: 'nl' }).music).toBe(true);
    expect(readSettings({ lang: 'nl', music: false }).music).toBe(false);
    expect(readSettings({ lang: 'nl', music: true }).music).toBe(true);
    expect(readSettings({ lang: 'nl', music: 'no' }).music).toBe(true);
  });

  it('keeps drawing time for fourteen days at most', () => {
    const many = Array.from({ length: 20 }, (_, i) => [i + 1, 1000]);
    expect(readSettings({ drawTime: many }).drawTime).toHaveLength(14);
    expect(readSettings({ drawTime: many }).drawTime[0]).toEqual([7, 1000]);
  });
});
