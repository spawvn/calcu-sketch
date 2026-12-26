/**
 * Everything the game keeps lives here, in IndexedDB: drawings, settings and progress, the answer log,
 * and snapshots taken before anything risky (a migration, an import that replaces everything).
 * The rules are in docs/PLAN.md §6.4. The short version: a finished stroke is written at once, data only
 * moves forwards, nothing is replaced without a copy of what was there, and a write that did not land is
 * owed: it is kept in memory and sent again with the next one.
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

/** What is known about a snapshot without reading it. */
export interface SnapshotNote {
  id: number;
  at: number;
  reason: Snapshot['reason'];
  /** The schema of the data inside. */
  schema: number;
}

interface Schema extends DBSchema {
  meta: { key: string; value: unknown };
  drawings: { key: string; value: Drawing };
  kv: { key: string; value: unknown };
  log: { key: number; value: unknown };
  snapshots: { key: number; value: Snapshot };
}

type Db = IDBPDatabase<Schema>;

/** How many snapshots are kept for each reason. */
const KEEP = 2;

type WriteStore = 'meta' | 'drawings' | 'kv' | 'log';

/** One thing to write. A list of these goes to disk as one transaction: all of it lands, or none. */
type Op =
  | { store: 'drawings'; put: Drawing }
  | { store: 'drawings'; remove: string }
  | { store: 'kv' | 'meta'; key: string; put: unknown }
  | { store: 'log'; add: unknown };

/** The little of a transaction that `send` uses. */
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

const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** What a later write of the same thing replaces: a drawing by its id, a value by its key. Log lines never. */
const slot = (op: Op): string | null => {
  if (op.store === 'log') return null;
  if (op.store === 'drawings') return `drawings:${'put' in op ? op.put.id : op.remove}`;
  return `${op.store}:${op.key}`;
};

const newGameId = (): string => {
  const bytes = new Uint8Array(9);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('');
};

export class Store {
  /** True when the data on this device was written by a newer version of the game. Nothing is touched then. */
  tooNew = false;
  /** True when old data could not be brought forward. It stays as it is, and can still be backed up. */
  unreadable = false;
  /** A name for this game's data, so a backup of another game is not taken for an older copy of this one. */
  gameId = '';
  private pending = new Set<Promise<unknown>>();
  /** Writes that did not land. They go out again, first, with the next write. */
  private owed: Op[] = [];
  /**
   * The order in which writes were asked for. Two writes can be on their way at once and fail or land in
   * either order, so "which is newer" is never read from where a write stands in a list.
   */
  private asked = new WeakMap<Op, number>();
  private count = 0;
  /** Per drawing or value, the number of the write that was asked for last. */
  private latest = new Map<string, number>();
  /** For every drawing and every value: the newest write of it that is on disk. */
  private landed = new Map<string, number>();
  /** True when the browser has taken the connection away: the next use opens a new one. */
  private lost = false;
  private reopening: Promise<void> | null = null;

  private constructor(
    private db: Db,
    private name: string,
    private appVersion: string,
  ) {}

  private static connect(name: string, onLost: () => void): Promise<Db> {
    return openDB<Schema>(name, 1, {
      upgrade(d) {
        d.createObjectStore('meta');
        d.createObjectStore('drawings', { keyPath: 'id' });
        d.createObjectStore('kv');
        d.createObjectStore('log', { autoIncrement: true });
        d.createObjectStore('snapshots', { keyPath: 'id' });
      },
      terminated: onLost,
    });
  }

  static async open(name = 'calcu-sketch', appVersion = 'dev', now = () => Date.now()): Promise<Store> {
    let store: Store | null = null;
    const db = await Store.connect(name, () => {
      if (store) store.lost = true;
    });
    store = new Store(db, name, appVersion);
    const schema = await db.get('meta', 'schema');
    if (schema === undefined) {
      const tx = db.transaction('meta', 'readwrite');
      void tx.store.put(SCHEMA, 'schema');
      void tx.store.put(now(), 'created');
      await tx.done;
    } else if (typeof schema === 'number' && schema > SCHEMA) {
      store.tooNew = true;
    } else if (typeof schema === 'number' && schema < SCHEMA) {
      await store.migrate(schema, now());
    }
    const id = await db.get('meta', 'game');
    if (typeof id === 'string' && id) store.gameId = id;
    else if (!store.readOnly) {
      store.gameId = newGameId();
      await db.put('meta', store.gameId, 'game');
    }
    return store;
  }

  /** True when nothing may be written: the data is newer than this version, or could not be read. */
  get readOnly(): boolean {
    return this.tooNew || this.unreadable;
  }

  /** True while something that should be on disk is only in memory. */
  get owing(): boolean {
    return this.owed.length > 0;
  }

  /**
   * Called after every write: `ok` is true when it landed and nothing is owed any more, false when it did
   * not land (the disk is full, the browser took the database away).
   */
  onWrite: ((ok: boolean, e?: unknown) => void) | null = null;

  // ---------- the connection ----------

  /** Opens a new connection after the browser closed the old one. */
  private reopen(): Promise<void> {
    this.reopening ??= (async () => {
      try {
        this.db.close();
      } catch {
        // already gone
      }
      try {
        this.db = await Store.connect(this.name, () => {
          this.lost = true;
        });
        this.lost = false;
      } finally {
        this.reopening = null;
      }
    })();
    return this.reopening;
  }

  /** A read, tried once more on a new connection when the old one turns out to be closed. */
  private async read<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    if (this.lost) await this.reopen();
    try {
      return await fn(this.db);
    } catch (e) {
      if (!(e instanceof Error) || e.name !== 'InvalidStateError') throw e;
      await this.reopen();
      return fn(this.db);
    }
  }

  // ---------- writing ----------

  /** Remembers a write until it has landed, so `flush` can wait for it. */
  private track<T>(p: Promise<T>): Promise<T> {
    this.pending.add(p);
    const done = () => this.pending.delete(p);
    p.then(done, done);
    return p;
  }

  /**
   * Makes the requests and tells the transaction "that is all" in the same breath: a transaction left to end
   * by itself is lost if the page goes away first, and a pen that has just lifted is exactly when that
   * happens. `strict` asks the browser to have it on disk before it says "done". Throws at once when the
   * connection is closed.
   */
  private send(ops: readonly Op[]): Promise<void> {
    const stores = [...new Set(ops.map((op) => op.store))];
    const tx = this.db.transaction(stores, 'readwrite', { durability: 'strict' }) as unknown as WriteTx;
    for (const op of ops) {
      const os = tx.objectStore(op.store);
      if (op.store === 'log') quiet(os.add(op.add));
      else if (op.store === 'drawings') quiet('put' in op ? os.put(op.put) : os.delete(op.remove));
      else quiet(os.put(op.put, op.key));
    }
    try {
      tx.commit?.();
    } catch {
      // an older browser without commit(): the transaction ends by itself a moment later
    }
    return tx.done;
  }

  /**
   * Of several writes of the same drawing or value, keeps the one asked for last, and none at all when a
   * newer one is on disk already. Log lines are all kept. What is left stands in the order it was asked for.
   */
  private newest(ops: readonly Op[]): Op[] {
    const when = (op: Op): number => this.asked.get(op) ?? 0;
    const top = new Map<string, number>();
    for (const op of ops) {
      const s = slot(op);
      if (s) top.set(s, Math.max(top.get(s) ?? 0, when(op)));
    }
    return ops
      .filter((op, i) => {
        const s = slot(op);
        if (s === null) return ops.indexOf(op) === i;
        return when(op) === top.get(s) && when(op) > (this.landed.get(s) ?? 0) && ops.indexOf(op) === i;
      })
      .sort((a, b) => when(a) - when(b));
  }

  /** These writes are on disk. */
  private haveLanded(ops: readonly Op[]): void {
    for (const op of ops) {
      const s = slot(op);
      if (s) this.landed.set(s, Math.max(this.landed.get(s) ?? 0, this.asked.get(op) ?? 0));
    }
  }

  /**
   * One write, sent off whole, together with anything still owed from a write that failed. Never rejects:
   * what does not land is owed, and `onWrite` hears about it.
   */
  private write(ops: Op[]): Promise<void> {
    if (this.readOnly) return Promise.resolve();
    for (const op of ops)
      if (!this.asked.has(op)) {
        this.asked.set(op, ++this.count);
        const s = slot(op);
        if (s) this.latest.set(s, this.count);
      }
    const before = this.owed;
    this.owed = [];
    const all = this.newest([...before, ...ops]);
    if (all.length === 0) return Promise.resolve();
    const fresh = all.filter((op) => ops.includes(op));
    const stale = all.filter((op) => !ops.includes(op));
    // Whatever failed meanwhile joins the debt. Which copy of a thing is the newer one is decided by when it
    // was asked for, and a copy older than what is on disk by now is dropped.
    const owe = (list: readonly Op[], e: unknown) => {
      this.owed = this.newest([...list, ...this.owed]);
      this.onWrite?.(false, e);
    };
    const attempt = (list: readonly Op[]): Promise<void> => {
      try {
        if (this.lost) throw new DOMException('the connection is gone', 'InvalidStateError');
        return this.send(list);
      } catch {
        // the browser closed the connection (an installed web app that sat in the background): open another
        return this.reopen().then(() => this.send(list));
      }
    };
    const done = attempt(all).then(
      () => {
        this.haveLanded(all);
        // a debt made meanwhile may hold an older copy of what has just landed
        this.owed = this.newest(this.owed);
        this.onWrite?.(this.owed.length === 0);
      },
      (e: unknown) => {
        if (stale.length === 0 || fresh.length === 0) return owe(all, e);
        // Perhaps it is the old debt that cannot be written: new work does not wait behind it. What was asked
        // for again meanwhile is left to that newer write: sent now, the older copy would land on top of it.
        const again = fresh.filter((op) => {
          const s = slot(op);
          return s === null || this.asked.get(op) === this.latest.get(s);
        });
        if (again.length === 0) return owe(all, e);
        return attempt(again).then(
          () => {
            this.haveLanded(again);
            owe(stale, e);
          },
          (still: unknown) => owe(all, still),
        );
      },
    );
    return this.track(done);
  }

  /** Resolves when every write so far is on disk, or has been tried again. Called when the app is hidden. */
  async flush(): Promise<void> {
    await Promise.allSettled([...this.pending]);
    if (this.owed.length) await this.write([]);
  }

  close(): void {
    this.db.close();
  }

  // ---------- drawings ----------

  putDrawing(d: Drawing): Promise<void> {
    // a copy, so later strokes cannot change what is being written
    return this.write([{ store: 'drawings', put: copyOf(d) }]);
  }

  getDrawing(id: string): Promise<Drawing | undefined> {
    return this.read((db) => db.get('drawings', id));
  }

  listDrawings(): Promise<Drawing[]> {
    return this.read((db) => db.getAll('drawings'));
  }

  deleteDrawing(id: string): Promise<void> {
    return this.write([{ store: 'drawings', remove: id }]);
  }

  // ---------- settings, progress ----------

  get<T>(key: string): Promise<T | undefined> {
    return this.read((db) => db.get('kv', key)) as Promise<T | undefined>;
  }

  set(key: string, value: unknown): Promise<void> {
    return this.write([{ store: 'kv', key, put: copyOf(value) }]);
  }

  /**
   * Several values and the answers that led to them, as one transaction: after an answer the learner, the
   * page and the log can never disagree about whether it was given.
   */
  commit(kv: Record<string, unknown>, log: readonly unknown[] = []): Promise<void> {
    const ops: Op[] = Object.entries(kv).map(([key, v]) => ({ store: 'kv', key, put: copyOf(v ?? null) }));
    for (const e of log) ops.push({ store: 'log', add: copyOf(e) });
    return this.write(ops);
  }

  getMeta<T>(key: string): Promise<T | undefined> {
    return this.read((db) => db.get('meta', key)) as Promise<T | undefined>;
  }

  setMeta(key: string, value: unknown): Promise<void> {
    return this.write([{ store: 'meta', key, put: value }]);
  }

  // ---------- the answer log ----------

  appendLog(entries: readonly unknown[]): Promise<void> {
    return this.write(entries.map((e) => ({ store: 'log', add: copyOf(e) })));
  }

  readLog(): Promise<unknown[]> {
    return this.read((db) => db.getAll('log'));
  }

  // ---------- everything at once ----------

  /**
   * Everything, as one object. It carries the schema the data on disk has (which is this version's, unless
   * the data is newer or could not be brought forward), and whatever is still owed to the disk is in it.
   */
  async exportSave(now = new Date()): Promise<SaveFile> {
    await this.flush();
    const save = await this.read(async (db) => {
      const tx = db.transaction(['drawings', 'kv', 'log', 'meta'], 'readonly');
      const drawings = await tx.objectStore('drawings').getAll();
      const kvStore = tx.objectStore('kv');
      const keys = await kvStore.getAllKeys();
      const values = await kvStore.getAll();
      const kv: Record<string, unknown> = {};
      keys.forEach((k, i) => {
        kv[String(k)] = values[i];
      });
      const log = await tx.objectStore('log').getAll();
      const schema = await tx.objectStore('meta').get('schema');
      await tx.done;
      const out = makeSave(drawings, kv, log, this.appVersion, now, this.gameId);
      if (typeof schema === 'number') out.schema = schema;
      return out;
    });
    // the disk is full, or gone: the backup still holds what the player has made
    for (const op of this.owed) {
      if (op.store === 'log') save.log.push(op.add);
      else if (op.store === 'kv') save.kv[op.key] = op.put;
      else if (op.store === 'drawings') {
        const id = 'put' in op ? op.put.id : op.remove;
        save.drawings = save.drawings.filter((d) => d.id !== id);
        if ('put' in op) save.drawings.push(op.put);
      }
    }
    return save;
  }

  /** Replaces everything with `save`, and sets `meta` values, in one transaction. */
  private async writeAll(save: SaveFile, meta: Record<string, unknown> = {}): Promise<void> {
    // what was owed belonged to the data that is being replaced
    this.owed = [];
    await this.read(async (db) => {
      const tx = db.transaction(['drawings', 'kv', 'log', 'meta'], 'readwrite');
      await tx.objectStore('drawings').clear();
      await tx.objectStore('kv').clear();
      await tx.objectStore('log').clear();
      for (const d of save.drawings) void tx.objectStore('drawings').put(d);
      for (const [k, v] of Object.entries(save.kv)) void tx.objectStore('kv').put(v, k);
      for (const e of save.log) void tx.objectStore('log').add(e);
      void tx.objectStore('meta').put(SCHEMA, 'schema');
      for (const [k, v] of Object.entries(meta)) void tx.objectStore('meta').put(v, k);
      await tx.done;
    });
  }

  /** The list of snapshots, kept beside them so that listing never reads the snapshots themselves. */
  private async notes(db: Db): Promise<SnapshotNote[]> {
    const kept = await db.get('meta', 'snapshots');
    if (Array.isArray(kept)) return kept as SnapshotNote[];
    return (await db.getAll('snapshots')).map(({ id, at, reason, save }) => ({
      id,
      at,
      reason,
      schema: save.schema,
    }));
  }

  /**
   * Keeps a copy of everything. Its id is always higher than every id before it, whatever the clock says,
   * so the copy just taken is never the one that makes room.
   */
  async snapshot(reason: Snapshot['reason'], at = Date.now(), save?: SaveFile): Promise<number> {
    const data = save ?? (await this.exportSave(new Date(at)));
    return this.read(async (db) => {
      const notes = await this.notes(db);
      const id = Math.max(at, ...notes.map((n) => n.id + 1));
      const all = [...notes, { id, at, reason, schema: data.schema }].sort((a, b) => b.id - a.id);
      const drop = all.filter((n) => n.reason === reason).slice(KEEP);
      const keep = all.filter((n) => !drop.includes(n));
      const tx = db.transaction(['snapshots', 'meta'], 'readwrite');
      void tx.objectStore('snapshots').put({ id, at, reason, save: data });
      for (const old of drop) void tx.objectStore('snapshots').delete(old.id);
      void tx.objectStore('meta').put(keep, 'snapshots');
      await tx.done;
      return id;
    });
  }

  /** Newest first. */
  listSnapshots(): Promise<SnapshotNote[]> {
    return this.read(async (db) => (await this.notes(db)).sort((a, b) => b.id - a.id));
  }

  /** A snapshot as a backup file: it is one already. */
  async snapshotSave(id: number): Promise<SaveFile | null> {
    return (await this.read((db) => db.get('snapshots', id)))?.save ?? null;
  }

  /**
   * Puts a snapshot back. What is there now is snapshotted first, and that snapshot's id is returned (and
   * kept as "the last import"), so putting back can itself be undone. Null when nothing was changed.
   *
   * A copy from before a start-over is put back for its progress: a start-over keeps every drawing, so the
   * drawings made or changed since then are added again on top of the copy's own.
   */
  async restoreSnapshot(id: number, at = Date.now()): Promise<number | null> {
    if (this.readOnly) return null;
    const snap = await this.read((db) => db.get('snapshots', id));
    if (!snap) return null;
    const up = upgradeSave(snap.save);
    if (!up.ok) return null;
    const now = snap.reason === 'start-over' ? await this.exportSave(new Date(at)) : null;
    const before = await this.snapshot('import', at, now ?? undefined);
    await this.writeAll(up.save, { lastImportSnapshot: before });
    if (now) await this.addDrawings({ ...now, game: up.save.game });
    return before;
  }

  /** "Replace everything" from a backup: a full snapshot first, then the swap. Returns the snapshot's id. */
  async replaceAll(save: SaveFile, at = Date.now(), reason: Snapshot['reason'] = 'import'): Promise<number> {
    if (this.readOnly) return -1;
    const id = await this.snapshot(reason, at);
    await this.writeAll(save, reason === 'import' ? { lastImportSnapshot: id } : {});
    return id;
  }

  /**
   * "Add the drawings" from a backup. Progress is left alone and nothing is thrown away. A backup of another
   * game brings its drawings as loose pages: its hero does not push this game's hero out of the story.
   */
  async addDrawings(save: SaveFile): Promise<AddResult> {
    const other = !!save.game && !!this.gameId && save.game !== this.gameId;
    await this.flush();
    const result = addDrawings(await this.listDrawings(), save.drawings, other ? save.game : undefined);
    if (this.readOnly) return result;
    await this.read(async (db) => {
      const tx = db.transaction('drawings', 'readwrite');
      for (const d of result.drawings) void tx.store.put(d);
      await tx.done;
    });
    return result;
  }

  private async migrate(from: number, at: number): Promise<void> {
    const old = await this.exportSave(new Date(at));
    old.schema = from;
    // one copy of the old data is enough: a launch that fails again does not push the first copy out
    const newest = (await this.listSnapshots()).find((n) => n.reason === 'migration');
    if (newest?.schema !== from) await this.snapshot('migration', at, old);
    const up = upgradeSave(old);
    if (up.ok) await this.writeAll(up.save);
    // old data that cannot be read stays exactly as it is, with its snapshot, and nothing is written over it
    else this.unreadable = true;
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
