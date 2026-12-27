import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bossLines, storyLines } from '../../scripts/voice/story-lines';
import { clipId, plain } from '../../src/i18n/clips';
import { bossClipId } from '../../src/i18n/said-by';

/** The names of the sound files a language has. */
function clips(lang: 'nl' | 'en'): Set<string> {
  const index = JSON.parse(readFileSync(`public/voice/${lang}/index.json`, 'utf8')) as {
    packs: { c: (string | number)[] }[];
  };
  return new Set(index.packs.flatMap((p) => p.c.filter((v): v is string => typeof v === 'string')));
}

describe("Stip's recorded voice has a sound for every line outside the sums", () => {
  it.each(['nl', 'en'] as const)('in %s', (lang) => {
    const have = clips(lang);
    const silent = storyLines(lang).pieces.filter((p) => !have.has(clipId(plain(p.text))));
    // a line that is new or was changed needs its sound made: docs/VOICE.md
    expect(silent.map((p) => `${p.from}: ${p.text}`)).toEqual([]);
  });

  it.each(['nl', 'en'] as const)('has none for what a boss says himself, in %s', (lang) => {
    const have = clips(lang);
    const lines = bossLines(lang);
    expect(lines.length).toBeGreaterThanOrEqual(7);
    expect(lines.filter((l) => have.has(clipId(plain(l.text)))).map((l) => l.key)).toEqual([]);
    // the bosses get their voices all together, or a silent one would stand among the ones that talk
    const voiced = lines.filter((l) => have.has(bossClipId(l.who, l.text)));
    expect([0, lines.length]).toContain(voiced.length);
  });

  it('is asked for by every screen where Stip has a bubble', () => {
    // these two talk to a grown-up: how to install the game, and the page for grown-ups
    const quiet = ['Install.tsx', 'Parent.tsx', 'Stip.tsx'];
    const mute = readdirSync('src/ui')
      .filter((f) => f.endsWith('.tsx') && !quiet.includes(f))
      .filter((f) => {
        const src = readFileSync(`src/ui/${f}`, 'utf8');
        // a bubble shows the caption, which src/app/talk.ts reads out, or it is read out by its own screen
        const bubbles = src.split('<Bubble').length - 1;
        const spoken = src.split(/\buseReadOut\(|\bcaption\.value\b/).length - 1;
        return bubbles > spoken;
      });
    expect(mute).toEqual([]);
  });
});
