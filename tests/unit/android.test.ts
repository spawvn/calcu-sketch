import { afterEach, describe, expect, it } from 'vitest';
import { onAndroid, t, tableOf } from '../../src/i18n';
import { isAndroid } from '../../src/platform/install';

const LINES = ['nl', 'en'] as const;

describe('an Android tablet', () => {
  afterEach(() => onAndroid(false));

  it('is known by its name, and by its touch points when it asks for the desktop version', () => {
    const is = (userAgent: string, maxTouchPoints: number) => isAndroid({ userAgent, maxTouchPoints });
    expect(
      is('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36', 5),
    ).toBe(true);
    expect(is('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36', 5)).toBe(
      true,
    );
    // a Linux computer, a Chromebook with a touch screen, and an iPad that calls itself a Mac
    expect(is('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36', 0)).toBe(
      false,
    );
    expect(is('Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/143.0.0.0', 10)).toBe(
      false,
    );
    expect(
      is('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 5),
    ).toBe(false);
  });

  it('never reads about an iPad, and an iPad never about Android', () => {
    for (const l of LINES) {
      const keys = Object.keys(tableOf(l)).filter((k) => !k.endsWith('.android')) as Parameters<
        typeof t
      >[0][];
      onAndroid(true);
      expect(keys.filter((k) => /iPad|Safari|iCloud|\{device\}/.test(t(k, undefined, l)))).toEqual([]);
      onAndroid(false);
      expect(keys.filter((k) => /Android|tablet|Google|\{device\}/.test(t(k, undefined, l)))).toEqual([]);
    }
  });

  it('has lines of its own only where there is a line to take the place of', () => {
    for (const l of LINES) {
      const table = tableOf(l) as Record<string, string>;
      const own = Object.keys(table).filter((k) => k.endsWith('.android'));
      expect(own.length).toBeGreaterThan(0);
      expect(own.filter((k) => !(k.slice(0, -'.android'.length) in table))).toEqual([]);
    }
  });
});
