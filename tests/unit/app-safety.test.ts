/**
 * Nothing the player earned or drew may be lost by doing things in an unlucky order: closing the app during a
 * celebration, opening one page over another, tapping "surprise me" twice, starting over on a full iPad.
 * Each test here is a way that once lost something. They run the app's own modules against a real store.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import * as backup from '../../src/app/backup';
import * as flow from '../../src/app/flow';
import * as game from '../../src/app/game';
import * as homework from '../../src/app/homework';
import { screen } from '../../src/app/nav';
import * as services from '../../src/app/services';
import { PAGES, pageById } from '../../src/content/curriculum';
import { dailyPage, miniPage, workshopPage } from '../../src/core/backpages';
import { newLearner } from '../../src/core/learner';
import type { PageSession } from '../../src/core/session';
import { newStory } from '../../src/core/story';
import { addMark, type Drawing, newDrawing, visibleMarks } from '../../src/draw/model';
import { StudioScene } from '../../src/scenes/studio';

// the app's modules listen for the page going away; there is no page here
const g = globalThis as unknown as Record<string, unknown>;
g.document = { addEventListener() {}, visibilityState: 'visible' };
g.window = { addEventListener() {} };

const wipe = () =>
  new Promise<void>((res) => {
    services.getStore()?.close();
    const r = indexedDB.deleteDatabase('calcu-sketch');
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });

/** A game on an empty iPad, with `seed` written first. */
async function fresh(seed?: Record<string, unknown>) {
  await wipe();
  await services.boot('test');
  const store = services.getStore();
  if (!store) throw new Error('no store');
  if (seed) await store.commit(seed);
  await services.reloadDrawings();
  expect(await game.reloadGame()).toBe(true);
  return store;
}

/** Closing the app and opening it again: everything in memory comes from storage. */
async function relaunch() {
  await services.getStore()?.flush();
  await services.reloadDrawings();
  expect(await game.reloadGame()).toBe(true);
  await services.getStore()?.flush();
}

/** Answers right, at most `n` times. */
function play(n: number) {
  for (let i = 0; i < n; i++) {
    const v = game.view.value;
    if (!v || game.session.value?.finished) break;
    game.giveAnswer(v.expected, 3000);
  }
}
const finish = () => play(400);
const open = () => {
  const s = game.session.value;
  if (!s) throw new Error('no page open');
  return s;
};

const storyIds = PAGES.filter((p) => p.chapter <= 5 && p.kind !== 'detour').map((p) => p.id);
const before = (id: string) => storyIds.slice(0, storyIds.indexOf(id));
const at = (id: string) => ({ story: { ...newStory(), next: id, done: before(id) }, learner: newLearner() });
const ended = () => ({
  story: { ...newStory(), next: null, ended: true, done: storyIds },
  learner: newLearner(),
});
const stroke = (x: number) => ({
  k: 's' as const,
  tool: 'pen' as const,
  c: 3,
  w: 9,
  p: [x, 5, 0.5, x + 10, 15, 0.5],
});

describe('one page opened over another', () => {
  it('a Leftovers page does not cost the story page that was half done', async () => {
    const store = await fresh();
    game.skipPrologue();
    game.setLeftoversEarly(true);
    game.beginPage(pageById('c1p1'));
    play(3);
    const half = open();
    expect(half.finished).toBe(false);
    game.leavePage();
    game.beginPage(pageById('c6p1'));
    play(2);
    const leftovers = open();
    game.leavePage();
    await store.flush();
    expect((await store.get<PageSession>('session'))?.id).toBe(half.id);
    expect((await store.get<PageSession>('leftovers'))?.id).toBe(leftovers.id);
    // and after the app was closed, both are where they were
    await relaunch();
    game.beginPage(pageById('c1p1'));
    expect(open().id).toBe(half.id);
    expect(open().dabs).toEqual(half.dabs);
    game.leavePage();
    game.beginPage(pageById('c6p1'));
    expect(open().id).toBe(leftovers.id);
  });

  it('bringing a drawing to life does not cost the page of the day', async () => {
    const store = await fresh(ended());
    game.beginPage(dailyPage(game.story.value));
    play(3);
    const half = open();
    game.leavePage();
    game.beginPage(miniPage());
    play(1);
    game.leavePage();
    await store.flush();
    // three sums are not kept in storage, and the page of the day still is
    expect((await store.get<PageSession>('side'))?.id).toBe(half.id);
    game.beginPage(dailyPage(game.story.value));
    expect(open().id).toBe(half.id);
    expect(open().dabs).toEqual(half.dabs);
  });

  it('a save from before each kind of page had its own place: the pages go where they belong', async () => {
    const store = await fresh({ story: { ...newStory(), next: 'c1p1', done: ['p0'], chapter6Early: true } });
    game.beginPage(pageById('c6p1'));
    play(2);
    const leftovers = open();
    game.leavePage();
    game.beginPage(miniPage());
    play(1);
    const mini = open();
    game.leavePage();
    await store.flush();
    // as the older build kept them: the Leftovers with the story's page, the three sums with today's page
    await store.commit({ session: leftovers, leftovers: null, side: mini });
    await relaunch();
    expect((await store.get<PageSession>('leftovers'))?.id).toBe(leftovers.id);
    expect(await store.get('session')).toBeNull();
    expect(await store.get('side')).toBeNull();
    game.beginPage(pageById('c6p1'));
    expect(open().id).toBe(leftovers.id);
    game.leavePage();
    // and the story's page starts clean
    game.beginPage(pageById('c1p1'));
    expect(open().page.id).toBe('c1p1');
  });

  it("today's page is today's: one left half done yesterday is not carried on with", async () => {
    const store = await fresh(ended());
    game.beginPage(dailyPage(game.story.value));
    play(3);
    const half = open();
    game.leavePage();
    // the same day: carried on with
    game.beginPage(dailyPage(game.story.value));
    expect(open().id).toBe(half.id);
    game.leavePage();
    await store.flush();
    // the same page, as if it had been started a day and a bit ago
    const then = (Date.now() - 30 * 3_600_000).toString(36);
    await store.commit({ side: { ...half, id: `${then}${half.id.slice(half.id.indexOf('-'))}` } });
    await relaunch();
    game.beginPage(dailyPage(game.story.value));
    expect(open().id).not.toContain(then);
    expect(open().dabs.halves).toBe(0);
  });

  it('a save with something unreadable in the Leftovers place is not started over', async () => {
    await fresh();
    await services.getStore()?.commit({ leftovers: { v: 99 } });
    expect(await game.reloadGame()).toBe(false);
  });
});

describe('the app goes away between the last answer and "turn the page"', () => {
  it('a detour is counted once, and the next place is open', async () => {
    await fresh({
      story: { ...newStory(), next: 'c1detour', done: [...before('c2p1')] },
      learner: newLearner(),
    });
    game.beginPage(pageById('c1detour'));
    finish();
    expect(open().finished).toBe(true);
    expect(game.story.value.next).toBe('c2p1');
    expect(game.story.value.detours[1]).toBe(1);
    const done = game.story.value.done.length;
    for (let i = 0; i < 2; i++) {
      await relaunch();
      expect(game.story.value).toMatchObject({ next: 'c2p1', detours: { 1: 1 } });
      expect(game.story.value.done.length).toBe(done);
      expect(game.session.value).toBeNull();
    }
  });

  it('a kept game that waits at a detour for the third time opens the next place, and stays so', async () => {
    await fresh({
      story: { ...newStory(), next: 'c2detour', done: ['c2boss', 'c2detour', 'c2detour'], detours: { 2: 2 } },
      learner: newLearner(),
    });
    await relaunch();
    expect(game.story.value).toMatchObject({ next: 'c3p1', detours: { 2: 2 }, moreSupport: [3] });
    expect(game.learner.value.moreSupport).toBe(true);
    await relaunch();
    expect(game.story.value.next).toBe('c3p1');
  });

  it('the last boss: the story has ended, the trick is learned, and the ending still plays', async () => {
    await fresh(at('c5boss'));
    const tricks = services.settings.value.tricks;
    expect(services.settings.value.endingSeen).toBe(true);
    game.beginPage(pageById('c5boss'));
    finish();
    expect(open().finished).toBe(true);
    await relaunch();
    expect(game.story.value.ended).toBe(true);
    expect(services.settings.value.tricks).toBe(tricks + 1);
    expect(services.settings.value.endingSeen).toBe(false);
    // the adventure door shows the ending first, once
    services.updateSettings({ intro: flow.INTRO.done });
    expect(flow.openAdventure()).toBe(true);
    expect(screen.value).toEqual({ name: 'scene', id: 'ending' });
    flow.afterScene('ending');
    expect(screen.value).toEqual({ name: 'map' });
    expect(services.settings.value.endingSeen).toBe(true);
    await relaunch();
    expect(services.settings.value.endingSeen).toBe(true);
    flow.openAdventure();
    expect(screen.value).toEqual({ name: 'map' });
  });

  it('the last boss, and then the arrow instead of "turn the page": the ending plays', async () => {
    await fresh(at('c5boss'));
    game.beginPage(pageById('c5boss'));
    finish();
    // what the arrow does on a finished page
    flow.afterPage('c5boss');
    expect(screen.value).toEqual({ name: 'scene', id: 'ending' });
    expect(game.session.value).toBeNull();
  });

  it('a boss teaches its trick once, however the page is left', async () => {
    await fresh(at('c1boss'));
    const tricks = services.settings.value.tricks;
    game.beginPage(pageById('c1boss'));
    finish();
    expect(services.settings.value.tricks).toBe(tricks + 1);
    flow.afterPage('c1boss');
    expect(services.settings.value.tricks).toBe(tricks + 1);
    expect(screen.value.name).toBe('map');
    await relaunch();
    expect(services.settings.value.tricks).toBe(tricks + 1);
  });

  it('the page of the day is done for today, with its trick and its count', async () => {
    const store = await fresh(ended());
    const tricks = services.settings.value.tricks;
    const day = game.clockNow().day;
    game.beginPage(dailyPage(game.story.value));
    finish();
    expect(open().finished).toBe(true);
    await relaunch();
    expect(services.settings.value.dailyDay).toBe(day);
    expect(flow.dailyDoneToday()).toBe(true);
    expect(services.settings.value.tricks).toBe(tricks + 1);
    expect(services.settings.value.today).toEqual({ day, pages: 1 });
    // the finished page is put down, not offered again
    expect(await store.get('side')).toBeNull();
    // a second page of the day on the same day teaches nothing more
    game.beginPage(dailyPage(game.story.value));
    finish();
    flow.afterPage('daily');
    expect(services.settings.value.tricks).toBe(tricks + 1);
    expect(services.settings.value.today).toEqual({ day, pages: 2 });
    expect(screen.value).toEqual({ name: 'back', news: { daily: true, trick: false } });
  });

  it('"turn the page" tells what the page earned', async () => {
    await fresh(ended());
    game.beginPage(dailyPage(game.story.value));
    finish();
    flow.afterPage('daily');
    expect(screen.value).toEqual({ name: 'back', news: { daily: true, trick: true } });
  });
});

describe('the Monster Workshop', () => {
  /** A monster with a line on it, as the studio would have saved it. */
  function monster(): string {
    const d = services.newMonster();
    addMark(d, { k: 's', tool: 'marker', c: 4, w: 36, p: [100, 100, 0.5, 300, 300, 0.5] }, Date.now());
    services.saveDrawing(d);
    return d.id;
  }

  it('taking a monster on does not cost the page of the day or the story page', async () => {
    const store = await fresh(ended());
    game.beginPage(dailyPage(game.story.value));
    play(3);
    const half = open();
    game.leavePage();
    game.beginPage(game.resolvePage('workshop-giant'));
    expect(open().page).toMatchObject({ id: 'workshop-giant', kind: 'workshop', counts: false });
    play(1);
    game.leavePage();
    await store.flush();
    expect((await store.get<PageSession>('side'))?.id).toBe(half.id);
    expect(await store.get<PageSession>('session')).toBeFalsy();
    game.beginPage(dailyPage(game.story.value));
    expect(open().id).toBe(half.id);
    // the three sizes are three pages, and each is made on the spot
    for (const size of ['small', 'big', 'giant'] as const)
      expect(game.resolvePage(`workshop-${size}`)).toEqual(workshopPage(size));
  });

  it('a monster is tamed by the last answer, not by the button after it', async () => {
    await fresh(ended());
    const id = monster();
    expect(flow.benchMonster()?.id).toBe(id);
    expect(flow.tamedMonsters()).toEqual([]);
    const pageNo = game.learner.value.pageNo;
    const tricks = services.settings.value.tricks;
    screen.value = { name: 'play', page: 'workshop-small', foe: id };
    game.beginPage(game.resolvePage('workshop-small'));
    // left in the middle: still wild, still on the bench
    play(1);
    game.leavePage();
    expect(flow.benchMonster()?.id).toBe(id);
    game.beginPage(game.resolvePage('workshop-small'));
    finish();
    expect(open().finished).toBe(true);
    // the app goes away here: the monster is alive in storage all the same
    await relaunch();
    expect(services.getDrawing(id)).toMatchObject({ kind: 'monster', alive: true });
    expect(flow.benchMonster()).toBeNull();
    expect(flow.tamedMonsters().map((d) => d.id)).toEqual([id]);
    expect(flow.clubMembers().map((d) => d.id)).toContain(id);
    // a monster is practice, not a page of the story: no page is counted and no trick is learned
    expect(game.learner.value.pageNo).toBe(pageNo);
    expect(services.settings.value.tricks).toBe(tricks);
    expect(game.story.value.done).not.toContain('workshop-small');
  });

  it('a drawing is brought to life by the last answer, not by the show after it', async () => {
    await fresh(ended());
    const d = newDrawing('sleepy', 'free', 1);
    addMark(d, { k: 'e', x: 500, y: 500, r: 30 }, 2);
    services.saveDrawing(d);
    screen.value = { name: 'play', page: 'mini', wake: 'sleepy' };
    game.beginPage(miniPage());
    // left in the middle: still asleep
    play(1);
    game.leavePage();
    expect(services.getDrawing('sleepy')?.alive).toBe(false);
    game.beginPage(miniPage());
    finish();
    expect(open().finished).toBe(true);
    // the player leaves, or the app goes away, before the show has begun
    await relaunch();
    expect(services.getDrawing('sleepy')).toMatchObject({ kind: 'free', alive: true });
  });

  it('the next monster is a new drawing, and an empty one is not kept on the bench', async () => {
    await fresh(ended());
    const first = monster();
    services.saveDrawing({ ...(services.getDrawing(first) as Drawing), alive: true });
    const empty = services.newMonster();
    expect(flow.benchMonster()).toBeNull();
    const second = monster();
    expect(new Set([first, empty.id, second]).size).toBe(3);
    expect(flow.benchMonster()?.id).toBe(second);
    expect(flow.tamedMonsters().map((d) => d.id)).toEqual([first]);
    expect(flow.isWorkshopPage('workshop-big')).toBe(true);
    expect(flow.isWorkshopPage('daily')).toBe(false);
  });
});

describe('the Ink Tower', () => {
  const towerPage = () => game.resolvePage('tower');
  /** Wrong numbers, each after a good think, until the climb is over. */
  function fall() {
    for (let i = 0; i < 40 && !game.tower.value?.ended; i++) {
      const v = game.view.value;
      if (!v) break;
      game.giveAnswer(v.expected + 1, 4000);
    }
  }

  it('a climb does not cost another page, and goes on after a look elsewhere', async () => {
    const store = await fresh(ended());
    game.beginPage(dailyPage(game.story.value));
    play(3);
    const half = open();
    game.leavePage();
    game.beginPage(towerPage());
    play(4);
    expect(game.tower.value).toMatchObject({ height: 4, drops: 3, ended: false });
    const climb = open();
    game.leavePage();
    // three sums to bring a drawing to life, in between
    game.beginPage(miniPage());
    play(1);
    game.leavePage();
    game.beginPage(towerPage());
    expect(open().id).toBe(climb.id);
    expect(game.tower.value).toMatchObject({ height: 4, drops: 3 });
    play(1);
    expect(game.tower.value?.height).toBe(5);
    game.leavePage();
    await store.flush();
    expect((await store.get<PageSession>('side'))?.id).toBe(half.id);
    game.beginPage(dailyPage(game.story.value));
    expect(open().id).toBe(half.id);
  });

  it('the height reached is written floor by floor; the climb itself ends with the app', async () => {
    await fresh(ended());
    const pageNo = game.learner.value.pageNo;
    game.beginPage(towerPage());
    play(6);
    expect(services.settings.value.towerBest).toBe(6);
    // time on the page and a tool used do not put the climb and its page out of step
    game.addMathsTime(5000);
    game.markTool('scratch');
    expect(game.tower.value?.session).toBe(game.session.value);
    play(1);
    expect(game.tower.value?.height).toBe(7);
    // the app goes away in the middle of the climb
    await relaunch();
    expect(services.settings.value.towerBest).toBe(7);
    expect(game.tower.value).toBeNull();
    game.beginPage(towerPage());
    expect(game.tower.value).toMatchObject({ height: 0, drops: 3, ended: false });
    // the tower is practice: it counts no page of the story
    expect(game.learner.value.pageNo).toBe(pageNo);
  });

  it('three drops, then the fall: the record stands and the next climb starts at the bottom', async () => {
    await fresh(ended());
    game.beginPage(towerPage());
    play(3);
    fall();
    // a floor whose answer Stip had to show still counts as climbed, so the fall is from floor 3 or 4
    const height = game.tower.value?.height ?? 0;
    expect(height).toBeGreaterThanOrEqual(3);
    expect(game.tower.value).toMatchObject({ ended: true, drops: 0 });
    expect(open().finished).toBe(true);
    expect(game.view.value).toBeNull();
    // nothing more can be typed into a climb that is over
    expect(game.giveAnswer(1, 3000)).toEqual([]);
    screen.value = { name: 'play', page: 'tower' };
    flow.afterPage('tower');
    expect(screen.value).toEqual({ name: 'back', news: { tower: height } });
    expect(game.tower.value).toBeNull();
    expect(services.settings.value.towerBest).toBe(height);
    // a lower climb does not lower the record
    game.beginPage(towerPage());
    expect(game.tower.value).toMatchObject({ height: 0, drops: 3 });
    fall();
    expect(game.tower.value?.ended).toBe(true);
    expect(game.tower.value?.height).toBeLessThan(height);
    expect(services.settings.value.towerBest).toBe(height);
  });
});

describe("Stip's homework", () => {
  /** Finds the wrong line and types the right number. */
  function putRight() {
    const sheet = homework.homework.value;
    if (!sheet) throw new Error('no sheet');
    homework.pickLine(sheet.wrongLine);
    return homework.typeNumber(sheet.right);
  }
  const metBig = () => {
    const l = newLearner();
    return { ...l, method: { ...l.method, big: { ...l.method.big, played: 2 } } };
  };

  it('is the same sheet until it is right, counted the moment it is, and the next one is another', async () => {
    await fresh({ ...ended(), learner: metBig() });
    homework.dropHomework();
    const first = homework.openHomework();
    // the first sheet is the easiest to see: a small division with a wrong share
    expect(first).toMatchObject({ slip: 'share', solved: false });
    expect(first.lines.length).toBeLessThanOrEqual(4);
    // a tap on a line that is right, then a look elsewhere: the sheet waits as it is
    const other = first.lines.findIndex((_, i) => i !== first.wrongLine);
    expect(homework.pickLine(other).map((e) => e.type)).toEqual(['notThisLine']);
    expect(homework.openHomework()).toBe(homework.homework.value);
    expect(homework.homework.value?.wrongPicks).toBe(1);
    // closing the game costs the tap, never the sheet
    await relaunch();
    homework.dropHomework();
    expect(homework.openHomework()).toEqual(first);
    expect(services.settings.value.homeworkDone).toBe(0);

    expect(putRight().map((e) => e.type)).toEqual(['solved']);
    expect(services.settings.value.homeworkDone).toBe(1);
    // typing on at a sheet that is right counts nothing more
    expect(homework.typeNumber(first.right)).toEqual([]);
    expect(services.settings.value.homeworkDone).toBe(1);
    await relaunch();
    expect(services.settings.value.homeworkDone).toBe(1);
    const second = homework.openHomework();
    expect(second.item).not.toBe(first.item);
    expect(second.solved).toBe(false);
  });

  it('goes round the kinds of division the player has met, and the three kinds of slip', async () => {
    await fresh({ ...ended(), learner: metBig() });
    homework.dropHomework();
    const seen = new Set<string>();
    let longest = 0;
    for (let n = 0; n < 9; n++) {
      const sheet = homework.openHomework();
      expect(sheet).toEqual(homework.homeworkSheet(n));
      seen.add(`${n % 3}:${sheet.slip}`);
      longest = Math.max(longest, sheet.lines.length);
      putRight();
    }
    // nine sheets: every kind of division with every kind of slip
    expect(seen.size).toBe(9);
    // and the big ones are cut more than once
    expect(longest).toBeGreaterThan(4);
    expect(services.settings.value.homeworkDone).toBe(9);

    // a player who has only met the small divisions gets only those: one cut, two shares, the total
    await fresh(ended());
    homework.dropHomework();
    for (let n = 0; n < 6; n++) {
      const sheet = homework.openHomework();
      expect(sheet.lines.length).toBeLessThanOrEqual(4);
      putRight();
    }
  });

  it('is not lost by a wrong number, and a sheet from another game is not carried over', async () => {
    await fresh(ended());
    homework.dropHomework();
    const sheet = homework.openHomework();
    homework.pickLine(sheet.wrongLine);
    expect(homework.typeNumber(sheet.right + 1).map((e) => e.type)).toEqual(['wrongNumber']);
    expect(homework.typeNumber(sheet.right + 2).map((e) => e.type)).toEqual(['wrongNumber', 'shown']);
    expect(services.settings.value.homeworkDone).toBe(0);
    // shown: the tick alone finishes it
    expect(homework.typeNumber(sheet.right).map((e) => e.type)).toEqual(['solved']);
    expect(services.settings.value.homeworkDone).toBe(1);
    const second = homework.openHomework();
    homework.pickLine(second.wrongLine);
    // the game is started over while the second sheet is in hand: the count is back at nothing
    services.updateSettings({ homeworkDone: 0 });
    expect(homework.openHomework()).toEqual(homework.homeworkSheet(0));
    expect(homework.homework.value?.picked).toBeNull();
  });
});

describe('the grown-ups switches', () => {
  it('start over changes nothing when the copy of what is there cannot be kept', async () => {
    const store = await fresh();
    game.skipPrologue();
    game.beginPage(pageById('c1p1'));
    finish();
    game.endPage();
    await store.flush();
    const facts = Object.keys(game.learner.value.facts).length;
    expect(facts).toBeGreaterThan(0);
    const real = store.snapshot.bind(store);
    store.snapshot = () => Promise.reject(new Error('QuotaExceededError'));
    expect(await game.startAgain(true)).toBe(false);
    store.snapshot = real;
    await relaunch();
    expect(game.story.value.next).toBe('c1p2');
    expect(Object.keys(game.learner.value.facts).length).toBe(facts);
  });

  it('starting over again and again keeps the copy that holds the real game', async () => {
    const store = await fresh();
    game.skipPrologue();
    game.beginPage(pageById('c1p1'));
    finish();
    game.endPage();
    await store.flush();
    expect(await game.startAgain(true)).toBe(true);
    const first = (await store.listSnapshots())[0];
    expect(await game.startAgain(true)).toBe(true);
    expect(await game.startAgain(true)).toBe(true);
    expect(await game.startAgain(false)).toBe(true);
    const kept = await store.listSnapshots();
    expect(kept.map((k) => k.id)).toEqual([first?.id]);
    const save = await store.snapshotSave(first?.id ?? 0);
    expect(save?.kv.story).toMatchObject({ next: 'c1p2' });
    expect(game.story.value.next).toBe('p0');
  });

  it('a start-over copy put back brings the progress back and keeps the drawings made since', async () => {
    const store = await fresh();
    const old = newDrawing('free-old', 'free', 1);
    addMark(old, stroke(10), 2);
    services.saveDrawing(old);
    game.skipPrologue();
    game.beginPage(pageById('c1p1'));
    finish();
    game.endPage();
    await store.flush();
    expect(await game.startAgain(true)).toBe(true);
    const copy = (await store.listSnapshots())[0];
    // since then: a new drawing, and more lines on an old one
    const made = newDrawing('free-new', 'free', 5);
    addMark(made, stroke(20), 6);
    services.saveDrawing(made);
    const more = structuredClone(services.getDrawing('free-old'));
    if (!more) throw new Error('the old drawing is gone');
    addMark(more, stroke(30), 9_999_999_999_999);
    more.rev += 1;
    services.saveDrawing(more);
    await store.flush();
    expect(await backup.restoreKept(copy?.id ?? 0)).toBe(true);
    expect(game.story.value.next).toBe('c1p2');
    expect(services.getDrawing('free-new')?.marks.length).toBe(1);
    expect(services.getDrawing('free-old')?.marks.length).toBe(2);
    // and the way back from that is kept too
    expect(await backup.lastImportCopy()).not.toBeNull();
  });

  it('doing a chapter again after the ending leaves the back pages open', async () => {
    const store = await fresh(ended());
    expect(flow.dailyOpen()).toBe(true);
    game.unlockTo(2);
    await store.flush();
    expect(game.story.value.next).toBe('c2p1');
    expect(game.story.value.ended).toBe(true);
    expect(flow.dailyOpen()).toBe(true);
    await relaunch();
    expect(game.story.value.ended).toBe(true);
  });
});

describe('"surprise me" in the studio', () => {
  function studio() {
    const d = newDrawing('free-1', 'free', 1);
    const scene = new StudioScene(d, () => {});
    const inner = scene as unknown as {
      scope: unknown;
      commit(m: ReturnType<typeof stroke>): void;
    };
    // a scope that runs everything at once; the layers stay null, so nothing is painted
    inner.scope = { run: async (_ms: number, fn: (k: number) => void) => fn(1), wait: async () => {} };
    return { d, scene, draw: (x: number) => inner.commit(stroke(x)) };
  }
  const own = (d: { marks: { k: string; p?: number[] }[] }) =>
    d.marks.filter((m) => m.k === 's' && [100, 200, 300].includes(m.p?.[0] ?? -1)).length;

  it('puts a drawing back as it was when the page was opened, under a number of its own', () => {
    const d = newDrawing('free-2', 'free', 1);
    addMark(d, { k: 'e', x: 500, y: 500, r: 30 }, 2);
    const was = structuredClone(d);
    const saved: Drawing[] = [];
    const scene = new StudioScene(d, (x) => saved.push(x));
    const { commit } = scene as unknown as { commit(m: ReturnType<typeof stroke>): void };
    // only looked at: nothing to put back, and nothing is written
    expect(scene.altered).toBe(false);
    scene.putBack();
    expect(saved).toEqual([]);
    // drawn and undone: the picture is the same
    commit.call(scene, stroke(100));
    expect(scene.altered).toBe(true);
    scene.undo();
    expect(scene.altered).toBe(false);
    commit.call(scene, stroke(200));
    const rev = scene.drawing.rev;
    scene.putBack();
    expect(scene.altered).toBe(false);
    expect(saved.at(-1)).toEqual({ ...was, rev: rev + 1 });
  });

  it('never takes the lines the player drew, also after a surprise was undone', async () => {
    const { d, scene, draw } = studio();
    draw(100);
    draw(200);
    draw(300);
    expect(scene.canSurprise).toBe(false);
    scene.clear();
    expect(scene.canSurprise).toBe(true);
    await scene.surprise(7);
    expect(own(d)).toBe(3);
    // the player does not like it: undo until their own drawing is back
    for (let i = 0; i < 200 && !(visibleMarks(d).length === 3 && own({ marks: visibleMarks(d) }) === 3); i++)
      scene.undo();
    expect(visibleMarks(d).length).toBe(3);
    // it is theirs again: no surprise over it, and it is not saved as a doodle of the game's
    expect(d.builtin).toBe(false);
    expect(scene.canSurprise).toBe(false);
    await scene.surprise(8);
    expect(visibleMarks(d).length).toBe(3);
    expect(own(d)).toBe(3);
  });

  it('one surprise after another does not pile up, and the way back stays', async () => {
    const { d, scene, draw } = studio();
    draw(100);
    draw(200);
    draw(300);
    scene.clear();
    await scene.surprise(1);
    const once = d.marks.length;
    for (let seed = 2; seed < 12; seed++) await scene.surprise(seed);
    expect(d.marks.length).toBeLessThan(once + 40);
    expect(own(d)).toBe(3);
    expect(d.builtin).toBe(true);
    for (let i = 0; i < 200 && own({ marks: visibleMarks(d) }) < 3; i++) scene.undo();
    expect(own({ marks: visibleMarks(d) })).toBe(3);
  });
});
