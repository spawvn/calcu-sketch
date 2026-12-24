/**
 * Which parts of a line a recorded voice can say (docs/PLAN.md §5.3).
 *
 * The recorded voice has a sound file for a piece of text, never for a number that changes from sum to sum.
 * So a line is cut into sentences, and the sentences without a number are what it says: "Well done!" and
 * "How much is left?", while "156 : 4" stays on the page for the player to read. Sentences that follow one
 * another are kept together as one piece, so they are said in one breath.
 *
 * The game and the script that makes the sound files both cut lines with this file, so they always agree
 * on what a piece is. No browser APIs, and no regex lookbehind (Safari before 16.4 cannot read it).
 */

/** One spelling for a piece of text: the spaces that keep a sum on one line are ordinary spaces again. */
export const plain = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** The sentences of a line. A sentence ends at . ! ? or … when a capital, a number or a quote follows. */
export function sentences(text: string): string[] {
  const s = plain(text);
  const out: string[] = [];
  const end = /[.!?…]+["'”’)]*\s+/g;
  let from = 0;
  for (let m = end.exec(s); m; m = end.exec(s)) {
    const next = s.charAt(m.index + m[0].length);
    if (!/[\p{Lu}\d"'“‘(€]/u.test(next)) continue;
    out.push(s.slice(from, m.index + m[0].length).trim());
    from = m.index + m[0].length;
  }
  if (from < s.length) out.push(s.slice(from));
  return out;
}

/** The pieces of a line without a number in them: sentences that follow one another stay together. */
export function pieces(text: string): string[] {
  const out: string[] = [];
  let run: string[] = [];
  const close = (): void => {
    if (run.length) out.push(run.join(' '));
    run = [];
  };
  for (const s of sentences(text)) {
    if (/\d/.test(s)) close();
    else run.push(s);
  }
  close();
  // a piece with no letter in it ("…", "?") is nothing to say
  return out.filter((p) => /\p{L}/u.test(p));
}

/**
 * The name of the sound file of a piece of text: 53 bits of it, as eleven letters and digits. The same text
 * always gets the same name, in the game and in the script that makes the files.
 */
export function clipId(text: string): string {
  const s = plain(text);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
}
