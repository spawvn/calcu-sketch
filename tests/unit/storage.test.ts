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
    expect(await other.restoreSnapshot(snapId, 2000)).toBe(true);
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
