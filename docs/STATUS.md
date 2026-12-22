# Build status

_Updated 2026-12-23 00:20 CET_

## Where the build stands

- **Run started:** 2026-12-22 23:34 CET. Hours below are working hours. Budgets and cut rules: [PLAN.md §7.3](PLAN.md).
- **Milestone in hand:** M1 Drawing studio and living drawings (budget 5 h).
- **Running beside it:** M2 Maths core, built in a separate worktree and merged into the build branch when its tests pass.
- **Done so far:**
  - The pre-flight and M0 Foundation. The shell runs at `https://spawvn.github.io/calcu-sketch/`: a desk, a sketchbook page and a numpad that fit every tablet size in both orientations (layout is a tested pure function); a canvas stage with its own clock, tweens and scenes; the art kit ported from the style frame (wobbly lines, marker fills, grey-to-colour reveal); pointer input in page units; a debug panel (`?debug`) with the device report and a speech test; icons, manifest and an offline copy. CI runs type-check, lint, unit tests, the build, and end-to-end tests in Chromium and WebKit, then deploys.
  - The plan was reviewed by four independent readers (the run itself, the iPad platform, the teaching, privacy and consistency) and a second reader checked their findings. What held up is folded into [PLAN.md](PLAN.md): exact rules for the cut, the strength boxes, page length, placement and chapter gates; a release list; schema numbers from M1; a wider privacy rule.
- **Checked by hand:** screenshots at 1180 × 820 and 820 × 1180; Safari on the simulated iPad (A16) shows the shell and takes touches.
- **Step in hand (M1):** stroke model and pen capture are written, not yet tested.
- **Next, M1 in this order:**
  1. Stroke model, capture and renderer (perfect-freehand; speed-based width, pressure once a pen has shown it), with unit tests on made-up pen, finger and palm input, and the pen latch.
  2. Storage: IndexedDB with a schema number, the migration runner and snapshots; every stroke saved when the pen lifts.
  3. The studio screen: pen, marker, eraser, eyes, colours, sizes, undo, redo, clear.
  4. Living drawings: self-drawing, line boil, eyes, movement styles, reactions.
  5. Free sketchbook, default doodles, picture export, backup and import, the first save fixture.
  6. The version stamp and `version.json`, the build check on the offline list, the Add-to-Home-Screen page for Safari tabs, the safe area of the installed app measured in the simulator.

## Blocked

Nothing.

## Known issues

None.

## Ledger

| Interval (CET) | Hours worked | Total | What |
|---|---|---|---|
| 22 Dec 23:34 to 23:58 | 0.4 | 0.4 | Pre-flight passed. M0 Foundation: shell, engine, CI with end-to-end tests, deploy. |
| 22 Dec 23:58 to 23 Dec 00:20 | 0.4 | 0.8 | Plan review folded into the plan. First M1 files. |
