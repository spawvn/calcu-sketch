/**
 * Nothing a player made may be in the repository (docs/PLAN.md §7.1). Save and backup files are tracked in
 * one place only, tests/fixtures, where each of them is made by a script from stand-in doodles.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAVE_FORMAT } from '../../src/core/savefile';

const ROOT = join(__dirname, '..', '..');

function tracked(): string[] {
  try {
    return execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    // not a git checkout (a source archive): nothing to check
    return [];
  }
}

describe('tracked files', () => {
  const files = tracked();

  it('hold save files under tests/fixtures only', () => {
    const saves: string[] = [];
    for (const f of files) {
      if (!/\.(json|txt|bak|save|backup)$/i.test(f)) continue;
      let text = '';
      try {
        text = readFileSync(join(ROOT, f), 'utf8');
      } catch {
        continue;
      }
      if (text.includes(`"${SAVE_FORMAT}"`)) saves.push(f);
    }
    expect(saves.length).toBeGreaterThan(0);
    for (const f of saves) expect(f.startsWith('tests/fixtures/'), f).toBe(true);
  });

  it('hold only save files a script made: marked as a fixture, no game id, no handwritten name', () => {
    for (const f of files.filter((f) => f.startsWith('tests/fixtures/') && f.endsWith('.json'))) {
      const save = JSON.parse(readFileSync(join(ROOT, f), 'utf8')) as {
        app?: unknown;
        game?: unknown;
        drawings?: { kind?: unknown }[];
      };
      // the game itself writes its version here; only the fixture writers write "fixture"
      expect(String(save.app).startsWith('fixture'), f).toBe(true);
      // a real game carries the id it was given on its first day
      expect(save.game ?? '', f).toBe('');
      // the name on the cover is handwriting: no fixture has one
      expect(
        (save.drawings ?? []).some((d) => d.kind === 'name'),
        f,
      ).toBe(false);
    }
  });

  it('hold nothing from the private folder, and no backup by its download name', () => {
    for (const f of files) {
      expect(f.startsWith('private/'), f).toBe(false);
      expect(/calcu-sketch-(backup|copy)-/.test(f), f).toBe(false);
    }
  });

  it('hold no pictures other than the art and icons of the game itself', () => {
    const pictures = files.filter((f) => /\.(png|jpe?g|heic|webp|gif)$/i.test(f));
    for (const f of pictures)
      expect(/^(public\/|docs\/(art|tour)\/|tests\/fixtures\/)/.test(f), f).toBe(true);
  });
});
