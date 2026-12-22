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

let token = 0;

/** Stops whatever is being said. */
export function stopSpeaking(): void {
  token++;
  try {
    synth()?.cancel();
  } catch {
    // nothing to stop
  }
}

/**
 * Says a line. Resolves when it is over, was cut off, or could not be said at all; it never rejects.
 * The first call must come from a tap, or the browser stays silent (the title screen provides that tap).
 */
export function speak(text: string, o: SpeakOptions): Promise<void> {
  const s = synth();
  if (!s || !text.trim()) return Promise.resolve();
  stopSpeaking();
  const mine = token;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      resolve();
    };
    // A line that never reports its end must not hold the game up.
    const guard = setTimeout(finish, 2500 + text.length * 140);
    try {
      const u = new SpeechSynthesisUtterance(text);
      const voice = pickVoice(o.lang, o.voiceName);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = o.lang === 'nl' ? 'nl-NL' : 'en-GB';
      }
      u.pitch = o.pitch ?? 1;
      u.rate = o.rate ?? 1;
      u.volume = o.volume ?? 1;
      u.onend = finish;
      u.onerror = finish;
      if (mine !== token) {
        finish();
        return;
      }
      s.speak(u);
      // Safari sometimes leaves the queue paused after the app comes back from the background.
      if (s.paused) s.resume();
    } catch {
      finish();
    }
  });
}
