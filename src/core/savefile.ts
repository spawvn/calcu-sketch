/**
 * The shape of everything the game keeps, as one plain object: what a backup file holds, what a snapshot holds,
 * and what migrations work on. Pure: no storage in here.
 *
 * The rule (docs/PLAN.md §6.4): data only ever moves forwards. Every change to a stored shape adds one
 * migration to the list below and one fixture file to tests/fixtures, and old fixtures must keep loading.
 */
import { type Drawing, sanitizeDrawing } from '../draw/model';

export const SAVE_FORMAT = 'calcu-sketch-save';

/** Goes up by one with every change to a stored shape. */
export const SCHEMA = 1;

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  schema: number;
  /** The app version that wrote the file. */
  app: string;
  /** When it was written, as an ISO date. */
  exported: string;
  drawings: Drawing[];
  /** Settings, story progress, the learner model, a page in progress: one value per key. */
  kv: Record<string, unknown>;
  /** Every answer ever given, oldest first. */
  log: unknown[];
}

type Loose = Record<string, unknown>;

/** MIGRATIONS[n] turns a save of schema n + 1 into schema n + 2. Never edit one that has shipped. */
const MIGRATIONS: ((save: Loose) => Loose)[] = [];

export type SaveProblem = 'not-a-save' | 'newer' | 'broken';

export type ReadResult = { ok: true; save: SaveFile } | { ok: false; problem: SaveProblem };

/** Brings any save, old or current, to the current schema and checks every drawing in it. */
export function upgradeSave(raw: unknown): ReadResult {
  if (!raw || typeof raw !== 'object') return { ok: false, problem: 'not-a-save' };
  let s = raw as Loose;
  if (s.format !== SAVE_FORMAT || typeof s.schema !== 'number' || !Number.isInteger(s.schema) || s.schema < 1)
    return { ok: false, problem: 'not-a-save' };
  if (s.schema > SCHEMA) return { ok: false, problem: 'newer' };
  try {
    for (let v = s.schema; v < SCHEMA; v++) {
      const step = MIGRATIONS[v - 1];
      if (!step) return { ok: false, problem: 'broken' };
      s = { ...step(s), schema: v + 1 };
    }
  } catch {
    return { ok: false, problem: 'broken' };
  }
  if (!Array.isArray(s.drawings)) return { ok: false, problem: 'broken' };
  const drawings: Drawing[] = [];
  const seen = new Set<string>();
  for (const d of s.drawings) {
    const clean = sanitizeDrawing(d);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      drawings.push(clean);
    }
  }
  const kv =
    s.kv && typeof s.kv === 'object' && !Array.isArray(s.kv) ? (s.kv as Record<string, unknown>) : {};
  return {
    ok: true,
    save: {
      format: SAVE_FORMAT,
      schema: SCHEMA,
      app: typeof s.app === 'string' ? s.app : '',
      exported: typeof s.exported === 'string' ? s.exported : '',
      drawings,
      kv,
      log: Array.isArray(s.log) ? s.log : [],
    },
  };
}

/** Reads the text of a backup file. */
export function readSave(text: string): ReadResult {
  try {
    return upgradeSave(JSON.parse(text));
  } catch {
    return { ok: false, problem: 'not-a-save' };
  }
}

export function makeSave(
  drawings: Drawing[],
  kv: Record<string, unknown>,
  log: unknown[],
  app: string,
  now: Date,
): SaveFile {
  return { format: SAVE_FORMAT, schema: SCHEMA, app, exported: now.toISOString(), drawings, kv, log };
}

export interface AddResult {
  drawings: Drawing[];
  /** Drawings that were not there before. */
  added: number;
  /** Drawings replaced by a newer copy from the file. The older copy is kept as a free page. */
  replaced: number;
  /** Drawings in the file that were older than, or the same as, what is already here. */
  skipped: number;
}

const sameMarks = (a: Drawing, b: Drawing): boolean =>
  a.rev === b.rev && a.updated === b.updated && a.marks.length === b.marks.length;

/**
 * "Add the drawings" from a backup: merged by id, the newer copy of the same drawing wins, and nothing is ever
 * thrown away: a copy that loses is kept as a free page. Adding the same file twice changes nothing.
 */
export function addDrawings(current: readonly Drawing[], incoming: readonly Drawing[]): AddResult {
  const byId = new Map(current.map((d) => [d.id, d]));
  let added = 0;
  let replaced = 0;
  let skipped = 0;
  const keepAsFree = (old: Drawing) => {
    const id = `free-${old.id.replace(/^free-/, '')}-${Math.max(0, Math.round(old.updated)).toString(36)}`;
    if (!byId.has(id)) byId.set(id, { ...old, id, kind: 'free' });
  };
  for (const d of incoming) {
    const mine = byId.get(d.id);
    if (!mine) {
      byId.set(d.id, d);
      added++;
    } else if (sameMarks(mine, d)) {
      skipped++;
    } else if (d.updated > mine.updated) {
      keepAsFree(mine);
      byId.set(d.id, d);
      replaced++;
    } else {
      keepAsFree(d);
      skipped++;
    }
  }
  return { drawings: [...byId.values()], added, replaced, skipped };
}

export interface SaveSummary {
  drawings: number;
  alive: number;
  answers: number;
  exported: string;
  app: string;
}

/** What the import screen shows before anything is touched. */
export const summarize = (s: SaveFile): SaveSummary => ({
  drawings: s.drawings.filter((d) => d.marks.length > 0).length,
  alive: s.drawings.filter((d) => d.alive).length,
  answers: s.log.length,
  exported: s.exported,
  app: s.app,
});
