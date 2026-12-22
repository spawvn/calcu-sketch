/** App-wide signals. Small on purpose: game state lives in src/core and is saved through src/platform. */
import { signal } from '@preact/signals';
import { computeLayout, type Layout } from '../core/layout';

export const layout = signal<Layout>(computeLayout(1180, 820));

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
/** `?debug` opens the debug panel and the test hooks. */
export const debugOn = params.has('debug');
export const param = (name: string): string | null => params.get(name);
