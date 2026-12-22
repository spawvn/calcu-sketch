/**
 * Everything the game keeps lives here, in IndexedDB: drawings, settings and progress, the answer log,
 * and snapshots taken before anything risky (a migration, an import that replaces everything).
 * The rules are in docs/PLAN.md §6.4. The short version: a finished stroke is written at once, data only
 * moves forwards, and nothing is replaced without a copy of what was there.
 */
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { type AddResult, addDrawings, makeSave, type SaveFile, SCHEMA, upgradeSave } from '../core/savefile';
import type { Drawing } from '../draw/model';

export interface Snapshot {
  id: number;
  /** When it was taken, epoch milliseconds. */
  at: number;
  reason: 'migration' | 'import' | 'start-over';
  save: SaveFile;
}

interface Schema extends DBSchema {
  meta: { key: string; value: unknown };
  drawings: { key: string; value: Drawing };
  kv: { key: string; value: unknown };
  log: { key: number; value: unknown };
  snapshots: { key: number; value: Snapshot };
}

/** How many snapshots are kept for each reason. */
const KEEP = 2;

type WriteStore = 'meta' | 'drawings' | 'kv' | 'log';

/** The little of a transaction that `write` uses. */
interface WriteTx {
  objectStore(name: WriteStore): {
    put(value: unknown, key?: string): Promise<unknown>;
    add(value: unknown): Promise<unknown>;
    delete(key: string): Promise<unknown>;
  };
  commit?: () => void;
  done: Promise<void>;
}

/** A request's own failure is reported through its transaction; this keeps it from being reported twice. */
const quiet = (p: Promise<unknown>): void => {
  p.catch(() => {});
};

export class Store {
  /** True when the data on this device was written by a newer version of the game. Nothing is touched then. */
  tooNew = false;
  private pending = new Set<Promise<unknown>>();

  private constructor(
    private db: IDBPDatabase<Schema>,
    private appVersion: string,
  ) {}

  static async open(name = 'calcu-sketch', appVersion = 'dev', now = () => Date.now()): Promise<Store> {
    const db = await openDB<Schema>(name, 1, {
      upgrade(d) {
        d.createObjectStore('meta');
        d.createObjectStore('drawings', { keyPath: 'id' });
        d.createObjectStore('kv');
        d.createObjectStore('log', { autoIncrement: true });
        d.createObjectStore('snapshots', { keyPath: 'id' });
      },
    });
    const store = new Store(db, appVersion);
    const schema = await db.get('meta', 'schema');
    if (schema === undefined) {
      await db.put('meta', SCHEMA, 'schema');
      await db.put('meta', now(), 'created');
    } else if (typeof schema === 'number' && schema > SCHEMA) {
      store.tooNew = true;
    } else if (typeof schema === 'number' && schema < SCHEMA) {
      await store.migrate(schema, now());
    }
    return store;
  }

  /** Called when a write did not land (the disk is full, the browser took the database away). */
  onError: ((e: unknown) => void) | null = null;

  /** Remembers a write until it has landed, so `flush` can wait for it. */
  private track<T>(p: Promise<T>): Promise<T> {
    this.pending.add(p);
    p.then(
      () => this.pending.delete(p),
      (e) => {
        this.pending.delete(p);
        this.onError?.(e);
      },
    );
    return p;
  }

  /**
   * One write, sent off whole. The requests are made and the transaction is told "that is all" in the same
   * breath: a transaction left to end by itself is lost if the page goes away first, and a pen that has just
   * lifted is exactly when that happens. `strict` asks the browser to have it on disk before it says "done".
   */
  private write(store: WriteStore, body: (tx: WriteTx) => void): Promise<void> {
    const tx = this.db.transaction([store], 'readwrite', { durability: 'strict' }) as unknown as WriteTx;
    body(tx);
    try {
      tx.commit?.();
    } catch {
      // an older browser without commit(): the transaction ends by itself a moment later
    }
    return this.track(tx.done);
  }

  /** Resolves when every write so far is on disk. Called when the app is hidden or closed. */
  async flush(): Promise<void> {
    await Promise.allSettled([...this.pending]);
  }

  close(): void {
    this.db.close();
  }

  // ---------- drawings ----------

  putDrawing(d: Drawing): Promise<unknown> {
    if (this.tooNew) return Promise.resolve();
    // a copy, so later strokes cannot change what is being written
    const copy = JSON.parse(JSON.stringify(d)) as Drawing;
    return this.write('drawings', (tx) => quiet(tx.objectStore('drawings').put(copy)));
  }

  getDrawing(id: string): Promise<Drawing | undefined> {
    return this.db.get('drawings', id);
  }

  listDrawings(): Promise<Drawing[]> {
    return this.db.getAll('drawings');
  }

  deleteDrawing(id: string): Promise<void> {
    if (this.tooNew) return Promise.resolve();
    return this.write('drawings', (tx) => quiet(tx.objectStore('drawings').delete(id)));
  }

  // ---------- settings, progress ----------

  get<T>(key: string): Promise<T | undefined> {
    return this.db.get('kv', key) as Promise<T | undefined>;
  }

  set(key: string, value: unknown): Promise<unknown> {
    if (this.tooNew) return Promise.resolve();
    const copy: unknown = JSON.parse(JSON.stringify(value));
    return this.write('kv', (tx) => quiet(tx.objectStore('kv').put(copy, key)));
  }

  getMeta<T>(key: string): Promise<T | undefined> {
    return this.db.get('meta', key) as Promise<T | undefined>;
  }

  setMeta(key: string, value: unknown): Promise<unknown> {
    return this.write('meta', (tx) => quiet(tx.objectStore('meta').put(value, key)));
  }

  // ---------- the answer log ----------

  appendLog(entries: readonly unknown[]): Promise<unknown> {
    if (this.tooNew || entries.length === 0) return Promise.resolve();
    return this.write('log', (tx) => {
      for (const e of entries) quiet(tx.objectStore('log').add(e));
    });
  }

  readLog(): Promise<unknown[]> {
    return this.db.getAll('log');
  }

  // ---------- everything at once ----------

  async exportSave(now = new Date()): Promise<SaveFile> {
    await this.flush();
    const tx = this.db.transaction(['drawings', 'kv', 'log'], 'readonly');
    const drawings = await tx.objectStore('drawings').getAll();
    const kvStore = tx.objectStore('kv');
    const keys = await kvStore.getAllKeys();
    const values = await kvStore.getAll();
    const kv: Record<string, unknown> = {};
    keys.forEach((k, i) => {
      kv[String(k)] = values[i];
    });
    const log = await tx.objectStore('log').getAll();
    await tx.done;
    return makeSave(drawings, kv, log, this.appVersion, now);
  }

  private async writeAll(save: SaveFile): Promise<void> {
    const tx = this.db.transaction(['drawings', 'kv', 'log', 'meta'], 'readwrite');
    await tx.objectStore('drawings').clear();
    await tx.objectStore('kv').clear();
    await tx.objectStore('log').clear();
    for (const d of save.drawings) void tx.objectStore('drawings').put(d);
    for (const [k, v] of Object.entries(save.kv)) void tx.objectStore('kv').put(v, k);
    for (const e of save.log) void tx.objectStore('log').add(e);
    void tx.objectStore('meta').put(SCHEMA, 'schema');
    await tx.done;
  }

  async snapshot(reason: Snapshot['reason'], at = Date.now(), save?: SaveFile): Promise<number> {
    const snap: Snapshot = { id: at, at, reason, save: save ?? (await this.exportSave(new Date(at))) };
    while (await this.db.get('snapshots', snap.id)) snap.id++;
    await this.db.put('snapshots', snap);
    const same = (await this.db.getAll('snapshots'))
      .filter((s) => s.reason === reason)
      .sort((a, b) => b.id - a.id);
    for (const old of same.slice(KEEP)) await this.db.delete('snapshots', old.id);
    return snap.id;
  }

  async listSnapshots(): Promise<Omit<Snapshot, 'save'>[]> {
    return (await this.db.getAll('snapshots'))
      .map(({ id, at, reason }) => ({ id, at, reason }))
      .sort((a, b) => b.id - a.id);
  }

  /** Puts a snapshot back. What is there now is snapshotted first, so this can itself be undone. */
  async restoreSnapshot(id: number, at = Date.now()): Promise<boolean> {
    const snap = await this.db.get('snapshots', id);
    if (!snap) return false;
    const up = upgradeSave(snap.save);
    if (!up.ok) return false;
    await this.snapshot('import', at);
    await this.writeAll(up.save);
    return true;
  }

  /** "Replace everything" from a backup: a full snapshot first, then the swap. */
  async replaceAll(save: SaveFile, at = Date.now(), reason: Snapshot['reason'] = 'import'): Promise<number> {
    if (this.tooNew) return -1;
    const id = await this.snapshot(reason, at);
    await this.writeAll(save);
    return id;
  }

  /** "Add the drawings" from a backup. Progress is left alone and nothing is thrown away. */
  async addDrawings(save: SaveFile): Promise<AddResult> {
    const result = addDrawings(await this.listDrawings(), save.drawings);
    if (this.tooNew) return result;
    const tx = this.db.transaction('drawings', 'readwrite');
    for (const d of result.drawings) void tx.store.put(d);
    await tx.done;
    return result;
  }

  private async migrate(from: number, at: number): Promise<void> {
    const old = await this.exportSave(new Date(at));
    old.schema = from;
    await this.snapshot('migration', at, old);
    const up = upgradeSave(old);
    // if the old data cannot be read, it stays as it is, with its snapshot, and the game starts without changing it
    if (up.ok) await this.writeAll(up.save);
  }

  // ---------- the browser's own promises ----------

  /** Asks the browser never to clear this data by itself. Returns what it answered. */
  static async askToPersist(): Promise<boolean | null> {
    try {
      if (!navigator.storage?.persist) return null;
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch {
      return null;
    }
  }

  static async usage(): Promise<{ used: number; quota: number } | null> {
    try {
      const e = await navigator.storage?.estimate?.();
      return e ? { used: e.usage ?? 0, quota: e.quota ?? 0 } : null;
    } catch {
      return null;
    }
  }
}
