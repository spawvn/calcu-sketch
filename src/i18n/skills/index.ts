/**
 * The text of the skills (src/core/skills), one file per line of the school program, each with both languages
 * side by side. en.ts and nl.ts take them in, so every key is typed like any other.
 */
import { dataEn, dataNl } from './data';
import { decimalsEn, decimalsNl } from './decimals';
import { fractionsEn, fractionsNl } from './fractions';
import { measureEn, measureNl } from './measure';
import { numbersEn, numbersNl } from './numbers';
import { percentEn, percentNl } from './percent';
import { ratioEn, ratioNl } from './ratio';
import { writtenEn, writtenNl } from './written';

export const skillsEn = {
  ...fractionsEn,
  ...writtenEn,
  ...numbersEn,
  ...ratioEn,
  ...decimalsEn,
  ...percentEn,
  ...measureEn,
  ...dataEn,
} as const;

export const skillsNl: Record<keyof typeof skillsEn, string> = {
  ...fractionsNl,
  ...writtenNl,
  ...numbersNl,
  ...ratioNl,
  ...decimalsNl,
  ...percentNl,
  ...measureNl,
  ...dataNl,
};
