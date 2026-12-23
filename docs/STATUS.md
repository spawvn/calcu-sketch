# Build status

_Updated 2026-12-23 05:12 CET_

## Where the build stands

- **Run started:** 2026-12-22 23:34 CET. Hours below are working hours. Budgets and cut rules: [PLAN.md §7.3](PLAN.md).
- **Milestone in hand:** M10 Acceptance and handover. The automated checks of PLAN.md §7.5 and both independent reads are done and their findings fixed; still to come are the device pass on the simulated iPad and `docs/HANDOVER.md` with its numbers.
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
  - **M2 Maths core**, built in its own worktree and merged: problem types and generators, step checks for both verbs, the error classifier, the hint ladder, the learner model with its boxes and support levels, the page builder, placement, gates and detours, every page of the story as data, the back pages, the parent page's numbers, the timing table, and seven simulated learners that play the whole story thousands of times. What it decided where the plan was silent is in [DECISIONS.md](DECISIONS.md), 35 to 44.
  - **M3 so far.** A new game on the build now plays like this:
    - First launch asks one thing, Nederlands or English (a backup can be put back from the same screen), then goes straight into the story: Stip arrives, the first helper is drawn and stamped at once (2 × 3, the first row by hand), then the hero, the name on the cover, the Great Blot asleep on his castle with 936 on his belly, and the map.
    - The map shows every page of the story as a place on a winding road; painted pages are in colour, the next one glows, and places that are not released say so and cannot be entered.
    - A page: Stip says what is wrong, the picture is grey, and every finished sum paints a dab of it back, with a splash. Stamp works with rows and with equal groups (the cows), at See, Half-see and Bare; the typed number is acted out (too few leaves empty places, too many stand outside, wildly off tumbles), then the same sum comes back. Hints through a known fact, small steps and a shown answer follow the core's ladder. The page is written after every answer and resumes after a reload or a relaunch.
    - The Polder: meadow, cows (the player draws the spot), vegetable garden (the player draws the vegetable), windmill, and Snurk, who snores the products back and wakes up laughing. The detour page has its own picture. A finished page gets the army back on it and confetti.
    - After the third page of a day Stip yawns on the map and suggests keeping the rest for tomorrow. It is a suggestion.
    - "Bring to life": every still picture on the player's own pages has a button; three sums later the drawing walks to the middle of the page, draws itself again and opens its eyes.
    - Pages turn over the spiral binding (not when the device asks for less motion).
    - Captions for every line, read by the device voice when there is one; sound effects made in code. Sound and voice can be turned off on the grown-ups page, and a voice chosen.
    - A waiting update is put in on the cover, or on the map when it has nothing new to show, and comes back to the same screen.
    - The release list opens the prologue and chapter 1.
  - **M3 finished** with the save format's independent review folded in (decisions 54 to 66): a failed write is owed and retried and a ribbon says so; a closed connection is reopened; one answer is one transaction; a page counts from its last answer; a side page no longer costs a half-done story page; the game never starts empty over data it cannot open or read; snapshots cannot be pushed out by a wrong clock; a backup carries the schema on disk and the name of its game; undo of an import can itself be undone.
  - **M4 Chapter 2, the Canals.** Cut & Share for small monsters: a division fact is an ink monster whose ink goes to boats. Sharing out (so many boats, how much in each?) and measuring (so much per boat, how many boats?); at See the player may deal by hand (a tap sends one drop to every boat, or fills one boat) with no running number; at Half-see a strip reads ▢ × 7 = 42; Bare is the sum alone. The typed number is acted out: too little leaves ink in the monster, too much runs out before the last boat. On the bridge a fact family keeps its stamped sum beside the monster. The player draws a boat and a fish. Kapitein Plons sits in his bath until it is shared out; the duck was the captain. The release list opens the prologue and chapters 1 and 2.
  - **M5 Chapter 3, the Cheese Mountains.** Stacks of ten and of a hundred in Stamp (`4 × 30`, `3 × 700`) and in Cut & Share (`120 : 4`, `800 : 4`), with the small sum on a strip at Half-see; split rows in two colours (`6 × 14`, `4 × 67`: both parts, then the total); Stip's ladder, filled in rung by rung; the player draws a snack and a flag; de Kaasbaas sits on a tower that loses a wheel with every sum. The release list opens the prologue and chapters 1 to 3.
  - **M6 Chapter 4, the Tulip Fields.** Cut & Share in full: the monster with its notches, the pencil's cut, chunks with the stolen colour inside, flowerbeds that take the shares and flower at the total; the written layout with its roof on a taped card; every wrong number acted out (too big a chunk, an unfair one, nothing or everything, a share too small or too big, a subtraction on the balance, a total that trails off); Stip's ladder in the corner at levels 2 and 3; scratch paper; the player draws a tulip and a scarecrow; Mijn & Dijn and their one hat. The release list opens the prologue and chapters 1 to 4.
  - **M7 Chapter 5 and the ending, the Ink Castle.** Big monsters with the hundreds on Stip's ladder, three-chunk monsters with a second roof on the written layout, the single answer box of level 5 (a wrong answer opens the monster up at level 4), the castle's four pages, a key and a crown to draw. The Great Blot sits on his castle with 936 on his belly; four stairs and three locks count the sums before the cut; then he comes down and is cut himself, and ends up small and in every colour. The ending: the castle in colour, Stip's four lines, and a parade of everything the player drew. The map afterwards is all in colour with the small Blot on it. The release list opens the whole story, prologue to ending.
  - **M8 The back pages.** A third button on the cover and on the map leads to the back of the sketchbook. The Leftovers (chapter 6): four pages on remainders from `26 : 4 = 6 rest 2` up to `826 : 9 = 91 rest 7`; the drops nobody can share pop out of the last chunk, wait beside Stip's jar and hop in when the sum is done; the rest is typed in its own box after the answer; a rest that could still be shared is acted out on the flowerbeds. Today's page: one mixed page a day after the story, the same all day, with Stip's joke of the day and a new trick for the creatures the first time it is finished; no streaks. The Creature Club: open from day one with the hero and the first helper, joined by every drawing whose adventure page is won and every free page brought to life; a poke makes a creature do the next of up to eight tricks. Seen in the desktop browser at the iPad's size in Dutch; the bots play all four Leftovers pages and today's page after the story, always right and often wrong, in both browsers.
  - **M9 The parent page.** Behind the three-second press: this week (days, pages, minutes on sums and on drawing, answers and the first-try rate, drawings made and alive), the ladder of the six skills with their status, the 10 × 10 grid coloured by strength with a fact's history on a tap, where slips happen in the division method, and the five trickiest facts. Settings: language, sounds, the voice and its speed, left-handed layout, calm mode, school notation, tables the player knows, tables to practise first, the page-count suggestion, the Leftovers opened early. Backups: a line and a dot on the cover's gear when one is due, the date and the counts before anything is put back, the copies the game keeps by itself as files or put back, buttons greyed while one is at work. About this iPad: the speed test with a hundred living drawings. The story: chapter unlock and start over, each asked twice; start over keeps a copy.
  - **M10 so far.** A release fixture made by a scripted learner (a division open in the middle of a hint, facts in every box) with tests that load it and play on, in the core and in both browsers; every drawing the studio can make comes through a backup unchanged; a test on the list of tracked files (save files only as scripted fixtures, nothing private, pictures only where they belong); the speed test's pass mark met with the processor slowed four times; a picture tour of every screen at nine sizes in both languages, looked at picture by picture, with a set of it in `docs/tour/`; both language files read in full; the README. An independent privacy read found nothing that names or describes a real person. An independent read of the save code found no dead end, and seven ways to lose something by doing things in an unlucky order: all seven are fixed and are tests now ([DECISIONS.md](DECISIONS.md), 115 to 132).
- **Tests:** 420 unit tests (the maths core's and its simulated learners included; 17 of them replay the ways something could once be lost); 47 end-to-end scenarios in Chromium and in WebKit (94 runs, 89 passed and 5 skipped by design: the speed test and the picture tour run in Chromium on the build machine only) against the production build, among them the first ten minutes, a page of every place, every act-out, "bring to life", a page finished and the game closed before the page is turned, the last boss beaten and the game closed before the ending, the release fixture put back and played on, data from a newer version, the update rule, and bots that play the whole story, the Leftovers and today's page in Dutch and in English, always right and often wrong. The simulated learners played 2,000 whole stories each: every check passed.
- **Checked by hand:** screenshots of every M3 screen at 1180 × 820. On the simulated iPad (A16), installed on the Home Screen, in portrait: the new build arrived by itself and was put in on the cover; first launch, a helper drawn by finger with eyes, the first stamp by hand, the hero, a name, the Great Blot, the map, a sum on the meadow; quit in the middle of the page, server stopped, relaunched from the offline copy: the page was where it had been left, one dab painted.
- **Found on the simulated iPad and fixed:** started from its offline copy, the installed game laid its page out before the system had reported the status bar and the window's final size, so the top of the page sat under the clock. The stage now checks both every half second.
- **Not yet looked at on the simulated iPad:** the Canals, the Cheese Mountains, the Tulip Fields, the Ink Castle, the back pages and the new parent page (all seen in the desktop browser at the iPad's size and played by the bots in Chromium and WebKit). The device pass of M10 includes them.
- **CI:** the run for the push of 01:21 UTC failed on the Linux runner in WebKit only (the often-wrong bot ran out of its four minutes; the update test asked the page a question in the middle of its reload). Both are fixed in the tests and the stage (bots draw one frame in twelve).
- **Next:** the device pass on the simulated iPad (the places after the Polder, the back pages, the parent page, an update arriving, an offline start), then `docs/HANDOVER.md`, then the extras of M11 one at a time.

## Carried forward from the save-format review

Not needed before the game can be played, and placed where they belong:

- **M9 (grown-ups page):** done. Kept copies can be saved as files or put back; the date and the counts are shown before anything comes back; the buttons are greyed while one is at work.
- **M10 (acceptance):** done. A release fixture that a bot has played (a division open in the middle of a hint, the story in the middle of a chapter, facts in every box, a log), with a test that loads it the way the game does and plays the page out; a test that every drawing the studio can make comes through `sanitizeDrawing` unchanged; a check that tracked save files exist only under `tests/fixtures`.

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
| 23 Dec 02:05 to 02:22 | 0.3 | 2.8 | M2 merged in full and ticked. M3: bring to life, page turns, splashes and confetti, the update rule and its test, the yawn in the bot test; a pass on the simulated iPad (install, first launch, a page, quit, offline start) and the layout fix it led to. Save-format review started. |
| 23 Dec 02:22 to 02:48 | 0.4 | 3.2 | M4: Cut & Share for small monsters, the Canals' pages and pictures, Kapitein Plons; the bot plays chapter 2. The save-format review came back: its findings fixed and tested (decisions 54 to 66), M3 ticked. |
| 23 Dec 02:48 to 02:54 | 0.1 | 3.3 | Tests made quicker and steadier for the CI machine. M4 ticked. |
| 23 Dec 02:54 to 03:12 | 0.3 | 3.6 | M5: stacks of ten and a hundred, tens monsters on the cable, split rows, Stip's ladder, the Cheese Mountains' pages and de Kaasbaas; the bots play chapter 3. M5 ticked. |
| 23 Dec 03:12 to 03:29 | 0.3 | 3.9 | M6: Cut & Share in full with the written layout, every wrong number acted out, Stip's ladder as a tool, scratch paper, the Tulip Fields' pages and Mijn & Dijn; the bots play chapter 4. M6 ticked. |
| 23 Dec 03:29 to 03:48 | 0.3 | 4.2 | M7: the Ink Castle's pages, three chunks, level 5, the Great Blot cut down to size, the ending with the parade; Stip's bubble fits long lines; the bots play the whole story to its end in both browsers. M7 ticked. |
| 23 Dec 03:48 to 04:18 | 0.5 | 4.7 | M8: the Leftovers with Stip's jar, today's page with a joke and a trick, the Creature Club, the back-pages screen and its buttons; the bots play on through them after the story. M8 ticked. |
| 23 Dec 04:18 to 04:36 | 0.3 | 5.0 | M9: the parent page with its learning overview, settings, backup reminder and kept copies, the speed test, chapter unlock and start over; calm mode and the left-handed layout reach the whole game. M9 ticked. |
| 23 Dec 04:36 to 05:12 | 0.6 | 5.6 | M10: the release fixture and its tests, drawings through a backup, the tracked-files test, the speed pass mark, the picture tour, both languages read, the README, the privacy read; the save code's independent read and its seven findings fixed and tested. |
