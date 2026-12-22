# Build status

_Updated 2026-12-22 23:58 CET_

## Where the build stands

- **Run started:** 2026-12-22 23:34 CET (hour 0). Budgets and cut rules: [PLAN.md §7.3](PLAN.md).
- **Milestone in hand:** M1 Drawing studio and living drawings.
- **Done so far:** the pre-flight and M0 Foundation. The shell runs at `https://spawvn.github.io/calcu-sketch/`: a desk, a sketchbook page and a numpad that fit every tablet size in both orientations (layout is a tested pure function); a canvas stage with its own clock, tweens and scenes; the art kit ported from the style frame (wobbly lines, marker fills, grey-to-colour reveal); pointer input in page units with a pen latch; a debug panel (`?debug`) with the device report and a speech test; icons, manifest and an offline copy that updates only between pages. CI runs type-check, lint, unit tests, the build, and end-to-end tests in Chromium and WebKit, then deploys.
- **Checked by hand:** screenshots at 1180 × 820 and 820 × 1180; Safari on the simulated iPad (A16) shows the shell and takes touches.
- **Step in hand:** an independent review of the plan is still running. When it is back: fold what holds up into `docs/PLAN.md`, then commit `docs/PLAN.md` and `docs/art/` (deliberately not committed before the review's privacy check).
- **Next, M1 in this order:**
  1. Stroke model and renderer (perfect-freehand; pressure when it varies, speed when it does not), with unit tests on made-up pen, finger and palm input.
  2. Storage: IndexedDB with a schema number, drawings saved within a third of a second of each stroke.
  3. The studio screen: pen, marker, eraser, eyes, colours, sizes, undo, redo, clear.
  4. Living drawings: self-drawing, line boil, eyes, movement styles, reactions.
  5. Free sketchbook, default doodles, picture export, backup and import.

## Needs you

Nothing.

## Known issues

None.

## Log

| When (CET) | Hour | Fable used this week | What |
|---|---|---|---|
| 22 Dec 23:34 | 0 | 7% | Run started. Pre-flight passed. |
| 22 Dec 23:58 | 0.4 | 7% | M0 Foundation done: shell, engine, CI with end-to-end tests, deploy. |
