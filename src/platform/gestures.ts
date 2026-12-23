/** Switches off the browser gestures that would get in the way of drawing: zoom, scroll, menus, selection. */
export function blockBrowserGestures(): void {
  const stop = (e: Event) => e.preventDefault();
  const free = (e: Event) =>
    (e.target as Element | null)?.closest?.('.scroll, .debug, input, textarea') != null;
  for (const type of ['gesturestart', 'gesturechange', 'gestureend'] as const) {
    document.addEventListener(type, stop, { passive: false });
  }
  document.addEventListener('contextmenu', stop);
  document.addEventListener('dblclick', stop);
  document.addEventListener('selectstart', (e) => {
    if (!free(e)) e.preventDefault();
  });
  document.addEventListener('dragstart', stop);
  // Without this the whole page rubber-bands under a finger.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (!free(e)) e.preventDefault();
    },
    { passive: false },
  );
}
