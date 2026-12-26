/** The voice of the bubbles that are not captions: those of the menus and of the drawing pages. */
import { useLayoutEffect, useRef } from 'preact/hooks';
import { readOut } from '../app/talk';

/**
 * Reads out what Stip's bubble says when the screen opens, and every new line it gets after that. A line
 * that comes back while the screen is open is not said again: closing the puppet workshop brings back the
 * question the page opened with. `null` says nothing.
 *
 * It is a layout effect because the device's voice may only start inside the tap that opened the screen.
 */
export function useReadOut(lines: string | readonly string[] | null): void {
  const said = useRef(new Set<string>());
  const all = lines === null ? [] : typeof lines === 'string' ? [lines] : lines;
  const text = all.join(' ');
  useLayoutEffect(() => {
    if (!text || said.current.has(text)) return;
    said.current.add(text);
    readOut(all);
  }, [text]);
}
