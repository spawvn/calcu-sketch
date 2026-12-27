import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What the device's voice was given, and what the recorded voice was asked to play. */
const spoken: string[] = [];
const played: string[][] = [];
let clipStops = 0;
/** The texts the recorded voice has a sound file for. */
const have = new Set<string>();
let ends: (() => void)[] = [];

vi.mock('../../src/platform/speech', () => ({
  longestMs: () => 1000,
  stopSpeaking: () => {},
  speak: (text: string) => {
    spoken.push(text);
    return Promise.resolve('said');
  },
}));

vi.mock('../../src/platform/voice', async () => {
  const { clipId } = await import('../../src/i18n/clips');
  const ids = (): Set<string> => new Set([...have].map((t) => clipId(t)));
  return {
    GAP_MS: 100,
    recorded: (lang: string) => lang === 'nl',
    hasClip: (_lang: string, id: string) => ids().has(id),
    clipMs: () => 2000,
    stopClips: () => {
      clipStops++;
      for (const end of ends.splice(0)) end();
    },
    playClips: (_lang: string, list: string[]) =>
      new Promise<string>((resolve) => {
        played.push(list);
        ends.push(() => resolve('said'));
      }),
  };
});

import { settings } from '../../src/app/services';
import {
  caption,
  hush,
  inTurn,
  say,
  sayAs,
  sayFrom,
  sayText,
  voiceDone,
  voiceLeftMs,
} from '../../src/app/talk';
import { lang, t } from '../../src/i18n';
import { clipId } from '../../src/i18n/clips';
import { bossClipId } from '../../src/i18n/said-by';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
const id = (text: string): string => clipId(text);

beforeEach(async () => {
  hush();
  await settle();
  spoken.length = 0;
  played.length = 0;
  clipStops = 0;
  ends = [];
  have.clear();
  lang.value = 'nl';
  settings.value = { ...settings.peek(), voice: true, voiceName: null, voiceRate: 1 };
});

describe("Stip's recorded voice", () => {
  it('says a line it has a sound file for, whole, and the device keeps quiet', () => {
    have.add('Goed zo! De bladzijde wordt wakker.');
    void sayText('Goed zo! De bladzijde wordt wakker.');
    expect(played).toEqual([[id('Goed zo! De bladzijde wordt wakker.')]]);
    expect(spoken).toEqual([]);
  });

  it('says the pieces without a number of a line with numbers, and leaves the sum on the page', () => {
    have.add('Bijna!');
    have.add('Hoeveel blijft er over? Dat is de rest.');
    void sayText('Bijna! 156 : 4 = 39. Hoeveel blijft er over? Dat is de rest.');
    expect(played).toEqual([[id('Bijna!'), id('Hoeveel blijft er over? Dat is de rest.')]]);
  });

  it('says the sentences it knows around a word it does not know', () => {
    have.add('Kijk eens goed.');
    have.add('Dat kun jij! Probeer het nog eens.');
    void sayText('Kijk eens goed. Dit is de Zompige Zolder. Dat kun jij! Probeer het nog eens.');
    expect(played).toEqual([[id('Kijk eens goed.'), id('Dat kun jij! Probeer het nog eens.')]]);
  });

  it('keeps quiet where a line is all numbers, and never hands it to the device', async () => {
    await sayText('6 × 14 = 84');
    expect(played).toEqual([]);
    expect(spoken).toEqual([]);
    expect(voiceLeftMs()).toBe(0);
  });

  it('asks for a sum in words of its own where the question is all numbers', () => {
    for (let n = 1; n <= 5; n++) have.add(t(`voice.ask.${n}` as 'voice.ask.1'));
    say('prompt.rows', { x: 6, y: 14 });
    say('prompt.rows', { x: 3, y: 12 });
    expect(played).toHaveLength(2);
    expect(played[0]).toHaveLength(1);
    // not the same words twice in a row
    expect(played[0]).not.toEqual(played[1]);
  });

  it('has no words of its own for a line that is not a question', () => {
    for (let n = 1; n <= 5; n++) have.add(t(`voice.ask.${n}` as 'voice.ask.1'));
    say('play.wrong.low', { typed: 12 });
    expect(played).toEqual([]);
  });

  it('tells a story whole or not at all, and asks its question', () => {
    have.add('Op de markt staat een kraam.');
    have.add('Hoeveel betaalt ze?');
    sayAs('Hoeveel betaalt ze?', 'Op de markt staat een kraam. Een kilo kost € 2,40.', 'Hoeveel betaalt ze?');
    expect(played).toEqual([[id('Hoeveel betaalt ze?')]]);
    have.add('Dit zijn de fietstochten van deze week.');
    sayAs('Hoeveel is dat?', 'Dit zijn de fietstochten van deze week.', 'Hoeveel is dat?');
    expect(played[1]).toEqual([id('Dit zijn de fietstochten van deze week.')]);
  });

  it('waits its turn behind the line before it, like the other voice', async () => {
    have.add('Goed zo!');
    have.add('Nu de volgende.');
    void sayText('Goed zo!');
    inTurn(() => void sayText('Nu de volgende.'));
    await settle();
    expect(played).toEqual([[id('Goed zo!')]]);
    ends.shift()?.();
    await settle();
    expect(played).toEqual([[id('Goed zo!')], [id('Nu de volgende.')]]);
    ends.shift()?.();
    await voiceDone();
  });

  it('stops for the player: a hush ends the line, and one that waited its turn is dropped', async () => {
    have.add('Goed zo!');
    have.add('Nu de volgende.');
    void sayText('Goed zo!');
    inTurn(() => void sayText('Nu de volgende.'));
    await settle();
    const before = clipStops;
    hush();
    await settle();
    expect(clipStops).toBeGreaterThan(before);
    expect(played).toEqual([[id('Goed zo!')]]);
    expect(voiceLeftMs()).toBe(0);
  });

  it('is cut off by a line that is all numbers and cuts in', async () => {
    have.add('Goed zo!');
    void sayText('Goed zo!');
    const before = clipStops;
    void sayText('6 × 14 = 84');
    expect(clipStops).toBeGreaterThan(before);
  });

  it('counts the length of the sound for the longest wait', () => {
    have.add('Goed zo!');
    void sayText('Goed zo!');
    // the clip, a breath, and the time a file may take to arrive
    expect(voiceLeftMs()).toBeGreaterThan(2000);
    expect(voiceLeftMs()).toBeLessThanOrEqual(2000 + 100 + 3000);
  });

  it('leaves the talking to the device when a voice of the device was picked', () => {
    have.add('Goed zo!');
    settings.value = { ...settings.peek(), voiceName: '@any' };
    void sayText('Goed zo!');
    expect(played).toEqual([]);
    expect(spoken).toEqual(['Goed zo!']);
  });

  it('leaves the talking to the device in a language it has no lines in', () => {
    lang.value = 'en';
    void sayText('Well done!');
    expect(played).toEqual([]);
    expect(spoken).toEqual(['Well done!']);
  });

  it("never says a boss's line in Stip's voice, and says it in his own when that is there", () => {
    const text = t('boss.plons.wakes');
    have.add(text);
    sayFrom('boss.plons.wakes', { x: 1, y: 2 });
    expect(caption.value).toMatchObject({ text, who: 'plons', at: { x: 1, y: 2 } });
    expect(played).toEqual([]);
    expect(spoken).toEqual([]);
    have.add(`plons: ${text}`);
    sayFrom('boss.plons.wakes', { x: 1, y: 2 });
    expect(played).toEqual([[bossClipId('plons', text)]]);
  });

  it('is silent when the voice is switched off', () => {
    have.add('Goed zo!');
    settings.value = { ...settings.peek(), voice: false };
    void sayText('Goed zo!');
    expect(played).toEqual([]);
    expect(spoken).toEqual([]);
  });
});
