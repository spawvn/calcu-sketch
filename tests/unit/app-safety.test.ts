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
  it('a detour that leads to another detour is counted once', async () => {
    await fresh({
      story: { ...newStory(), next: 'c1detour', done: [...before('c2p1')] },
      learner: newLearner(),
    });
    game.beginPage(pageById('c1detour'));
    finish();
    expect(open().finished).toBe(true);
    // the gate is still shut, so the same detour is next once more: the case that was counted twice
    expect(game.story.value.next).toBe('c1detour');
    const counted = game.story.value.detours[1];
    expect(counted).toBe(1);
    const done = game.story.value.done.length;
    await relaunch();
    expect(game.story.value.detours[1]).toBe(counted);
    expect(game.story.value.done.length).toBe(done);
    expect(game.session.value).toBeNull();
    await relaunch();
    expect(game.story.value.detours[1]).toBe(counted);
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
