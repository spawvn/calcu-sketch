/** English text. This file defines the keys; nl.ts must have every one of them or the build fails. */
export const en = {
  'app.name': 'Calcu-Sketch',
  'numpad.delete': 'Delete',
  'numpad.ok': 'OK',
} as const;

export type Key = keyof typeof en;
