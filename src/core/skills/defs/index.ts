/** Every skill, in the order of the school's own lines. */
import type { Skill } from '../types';
import { FRACTION_SKILLS } from './fractions';
import { NUMBER_SKILLS } from './numbers';
import { RATIO_SKILLS } from './ratio';
import { WRITTEN_SKILLS } from './written';

export const ALL_SKILLS: readonly Skill[] = [
  ...NUMBER_SKILLS,
  ...WRITTEN_SKILLS,
  ...FRACTION_SKILLS,
  ...RATIO_SKILLS,
];
