# Build status

_Updated 2026-12-23 01:05 CET_

## Where the build stands

- **Run started:** 2026-12-22 23:34 CET. Hours below are working hours. Budgets and cut rules: [PLAN.md §7.3](PLAN.md).
- **Milestone in hand:** M2 Maths core (built in a separate worktree while M1 was written; to be reviewed and merged into the build branch when its tests pass), then M3 Chapter 1 playable.
- **Done so far:**
  - The pre-flight and M0 Foundation: the shell, the engine, the art kit, the layout as a tested pure function, the debug panel, icons, manifest, offline copy, CI and deploys.
  - The plan review by four independent readers, folded into [PLAN.md](PLAN.md).
  - **M1 Drawing studio and living drawings.** What the site at `https://spawvn.github.io/calcu-sketch/` now does:
    - A cover with two doors, the player's own name, hero and helper on it (stand-in doodles until they are drawn).
    - A drawing studio: pen, marker, eraser, eyes, sixteen colours, three sizes, undo, redo, press-and-hold to clear, "surprise me" on an empty page. Lines take their width from speed, and from pressure once a pen has shown it has any. Once a pen is in use, fingers and palms are ignored on the page; a badge says so and releases it.
    - Living drawings: they draw themselves, their lines boil gently, eyes blink and look, five ways of moving, reactions.
    - "My pages": a wall of free pages with thumbnails, save as a picture, press-and-hold to throw away.
    - Storage with a schema number, a migration runner, snapshots, and every stroke written when the pen lifts. A reload in the same instant loses nothing (tested in Chromium and WebKit).
    - Backup as one file with a versioned header; import shows what is inside and offers "Add the drawings" or "Replace everything", with undo.
    - A page for grown-ups behind a three-second press on the cover: backup, language, version, whether storage is kept for good, a speech test and the device report.
    - On an iPad in a Safari tab the game first shows how to add it to the Home Screen; "just look around" plays with a ribbon saying nothing is kept.
    - A waiting update is applied only on the cover, after everything is written.
    - `version.json`, and a build check that fails when a file is missing from the offline list or is over 2 MB.
- **Tests:** 104 unit tests; 40 end-to-end tests (20 scenarios in Chromium and in WebKit) against the production build.
- **Checked by hand:** screenshots of the cover, the studio, the pages wall and the grown-ups page at 1180 × 820 and 820 × 1180, and at 1133 × 692, 1280 × 690 and 600 × 800. On the simulated iPad (A16): Safari shows the install page; added to the Home Screen the game starts on the cover, clear of the status bar, in both orientations; a finger draws; the drawing is kept; storage is reported as kept for good; the offline copy installs; two new builds in a row were picked up and applied on the cover by themselves.
- **Next:** review and merge M2 (its branch is merged as soon as `npm run check` is green on it), then M3. The shape M3 is being built in:
  1. `src/mechanics/stamp.ts`: the parade ground for x rows of y (rows and equal groups; See, Half-see, Bare), stamping with the player's helper, the acted-out wrong answers (too few, too many, wildly off), the running count at the end of each row.
  2. `src/app/game.ts`: the learner, the story state and the page in hand, loaded at start and written after every answer; the answer log is appended.
  3. A `play` screen: `src/scenes/play.ts` (backdrop in grey and colour, revealed by the paint dabs; the mechanic; the hero and helper) and `src/ui/Play.tsx` (Stip and his caption, the sum with its box, the numpad, the dabs; tapping Stip asks for a hint). A director turns the session's events into animations and lines, one at a time.
  4. `src/app/talk.ts` (captions and the device voice), `src/platform/audio.ts` (sound effects made in code).
  5. First launch and the prologue as a scripted run of screens; the map; the five Polder pages with their texts in both languages; the detour scene; "bring to life" on the free pages.
  6. Save and resume, the release list and its tests, voice and sound settings on the grown-ups page, the update test, the reviewer's read of storage and the learner model.

## Blocked

Nothing.

## Known issues

- Below about 700 points of width (a phone, a narrow window) the studio's toolbar gets cramped: everything is still there and nothing overlaps, but buttons fall under 44 points. Not a target size; to be put right with the scale-down floor of [PLAN.md §6.3](PLAN.md) if time allows.

## Only a real iPad can show

Things the simulator and the desktop browsers cannot settle. They go into the first session with the real device (see the device report on the grown-ups page):

- Whether the Pencil in use reports pressure (the game works either way, and decides by itself).
- Whether a resting palm is ignored well enough: the rule is "after the first pen stroke, a touch wider than 80 points is a palm, and fingers do not draw while the pen latch is on". The width of a real palm contact is a guess until measured.
- Line latency with the Pencil, and frame times with many living drawings on screen.
- The voices that are really installed, and how they sound.
- The band along the bottom of the installed app (see decision 32).

## Ledger

| Interval (CET) | Hours worked | Total | What |
|---|---|---|---|
| 22 Dec 23:34 to 23:58 | 0.4 | 0.4 | Pre-flight passed. M0 Foundation: shell, engine, CI with end-to-end tests, deploy. |
| 22 Dec 23:58 to 23 Dec 00:20 | 0.4 | 0.8 | Plan review folded into the plan. First M1 files. |
| 23 Dec 00:20 to 01:05 | 0.7 | 1.5 | M1 finished: studio, living drawings, storage, backup, grown-ups page, install page, update on the cover, simulator checks. M2 running beside it. |
