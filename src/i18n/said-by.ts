/**
 * Whose a line is. Everything in the language files is Stip's, but for what a boss says himself: he has a bubble
 * of his own on the page, and recordings in a voice of his own, never in Stip's.
 */
import type { Key } from '.';
import { clipId } from './clips';

export type Boss = 'snurk' | 'plons' | 'kaasbaas' | 'mijn' | 'dijn' | 'eraser';

export const SAID_BY: Partial<Record<Key, Boss>> = {
  'boss.snurk.wakes': 'snurk',
  'boss.plons.wakes': 'plons',
  'boss.kaasbaas.wakes': 'kaasbaas',
  'boss.twins.wakes': 'mijn',
  'boss.twins.wakes.also': 'dijn',
  'boss.eraser.wakes': 'eraser',
  'ending.2': 'eraser',
};

/** The name of the sound file of a line in a boss's own voice. */
export const bossClipId = (who: Boss, text: string): string => clipId(`${who}: ${text}`);
