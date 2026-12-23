/** Which screen is showing. A screen is a scene on the page plus what the panel beside it holds. */
import { signal } from '@preact/signals';
import type { DrawingKind } from '../draw/model';
import type { Key } from '../i18n';

export type Screen =
  | { name: 'cover' }
  | { name: 'pages' }
  | { name: 'studio'; id: string; kind: DrawingKind; prompt: Key; back: Screen }
  | { name: 'install' }
  | { name: 'parent' }
  /** A page of the adventure, by its id (`p0`, `c1p1` …). */
  | { name: 'play'; page: string }
  | { name: 'lab' }
  | { name: 'demo' };

export const screen = signal<Screen>({ name: 'cover' });

export function go(s: Screen): void {
  screen.value = s;
}

/** Builds the screen that is showing afresh, after the data under it was replaced. */
export function refreshScreen(): void {
  screen.value = { ...screen.value };
}
