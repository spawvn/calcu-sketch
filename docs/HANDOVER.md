# Handover

The game of [PLAN.md](PLAN.md) is built, from the prologue to the ending, with the back pages, the page for grown-ups and all six extras of the plan's last milestone. It was built on the branch `claude/build-v1` and merged into `main` through pull request 1 on 23 December 2026, when the owner said so. It is live at <https://spawvn.github.io/calcu-sketch/>.

**The unattended run is finished** (23 December 2026): every milestone of the plan is ticked, and the last code commit passed CI in both browsers. The builder merged nothing during the run; the pull request was merged afterwards, at the owner's word.

This note starts with what only a real iPad and a real player can show, because that is the work that is left. After it: what was built, what was not, what is known to be imperfect, the numbers from the acceptance checks, and a picture tour.

## 1. First: what only a real iPad can show

Nothing below could be checked by the build. The simulator has no Pencil, no real voices, a Mac's speed, and no child.

| | When | Time | What |
|---|---|---|---|
| 1 | First thing | 15 minutes | One-time iPad settings: Settings → Multitasking & Gestures → Full-Screen Apps; turn off the Pencil corner swipes (screenshot, Quick Note); if strokes ever drop while drawing, turn off Scribble. Open the address in Safari on the iPad and add it to the Home Screen. Draw with Pencil and finger: lag, line quality, a palm resting on the screen. Draw something, force-quit, reopen: still there? Hold the gear on the cover for three seconds to open the page for grown-ups. Save a backup to Files. Under "About this iPad": press the speech test (is there a Dutch voice, and is it bearable?), run the speed test, and copy the device report. |
| 2 | Same sitting | 10 minutes | Play the prologue and one page. In the Tulip Fields (the debug panel at `?debug` jumps there), compare the written division layout with the textbook's own worked example: same lines, same words? Open the page for grown-ups: can a parent see in a minute where a player stands? |
| 3 | After the fixes from 1 and 2 | One sitting | A first play session with a child from the target group, an adult watching: the prologue and a page or two. Before it, a fluent Dutch reader has skimmed the Dutch text (`src/i18n/nl.ts`, about 460 lines). |
| 4 | A week or so later | 2 minutes | Save a backup. The answer log in it lets the difficulty be tuned from real play. |
| 5 | Any time | 3 minutes | Listen to the music. A new game starts with it on (decision 239, 25 December 2026); a game begun before that keeps it off until the button with the music note on the cover is tapped (or the page for grown-ups → Sound and voice → Music). It was written as notes, and nobody has listened to it on behalf of the build. Pleasant: leave it on. Not pleasant: one tap on the note and nothing is lost; say so, and the default goes back to off. No tune at all: the device report on the page for grown-ups has a line "Music" that says whether notes are being handed out and whether the audio clock runs. |

Device reports and backup files are passed on privately. They never go into this repository: it is public.

**What the first check is likely to change.** Each of these sits in a small module of its own, so it can be retuned without touching the game:

- **The pen** (`src/draw/capture.ts`). Whether the Pencil reports pressure (the game decides by itself and works either way); whether a resting palm is ignored well enough (the rule: once a pen has drawn, a touch wider than 80 points is a palm and fingers do not draw; the width of a real palm is a guess until measured); how far the line trails the Pencil's tip.
- **Taps** (`src/platform/taps.ts`). Whether 450 ms and 64 points is the right reach for the echo of a double tap: too short and a second tap still presses what the first one opened, too long and a quick, deliberate tap on the same spot of the next screen is lost. And whether the buttons and the keys are safe from the hand that holds the Pencil without ever refusing a thumb.
- **The voice** (`src/platform/voice.ts`, `src/platform/speech.ts`, `src/app/talk.ts`). Stip's recorded voice ([VOICE.md](VOICE.md)) has only been played in browsers on a Mac and on the simulated iPad, and its words were checked by a speech recogniser, not by ear. To hear on a real iPad: whether it starts promptly, whether it is loud enough beside the sound effects, whether any line sounds odd, and whether it still talks with the network off once the grown-ups page says the whole voice is on the device. The device's own voices are the other choice: which are installed and how they sound is for the device to show too. Every line is also a caption.
- **Speed** (the speed test under "About this iPad"). The pass mark is 95% of frames at 8 ms of script time or less and under 2% late frames, with a hundred living drawings on screen. The Ink Tower paints its whole page at every frame since it fills it ([DECISIONS.md](DECISIONS.md), 199); it was looked at in the browsers only, so whether the climb is smooth on the device is to be seen.
- **The band at the bottom** of the installed app: on the simulated iPad the window of an installed web app is 32 points shorter than the screen ([DECISIONS.md](DECISIONS.md), 32). The game lays itself out in what it is given. Whether the real device does the same is to be seen.
- **Storage.** "About this iPad" says whether the device has promised to keep the game's storage for good. From the Home Screen it should say yes.

**Watching a play session.** Does the player know what to do without help? Where do they hesitate? Do they think first, or guess and fix? How long do they draw before the maths starts? Which jokes land? Any sighing or random typing? Do they ask to go on? Afterwards, save a backup and pass it on privately.

## 2. Choices that are still open

None of these blocked the build. Each has a default in place.

| Choice | The default that was built |
|---|---|
| The textbook layout to match | The *splitsen* form with the little roof, as in De wereld in getallen and Pluspunt. The written layout is one replaceable piece (`src/mechanics/cut.ts`, the card). |
| Which Apple Pencil to tune for first | None in particular: pressure is used once a pen has shown it has any. |
| A fluent Dutch reader | Not done. The Dutch was written and re-read by the builder only. |
| An open-source licence | None. |
| Music | Built. A new game starts with it on; a game begun before 25 December 2026 keeps it off until the note on the cover is tapped (section 1, row 5; decision 239). |
| Which food is cut where | A cake in the place's colour, a bar of chocolate in the Ink Castle, a loaf in the Leftovers; fish (which are carried and never cut) and cheese for the boats. One kind per place, set in `src/scenes/play.ts` (`FOOD`) and drawn in `src/scenes/art/food.ts`; the lines that name a food are the page intros ([DECISIONS.md](DECISIONS.md), 204). |
| How strict the gates between places are | As the plan wrote them. In the simulations a typical learner meets a detour page after the Polder or the Canals more often than not ([DECISIONS.md](DECISIONS.md), 42). If real play shows that this drags, the thresholds are in `src/core/tuning.ts`. |

## 3. What was built

- **The story**: a prologue and five places, each with four pages and a boss: 26 pages, plus a detour page per place for the facts that are not ready. Stip (Dot in English) narrates; every line is a caption and, where the device has a voice, spoken.
- **Stamp** (multiplication) at three levels of support: See (the rows are stamped out), Half-see (part hidden under a sheet of paper, or a strip with the small sum), Bare (the sum alone). Tables to 10 × 10, stacks of ten and a hundred (`4 × 30`, `3 × 700`), split rows (`6 × 14`, `4 × 67`), and Stip's ladder.
- **Cut & Share** (division): facts as a bucket of fish shared between boats, in both meanings (so many boats, how much in each; so much per boat, how many boats); tens and hundreds as a wheel of cheese in stacks (`120 : 4`); and the full method in five levels, from dotted lines that show where to cut, through choosing the cut, working out what is left and writing it the school way, to a single answer box. What is cut is food (a cake, a bar of chocolate, a loaf) and the shares go to the player's own creatures; two and three chunks, up to `936 : 4`, the one sum where the thing cut has a face: the Evil Eraser, who is rubber.
- **Wrong numbers are acted out**, never just marked: too few leaves empty places, too many stand outside, a chunk the divisor cannot share leaves something over, a share that is too big runs out before the last flowerbed, and so on. The same sum then comes back. Hints go through a fact the player knows, then small steps, then the answer is shown and typed.
- **The learner model**: six strength boxes per fact with spaced returns, support that fades per fact, placement probes at the start so known tables are not taught again, gates and detours between places, a page builder that mixes new, shaky and strong facts, and a "that was hard work" ending that swaps in easy wins.
- **The back pages**: the Leftovers (four pages on remainders, `26 : 4 = 6 rest 2` up to `826 : 9 = 91 rest 7`), a page of the day with Stip's joke and a new trick for the creatures, and the Creature Club.
- **The Monster Workshop** (the first extra, in the back pages after the story): the player draws a monster, and says how big its cake is to be (small, big, giant). The monster stands on a workbench, hungry; the cake is iced in the monster's own colour, is cut and shared out between the monster's family, and the monster is tamed when the last share is added up. A tamed monster lives in the Creature Club. Every monster is a new drawing.
- **The Ink Tower** (the second extra, also after the story): an endless climb, one sum a floor, each kind of sum a little harder than the last. No timer. Three spare ink drops each absorb a mistake; the fourth mistake opens a parachute, and the game tells the height reached and keeps the best one. A climb waits while the player looks elsewhere.
- **Stip's homework** (the third extra, also after the story): a sheet of ruled paper with a division Stip has worked out, one line of it wrong. The player taps the line that is wrong and types the number that should stand there. A tap on a line that is right costs nothing: Stip says the check that shows it is right, and the line gets a tick; after two such taps he sees his slip himself, and after two wrong numbers the right one is shown. The sheet is then written out right from the slip down. The sheets go round the kinds of division the player has met and three kinds of slip; only the count of sheets put right is kept.
- **Little movements** (the fourth extra): Stip breathes and blinks, hops at a right answer and droops at a wrong one; what he says rises into his bubble; a new sum lands on the desk and a right answer pops in its box; the back pages' tiles come up one after the other; a stamp raises dust and a full row thumps the page by two points. Calm mode on the page for grown-ups switches all of it off.
- **The puppet workshop** (the fifth extra, in the studio from the start, for the hero, a helper, a monster or any drawing brought to life): a button puts a faint mannequin on the page, and the head and body, each arm and each leg are drawn as parts of their own. A limb hangs from the end of its lines nearest the body, so the drawing may be any shape, anywhere on the page. When the workshop closes the puppet walks a little way on its legs, throws its arms up, waves, and walks back; from then on it walks and cheers like that everywhere in the game. The picture is never changed: a line only remembers which part it is, and that survives undo, a reload and a backup.
- **Music** (the sixth extra; a new game starts with it **on** since 25 December 2026, and the note on the cover or the page for grown-ups switches it): a quiet loop of eight bars made in code, no files. The grey world has a music box alone; every boss that gives a colour back brings one more instrument in: bass, pad, plucked strings, bells, a shaker. Nobody has listened to it on behalf of the build: the score is tested as data (the tune keeps to five notes, nothing is lower than a tablet's speakers can play, an instrument is only ever added), and the browsers are tested for when it plays and when it does not. Whether it is pleasant is for a person to say; section 1.
- **Drawing**: the studio (pen, marker, eraser, googly eyes, sixteen colours, three sizes, undo, redo, "surprise me"), prompts in the story (a helper, the hero, a name, a spot for the cows, a boat, a tulip, a crown and more), free pages, save as a picture, and "bring to life" for three sums.
- **Keeping things safe**: every stroke and every answer is written at once; the game resumes a page where it was left; one backup file holds everything; before anything is replaced a copy is kept on the device and can be put back; a waiting update is put in only on the cover or the map; the game never starts empty over data it cannot read.
- **The page for grown-ups**: this week, the ladder of six skills, the times-table grid with each fact's history, where slips happen in the division method, the trickiest facts; settings for language, sound, voice, left-handed layout, calm mode, school notation, known tables, tables to practise first; backups and kept copies; the speed test and the device report; chapter unlock and start over.
- **Offline**: 20 files, 664 KB. Nothing is fetched while playing.
- **Changed after the run**: the first screen's backup button says who it is for ("Played before? Restore a backup"); a cow's spots lie loosely on her, each turned its own way; the cows' page ends with a herd of three spotted cows instead of a crowd of loose spots; the row at the top of a page is stars, not blobs of paint; an empty answer box stands level with its sum (decisions 167 to 171); the villain is the Evil Eraser, a block of rubber with horns, fangs, a tail and a purple mist, who rubbed the colour out of Scribbleland and is tame once he is cut down to size (decisions 172 to 174); and, from a review of the whole game after the run, what Stip says about a wrong number follows what is on the page, and every line was read through in both languages (decisions 175 and 176).

How it was built, and why where the plan was silent: [DECISIONS.md](DECISIONS.md), 202 entries.

## 4. What was not built, and why

- **Nothing of milestone 11 was cut.** The Monster Workshop, the Ink Tower, Stip's homework, motion polish, the puppet workshop and music are built (section 3). Music was built switched off, as the plan says, because nobody had heard it; since 25 December 2026 a new game starts with it on, by the owner's decision (239).
- **Device tuning.** Everything in section 1.

Nothing from the plan's never-cut list is missing: backup, migrations, both languages, the page for grown-ups and remainders are all in.

## 5. Known to be imperfect

- **The Dutch has not been read by a fluent Dutch reader.** Jokes and puns most of all.
- **The top edge of the installed game can be blurred under the clock and the battery.** The system does that to what a Home Screen web app draws there. On iPadOS 27.3 its band is as tall as the status bar and the page of the sketchbook starts below it; before 27.3 the band reached lower, over the top of the page. What was measured, and what could be done for an iPad that cannot be updated: [STATUS.md](STATUS.md), "Known issues".
- **Below about 700 points of width** (a phone, a narrow Split View) the studio's toolbar gets cramped: everything is there and nothing overlaps, but buttons fall under 44 points. Not a target size.
- **Speech bubbles** write a long line smaller (down to 14 px) rather than letting it run out. The longest lines, the boss introductions, are small on the play page in landscape.
- **The first sums of a new game are deliberately easy** (`1 × 7`, `2 × 2`): they are the placement probes, and a player who knows the tables moves past them in a page or two. A grown-up can also tick the known tables on their page.
- **The simulated learners are scripts**, not children: the difficulty curve is tuned against them and will want retuning from the first real answer logs.
- **Three small things the independent read of the save code left open**, none of which can lose anything: the check that decides whether saved data can be read looks at the learner record only as a whole, not field by field; the date of the first launch is written before that check has run; and throwing a free page away (a long press) has no undo.

## 6. The numbers

The acceptance checks of [PLAN.md §7.5](PLAN.md), run on the build of 23 December 2026. Rows 1, 2 and 7 are run again after every extra, and give the numbers of the last one.

| | Check | Result |
|---|---|---|
| 1 | Type-check, lint, unit tests | Clean. 490 unit tests in 32 files pass. |
| 1 | End-to-end tests, Chromium and WebKit, against the production build | 71 scenarios in each browser, 142 runs: 137 passed, 5 skipped by design (the picture tour is made on request; the speed test is Chromium's; the test of a place that is not released has nothing to refuse now that the whole story is). |
| 1 | Build check on the offline list | 20 files, 664 KB, none over 2 MB |
| 1 | CI, the live site and its version | Green for the last code commit (`709caf6`) in all four jobs, with no test tried twice: check and build, Chromium (6 minutes), WebKit (16 minutes), deploy. The end-to-end tests run as one job per browser. WebKit paints without a graphics card on the CI machine and is about five times slower there than on a desk machine: for the commits before, its job took half an hour, once passed only because a bot that ran out of its time was tried again, and for the music commit failed on two tests that ran out of time. Nothing was wrong in the game. The tests now ask less of that machine and are given more time on it, and the ones that timed a movement between two looks from outside measure it over game time instead ([DECISIONS.md](DECISIONS.md), 166). GitHub runs the newest commit of the branch and skips the ones pushed while a run was going, so not every commit has a run of its own. The commits after `709caf6` change only notes like this one. Since the merge the site deploys from `main`. The live site reports the commit it was built from, and was opened in the simulated iPad's Safari on the music commit's build: the page that shows how to install it, then the first launch. |
| 2 | A bot plays the whole story, then the Leftovers, the page of the day, three monsters of its own drawing in the Monster Workshop, one of every size, the Ink Tower (thirty floors up, through every kind of sum, and down by parachute) and three sheets of Stip's homework (four for the bot that is often wrong: taps on lines that are right, wrong numbers, numbers shown) | In Chromium and WebKit; in Dutch and in English answering always right; in Dutch answering wrong about one time in three, with hints. The English bot first draws its hero as a puppet in the workshop and plays everything with it; the Dutch bot plays everything with the music on, and ends with all six instruments. No page could not be finished. |
| 3 | Simulated learners play the whole story through the core | Seven scripted learners (one who knows everything, a typical one, a struggler, a guesser, one who repeats the last answer, one who copies the picture, one who swaps digits), 2,000 whole stories each. All eight checks pass: every story ends, nobody is ever stuck, the typical and the struggling learner stay in the planned band of first-try answers, guessing and copying never count as mastery, at least 60% of adventure time is maths. |
| 4 | Cold start offline, reload in the middle of a page, saves of earlier milestones, an update with a save in place | Tests in both browsers: a save from the release comes in as a backup, survives a cold start and its open page plays out; a page survives a reload in the middle; a new version waits while a page is played and is put in on the map without losing an answer, at once on the cover, and never in the studio. Unit tests load the saves of the first milestone and of the release and play them on. By hand on the simulated iPad: the next row. |
| 5 | The simulated iPad (A16) | Done by touch, on the build of this note. The icon and the name on the Home Screen are right. A game left suspended in the middle of a Polder page, on a build from early in the run, came back on that page and took the new build by itself on the map. A page of each verb was played with a finger: stamps in the Polder, a monster shared between boats, a cut in the Tulip Fields. The game was quit in the middle of a page of the Ink Castle and the server stopped: it started with no network, and the page came back on the same sum with its paint. The back pages, the Creature Club, a chapter unlock and the page for grown-ups were opened; the device reports its storage as kept for good. Turning the iPad in the middle of a scene lays the page out again. **Found and fixed:** the scratch paper opened and could not be written on ([DECISIONS.md](DECISIONS.md), 133); the game started on a white screen, and now starts on a picture of the desk (134; a copy that is already on a Home Screen keeps the white screen until it is added again). **Found and left:** the simulator's own speed test, 8 frames a second with a hundred drawings, which measures a simulator that paints without a graphics card (135). Not possible there: the Pencil, real voices, real speed. Of the extras, the puppet workshop was done by touch in Safari on the last build: the mannequin, the body, each arm and leg from its own button, and the walk when the workshop closes. The other extras are screens of buttons and were played in WebKit by the tests, not on the simulator. |
| 6 | Speed test, a hundred living drawings, Chromium with the processor slowed four times | Passed: 514 frames in ten seconds, 1.4 ms of script time for the middle frame, 2.0 ms for the frame that 95% are quicker than, 0.4% late frames. Unslowed: 60 frames a second and no late frames. The pass mark is 8 ms and 2%. This is the build machine; the iPad's own numbers come from the same test under "About this iPad". |
| 7 | Every scene, act-out, the studio and the page for grown-ups looked at as pictures | 9 variants: 1180 × 820 and 820 × 1180 in Dutch and English, 1024 × 768, 1366 × 1024, 1133 × 692, 1280 × 690, 600 × 800. 198 pictures with the back pages' extras and the puppet workshop. Found and fixed: a count of one ("1 kunstjes"), and the cover's panel running off both edges at 600 × 800. |
| 8 | An independent read of storage, migrations, backup and the learner model for lost data and stuck players | No dead end: 4,640 pages played at random could all be finished. Seven ways to lose something by doing things in an unlucky order, each shown with a script, each fixed, each now a test (`tests/unit/app-safety.test.ts`): what a page earns waited for the green button (the ending, a boss's trick, the page of the day); "surprise me" could take the player's own drawing; two kinds of page shared one place and could cost each other their progress; start over went ahead without its copy, and three in a row pushed the real game's copy out; doing a chapter again after the ending shut the back pages; a start-over copy put back took the drawings made since; a detour could be counted twice. See [DECISIONS.md](DECISIONS.md), 122 to 132. |
| 9 | Every Dutch and English line read | Both files read in full, and the lines in place on the pictures. Fixed: Stip named in an English line, a button quoted by a name it does not have, three words for "backup" in Dutch, one unused line, "Omkeer" for a flip. |
| 10 | An independent read of the repository, its history, the pull request, the Actions logs and the site, as a stranger looking for a real person | Nothing found that names or describes a real person. Three sentences of the plan that read as "built for one child" were reworded; the game's kept-copy files were added to the ignore list; a test now checks that every save file in the repository is a scripted fixture. |

## 7. The picture tour

Every drawing in these pictures is a stand-in the game draws itself, and the player is a script. They are made by `tests/e2e/tour.spec.ts`.

| | |
|---|---|
| ![The cover](tour/land-nl-cover.jpg) The cover: two doors, the back pages, and the gear for grown-ups | ![First launch](tour/land-nl-language.jpg) First launch asks one thing |
| ![Add to Home Screen](tour/land-nl-install.jpg) In a Safari tab the game first shows how to install it | ![The map](tour/land-nl-map-start.jpg) The map: grey until it is painted |
| ![A wrong number in the Polder](tour/land-nl-stamp-wrong.jpg) Stamp, the Polder. Too many were typed: the extra ones have no place | ![The Canals](tour/land-nl-boats.jpg) Cut & Share, the Canals: a tub of fish, shared between the boats |
| ![The Cheese Mountains](tour/land-nl-cheese.jpg) The Cheese Mountains: stacks of ten | ![The Tulip Fields](tour/land-nl-cut.jpg) The Tulip Fields: too big to share in one go. Where to cut? |
| ![An unfair cut](tour/land-nl-cut-unfair.jpg) A cut the flowerbeds cannot share fairly: something is left over | ![A share that is too big](tour/land-nl-share-too-big.jpg) A share that is too big: the ink runs out before the last bed |
| ![The written layout](tour/land-nl-total-with-layout.jpg) The shares are added up; the card is the workbook's layout | ![The Evil Eraser](tour/land-nl-evil-eraser.jpg) The Ink Castle: stairs and locks before the Evil Eraser is cut |
| ![The ending](tour/land-nl-ending.jpg) The ending: the Eraser is small and tame | ![The map, painted](tour/land-nl-map-end.jpg) The map when every page is painted |
| ![The back pages](tour/land-nl-back-pages.jpg) The back of the sketchbook | ![The Creature Club](tour/land-nl-creature-club.jpg) The Creature Club: a poke, a trick |
| ![The Leftovers](tour/land-nl-leftovers.jpg) The Leftovers: what nobody can share goes into Stip's jar | ![The Monster Workshop](tour/land-nl-workshop.jpg) The Monster Workshop: a monster of the player's own, and three sizes of cake for it |
| ![A monster's cake](tour/land-nl-workshop-cut.jpg) Its cake is cut and shared out between its family; the monster on the bench looks on | ![A tamed monster](tour/land-nl-workshop-tamed.jpg) Tamed: it lives in the Creature Club from now on |
| ![The Ink Tower](tour/land-nl-tower-high.jpg) The Ink Tower: twelve floors up, one drop gone | ![Landed](tour/land-nl-tower-landed.jpg) Down by parachute: the height reached, and the record |
| ![Stip's homework](tour/land-nl-homework-found.jpg) Stip's homework: one line ticked as right, the slip found, the right number typed | ![The sheet put right](tour/land-nl-homework-right.jpg) Put right: the lines under the slip are written again |
| ![The studio](tour/land-nl-studio.jpg) The studio | ![The puppet workshop](tour/land-nl-puppet-workshop.jpg) The puppet workshop: the mannequin under the drawing, the right leg in hand |
| ![The puppet waves](tour/land-nl-puppet-waves.jpg) The workshop closed: the puppet has walked aside and waves | |
| ![My drawings](tour/land-nl-my-pages.jpg) The player's own drawings: bring to life, save as a picture | ![For grown-ups](tour/land-nl-parent.jpg) The page for grown-ups: this week and the ladder |
| ![The times-table grid](tour/land-nl-parent-grid.jpg) The times-table grid | ![Settings](tour/land-nl-parent-settings.jpg) Settings |

Portrait, and English:

| | |
|---|---|
| ![The cover in portrait](tour/port-nl-cover.jpg) | ![A cut in portrait](tour/port-nl-cut.jpg) |
| ![The layout in portrait](tour/port-nl-total-with-layout.jpg) | ![The studio in portrait](tour/port-nl-studio.jpg) |
| ![The cover in English](tour/land-en-cover.jpg) | ![The map in English](tour/land-en-map-start.jpg) |
| ![A cut in English](tour/land-en-cut.jpg) | ![The back pages in English](tour/land-en-back-pages.jpg) |
| ![For grown-ups in English](tour/land-en-parent.jpg) | ![The Monster Workshop in portrait](tour/port-nl-workshop.jpg) |
| ![The Monster Workshop in English](tour/land-en-workshop.jpg) | ![A monster's cake in English](tour/land-en-workshop-cut.jpg) |
| ![The Ink Tower in portrait](tour/port-nl-tower-high.jpg) | ![The Ink Tower in English](tour/land-en-tower-high.jpg) |
| ![Stip's homework in portrait](tour/port-nl-homework-found.jpg) | ![Stip's homework in English](tour/land-en-homework-found.jpg) |
| ![The puppet workshop in portrait](tour/port-nl-puppet-workshop.jpg) | ![The puppet workshop in English](tour/land-en-puppet-workshop.jpg) |

## 8. Picking the work up again

[CLAUDE.md](../CLAUDE.md) has the rules, the commands and how the work is done; [STATUS.md](STATUS.md) opens with the work that is in hand; [DECISIONS.md](DECISIONS.md) has the reasons; section 10 below is the state after everything that came later. Three things worth knowing first:

- **Tuning lives in one file**, `src/core/tuning.ts`: box rules, time limits, gates, page lengths. The simulated learners (`SIM_RUNS=2000 npx vitest run tests/sim`) show what a change does before a child meets it.
- **A save from this release must always load.** `tests/fixtures/save-schema-1-release.json` is a game left in the middle of a division; the tests load it and play it on. A change to the save format needs a migration in the list in `src/core/savefile.ts` and a new fixture.
- **The release list** (`src/content/release.ts`) decides what the live site opens. Unfinished work stays behind `?debug`.

## 9. The journeys of groups 6, 7 and 8

Added on 24 December 2026, in one unattended night, and merged into `main` the same night. The plan is [GROUPS.md](GROUPS.md);
the choices are [DECISIONS.md](DECISIONS.md), 210 to 216.

**What it is.** A second way into the sketchbook, beside the story. The button "Rekenreis" on the cover asks
for the player's group once and then opens that group's journey: seven places for group 6, eight for groups
7 and 8, one for each line of the school year (large numbers, written sums, fractions, decimals, percentages,
ratios, measuring and time, tables and graphs). A place is a row of pages that open one after another and
ends with a page that mixes everything it taught; the places themselves are all open from the start. There
are 200 pages: 53 for group 6, 76 for group 7, 71 for group 8. A page gives one to three stars, and can be
played again for more.

**How it is made.**

- 54 skills in eight families (`src/core/skills/defs/`), each with levels. A skill makes an exercise from a
  seed: a story line, a picture, and one or more steps that each end in a typed number. Every step has a
  hint made of smaller sums and a line for the wrong numbers that are typed most.
- Twelve kinds of picture (`src/mechanics/models/`): the strip, the ratio table, the number line, the
  place-value chart, the written sum on squared paper, grid paper for area, a box of blocks, graphs, clocks,
  the unit stairs, a sum worked out line by line and a number in digit cards (the last two were added
  later the same day, with the empty number line: [DECISIONS.md](DECISIONS.md), 217 and 218). A picture is data that a painter draws; the numbers the player types land in it.
- The pages are data (`src/content/journeys.ts`). A new group is a new list of places there.
- Nothing of an existing save is rewritten ([GROUPS.md](GROUPS.md), section 5).
- On the page for grown-ups: the group can be changed, and "all pages open" lifts the one-after-another
  rule, for a player who is further on at school than the game knows.

**How it was checked.**

- Unit tests for every skill at every level over many seeds: the answer is the answer of the sum that is
  shown, hints end in the answer, every text exists in both languages (`tests/unit/skills-*.test.ts`,
  `tests/sim/skillcheck.ts`).
- A second model read all 54 skills as a teacher would, in Dutch: 118 findings (17 wrong, 44 confusing, 57
  polish), none of them a wrong answer. All were fixed and most got a test.
- End-to-end tests in both browsers: the way from the cover to a page and back, stars, a reload in the
  middle, the group switch, decimals typed with the comma key, and every picture drawn empty, half filled
  and filled (`tests/e2e/journey.spec.ts`).
- By eye: every picture of every skill and level in the gallery (`?debug&screen=gallery&skill=frac`), and a
  picture tour in which a script plays the pages of every place of every group
  (`TOUR=<folder> TOUR_PAGES=all npx playwright test tests/e2e/journey-tour.spec.ts --project=chromium`).
  Pages were also played by hand in the browser and on the simulated iPad.
- `npx vite-node scripts/dump-skills.ts <skill id> [seeds] [nl|en]` prints what a skill asks, for reading.

**What only real players can show.**

- Whether a place follows the order and the pace of the school year closely enough, per group.
- Whether a page is the right length, and whether three stars are within reach.
- Whether the hints say what a teacher would say. They follow the usual Dutch way of working (the strip,
  the ratio table, 1% and 10% first, written sums with columns), not one school's own sheets.
- How the pictures read at arm's length on the iPad: the small labels on graphs and number lines.

## 10. Where things stand on 24 December 2026, late evening

The game has grown since the run that built it. This section is the map of what came after, for whoever picks the work up.

**How changes go in.** Each change is a small pull request. CI checks it, tests it in Chromium and in WebKit, and a merge into `main` puts it on the site a minute or two after the "Check and build" job. `version.json` on the site names the build that is live. The game looks for a new version whenever the cover or the map is reached and puts it in there, so a player gets an update by going back to the cover.

**What went in, in order.**

| Pull request | What |
|---|---|
| 1 | The whole game of the plan (sections 1 to 8 of this note). |
| 2 | CI checks and tests every pull request; only `main` deploys. |
| 3 to 5 | The first screen says who the backup button is for; cows with natural spots and a herd at the end, stars for progress, a level answer box; the villain is the Evil Eraser. |
| 6 to 9 | A review of the whole game by the builder and a second model: Stip's lines, the maths, touch, the screens ([DECISIONS.md](DECISIONS.md), 175 to 202). |
| 10 | Food on the division pages: nothing with a face is cut, except the Evil Eraser (203, 204). |
| 11 | The game looks for a new version on the cover and on the map. |
| 12 to 15 | The journeys of groups 6, 7 and 8 (section 9), then a picture on every journey page and the journey on the page for grown-ups. |
| 16 and 17 | The voice is not cut off by the game, and says a sum in words (219 to 221). |
| 18 and 19 | Stip's recorded voice in Dutch ([VOICE.md](VOICE.md); 222 to 227). |
| 20 | Gold stars; "surprise me" draws what the page asks for (228, 229). |
| 21 | Stip's recorded voice in English; "hm" and "dam" said in full; the count of the voice follows the language (230 to 232). |
| 22 to 24 | These notes for picking the work up; what was measured about the blur under the status bar, and how it ended (233). No change to the game. |
| 25 | A music button on the cover: one tap switches the music on or off (234). |
| 26 | A cow's spot is shown on a cow wherever it stands on its own; "My pages" is "My drawings"; a title under every drawing of the adventure (235, 236). |
| 27 | One way back: the arrow in the top left corner of the page on every screen; a question before a half-painted page of a journey is begun again (237, 238). |
| 28 | A new game starts with the music on; a game already begun keeps its setting (239). |
| 29 | The browser tests on CI run in Playwright's own image, so a slow package mirror no longer stops them (240). No change to the game. |
| 30 | WebKit's tests are divided over four machines on CI (241). No change to the game. |
| 31 | Fish go into the boats instead of pancakes, with their lines and clips (242); an idea for later is written down in [STATUS.md](STATUS.md). |
| 32 | The fish are drawn anew and sit in the player's boat; a tub of ten no longer turns into a heap for a moment (243). |
| 33 | [WHY.md](WHY.md) and [RESEARCH.md](RESEARCH.md): the idea behind the game, and a digest of the research. No change to the game. |
| 34 | The fish wait in a metal bucket, which does not look like a boat (244). |
| 35 | What to draw is read out, and so are the other bubbles beside a page: 79 new clips in each language (245). |
| 36 | A sweep for faults: an older copy never lands on a newer one, a drawing woken by its last sum stays awake, the pencil places eyes while the hand rests, no more "1 minutes" (246). |
| 37 | A drawing opened from the wall or the workshop has the arrow back, which leaves it as it was; Stip asks first when something was changed (247). |
| 38 | A new sum never stands under the question of the sum before. |
| 39 | More character in the pictures: five cows, the duck, the throne, whole cheeses, slices of cake, plates held up by two arms (248 to 251). |
| 40 | The player's scarecrow comes to stand in the tulips (252). |
| 41 | The bosses speak for themselves, and the story of Snurk and of the Evil Eraser makes sense (253, 254). |
| 42 | The bosses have recorded voices, one for each (255). |
| 43 | The flag is planted on the summit, the key opens the castle gate, and the hero wears the crown (256). |
| 44 | Every page of the story ends on a line of its own, recorded in both languages (257). |
| 45 | Practice sums share out cheeses, tulips, chocolates or bread rolls, by place, with their own spoken questions (258). |
| 46 | One detour is enough: the next place opens after it, also in a game that was waiting (259). |
| 47 | The lock has gates, which open, and the player's fish is captain of the first boat out (260). |
| 48 | The player's fish lives in the canal on the map and leaps when it is tapped (261). |
| 49 | Android tablets: the back gesture, a page about installing and words that fit the device (262). |
| 50 | Better pictures: the winking cow, the bridges, the castle stairs, the throne, the castle hill; the finished map is painted to its corners (263). |
| 51 | The player draws what hangs on the cable in the mountains, and the hero and the helper ride up in it (264). |
| 52 | Helpers dance under the flag and round the scarecrow, not copies of them (265). |
| 53 | The cable in the mountains rises to the right, and the cabins leave up along it (266). |

**What is open.** [STATUS.md](STATUS.md) starts with it. In short:

- Nobody has heard the whole voice. A speech recogniser checked the words of every clip in both languages; sample lines were heard before the voice was built. Odd stress, a breath or a change of tone would only be found by ear, on a real iPad.
- Play by real players of the three groups, and what it changes (sections 1 and 9).

Closed on 25 December 2026: the blur at the top of the installed game. It belongs to iPadOS before 27.3 and goes with an update of iPadOS; nothing in the game changed ([STATUS.md](STATUS.md), "Known issues"; [DECISIONS.md](DECISIONS.md), 233).

**The recorded voice, if a line changes.** A line of the game whose text changes has no sound until its clip is made: the game shows the caption and stays silent for that piece. [VOICE.md](VOICE.md) has the steps. The tools and the made clips live outside the repository, in a folder that git ignores (`private/voice-lab`, about 5 GB with the model): a Python environment with `mlx-audio`, `soundfile` and `numpy`; the model and the recogniser, which the scripts download; the lists `lines-<lang>.json`; and `clips/<lang>/` with every clip and `check.json`, the record of what was heard. If that folder is lost, the packed files in `public/voice/` still play, and everything can be made again from the repository in about three hours a language; the six English clips that were picked by hand ([VOICE.md](VOICE.md)) would need that care again. The voice itself is one tracked clip, `scripts/voice/stip.wav`.

**Things a new change tends to forget.**

- All text goes through `src/i18n/` in both languages, and a spoken line needs its clip made again.
- A unit that is new to the game (`hl`, `dag`) has to be added to `scripts/voice/for-model.ts`, or the voice reads its letters.
- A new skill of the journeys is read by `scripts/voice/lines.ts` by itself: it plays every skill, level and kind of support with many seeds and collects the lines.
- The save format: a change needs a migration and a fixture (section 8).
- The offline list: `npm run build` fails when a file is missing from it or is over 2 MB. The sound of the voice is not on it on purpose ([DECISIONS.md](DECISIONS.md), 223).
- The simulated iPad cannot be used while a voice job runs on the same Mac.

