/**
 * The release fixture: a save as a real game leaves it, made by a scripted learner (tests/sim) who played from
 * the prologue into the Tulip Fields and stopped in the middle of a division, right after asking Stip for
 * help. It is written once (WRITE_FIXTURES=1) and then kept as it is: later versions of the game must still
 * load it and play its open page out. The end-to-end test tests/e2e/fixture.spec.ts does the same in the
 * browser, through the import of a backup.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGE_DRAWINGS } from '../../src/app/flow';
import { readSettings } from '../../src/app/services';
import { pageById } from '../../src/content/curriculum';
import type { LogEntry } from '../../src/core/events';
import { MUL_FACTS } from '../../src/core/items';
import { draftLearner, factOf, isKnown, type Learner, newLearner, recordFact } from '../../src/core/learner';
import { createRng } from '../../src/core/rng';
import { makeSave, readable, readSave, SCHEMA } from '../../src/core/savefile';
import { answer, currentView, type PageSession } from '../../src/core/session';
import { finishStoryPage, newStory, type StoryState } from '../../src/core/story';
import { doodleFor } from '../../src/draw/doodles';
import { type Drawing, newDrawing } from '../../src/draw/model';
import * as drive from '../sim/drive';
import { Player } from '../sim/player';
import { PROFILES } from '../sim/profiles';
import { type PlayContext, playPage } from '../sim/runner';

const FILE = join(__dirname, '..', 'fixtures', `save-schema-${SCHEMA}-release.json`);
/** Where the scripted learner stops: the second page of the Tulip Fields. */
const OPEN_PAGE = 'c4p2';

function doodle(id: string, kind: Drawing['kind'], at: number, alive = false): Drawing {
  const d = newDrawing(id, kind, at);
  const made = doodleFor(id);
  d.marks = made.marks;
  d.move = made.move;
  d.rev = made.marks.length;
  d.alive = alive;
  return d;
}

/** Stand-in doodles only, and a learner who is a script: nothing here comes from a real player. */
function releaseSave() {
  const rng = createRng(20261223);
  const ctx: PlayContext = {
    learner: newLearner(),
    player: new Player(PROFILES.typical, rng.fork('player')),
    rng,
    now: 1_800_000_000_000,
    day: 20_000,
    log: [],
    keepLog: true,
  };
  let story = newStory();
  for (let guard = 0; story.next !== OPEN_PAGE; guard++) {
    if (guard > 60 || story.next === null) throw new Error('the scripted learner never reached the page');
    const id = story.next;
    playPage(ctx, pageById(id), rng.int(1, 2 ** 31 - 1));
    const moved = finishStoryPage(story, ctx.learner, id);
    story = moved.story;
    ctx.learner = moved.learner;
    ctx.now += 60_000;
    if (guard % 3 === 2) {
      ctx.day += 1;
      ctx.now += 20 * 3_600_000;
    }
  }
  // Both ends of the strength boxes, by the game's own rule: a fact met for the first time and missed (box 0),
  // and a strong fact answered quickly once more (box 5).
  const l = draftLearner(ctx.learner);
  const fresh = MUL_FACTS.find((id) => !isKnown(factOf(l, id)));
  const strong = MUL_FACTS.find((id) => factOf(l, id).box === 4);
  if (!fresh || !strong) throw new Error('the scripted learner left no fact to place at the ends');
  const go = { digits: 2, attempt: 'first', picture: false, tool: false } as const;
  recordFact(l, fresh, { ...go, right: false, ms: 6000 }, ctx.day);
  recordFact(l, strong, { ...go, right: true, ms: 2400 }, ctx.day);
  ctx.learner = l;
  // the open page: right answers up to the first share of a monster, one wrong number there, then Stip's help
  const d = drive.open(OPEN_PAGE, ctx.learner, 4242, { now: ctx.now, day: ctx.day });
  for (let guard = 0; ; guard++) {
    if (guard > 400) throw new Error('no division came up on the open page');
    const v = drive.view(d);
    if (v.division && v.step === 'share') break;
    drive.right(d);
  }
  drive.wrong(d);
  drive.hint(d);
  const drawings = [
    doodle('hero', 'hero', 1_800_000_000_000),
    doodle('helper', 'helper', 1_800_000_100_000, true),
    ...Object.entries(PAGE_DRAWINGS)
      .filter(([page]) => story.done.includes(page))
      .map(([, ask], i) => doodle(ask.id, 'prop', 1_800_000_200_000 + i * 1000)),
    doodle('free-a1', 'free', 1_800_000_900_000, true),
  ];
  const settings = { ...readSettings({ lang: 'nl', intro: 7, tricks: 4 }) };
  const log = [...ctx.log, ...d.log].slice(-240);
  return makeSave(
    drawings,
    { settings, learner: d.learner, story, session: d.session, side: null },
    log,
    'fixture-release',
    new Date('2026-12-23T00:00:00Z'),
  );
}

describe('the release fixture', () => {
  it.skipIf(!process.env.WRITE_FIXTURES)('is written by the scripted learner', () => {
    writeFileSync(FILE, `${JSON.stringify(releaseSave())}\n`);
  });

  it('is there', () => {
    expect(existsSync(FILE)).toBe(true);
  });

  const read = () => {
    const res = readSave(readFileSync(FILE, 'utf8'));
    if (!res.ok) throw new Error(`the fixture does not load: ${res.problem}`);
    return res.save;
  };

  it('loads as a save the game can use', () => {
    const save = read();
    expect(save.schema).toBe(SCHEMA);
    expect(readable(save.kv)).toBe(true);
    expect(save.drawings.length).toBeGreaterThan(5);
    expect(save.log.length).toBeGreaterThan(100);
    // a game that was saved before the music started switched on keeps it as it was: off
    expect(readSettings(save.kv.settings)).toMatchObject({ lang: 'nl', intro: 7, tricks: 4, music: false });
  });

  it('holds a story in the middle of a chapter and facts in every strength box', () => {
    const save = read();
    const story = save.kv.story as StoryState;
    expect(story.next).toBe(OPEN_PAGE);
    expect(story.done).toContain('c3boss');
    const learner = save.kv.learner as Learner;
    const boxes = new Set(Object.values(learner.facts).map((f) => f.box));
    for (let box = 0; box <= 5; box++) expect(boxes.has(box), `box ${box}`).toBe(true);
    const entries = save.log as LogEntry[];
    expect(entries.some((e) => e.kind === 'page')).toBe(true);
    expect(entries.some((e) => e.kind === 'answer' && !e.right)).toBe(true);
  });

  it('holds a division open in the middle of a hint, and the page plays out from there', () => {
    const save = read();
    let session = save.kv.session as PageSession;
    let learner = { ...newLearner(), ...(save.kv.learner as Learner) };
    expect(session.page.id).toBe(OPEN_PAGE);
    expect(session.finished).toBe(false);
    const first = currentView(session);
    expect(first?.division).toBeTruthy();
    // Stip's small steps are on screen, or the step has been hinted and waits for its answer
    expect(Boolean(first?.small) || Boolean(first?.shown) || session.current?.hinted === true).toBe(true);
    const clock = { now: 1_900_000_000_000, day: 21_000 };
    for (let guard = 0; !session.finished; guard++) {
      if (guard > 2000) throw new Error('the open page of the fixture cannot be finished');
      const v = currentView(session);
      if (!v) throw new Error('an unfinished page with nothing to answer');
      clock.now += 4000;
      const res = answer(session, learner, v.expected, 4000, clock);
      session = res.session;
      learner = res.learner;
    }
    const moved = finishStoryPage(save.kv.story as StoryState, learner, OPEN_PAGE);
    expect(moved.story.next).toBe('c4p3');
  });
});
