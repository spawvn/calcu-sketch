/** What the screens share: the store, the drawings held in memory, and the settings. */
import { signal } from '@preact/signals';
import { type Drawing, type DrawingKind, newDrawing } from '../draw/model';
import { setCalm } from '../engine/calm';
import { type Lang, lang } from '../i18n';
import { setSound } from '../platform/audio';
import { Store } from '../platform/storage';

export interface Settings {
  /** Null until it has been chosen at first launch. */
  lang: Lang | null;
  sound: boolean;
  /** The device voice reads the captions out. */
  voice: boolean;
  /** A voice picked on the grown-ups page; null lets the game choose one for the language. */
  voiceName: string | null;
  /** The tune. A new game starts with it on; the note on the cover switches it. */
  music: boolean;
  leftHanded: boolean;
  /** True once a pen has shown real pressure on this device. */
  penHasPressure: boolean;
  /** How far the first ten minutes have come: a step of INTRO in src/app/flow.ts. */
  intro: number;
  /** Stip suggests stopping after this many pages in a day. 0: never. */
  yawnAfter: number;
  /** Pages finished on the day with this number. */
  today: { day: number; pages: number };
  /** How many tricks the player's creatures know. Bosses and daily pages teach one more. */
  tricks: number;
  /** The day (its number) whose daily page was finished last. */
  dailyDay: number;
  /** The most floors of the Ink Tower climbed in one go. */
  towerBest: number;
  /** How many sheets of Stip's homework were put right. */
  homeworkDone: number;
  /** False from the last answer of the last boss until the ending has been shown to its end. */
  endingSeen: boolean;
  /** Less motion: no page turns, no shimmer in living drawings, less confetti. */
  calm: boolean;
  /** The school's written layout stands beside the monster from the first cut. Off: only once the method is on paper. */
  notation: boolean;
  /** How fast the voice reads, as a factor: 0.85 slow, 1, 1.15 quick. */
  voiceRate: number;
  /** Time spent in the drawing studio: day number and milliseconds, for the last fourteen days drawn on. */
  drawTime: [number, number][];
}

const DEFAULTS: Settings = {
  lang: null,
  sound: true,
  voice: true,
  voiceName: null,
  music: true,
  leftHanded: false,
  penHasPressure: false,
  intro: 0,
  yawnAfter: 3,
  today: { day: 0, pages: 0 },
  tricks: 1,
  dailyDay: 0,
  towerBest: 0,
  homeworkDone: 0,
  endingSeen: true,
  calm: false,
  notation: true,
  voiceRate: 1,
  drawTime: [],
};

export const settings = signal<Settings>(DEFAULTS);
/** Goes up whenever any drawing changes, so lists and thumbnails know to look again. */
export const drawingsRev = signal(0);
/** Whether the browser has promised to keep the data. Null: it could not say. */
export const persisted = signal<boolean | null>(null);
/** True when this device holds data from a newer version of the game: nothing is written then. */
export const dataTooNew = signal(false);
/** True while something the player made is not on disk: a write failed and is owed. A ribbon says so. */
export const writeFailed = signal(false);
/**
 * Why the game cannot start, if it cannot. The data is there, or may be, and playing would mean starting an
 * empty game over it: a screen explains instead (src/ui/Trouble.tsx).
 */
export type Trouble = 'cannot-open' | 'too-new' | 'unreadable';
export const trouble = signal<Trouble | null>(null);
/** True in a Safari tab on an iPad after "just look around": what is drawn here may not be kept. */
export const lookingAround = signal(false);
/** True when the last backup is more than fourteen days old: the gear on the cover carries a dot. */
export const backupDue = signal(false);

const drawings = new Map<string, Drawing>();
let store: Store | null = null;

export const getStore = (): Store | null => store;

/** Set by "play without saving" on the trouble screen. It lasts until the app is closed. */
const NO_STORE_KEY = 'cs-no-store';

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** What is kept as settings, checked: a value that is not what the game writes falls back to its default. */
export function readSettings(saved: unknown): Settings {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  const bool = (
    k: 'sound' | 'voice' | 'music' | 'leftHanded' | 'penHasPressure' | 'calm' | 'notation',
  ): boolean => (typeof s[k] === 'boolean' ? (s[k] as boolean) : DEFAULTS[k]);
  const count = (v: unknown, d: number): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d;
  const today = (s.today && typeof s.today === 'object' ? s.today : {}) as Record<string, unknown>;
  return {
    lang: s.lang === 'nl' || s.lang === 'en' ? s.lang : null,
    sound: bool('sound'),
    voice: bool('voice'),
    voiceName: typeof s.voiceName === 'string' ? s.voiceName : null,
    music: bool('music'),
    leftHanded: bool('leftHanded'),
    penHasPressure: bool('penHasPressure'),
    intro: count(s.intro, DEFAULTS.intro),
    yawnAfter: count(s.yawnAfter, DEFAULTS.yawnAfter),
    today: { day: count(today.day, 0), pages: count(today.pages, 0) },
    tricks: Math.max(1, count(s.tricks, DEFAULTS.tricks)),
    dailyDay: count(s.dailyDay, 0),
    towerBest: count(s.towerBest, 0),
    homeworkDone: count(s.homeworkDone, 0),
    endingSeen: s.endingSeen !== false,
    calm: bool('calm'),
    notation: bool('notation'),
    voiceRate: typeof s.voiceRate === 'number' && s.voiceRate >= 0.6 && s.voiceRate <= 1.5 ? s.voiceRate : 1,
    drawTime: (Array.isArray(s.drawTime) ? s.drawTime : [])
      .filter(
        (e): e is [number, number] =>
          Array.isArray(e) &&
          e.length === 2 &&
          e.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0),
      )
      .slice(-14),
  };
}

/**
 * Opens the store. A browser without storage (a private window, a locked-down browser) gives null and the
 * game runs for this visit only. A store that is there but will not open is tried again, and then reported:
 * the game never starts empty over data it could not reach.
 */
async function openStore(appVersion: string): Promise<Store | null | 'cannot-open'> {
  if (typeof indexedDB === 'undefined') return null;
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await Store.open('calcu-sketch', appVersion);
    } catch (e) {
      last = e;
      await pause(250 * (attempt + 1));
    }
  }
  return last instanceof Error && last.name === 'SecurityError' ? null : 'cannot-open';
}

export async function boot(appVersion: string): Promise<void> {
  let without = false;
  try {
    without = sessionStorage.getItem(NO_STORE_KEY) === '1';
  } catch {
    // no session storage either
  }
  const opened = without ? null : await openStore(appVersion);
  if (opened === 'cannot-open') trouble.value = 'cannot-open';
  else if (opened) {
    try {
      for (const d of await opened.listDrawings()) drawings.set(d.id, d);
      settings.value = readSettings(await opened.get('settings'));
      store = opened;
      store.onWrite = (ok) => {
        writeFailed.value = !ok;
      };
      dataTooNew.value = store.tooNew;
      if (store.tooNew) trouble.value = 'too-new';
      else if (store.unreadable) trouble.value = 'unreadable';
      setSound(settings.value.sound);
      setCalm(settings.value.calm);
      void checkBackupDue();
    } catch {
      drawings.clear();
      opened.close();
      trouble.value = 'cannot-open';
    }
  }
  if (without) lookingAround.value = true;
  lang.value = settings.value.lang ?? 'nl';
  drawingsRev.value++;
  const flush = () => void store?.flush();
  document.addEventListener('visibilitychange', () => {
    // going away: wait for what is on its way. Coming back: send again what did not land.
    flush();
  });
  window.addEventListener('pagehide', flush);
  void Store.askToPersist().then((v) => {
    persisted.value = v;
  });
}

export function updateSettings(patch: Partial<Settings>): void {
  settings.value = { ...settings.value, ...patch };
  if (patch.lang) lang.value = patch.lang;
  if (patch.sound !== undefined) setSound(patch.sound);
  if (patch.calm !== undefined) setCalm(patch.calm);
  void store?.set('settings', settings.value);
}

/** Counts time spent drawing on a day, for "this week" on the grown-ups page. */
export function addDrawTime(day: number, ms: number): void {
  if (!(ms > 0)) return;
  const kept = settings.peek().drawTime.filter(([d]) => d !== day && d > day - 14);
  const before = settings.peek().drawTime.find(([d]) => d === day)?.[1] ?? 0;
  updateSettings({ drawTime: [...kept, [day, before + ms] as [number, number]].sort((a, b) => a[0] - b[0]) });
}

/** A backup is due when the last one, or the first day of play without one, is this long ago. */
export const BACKUP_EVERY_MS = 14 * 86_400_000;

/** Looks at when the last backup was made, and says on the cover's gear when one is due. */
export async function checkBackupDue(now = Date.now()): Promise<void> {
  const s = store;
  if (!s) return;
  try {
    const last = await s.getMeta<number>('lastBackup');
    let since = typeof last === 'number' ? last : await s.getMeta<number>('firstRun');
    if (typeof since !== 'number') {
      since = now;
      if (!s.readOnly) await s.setMeta('firstRun', now);
    }
    backupDue.value = now - since > BACKUP_EVERY_MS;
  } catch {
    // nothing to say about backups when the store cannot be asked
  }
}

export const getDrawing = (id: string): Drawing | undefined => drawings.get(id);
export const allDrawings = (): Drawing[] => [...drawings.values()];

/** The drawing for a prompt, made empty if it does not exist yet. Not saved until something is drawn. */
export function ensureDrawing(id: string, kind: DrawingKind): Drawing {
  let d = drawings.get(id);
  if (!d) {
    d = newDrawing(id, kind, Date.now());
    drawings.set(id, d);
  }
  return d;
}

/** Writes a drawing at once. Called when the pen lifts. */
export function saveDrawing(d: Drawing): void {
  drawings.set(d.id, d);
  void store?.putDrawing(d);
  drawingsRev.value++;
}

export function removeDrawing(id: string): void {
  drawings.delete(id);
  void store?.deleteDrawing(id);
  drawingsRev.value++;
}

/** The player's own pages, newest first. */
export const freePages = (): Drawing[] =>
  allDrawings()
    .filter((d) => d.kind === 'free')
    .sort((a, b) => b.created - a.created);

export function newFreePage(): Drawing {
  const id = `free-${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
  const d = newDrawing(id, 'free', Date.now());
  drawings.set(id, d);
  return d;
}

/** The monsters of the Monster Workshop, newest first. A tamed one is alive and lives with the creatures. */
export const monsters = (): Drawing[] =>
  allDrawings()
    .filter((d) => d.kind === 'monster')
    .sort((a, b) => b.created - a.created);

/** A new, empty monster. Not saved until something is drawn. */
export function newMonster(): Drawing {
  const id = `monster-${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
  const d = newDrawing(id, 'monster', Date.now());
  drawings.set(id, d);
  return d;
}

/** After an import: read everything again from the store. */
export async function reloadDrawings(): Promise<void> {
  if (!store) return;
  drawings.clear();
  for (const d of await store.listDrawings()) drawings.set(d.id, d);
  settings.value = readSettings(await store.get('settings'));
  lang.value = settings.value.lang ?? 'nl';
  setSound(settings.value.sound);
  setCalm(settings.value.calm);
  drawingsRev.value++;
}

/** From the trouble screen: start anyway, keeping nothing, until the app is closed and opened again. */
export function playWithoutSaving(): void {
  try {
    sessionStorage.setItem(NO_STORE_KEY, '1');
  } catch {
    // without session storage the next start simply tries the store again
  }
  location.reload();
}
