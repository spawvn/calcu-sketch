import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Voice = typeof import('../../src/platform/voice');

const index = {
  v: 1,
  lang: 'nl',
  packs: [
    { f: 'core-0.aaaa.aac', n: 300, c: ['a', 100, 1200, 'b', 200, 2500] },
    { f: 'frac-0.bbbb.aac', n: 50, c: ['c', 50, 700] },
  ],
};

let voice: Voice;
let asked: string[];

beforeEach(async () => {
  vi.resetModules();
  asked = [];
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    if (url.endsWith('voice/nl/index.json'))
      return Promise.resolve({ ok: true, json: () => Promise.resolve(index) });
    if (url.endsWith('voice/en/index.json')) return Promise.resolve({ ok: false });
    if (url.endsWith('voice/xx/index.json'))
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ packs: 3 }) });
    return Promise.reject(new Error('no network'));
  });
  voice = await import('../../src/platform/voice');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the list of the recorded voice', () => {
  it('knows which lines the voice has, and how long each takes', async () => {
    expect(voice.recorded('nl')).toBe(false);
    expect(await voice.loadVoice('nl')).toBe(true);
    expect(voice.recorded('nl')).toBe(true);
    expect(voice.hasClip('nl', 'a')).toBe(true);
    expect(voice.hasClip('nl', 'c')).toBe(true);
    expect(voice.hasClip('nl', 'z')).toBe(false);
    expect(voice.clipMs('nl', 'b')).toBe(2500);
    expect(voice.clipMs('nl', 'z')).toBe(0);
  });

  it('asks for the list once', async () => {
    await Promise.all([voice.loadVoice('nl'), voice.loadVoice('nl')]);
    await voice.loadVoice('nl');
    expect(asked.filter((u) => u.endsWith('nl/index.json'))).toHaveLength(1);
  });

  it('has no voice in a language without a list, or with a list it cannot read', async () => {
    expect(await voice.loadVoice('en')).toBe(false);
    expect(voice.recorded('en')).toBe(false);
    expect(await voice.loadVoice('xx')).toBe(false);
    expect(voice.recorded('xx')).toBe(false);
  });

  it('fails quietly without a network, and asks again the next time', async () => {
    expect(await voice.loadVoice('de')).toBe(false);
    expect(await voice.loadVoice('de')).toBe(false);
    expect(asked.filter((u) => u.endsWith('de/index.json'))).toHaveLength(2);
  });

  it('plays nothing where there is no sound, and says so', async () => {
    await voice.loadVoice('nl');
    // no audio in this test: the line is a caption without a voice
    expect(await voice.playClips('nl', ['a'])).toBe('none');
    expect(await voice.playClips('en', ['a'])).toBe('none');
    expect(voice.saidClips).toEqual([]);
  });
});
