import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { SCHEMA } from '../../src/core/savefile';
import { addMark, newDrawing } from '../../src/draw/model';
import { Store } from '../../src/platform/storage';

let n = 0;
const fresh = () => Store.open(`test-${++n}`, 'test');
const stroke = (x: number) => ({
  k: 's' as const,
  tool: 'pen' as const,
  c: 0,
  w: 9,
  p: [x, 0, 0.5, x + 10, 10, 0.5],
});

describe('the store', () => {
  it('a new store knows its schema', async () => {
    const s = await fresh();
    expect(await s.getMeta('schema')).toBe(SCHEMA);
    expect(s.tooNew).toBe(false);
  });

  it('keeps a drawing as it was when the stroke ended, even if the page goes away at once', async () => {
    const name = `test-${++n}`;
    const s = await Store.open(name, 'test');
    const d = newDrawing('free-1', 'free', 1);
    addMark(d, stroke(1), 2);
    void s.putDrawing(d);
    // the app is hidden right after the pen lifts: only flush is awaited, as on pagehide
    addMark(d, stroke(50), 3);
    await s.flush();
    s.close();
    const again = await Store.open(name, 'test');
    const back = await again.getDrawing('free-1');
    expect(back?.marks.length).toBe(1);
    expect(back?.rev).toBe(1);
  });

  it('exports everything and puts it back on "replace everything", with a way to undo', async () => {
    const s = await fresh();
    const d = newDrawing('hero', 'hero', 1);
    addMark(d, stroke(1), 2);
    await s.putDrawing(d);
    await s.set('settings', { lang: 'nl' });
    await s.appendLog([{ item: 'm:6:7', typed: 42 }]);
    const backup = await s.exportSave(new Date('2026-12-23T10:00:00Z'));
    expect(backup.drawings.length).toBe(1);
    expect(backup.kv).toEqual({ settings: { lang: 'nl' } });
    expect(backup.log.length).toBe(1);

    const other = await fresh();
    const mine = newDrawing('free-9', 'free', 5);
    addMark(mine, stroke(7), 6);
    await other.putDrawing(mine);
    const snapId = await other.replaceAll(backup, 1000);
    expect((await other.listDrawings()).map((x) => x.id)).toEqual(['hero']);
    expect(await other.get('settings')).toEqual({ lang: 'nl' });
    expect((await other.readLog()).length).toBe(1);
    // undo the import
    expect(await other.restoreSnapshot(snapId, 2000)).not.toBeNull();
    expect((await other.listDrawings()).map((x) => x.id)).toEqual(['free-9']);
    expect(await other.get('settings')).toBeUndefined();
  });

  it('"add the drawings" leaves progress alone', async () => {
    const s = await fresh();
    await s.set('story', { page: 'c1p2' });
    const d = newDrawing('free-1', 'free', 1);
    addMark(d, stroke(1), 2);
    await s.putDrawing(d);
    const backup = await s.exportSave();
    const other = await fresh();
    await other.set('story', { page: 'c3p1' });
    const res = await other.addDrawings(backup);
    expect(res.added).toBe(1);
    expect(await other.get('story')).toEqual({ page: 'c3p1' });
    expect((await other.addDrawings(backup)).added).toBe(0);
    expect((await other.listDrawings()).length).toBe(1);
  });

  it('keeps the last two snapshots of a kind', async () => {
    const s = await fresh();
    for (let i = 1; i <= 4; i++) await s.snapshot('import', i * 100);
    const list = await s.listSnapshots();
    expect(list.map((x) => x.at)).toEqual([400, 300]);
  });

  it('touches nothing when the data was written by a newer version', async () => {
    const name = `test-${++n}`;
    const first = await Store.open(name, 'test');
    await first.setMeta('schema', SCHEMA + 5);
    const d = newDrawing('hero', 'hero', 1);
    addMark(d, stroke(1), 2);
    await first.putDrawing(d);
    first.close();
    const s = await Store.open(name, 'test');
    expect(s.tooNew).toBe(true);
    const e = newDrawing('free-2', 'free', 1);
    await s.putDrawing(e);
    await s.deleteDrawing('hero');
    await s.flush();
    expect((await s.listDrawings()).map((x) => x.id)).toEqual(['hero']);
    expect(await s.getMeta('schema')).toBe(SCHEMA + 5);
  });

  it('snapshots old data before bringing it forward', async () => {
    const name = `test-${++n}`;
    // a database as an older version would have left it (schema 0 never shipped; it stands in for "older")
    const first = await Store.open(name, 'test');
    const d = newDrawing('hero', 'hero', 1);
    addMark(d, stroke(1), 2);
    await first.putDrawing(d);
    await first.setMeta('schema', SCHEMA - 1);
    first.close();
    const s = await Store.open(name, 'test', () => 5000);
    const snaps = await s.listSnapshots();
    expect(snaps.length).toBe(1);
    expect(snaps[0]?.reason).toBe('migration');
    // schema 0 cannot be read, so the data is left exactly as it was
    expect((await s.listDrawings()).length).toBe(1);
    const raw = await openDB(name);
    expect(raw.objectStoreNames.contains('snapshots')).toBe(true);
    raw.close();
  });
});

/** Makes the next `times` write transactions fail, the way a full disk does. */
function failWrites(s: Store, times: number): void {
  const inner = s as unknown as { send(ops: unknown): Promise<void> };
  const real = inner.send.bind(s);
  let left = times;
  inner.send = (ops) => (left-- > 0 ? Promise.reject(new Error('QuotaExceededError')) : real(ops));
}

describe('a write that does not land', () => {
  it('is owed, said out loud, sent again with the next write, and is in a backup meanwhile', async () => {
    const s = await fresh();
    const heard: boolean[] = [];
    s.onWrite = (ok) => heard.push(ok);
    const d = newDrawing('hero', 'hero', 1);
    addMark(d, stroke(1), 2);
    failWrites(s, 1);
    await s.putDrawing(d);
    expect(heard).toEqual([false]);
    expect(s.owing).toBe(true);
    expect(await s.getDrawing('hero')).toBeUndefined();
    // "make a backup now" must not miss exactly the strokes that could not be written
    failWrites(s, 1);
    const backup = await s.exportSave();
    expect(backup.drawings.map((x) => x.id)).toEqual(['hero']);
    // the next write of anything takes the debt along
    await s.set('settings', { lang: 'nl' });
    expect(s.owing).toBe(false);
    expect(heard.at(-1)).toBe(true);
    expect((await s.getDrawing('hero'))?.marks.length).toBe(1);
  });

  it('never puts an older copy over a newer one when the debt is paid', async () => {
    const s = await fresh();
    const d = newDrawing('hero', 'hero', 1);
    addMark(d, stroke(1), 2);
    failWrites(s, 1);
    await s.putDrawing(d);
    addMark(d, stroke(50), 3);
    await s.putDrawing(d);
    expect(s.owing).toBe(false);
    expect((await s.getDrawing('hero'))?.marks.length).toBe(2);
  });

  it('two writes on their way at once: the older one failing never undoes the newer one that landed', async () => {
    const s = await fresh();
    failWrites(s, 1);
    // not waited for: the second is sent while the first is still out
    const first = s.set('k', 1);
    const second = s.set('k', 2);
    await Promise.all([first, second]);
    expect(await s.get('k')).toBe(2);
    // nothing is owed: what failed was older than what is on disk
    expect(s.owing).toBe(false);
    await s.set('other', 0);
    await s.flush();
    expect(await s.get('k')).toBe(2);
  });

  it('two writes on their way at once, both failing: the one asked for last is the one that is owed', async () => {
    const s = await fresh();
    failWrites(s, 2);
    const first = s.set('k', 1);
    const second = s.set('k', 2);
    await Promise.all([first, second]);
    expect(s.owing).toBe(true);
    expect(await s.get('k')).toBeUndefined();
    await s.flush();
    expect(await s.get('k')).toBe(2);
    expect(s.owing).toBe(false);

    // and the other way round: the newer one fails first
    const t = await fresh();
    const inner = t as unknown as { send(ops: unknown): Promise<void> };
    const real = inner.send.bind(t);
    let calls = 0;
    inner.send = (ops) => {
      calls++;
      if (calls === 1) return new Promise((_, reject) => setTimeout(() => reject(new Error('late')), 20));
      if (calls === 2) return Promise.reject(new Error('at once'));
      return real(ops);
    };
    const a = t.set('k', 1);
    const b = t.set('k', 2);
    await Promise.all([a, b]);
    await t.flush();
    expect(await t.get('k')).toBe(2);
  });

  it('a write sent again without the old debt never lands on top of a newer one', async () => {
    const s = await fresh();
    const inner = s as unknown as { send(ops: unknown): Promise<void> };
    const real = inner.send.bind(s);
    let calls = 0;
    let failFirst = (_: Error): void => {};
    inner.send = (ops) => {
      calls++;
      if (calls === 1) return Promise.reject(new Error('full'));
      // the write that takes the debt along is out for a while before it fails
      if (calls === 2)
        return new Promise((_, reject) => {
          failFirst = reject;
        });
      return real(ops);
    };
    await s.set('debt', 'owed');
    const older = s.set('k', 1);
    await s.set('k', 2);
    expect(await s.get('k')).toBe(2);
    failFirst(new Error('full'));
    await older;
    expect(await s.get('k')).toBe(2);
    await s.flush();
    expect(await s.get('k')).toBe(2);
    expect(await s.get('debt')).toBe('owed');
    expect(s.owing).toBe(false);
  });

  it('does not hold new work back behind a debt that cannot be paid', async () => {
    const s = await fresh();
    failWrites(s, 1);
    await s.set('a', 1);
    // the write that carries the debt fails; the new value alone then lands
    failWrites(s, 1);
    await s.set('b', 2);
    expect(await s.get('b')).toBe(2);
    expect(s.owing).toBe(true);
    await s.flush();
    expect(await s.get('a')).toBe(1);
    expect(s.owing).toBe(false);
  });

  it('opens a new connection when the browser has closed the old one', async () => {
    const name = `test-${++n}`;
    const s = await Store.open(name, 'test');
    const heard: boolean[] = [];
    s.onWrite = (ok) => heard.push(ok);
    // an installed web app that sat in the background a long time comes back to a closed connection
    s.close();
    const d = newDrawing('free-1', 'free', 1);
    addMark(d, stroke(1), 2);
    await s.putDrawing(d);
    expect(heard).toEqual([true]);
    expect((await s.listDrawings()).length).toBe(1);
    s.close();
    expect(await s.get('nothing')).toBeUndefined();
    await s.commit({ learner: { v: 1 } }, [{ typed: 42 }]);
    expect(await s.get('learner')).toEqual({ v: 1 });
  });

  it('writes an answer whole: the learner, the page and the log land together or not at all', async () => {
    const s = await fresh();
    await s.commit({ learner: { n: 1 }, session: { answers: 1 } }, [{ id: 'p.1' }]);
    failWrites(s, 1);
    await s.commit({ learner: { n: 2 }, session: { answers: 2 } }, [{ id: 'p.2' }]);
    // nothing of the second answer is on disk, not even its log line
    expect(await s.get('learner')).toEqual({ n: 1 });
    expect(await s.get('session')).toEqual({ answers: 1 });
    expect((await s.readLog()).length).toBe(1);
    await s.flush();
    expect(await s.get('session')).toEqual({ answers: 2 });
    expect(await s.readLog()).toEqual([{ id: 'p.1' }, { id: 'p.2' }]);
  });
});

describe('snapshots, imports and their undo', () => {
  const withHero = async (s: Store) => {
    const d = newDrawing('hero', 'hero', 1);
    addMark(d, stroke(1), 2);
    await s.putDrawing(d);
  };

  it('never throws away the snapshot it has just taken, whatever the clock says', async () => {
    const s = await fresh();
    await withHero(s);
    await s.snapshot('import', 2_000_000);
    await s.snapshot('import', 2_000_100);
    const backup = await (await fresh()).exportSave();
    // the clock was set back: the new snapshot still gets the highest id, and it is the oldest that goes
    const id = await s.replaceAll(backup, 1_000_000);
    expect(id).toBeGreaterThan(2_000_100);
    expect((await s.listSnapshots()).map((x) => x.id)).toEqual([id, 2_000_100]);
    expect(await s.restoreSnapshot(id)).not.toBeNull();
    expect((await s.listDrawings()).map((x) => x.id)).toEqual(['hero']);
  });

  it('lists snapshots without reading them, and hands one out as a backup file', async () => {
    const s = await fresh();
    await withHero(s);
    const id = await s.snapshot('start-over', 500);
    expect(await s.getMeta('snapshots')).toEqual([{ id, at: 500, reason: 'start-over', schema: SCHEMA }]);
    const file = await s.snapshotSave(id);
    expect(file?.drawings.length).toBe(1);
    expect(await s.snapshotSave(123)).toBeNull();
  });

  it('undo of an import can itself be undone: nothing made in between is lost', async () => {
    const s = await fresh();
    await withHero(s);
    const empty = await (await fresh()).exportSave();
    await s.replaceAll(empty, 1000);
    // the import is in; something new is drawn on top of it
    const page = newDrawing('free-7', 'free', 5);
    addMark(page, stroke(3), 6);
    await s.putDrawing(page);
    const before = (await s.getMeta('lastImportSnapshot')) as number;
    expect(await s.restoreSnapshot(before, 2000)).not.toBeNull();
    expect((await s.listDrawings()).map((x) => x.id)).toEqual(['hero']);
    // "the last import" now points at what the undo replaced
    const again = (await s.getMeta('lastImportSnapshot')) as number;
    expect(again).not.toBe(before);
    expect(await s.restoreSnapshot(again, 3000)).not.toBeNull();
    expect((await s.listDrawings()).map((x) => x.id)).toEqual(['free-7']);
  });

  it('under newer data: a backup says which schema it holds, and nothing can be put back over it', async () => {
    const name = `test-${++n}`;
    const first = await Store.open(name, 'test');
    await withHero(first);
    const snap = await first.snapshot('import', 100);
    await first.setMeta('lastImportSnapshot', snap);
    await first.setMeta('schema', SCHEMA + 1);
    first.close();
    const s = await Store.open(name, 'test');
    expect(s.readOnly).toBe(true);
    expect((await s.exportSave()).schema).toBe(SCHEMA + 1);
    expect(await s.restoreSnapshot(snap)).toBeNull();
    expect(await s.replaceAll(await s.exportSave())).toBe(-1);
    expect(await s.getMeta('schema')).toBe(SCHEMA + 1);
    expect((await s.listSnapshots()).length).toBe(1);
  });

  it('old data that cannot be brought forward is left alone, launch after launch, with one snapshot', async () => {
    const name = `test-${++n}`;
    const first = await Store.open(name, 'test');
    await withHero(first);
    await first.setMeta('schema', SCHEMA - 1);
    first.close();
    for (let launch = 1; launch <= 3; launch++) {
      const s = await Store.open(name, 'test', () => launch * 1000);
      expect(s.unreadable).toBe(true);
      expect(s.readOnly).toBe(true);
      const page = newDrawing(`free-${launch}`, 'free', launch);
      addMark(page, stroke(1), 2);
      await s.putDrawing(page);
      await s.flush();
      expect((await s.listDrawings()).map((x) => x.id)).toEqual(['hero']);
      expect(await s.getMeta('schema')).toBe(SCHEMA - 1);
      // the copy of the old data from the first launch is still the one that is kept
      expect((await s.listSnapshots()).map((x) => x.id)).toEqual([1000]);
      s.close();
    }
  });

  it("a backup of another game brings its drawings as loose pages: this game's hero stays", async () => {
    const mine = await fresh();
    const theirs = await fresh();
    expect(mine.gameId).not.toBe('');
    expect(mine.gameId).not.toBe(theirs.gameId);
    await withHero(mine);
    const other = newDrawing('hero', 'hero', 9);
    addMark(other, stroke(5), 99);
    addMark(other, stroke(9), 100);
    await theirs.putDrawing(other);
    const backup = await theirs.exportSave();
    expect(backup.game).toBe(theirs.gameId);
    const res = await mine.addDrawings(backup);
    expect(res.added).toBe(1);
    expect(res.replaced).toBe(0);
    const all = await mine.listDrawings();
    expect(all.find((x) => x.id === 'hero')?.marks.length).toBe(1);
    expect(all.filter((x) => x.kind === 'free').length).toBe(1);
    // the same file again changes nothing
    expect((await mine.addDrawings(backup)).added).toBe(0);
    // this game's own backup is merged by id, as before
    expect((await mine.addDrawings(await mine.exportSave())).skipped).toBe(all.length);
  });
});
