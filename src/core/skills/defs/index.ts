/** Every skill, in the order of the school's own lines. */
import type { Skill } from '../types';
import { FRACTION_SKILLS } from './fractions';
import { WRITTEN_SKILLS } from './written';

export const ALL_SKILLS: readonly Skill[] = [...WRITTEN_SKILLS, ...FRACTION_SKILLS];
