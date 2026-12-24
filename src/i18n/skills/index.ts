/**
 * The text of the skills (src/core/skills), one file per line of the school program, each with both languages
 * side by side. en.ts and nl.ts take them in, so every key is typed like any other.
 */
import { fractionsEn, fractionsNl } from './fractions';
import { numbersEn, numbersNl } from './numbers';
import { ratioEn, ratioNl } from './ratio';
import { writtenEn, writtenNl } from './written';

export const skillsEn = { ...fractionsEn, ...writtenEn, ...numbersEn, ...ratioEn } as const;

export const skillsNl: Record<keyof typeof skillsEn, string> = {
  ...fractionsNl,
  ...writtenNl,
  ...numbersNl,
  ...ratioNl,
};
