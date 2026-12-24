/**
 * The device's own voice. It is the least reliable part of the platform, so nothing depends on it:
 * every line is also a caption, and every function here fails quietly.
 */
export interface VoiceInfo {
  name: string;
  lang: string;
  local: boolean;
  isDefault: boolean;
}

export interface SpeakOptions {
  /** 'nl' or 'en'. */
  lang: string;
  /** 0 to 2; 1 is the voice's own pitch. Characters differ by pitch and pace. */
  pitch?: number;
  /** 0.5 to 1.5 is the useful range. */
  rate?: number;
  /** A voice picked on the parent page; otherwise the best match for the language. */
  voiceName?: string | null;
  volume?: number;
}

/**
 * In place of a voice's name: the game names the language and nothing more, and the device takes its own
 * voice for it. A web app is only offered the small voices that come with the device; a better one that was
 * downloaded in the device's settings is not on the list, so it cannot be asked for by name. Whether the
 * device then speaks with that better voice is for a real iPad to show: a trial, behind `?debug`.
 */
export const DEVICE_VOICE = '@device';
/**
 * In place of a voice's name: the game picks one of the device's voices for the language, as it always did.
 * It has a name of its own since Stip got a recorded voice, which is what "nothing picked" now means.
 */
export const ANY_VOICE = '@any';

const synth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

let cached: SpeechSynthesisVoice[] = [];

function load(): SpeechSynthesisVoice[] {
  const s = synth();
  if (!s) return [];
  const v = s.getVoices();
  if (v.length) cached = v;
  return cached;
}

/** The voices the device offers. They can arrive late, so this waits a moment for them. */
export function listVoices(waitMs = 1500): Promise<VoiceInfo[]> {
  const s = synth();
  const info = () =>
    load().map((v) => ({ name: v.name, lang: v.lang, local: v.localService, isDefault: v.default }));
  if (!s) return Promise.resolve([]);
  if (load().length) return Promise.resolve(info());
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      s.removeEventListener?.('voiceschanged', finish);
      resolve(info());
    };
    s.addEventListener?.('voiceschanged', finish);
    setTimeout(finish, waitMs);
  });
}

const PREFERRED: Record<string, string[]> = {
  // nl-NL before nl-BE: the game is written in Netherlands Dutch
  nl: ['nl-NL', 'nl_NL', 'nl-BE', 'nl'],
  en: ['en-GB', 'en_GB', 'en-US', 'en_US', 'en'],
};

export function pickVoice(lang: string, voiceName?: string | null): SpeechSynthesisVoice | null {
  const all = load();
  if (voiceName) {
    const exact = all.find((v) => v.name === voiceName);
    if (exact) return exact;
  }
  for (const code of PREFERRED[lang] ?? [lang]) {
    const hit = all.find((v) =>
      v.lang.replace('_', '-').toLowerCase().startsWith(code.replace('_', '-').toLowerCase()),
    );
    if (hit) return hit;
  }
  return null;
}

export async function hasVoice(lang: string): Promise<boolean> {
  await listVoices();
  return pickVoice(lang) !== null;
}

/** How a line ended: said to its end, cut off, or one of the ways a voice can fail. */
export type SpokenEnd =
  /** the voice reported the end of the line */
  | 'said'
  /** something else was said, or the voice was stopped */
  | 'cut'
  /** the voice reported that it could not say the line */
  | 'failed'
  /** no end was reported, but the voice had fallen silent */
  | 'silent'
  /** no end was reported and the voice still claimed to be speaking: the longest wait was over */
  | 'late'
  /** there is no voice here, or nothing to say */
  | 'none';

/**
 * About how long a voice needs for a line, in milliseconds, on the long side. A number takes far longer to say
 * than to read ("156" is "honderdzesenvijftig"), and so does a sign between numbers; every stop is a pause.
 * Measured: the simulated iPad reads a plain line of 52 letters in 4.2 seconds at Stip's pace, and the same
 * Dutch voice on a Mac takes 3.3 seconds over "156 : 4 = 39", which is twelve signs.
 */
export function spokenMs(text: string, rate = 1): number {
  const count = (re: RegExp): number => text.match(re)?.length ?? 0;
  const ms =
    300 + text.length * 75 + count(/\d/g) * 330 + count(/[:×=+\-−€%/]/g) * 550 + count(/[.!?,;]/g) * 350;
  return ms / Math.min(2, Math.max(0.4, rate));
}

/** The longest a line is waited for: well past what it should need, for a voice that never reports its end. */
export const longestMs = (text: string, rate = 1): number => 1500 + spokenMs(text, rate) * 1.5;

let token = 0;
/** Ends the wait for the line that is being said. */
let cutShort: (() => void) | null = null;
/** The lines being said. They are held here because a browser can drop an utterance nobody holds, and its end with it. */
const held = new Set<SpeechSynthesisUtterance>();

/** Stops whatever is being said. */
export function stopSpeaking(): void {
  token++;
  cutShort?.();
  try {
    synth()?.cancel();
  } catch {
    // nothing to stop
  }
}

/**
 * Says a line. Resolves when it is over, was cut off, or could not be said at all, with which of those it
 * was; it never rejects. The first call must come from a tap, or the browser stays silent (the title screen
 * provides that tap).
 */
export function speak(text: string, o: SpeakOptions): Promise<SpokenEnd> {
  const s = synth();
  if (!s || !text.trim()) return Promise.resolve('none');
  stopSpeaking();
  const mine = token;
  return new Promise((resolve) => {
    let done = false;
    let quiet = 0;
    let said: SpeechSynthesisUtterance | null = null;
    const finish = (how: SpokenEnd) => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      clearInterval(watch);
      if (cutShort === cut) cutShort = null;
      if (said) held.delete(said);
      resolve(how);
    };
    const cut = () => finish('cut');
    cutShort = cut;
    // A line that never reports its end must not hold the game up.
    const guard = setTimeout(() => finish('late'), longestMs(text, o.rate ?? 1));
    // Nor must a voice that fell silent without a word: twice in a row neither speaking nor about to.
    const startedAt = Date.now();
    const watch = setInterval(() => {
      if (Date.now() - startedAt < 1000) return;
      quiet = s.speaking || s.pending ? 0 : quiet + 1;
      if (quiet >= 2) finish('silent');
    }, 300);
    try {
      const u = new SpeechSynthesisUtterance(text);
      const voice = o.voiceName === DEVICE_VOICE ? null : pickVoice(o.lang, o.voiceName);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = o.lang === 'nl' ? 'nl-NL' : 'en-GB';
      }
      u.pitch = o.pitch ?? 1;
      u.rate = o.rate ?? 1;
      u.volume = o.volume ?? 1;
      u.onend = () => finish(mine === token ? 'said' : 'cut');
      u.onerror = () => finish(mine === token ? 'failed' : 'cut');
      said = u;
      held.add(u);
      s.speak(u);
      // Safari sometimes leaves the queue paused after the app comes back from the background.
      if (s.paused) s.resume();
    } catch {
      finish('failed');
    }
  });
}
