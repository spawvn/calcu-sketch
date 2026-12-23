/** What the screens share: the store, the drawings held in memory, and the settings. */
import { signal } from '@preact/signals';
import { type Drawing, type DrawingKind, newDrawing } from '../draw/model';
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
}

const DEFAULTS: Settings = {
  lang: null,
  sound: true,
  voice: true,
  voiceName: null,
  music: false,
  leftHanded: false,
  penHasPressure: false,
  intro: 0,
  yawnAfter: 3,
  today: { day: 0, pages: 0 },
};

export const settings = signal<Settings>(DEFAULTS);
/** Goes up whenever any drawing changes, so lists and thumbnails know to look again. */
export const drawingsRev = signal(0);
/** Whether the browser has promised to keep the data. Null: it could not say. */
export const persisted = signal<boolean | null>(null);
/** True when this device holds data from a newer version of the game: nothing is written then. */
export const dataTooNew = signal(false);
/** True once a write to storage has failed. The parent page says so; nothing is hidden from a grown-up. */
export const writeFailed = signal(false);
/** True in a Safari tab on an iPad after "just look around": what is drawn here may not be kept. */
export const lookingAround = signal(false);

const drawings = new Map<string, Drawing>();
let store: Store | null = null;

export const getStore = (): Store | null => store;

export async function boot(appVersion: string): Promise<void> {
  try {
    store = await Store.open('calcu-sketch', appVersion);
    store.onError = () => {
      writeFailed.value = true;
    };
    dataTooNew.value = store.tooNew;
    for (const d of await store.listDrawings()) drawings.set(d.id, d);
    const saved = await store.get<Partial<Settings>>('settings');
    settings.value = { ...DEFAULTS, ...saved };
    setSound(settings.value.sound);
  } catch {
    // no storage at all (a private window, a locked-down browser): the game still runs, for this visit only
    store = null;
  }
  lang.value = settings.value.lang ?? 'nl';
  drawingsRev.value++;
  const flush = () => void store?.flush();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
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
  void store?.set('settings', settings.value);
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

/** After an import: read everything again from the store. */
export async function reloadDrawings(): Promise<void> {
  if (!store) return;
  drawings.clear();
  for (const d of await store.listDrawings()) drawings.set(d.id, d);
  const saved = await store.get<Partial<Settings>>('settings');
  settings.value = { ...DEFAULTS, ...saved };
  lang.value = settings.value.lang ?? 'nl';
  setSound(settings.value.sound);
  drawingsRev.value++;
}
