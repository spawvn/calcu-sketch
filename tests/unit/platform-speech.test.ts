import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEVICE_VOICE, longestMs, speak, spokenMs, stopSpeaking } from '../../src/platform/speech';

/** A voice as the browser offers it, with its ends in the test's hands. */
class Utterance {
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  voice: { name: string; lang: string } | null = null;
  lang = '';
  pitch = 1;
  rate = 1;
  volume = 1;
  constructor(public text: string) {}
}
const voiceBox = {
  speaking: false,
  pending: false,
  paused: false,
  given: [] as Utterance[],
  cancelled: 0,
  voices: [] as { name: string; lang: string }[],
  getVoices() {
    return this.voices;
  },
  speak(u: Utterance) {
    this.given.push(u);
    this.speaking = true;
  },
  cancel() {
    this.cancelled++;
    this.speaking = false;
  },
  resume() {},
};

describe('how long a line takes to say', () => {
  it('counts a number and a sign for more than their letters', () => {
    // measured on the Dutch voice at its own pace: 3.3 s, 5.1 s and 3.5 s
    expect(spokenMs('156 : 4 = 39')).toBeGreaterThan(3300);
    expect(spokenMs('Een trui kost € 40. Er gaat 25% af. Hoeveel korting is dat?')).toBeGreaterThan(5100);
    expect(spokenMs('Bijna! Kijk nog eens goed naar de rijen: tel ze één voor één.')).toBeGreaterThan(3500);
    // a sum of twelve signs needs more than a word of twelve letters
    expect(spokenMs('156 : 4 = 39')).toBeGreaterThan(spokenMs('boterhammen!') * 2);
  });

  it('takes longer for a slow voice, and the longest wait is well past it', () => {
    const line = 'Dat zijn de cijfers bij elkaar opgeteld. Welk getal is dat?';
    expect(spokenMs(line, 0.85)).toBeGreaterThan(spokenMs(line, 1));
    expect(spokenMs(line, 1.15)).toBeLessThan(spokenMs(line, 1));
    expect(longestMs(line)).toBeGreaterThan(spokenMs(line) * 1.5);
    // a setting that makes no sense does not make the wait endless
    expect(Number.isFinite(longestMs(line, 0))).toBe(true);
  });
});

describe('the end of a spoken line', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    voiceBox.given.length = 0;
    voiceBox.speaking = false;
    voiceBox.pending = false;
    voiceBox.cancelled = 0;
    voiceBox.voices = [];
    vi.stubGlobal('window', { speechSynthesis: voiceBox });
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  });
  afterEach(() => {
    stopSpeaking();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const ends = (p: Promise<string>): { how: string | null } => {
    const box: { how: string | null } = { how: null };
    void p.then((how) => {
      box.how = how;
    });
    return box;
  };

  it('is the end the voice reports', async () => {
    const end = ends(speak('Goed zo!', { lang: 'nl' }));
    await vi.advanceTimersByTimeAsync(700);
    expect(end.how).toBeNull();
    voiceBox.speaking = false;
    voiceBox.given[0]?.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(end.how).toBe('said');
  });

  it('is at once when the line is stopped, or when another is said', async () => {
    const first = ends(speak('Wat is 6 × 7?', { lang: 'nl' }));
    const second = ends(speak('Goed zo!', { lang: 'nl' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(first.how).toBe('cut');
    expect(second.how).toBeNull();
    stopSpeaking();
    await vi.advanceTimersByTimeAsync(0);
    expect(second.how).toBe('cut');
    // a late report of the cut line changes nothing
    voiceBox.given[0]?.onend?.();
    expect(first.how).toBe('cut');
  });

  it('is noticed when the voice falls silent without reporting it', async () => {
    const end = ends(speak('Goed zo!', { lang: 'nl' }));
    await vi.advanceTimersByTimeAsync(900);
    voiceBox.speaking = false;
    await vi.advanceTimersByTimeAsync(400);
    expect(end.how).toBeNull();
    await vi.advanceTimersByTimeAsync(600);
    expect(end.how).toBe('silent');
  });

  it('names a voice of the list, or only the language when the device is to choose', () => {
    voiceBox.voices = [
      { name: 'Ellen', lang: 'nl-BE' },
      { name: 'Xander', lang: 'nl-NL' },
    ];
    void speak('Goed zo!', { lang: 'nl' });
    void speak('Goed zo!', { lang: 'nl', voiceName: 'Ellen' });
    void speak('Goed zo!', { lang: 'nl', voiceName: DEVICE_VOICE });
    void speak('Well done!', { lang: 'en', voiceName: DEVICE_VOICE });
    expect(voiceBox.given.map((u) => [u.voice?.name ?? null, u.lang])).toEqual([
      ['Xander', 'nl-NL'],
      ['Ellen', 'nl-BE'],
      [null, 'nl-NL'],
      [null, 'en-GB'],
    ]);
  });

  it('is not waited for past the longest a line can need', async () => {
    const line = 'Goed zo!';
    const end = ends(speak(line, { lang: 'nl' }));
    // the voice claims to be speaking for ever
    await vi.advanceTimersByTimeAsync(longestMs(line) - 50);
    expect(end.how).toBeNull();
    await vi.advanceTimersByTimeAsync(100);
    expect(end.how).toBe('late');
  });

  it('is at once when the voice refuses the line, and when there is nothing to say', async () => {
    const end = ends(speak('Goed zo!', { lang: 'nl' }));
    voiceBox.given[0]?.onerror?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(end.how).toBe('failed');
    expect(await speak('   ', { lang: 'nl' })).toBe('none');
    vi.stubGlobal('window', {});
    expect(await speak('Goed zo!', { lang: 'nl' })).toBe('none');
  });
});
