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
/** Whether the sound files can be fetched: the lists always can. */
let online: boolean;
/** What the game has put in its cache. */
let stored: Map<string, unknown>;

const HERE = 'http://game.test/calcu-sketch/';
const fileUrl = (name: string): string => new URL(`${import.meta.env.BASE_URL}voice/nl/${name}`, HERE).href;
const files = (): string[] => asked.filter((u) => u.endsWith('.aac'));

beforeEach(async () => {
  vi.resetModules();
  asked = [];
  online = false;
  stored = new Map();
  vi.stubGlobal('location', { href: HERE });
  vi.stubGlobal('caches', {
    open: () =>
      Promise.resolve({
        match: (url: string) => Promise.resolve(stored.get(url)),
        put: (url: string, res: unknown) => Promise.resolve(void stored.set(url, res)),
        keys: () => Promise.resolve([...stored.keys()].map((url) => ({ url }))),
        delete: (req: { url: string }) => Promise.resolve(stored.delete(req.url)),
      }),
  });
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    if (url.endsWith('.aac') && online) {
      const res = { ok: true, clone: () => res, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) };
      return Promise.resolve(res);
    }
    if (url.endsWith('voice/nl/index.json'))
      return Promise.resolve({ ok: true, json: () => Promise.resolve(index) });
    if (url.endsWith('voice/en/index.json')) return Promise.resolve({ ok: false });
    if (url.endsWith('voice/fr/index.json'))
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({ v: 1, lang: 'fr', packs: [{ f: 'core-0.dddd.aac', n: 10, c: ['a', 10, 500] }] }),
      });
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

describe('the files of the recorded voice', () => {
  it('fetches every file once and keeps it on the device', async () => {
    online = true;
    voice.keepVoice('nl');
    await vi.waitFor(() => expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 2, total: 2 }));
    expect(files().sort()).toEqual([fileUrl('core-0.aaaa.aac'), fileUrl('frac-0.bbbb.aac')]);
    expect([...stored.keys()].sort()).toEqual(files().sort());
    // asked again, it has nothing left to do
    voice.keepVoice('nl');
    await new Promise((r) => setTimeout(r, 20));
    expect(files()).toHaveLength(2);
  });

  it('throws away the files of an older voice, and keeps what is not its own', async () => {
    online = true;
    stored.set(fileUrl('core-0.old1.aac'), {});
    stored.set(fileUrl('core-0.aaaa.aac'), {});
    stored.set(fileUrl('../en/core-0.cccc.aac'), {});
    voice.keepVoice('nl');
    await vi.waitFor(() => expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 2, total: 2 }));
    expect(stored.has(fileUrl('core-0.old1.aac'))).toBe(false);
    expect(stored.has(fileUrl('../en/core-0.cccc.aac'))).toBe(true);
    // the file that was there already was not fetched again
    expect(files()).toEqual([fileUrl('frac-0.bbbb.aac')]);
  });

  it('tells how much there is of the language that talks now, also after a change and back', async () => {
    online = true;
    voice.keepVoice('nl');
    await vi.waitFor(() => expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 2, total: 2 }));
    voice.keepVoice('fr');
    await vi.waitFor(() => expect(voice.voiceStored.value).toEqual({ lang: 'fr', have: 1, total: 1 }));
    // Dutch is whole and is not counted again: what was counted is told
    voice.keepVoice('nl');
    expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 2, total: 2 });
    // a language that is still coming in does not push the one that talks aside
    voice.keepVoice('fr');
    voice.keepVoice('nl');
    await new Promise((r) => setTimeout(r, 20));
    expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 2, total: 2 });
  });

  it('tries again later what it could not fetch', async () => {
    voice.keepVoice('nl');
    await vi.waitFor(() => expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 0, total: 2 }));
    await new Promise((r) => setTimeout(r, 20));
    expect(stored.size).toBe(0);
    online = true;
    voice.keepVoice('nl');
    await vi.waitFor(() => expect(voice.voiceStored.value).toEqual({ lang: 'nl', have: 2, total: 2 }));
    expect(stored.size).toBe(2);
  });
});
