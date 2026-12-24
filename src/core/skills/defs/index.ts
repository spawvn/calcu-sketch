/** Every skill, in the order of the school's own lines. */
import type { Skill } from '../types';
import { DATA_SKILLS } from './data';
import { DECIMAL_SKILLS } from './decimals';
import { FRACTION_SKILLS } from './fractions';
import { MEASURE_SKILLS } from './measure';
import { NUMBER_SKILLS } from './numbers';
import { PERCENT_SKILLS } from './percent';
import { RATIO_SKILLS } from './ratio';
import { WRITTEN_SKILLS } from './written';

export const ALL_SKILLS: readonly Skill[] = [
  ...NUMBER_SKILLS,
  ...WRITTEN_SKILLS,
  ...FRACTION_SKILLS,
  ...DECIMAL_SKILLS,
  ...PERCENT_SKILLS,
  ...RATIO_SKILLS,
  ...MEASURE_SKILLS,
  ...DATA_SKILLS,
];
