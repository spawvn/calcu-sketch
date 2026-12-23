import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  addDrawings,
  makeSave,
  readable,
  readSave,
  SAVE_FORMAT,
  SCHEMA,
  summarize,
  upgradeSave,
} from '../../src/core/savefile';
import { creature, hero } from '../../src/draw/doodles';
import { type Drawing, newDrawing } from '../../src/draw/model';

const FIXTURES = join(__dirname, '..', 'fixtures');

function doodleDrawing(id: string, kind: Drawing['kind'], updated: number, seed = id): Drawing {
  const d = newDrawing(id, kind, 1000);
  const doodle = id === 'hero' ? hero(seed) : creature(seed);
  d.marks = doodle.marks;
  d.move = doodle.move;
  d.updated = updated;
  d.rev = doodle.marks.length;
  return d;
}

/** The made-up save this milestone writes: stand-in doodles only, nothing from a real player. */
function sampleSave() {
  const drawings = [
    doodleDrawing('hero', 'hero', 2000),
    { ...doodleDrawing('helper', 'helper', 3000), alive: true },
    doodleDrawing('free-a1', 'free', 4000),
    doodleDrawing('free-b2', 'free', 5000),
  ];
  return makeSave(drawings, { settings: { lang: 'nl' } }, [], 'fixture', new Date('2026-12-23T00:00:00Z'));
}

describe('save files', () => {
  it('refuses what is not a save, and saves from a newer version', () => {
    expect(readSave('not json')).toEqual({ ok: false, problem: 'not-a-save' });
    expect(upgradeSave(null)).toEqual({ ok: false, problem: 'not-a-save' });
    expect(upgradeSave({ format: 'something-else', schema: 1 })).toEqual({
      ok: false,
      problem: 'not-a-save',
    });
    expect(upgradeSave({ format: SAVE_FORMAT, schema: SCHEMA + 1, drawings: [] })).toEqual({
      ok: false,
      problem: 'newer',
    });
    expect(upgradeSave({ format: SAVE_FORMAT, schema: SCHEMA })).toEqual({ ok: false, problem: 'broken' });
  });

  it('reads back what it wrote', () => {
    const save = sampleSave();
    const back = readSave(JSON.stringify(save));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.save.drawings.map((d) => d.id)).toEqual(['hero', 'helper', 'free-a1', 'free-b2']);
    expect(back.save.kv).toEqual({ settings: { lang: 'nl' } });
    expect(summarize(back.save)).toMatchObject({ drawings: 4, alive: 1, answers: 0 });
  });

  it('drops broken drawings and doubled ids, keeps the rest', () => {
    const save = sampleSave() as unknown as { drawings: unknown[] };
    save.drawings.push({ nonsense: true }, JSON.parse(JSON.stringify(save.drawings[0])));
    const back = upgradeSave(save);
    expect(back.ok && back.save.drawings.length).toBe(4);
  });
});

describe('adding the drawings of a backup', () => {
  const mine = [doodleDrawing('hero', 'hero', 2000), doodleDrawing('free-a1', 'free', 4000)];

  it('adds what is new and changes nothing when the same file is added again', () => {
    const file = [doodleDrawing('hero', 'hero', 2000), doodleDrawing('free-zz', 'free', 100)];
    const once = addDrawings(mine, file);
    expect(once).toMatchObject({ added: 1, replaced: 0, skipped: 1 });
    expect(once.drawings.length).toBe(3);
    const twice = addDrawings(once.drawings, file);
    expect(twice).toMatchObject({ added: 0, replaced: 0, skipped: 2 });
    expect(twice.drawings).toEqual(once.drawings);
  });

  it('lets the newer copy win and keeps the older one as a free page', () => {
    const newer = doodleDrawing('hero', 'hero', 9000, 'another hero');
    const res = addDrawings(mine, [newer]);
    expect(res.replaced).toBe(1);
    expect(res.drawings.find((d) => d.id === 'hero')?.updated).toBe(9000);
    const kept = res.drawings.filter((d) => d.id.startsWith('free-hero-'));
    expect(kept.length).toBe(1);
    expect(kept[0]?.kind).toBe('free');
    expect(kept[0]?.updated).toBe(2000);
    expect(addDrawings(res.drawings, [newer]).drawings).toEqual(res.drawings);
  });

  it('keeps an older copy from the file as a free page, and never loses a drawing', () => {
    const older = doodleDrawing('hero', 'hero', 500, 'an old hero');
    const res = addDrawings(mine, [older]);
    expect(res.skipped).toBe(1);
    expect(res.drawings.find((d) => d.id === 'hero')?.updated).toBe(2000);
    expect(res.drawings.length).toBe(3);
    for (const d of mine) expect(res.drawings).toContainEqual(d);
  });
});

describe('save fixtures from every milestone', () => {
  const name = `save-schema-${SCHEMA}-m1.json`;

  it.skipIf(!process.env.WRITE_FIXTURES)('writes the fixture for this milestone', () => {
    writeFileSync(join(FIXTURES, name), `${JSON.stringify(sampleSave())}\n`);
  });

  it('has a fixture for the current schema', () => {
    expect(
      existsSync(FIXTURES) && readdirSync(FIXTURES).some((f) => f.startsWith(`save-schema-${SCHEMA}-`)),
    ).toBe(true);
  });

  const files = existsSync(FIXTURES) ? readdirSync(FIXTURES).filter((f) => /^save-.*\.json$/.test(f)) : [];
  for (const f of files) {
    it(`${f} still loads`, () => {
      const res = readSave(readFileSync(join(FIXTURES, f), 'utf8'));
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.save.schema).toBe(SCHEMA);
      expect(res.save.drawings.length).toBeGreaterThan(0);
      for (const d of res.save.drawings) expect(d.marks.length).toBeGreaterThan(0);
    });
  }
});

describe('progress in a save', () => {
  it('is refused whole when a record is there but is not what the game writes', () => {
    const file = (kv: Record<string, unknown>) =>
      upgradeSave({ format: SAVE_FORMAT, schema: SCHEMA, app: 't', exported: '', drawings: [], kv, log: [] });
    expect(file({}).ok).toBe(true);
    expect(file({ settings: { lang: 'nl' }, learner: { v: 1 }, story: { v: 1 }, session: null }).ok).toBe(
      true,
    );
    expect(file({ story: { v: 2 } })).toEqual({ ok: false, problem: 'broken' });
    expect(file({ story: 'c1p2' })).toEqual({ ok: false, problem: 'broken' });
    expect(file({ learner: 7 })).toEqual({ ok: false, problem: 'broken' });
    expect(file({ settings: [] })).toEqual({ ok: false, problem: 'broken' });
    expect(readable({ side: { v: 1 } })).toBe(true);
    expect(readable({ side: { v: 3 } })).toBe(false);
  });

  it('keeps the name of the game it came from', () => {
    const save = makeSave([], {}, [], 't', new Date(0), 'abc123');
    expect(save.game).toBe('abc123');
    const back = upgradeSave(JSON.parse(JSON.stringify(save)));
    expect(back.ok && back.save.game).toBe('abc123');
    expect('game' in makeSave([], {}, [], 't', new Date(0))).toBe(false);
  });
});
