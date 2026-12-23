# Build status

_Updated 2026-12-23 01:05 CET_

## Where the build stands

- **Run started:** 2026-12-22 23:34 CET. Hours below are working hours. Budgets and cut rules: [PLAN.md §7.3](PLAN.md).
- **Milestone in hand:** M3 Chapter 1 playable. The maths core (M2) is merged into the build branch as it arrives from its own worktree; its last pieces and its final report are still to come.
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
  - **M3 so far.** A new game on the build now plays like this:
    - First launch asks one thing, Nederlands or English (a backup can be put back from the same screen), then goes straight into the story: Stip arrives, the first helper is drawn and stamped at once (2 × 3, the first row by hand), then the hero, the name on the cover, the Great Blot asleep with 936 on his belly, and the map.
    - The map shows every page of the story as a place on a winding road; painted pages are in colour, the next one glows, and places that are not released say so and cannot be entered.
    - A page: Stip says what is wrong, the picture is grey, and every finished sum paints a dab of it back. Stamp works with rows and with equal groups (the cows), at See, Half-see and Bare; the typed number is acted out (too few leaves empty places, too many stand outside, wildly off tumbles), then the same sum comes back. Hints through a known fact, small steps and a shown answer follow the core's ladder. The page is written after every answer and resumes after a reload.
    - The Polder: meadow, cows (the player draws the spot), vegetable garden (the player draws the vegetable), windmill, and Snurk, who snores the products back and wakes up laughing. The detour page has its own picture.
    - Captions for every line, read by the device voice when there is one; sound effects made in code. Sound and voice can be turned off on the grown-ups page, and a voice chosen.
    - The release list opens the prologue and chapter 1.
- **Tests:** 290 unit tests (the maths core's own included); 26 end-to-end scenarios in Chromium and in WebKit against the production build, among them the first ten minutes from the language choice to the map, a Polder page with a wrong answer and a reload in the middle, the release list, and a bot that plays all of chapter 1 in Dutch, in English, and as a learner who is often wrong.
- **Checked by hand:** as for M1 (below), plus screenshots of every M3 screen at 1180 × 820. The simulated iPad has not been through M3 yet.
- **Next, to finish M3:** "bring to life" (three sums wake a free-page drawing); page turns and a few paint particles; the update flow's own test; a pass on the simulated iPad; the reviewer's read of storage, backup, migrations and the learner model; then tick M2 and M3.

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
| 23 Dec 01:05 to 02:05 | 1.0 | 2.5 | M3: Stamp, the play screen and its director, sound and captions, first launch and the first ten minutes, the map, the Polder's pages and Snurk, the release list, story and bot tests. Maths core merged twice. |
