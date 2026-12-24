import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The lines the voice was given, and a way to end each of them as the device would. */
const lines: { text: string; over: boolean; end: () => void }[] = [];
let stops = 0;
const cutAll = (): void => {
  for (const l of lines) l.end();
};

vi.mock('../../src/platform/speech', () => ({
  longestMs: (text: string) => 1000 + text.length * 100,
  stopSpeaking: () => {
    stops++;
    cutAll();
  },
  speak: (text: string) =>
    new Promise<string>((resolve) => {
      // as on the device: a new line stops the one before it
      cutAll();
      const line = {
        text,
        over: false,
        end: () => {
          if (line.over) return;
          line.over = true;
          resolve('said');
        },
      };
      lines.push(line);
    }),
}));

import { settings } from '../../src/app/services';
import { caption, hush, inTurn, sayText, voiceDone, voiceLeftMs } from '../../src/app/talk';

/** Lets everything that waits on a promise run. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
const saying = (): string[] => lines.filter((l) => !l.over).map((l) => l.text);
const said = (): string[] => lines.map((l) => l.text);
const isDone = async (): Promise<boolean> => {
  let done = false;
  void voiceDone().then(() => {
    done = true;
  });
  await settle();
  return done;
};

beforeEach(async () => {
  hush();
  await settle();
  lines.length = 0;
  stops = 0;
  settings.value = { ...settings.peek(), voice: true, voiceRate: 1 };
});

describe('the voice and the lines it reads', () => {
  it('reads a line at once, and a line that cuts in stops the one before it', async () => {
    void sayText('Wat is 6 × 7?');
    expect(saying()).toEqual(['Wat is 6 × 7?']);
    void sayText('Goed zo!');
    await settle();
    expect(said()).toEqual(['Wat is 6 × 7?', 'Goed zo!']);
    expect(saying()).toEqual(['Goed zo!']);
    expect(caption.peek()?.text).toBe('Goed zo!');
  });

  it('lets a line that takes its turn wait until the voice is done', async () => {
    void sayText('Goed zo!');
    inTurn(() => void sayText('Wat is 3 × 4?'));
    await settle();
    // the caption is there at once, the voice is still on the line before
    expect(caption.peek()?.text).toBe('Wat is 3 × 4?');
    expect(saying()).toEqual(['Goed zo!']);
    expect(await isDone()).toBe(false);

    lines[0]?.end();
    await settle();
    expect(saying()).toEqual(['Wat is 3 × 4?']);
    expect(await isDone()).toBe(false);
    lines[1]?.end();
    expect(await isDone()).toBe(true);
  });

  it('reads only the last of the lines that waited', async () => {
    void sayText('Goed zo!');
    inTurn(() => void sayText('Vijf hoog!'));
    inTurn(() => void sayText('Wat is 3 × 4?'));
    lines[0]?.end();
    await settle();
    expect(said()).toEqual(['Goed zo!', 'Wat is 3 × 4?']);
  });

  it('drops a waiting line when the player moves on', async () => {
    void sayText('Een trui kost € 40. Er gaat 25% af.');
    inTurn(() => void sayText('Hoeveel korting is dat?'));
    hush();
    await settle();
    expect(saying()).toEqual([]);
    expect(said()).toEqual(['Een trui kost € 40. Er gaat 25% af.']);
    expect(await isDone()).toBe(true);
    expect(voiceLeftMs()).toBe(0);
  });

  it('leaves the voice alone for a line that only changes the caption in its turn', async () => {
    void sayText('Goed zo!');
    const before = stops;
    inTurn(() => void sayText('Wat is 3 × 4?', 'stip', true));
    await settle();
    expect(stops).toBe(before);
    expect(saying()).toEqual(['Goed zo!']);
    expect(caption.peek()?.text).toBe('Wat is 3 × 4?');
    // the same line outside its turn cuts in, as a caption does that the player asked for
    void sayText('Tik op mij voor een tip.', 'stip', true);
    await settle();
    expect(saying()).toEqual([]);
  });

  it('knows how long the voice can still need, and that is longer with a line waiting', async () => {
    expect(voiceLeftMs()).toBe(0);
    void sayText('Goed zo!');
    const one = voiceLeftMs();
    expect(one).toBeGreaterThan(1000);
    expect(one).toBeLessThanOrEqual(1000 + 'Goed zo!'.length * 100);
    inTurn(() => void sayText('Wat is 3 × 4?'));
    expect(voiceLeftMs()).toBeGreaterThan(one + 1000);
    // a line that cuts in starts the count again
    void sayText('Ja!');
    expect(voiceLeftMs()).toBeLessThanOrEqual(1000 + 'Ja!'.length * 100);
  });

  it('gives the voice words for the signs of a sum, and leaves the caption as it is', async () => {
    void sayText('Hoeveel is 156 : 4? En 3/4 van 20 − 5?');
    await settle();
    expect(said()).toEqual(['Hoeveel is 156 gedeeld door 4? En 3 4e van 20 min 5?']);
    expect(caption.peek()?.text).toBe('Hoeveel is 156 : 4? En 3/4 van 20 − 5?');
  });

  it('waits for nothing when the voice is switched off', async () => {
    settings.value = { ...settings.peek(), voice: false };
    void sayText('Goed zo!');
    inTurn(() => void sayText('Wat is 3 × 4?'));
    await settle();
    expect(said()).toEqual([]);
    expect(await isDone()).toBe(true);
    expect(voiceLeftMs()).toBe(0);
    expect(caption.peek()?.text).toBe('Wat is 3 × 4?');
  });
});
