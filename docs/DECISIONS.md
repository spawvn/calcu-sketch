# Decisions

Non-obvious choices made during the build, oldest first. [PLAN.md](PLAN.md) stays the source of truth for what is built; this file records how, and why.

## 2026-12-22

1. **npm, not pnpm.** No setup step in CI, one lockfile.
2. **No Preact preset for Vite.** JSX goes through Vite's own transformer with `importSource: 'preact'`. That keeps Babel out of the build. The preset's hot-reload extras are of no use to an unattended build.
3. **One coordinate system for the page.** Every scene is authored on a logical sketchbook page of 1000 × 1024 units. A single transform maps it onto whatever rectangle the layout gives the page, so nothing in the game depends on the screen size.
4. **Sketch shapes are SVG path strings.** The art kit (wobbly double lines, hachure, blobs; ported from `docs/art/style-frame.gen.mjs`) produces path data plus a style, and the canvas draws them through `Path2D`. Shapes are seeded, so they are stable from frame to frame and can be cached. "Line boil" is three seeds, cycled.
5. **Grey and colour are two cached layers per scene**, composited through a reveal mask, as in the style frame.
6. **The engine clock is injectable.** Tweens and timers read time from the stage, never from the browser directly. Tests and the bot can step it or fast-forward it, so a whole chapter plays in seconds.
7. **Everything testable lives in `src/core/`**, with no access to the DOM, driven by a seeded generator (mulberry32).
8. **A debug API on `window.__cs`**, present only with `?debug` or under test: jump to a page, set a learner profile, drive the clock, let a bot answer. The end-to-end tests use it.
9. **Storage is versioned from the first drawing (M1)**, not from M3: a schema number in a `meta` store, forward-only migrations, a snapshot before each migration.
10. **Deploys.** Every push of `claude/build-v1` (and later of `main`) that passes CI is deployed to GitHub Pages through `actions/deploy-pages`. The `github-pages` environment allows exactly those two branches.

## 2026-12-23

11. **The plan review.** Four independent readers and a second reader went through the plan before any game code was written. Their findings are folded into `PLAN.md`; the points below are where a judgment call was made.
12. **A fact and its turn-around are one item** (6 × 7 and 7 × 6), asked both ways round. That makes 36 multiplication items and 64 division items, and a chapter gate a child can actually reach.
13. **A repair never moves a fact up.** An item that comes back in the same page after a miss is practice, not evidence. This closes the route of typing anything, reading the gap off the act-out and collecting the credit on the return.
14. **One quick wrong answer is shaken off, not acted out.** It still leaves the next answer as a first try: nothing was shown, and a slip of the finger on the confirm key should cost nothing. A second one in a row is an ordinary miss.
15. **Divisions are graded by the size of the answer**, not by the digits of the number being divided: small splits (answers 11 to 29) in chapter 4, big splits (30 to 99) in chapter 5. That is how the textbooks grade them. Three-chunk monsters (536 : 4, 936 : 4) go beyond the textbooks and are the game's own finale, built up through the hundreds in chapter 3.
16. **Method level moves up after two clean problems in a row**, not three: with three divisions a page, a child who makes no mistakes then reaches each page's level on time.
17. **The daily page stays after the ending.** The story's own review slots carry review until then.
18. **Page time is the maths part of a page** (sums, typing, act-outs, hints). The five-minute stop is measured on that, never on the opening scene, drawing or idle time.
19. **The deploy needs only the fast checks.** End-to-end tests run on every push and report on their own, so one flaky browser test cannot keep a working build off the site.
20. **Usage readings stay out of the repository.** `STATUS.md` carries build state and hours worked only.
21. **Every write is committed by hand, at once.** A transaction left to finish by itself can be dropped when the page goes away in the same instant (seen in Chromium, in the test that reloads the moment a stroke ends). Each write now puts its requests and calls `commit()` in the same tick, with strict durability.
22. **A palm is a touch wider than 80 points, and only once a pen has been used.** The iPad reports the width of a touch as twice its radius, so a fingertip is 40 to 60 points wide; a lower limit would have refused real fingers. Before a pen is seen, every touch draws: a child without a Pencil must never be locked out. Only a real iPad can confirm the number.
23. **The marker is painted opaque on its own layer and laid over the page at 93%.** Overlapping marker strokes then look like one coat, not like stacked glass.
24. **"Surprise me" only on an empty page, or over an earlier surprise.** It can never replace something the player drew.
25. **An empty free page is not kept.** Opening a new page and leaving without a mark leaves nothing behind on the wall.
26. **Thumbnails are drawn when the wall is shown**, from the strokes, and never stored. One source of truth, nothing to keep in step.
27. **The way of moving can be picked for the hero, the helper and monsters**; a free page gets it when it is brought to life.
28. **When two copies of a drawing meet in an import, the one that loses is kept as a free page.** "Add the drawings" can therefore never lose a line, and adding the same file twice changes nothing.
29. **The font fallbacks (`.woff`) are on the offline list** as well as the `.woff2` files; `version.json` is the one file that is deliberately not, since it is how a running copy asks what is new.
30. **`?debug` skips the install page**, so the simulator and the tests can reach every screen in a Safari tab.
31. **The grown-ups page arrived in M1**, a milestone early, with backup, language and "About this iPad": the installed app has no address bar, so without it there would have been no way to read the device report or make a backup on the real iPad. The learning overview and the other settings join it in M3 and later.
32. **The installed app loses a band along the bottom, and lives with it.** On the simulated iPad (A16) an installed web app's window is 32 points shorter than the screen: the page starts under the status bar and a band of the same height at the bottom is outside what the page can draw on (tried: a taller stage, which is clipped; and the other status-bar style, which changes nothing). The band takes the page's background colour, so that colour is now the desk's edge and the band reads as desk. The layout keeps the page clear of the status bar through the safe-area inset (32 points at the top).
33. **A waiting update is applied on the cover only, after every pending write has finished**, and at once from "Update now" on the grown-ups page. The map joins the cover when it exists.
34. **The end-to-end test of backups runs through the grown-ups page**, not the debug panel: the panel's height depends on the machine's fonts and voices, and on the CI machine it covered part of the page the test draws on.

### The maths core (M2)

35. **The simulated learners' numbers were changed after the first run, the plan's thresholds were not.** With the first numbers the typical learner sat above the 92% band on every page (a child who knows about 33 of 36 facts and slips 5% of the time). Typical: slip 0.05 → 0.10, method errors 0.08/0.08/0.05 → 0.10/0.10/0.07, method practice 0.93 → 0.97. Struggler: slip 0.07 → 0.12. Unknown facts are modelled slower than the plan's range, which is the careful side for page time.
36. **Simulation assertions read as shares, not counts.** The per-page first-try band is checked on the mean per page across runs with a margin of three standard errors (one page has about 15 first tries). "More pictures and more repairs than typical" is compared per sum and per problem, since the struggler's pages are shorter. The copier's "about twice the actions" is asserted as 1.5 to 2.5 times typical's confirmed numbers (measured 1.7): the ease-off rule ends a copier's page early, and that rule wins. Page-time caps are asserted for the typical learner; bosses are left out because they have no time stop.
37. **Page length follows the player.** The learner keeps a running average of answer time against the timing table (`pace`) and of real page time against planned time (`overrun`), and the builder plans to both. Without it the estimate ignored misses, act-outs and half dabs, and a slow player's pages ran long.
38. **No multi-step sum starts in the last minute before a fact page's time stop**, so "no fact page over six minutes" holds over thousands of runs.
39. **While a page eases off, the rest of the problem in hand is shown step by step** (one confirm each). Before, a guesser could grind through a whole monster after the third shown answer.
40. **Repairs come back after two to four other items**, a pair or family is trimmed to its main sum when it would push the closing easy win off the page, and probes are pulled forward when dabs run short.
41. **Where the plan was silent, the core decides as follows.** Tens and hundreds sums are single-step facts with one support level per operation. A right answer in under a second finishes the action but moves no box; a wrong one that fast is shaken off as a guess. A hint puts the box at 2 at most, a shown answer at 1 at most. At most two repairs per item per page. A dab is whole only when every step was right at the first confirm. `wild` means more than twice the answer and more than the answer plus ten; `swapped` means the last two digits reversed; `extraZero` was added. The second placement probe is skipped when the first fails. A too-small quotient in front of a rest is accepted and judged with the rest. Method levels move up only on clean problems at or above the own level; remainder problems do not move them. The ease-off applies to bosses too, and a boss's finale waits for the last dab. Detours exist for chapters 1 to 4 and bring no new facts. Mini page, tower and workshop do not count as pages for due dates.
42. **The gates after chapters 1 and 2 are left as the plan wrote them, knowing what they do.** In the simulations most typical learners meet the detour there (0.85 detours after chapter 1 and 1.44 after chapter 2 per story), mostly because they have fewer than ten first tries without a picture by then, not because they got them wrong. The detour is one more ordinary page with its own joke, the story still ends (28.6 pages on average instead of 26), and more times-table practice early is the point of the game. The lever, should play show it is too much: `TUNING.gates.bareMin`.
43. **The parent page's "secure" is strict**: four of the last five answers without a picture right. The story asks each fact about three times, so the overview says "learning" for most facts until reviews and back pages have come round. That is §2's intent (the story introduces, the reviews finish).
44. **The core's saved shapes have no migrations of their own yet.** They carry `v: 1`; a learner saved before `overrun` existed gets the default. The whole save file is versioned by the storage layer's schema number, and the first release settles the shapes.

### Chapter 1 playable (M3)

45. **The first ten minutes are steps kept in the settings (`intro`), not a page of the story.** Each step is its own screen (a scene, the studio, the first stamp, the cover), so closing the app at any point resumes at the same step. The prologue's one sum is the story's page `p0`.
46. **Every times sum keeps its parade ground, also without a picture.** At Bare the ground is empty until the answer is typed; then the army arrives formed. A wrong number is acted out on it all the same.
47. **A page that the time stop ends gets its normal payoff.** Only the log knows it was cut short.
48. **The release list opens the prologue and chapter 1**; the map shows the other places in grey and says they are still being drawn.
49. **Drawings asked for by a page are asked once.** `PAGE_DRAWINGS` names them; the studio opens before the page the first time, and the ready-made doodle stands in when the player draws nothing.
50. **Test hooks.** `window.__cs` (only with `?debug` or under automation) can skip the first ten minutes, set the time every answer is said to have taken, and speed the stage up. The bots type on the real numpad's functions and tap through pauses the way a finger would.
51. **A fast-forwarded frame draws before it catches up.** The catch-up loop had a 12 ms budget that the frame's own drawing used up on a slow renderer, so game time crawled in the test browser at 2×. It now yields once before starting its budget.
52. **"Bring to life" is a page like any other**, three sums long, played on the sketchbook's own paper with the still picture waiting at the top. The drawing is marked alive the moment it wakes, not when the page is left. Hero, helper and the drawings made for the adventure are alive from the start: the flag is kept for free pages only.
53. **Sound effects are made in code** (short tones and noise through Web Audio), so there are no audio files to ship or license.


### The save format, after its independent review (M3)

A reviewer read storage, backup, migrations and the saved shapes without having written any of it. What it found was checked against the code and fixed; the choices that came out of it:

54. **A write that does not land is owed.** It stays in memory and goes out again, first, with the next write, when the app is hidden and when it comes back. A backup made in the meantime includes it. A ribbon tells the player ("this could not be saved yet") and goes away when the debt is paid. New work is never held back behind a debt that cannot be paid: if the write carrying the debt fails, the new part is sent alone.
55. **A connection the browser has closed is opened again**, once, for a read or a write. An installed web app that sat in the background is exactly where this happens.
56. **One answer is one transaction**: the learner, the page in hand, the story and the log lines land together or not at all.
57. **A page counts from its last answer.** The story moves on in that same transaction. "Turn the page" only puts the page down and gives the map its news (a detour, a new place). Closing the game during the celebration loses nothing.
58. **Two pages can be left open**: one of the story (`session`) and one of the others (`side`: bring to life, later the back pages). A side page never costs the player a story page that was half done.
59. **The game never starts empty over data it cannot use.** A store that will not open is tried three times; then, or when the data is from a newer version or cannot be read, a screen says so instead of the game, with "try again" and a backup. Nothing is written while it is up. "Play anyway, without saving" is offered only when the store will not open, and lasts until the app is closed. Only a browser with no storage at all runs without it unasked.
60. **Snapshot ids always rise**, whatever the device's clock says, so the snapshot just taken is never the one that makes room. The list of snapshots is kept beside them, so listing reads none of them. A migration that fails leaves the store read-only and does not take a second snapshot on the next launch: the first copy of the old data stays.
61. **A backup says which schema its data has** (the number on disk, not this version's) **and which game it is from**: `game`, a random name given when the game is first opened on a device. It says nothing about anyone. "Add the drawings" from another game's backup brings them in as free pages; its hero does not replace this game's hero.
62. **Undo of an import can itself be undone.** Putting a snapshot back first snapshots what is there and makes that "the last import", in the same transaction as the swap. Nothing drawn after an import can be lost by undoing it.
63. **Progress in a file is checked before it is put in.** A record that is there but is not what the game writes (`story`, `learner`, `session`, `side`, `settings`) makes the file "broken" and nothing is imported. Settings are checked value by value where they are read. A stroke with one bad number loses that point; the points after it keep their place.
64. **A free page is thrown away only if nothing was ever drawn on it.** Cleared or undone to white, its lines are one "redo" away, so it is kept and shown.
65. **A due day further off than the longest wait there is counts as due.** It can only have been set while the device's clock ran ahead.
66. **Lists whose positions are stored are append-only**: the steps of the first ten minutes (`settings.intro`), the order of tables in placement (`placement.table`), and the palette (a stroke stores a colour's position). Nothing is inserted or reordered after the first release. A `PageSession` embeds its page and its problems: its `v` goes up whenever a shape it holds changes, and an open page with another `v` is refused (see 59), never half-read.

## The Cheese Mountains (M5)

67. **Tens and hundreds are stacks with their number written on them.** A stack is never counted: `4 × 30` is four rows of three stacks that each say 10. At See the stacks stand ready on their seats (there is nothing to stamp), the right number puts the running count beside every row, and a number that is too small makes the stacks it does not reach turn pale.
68. **A monster of tens or hundreds is always shared out**, never measured: `120 : 4` at See is a monster with twelve stacks of ten beside it, four in a row, and one tap deals one stack to every boat. Its caption reads `12 × 10`. At Half-see the small sum is on the taped strip (`12 : 4 = 3`), as it is for times.
69. **In the mountains the player's boats hang from a cable.** No new vessel is drawn for chapter 3: the boat from the Canals is the gondola, and Stip says why.
70. **A split multiplication is one picture for its three steps**: the tens as stacks on a yellow ground, the ones as the page's stamp (the snack the player drew) on a blue one. Each part's number lands under its block, and the total slides the two together. Only the whole sum paints a dab.
71. **Stip's ladder is filled in from the bottom**: 10 × to 50 ×, then 100 × and 200 ×. The rung in hand has the coral outline; the page's sum box asks for that rung.
72. **De Kaasbaas's tower has one wheel for every sum on his page.** A finished sum rolls the top wheel down to the market and he sinks by one wheel, so the tower is the page's progress.
73. **With no page left to play, the map says "still being drawn" rather than yawning**: "the rest tomorrow" is an odd thing to say when there is no rest.

## The Tulip Fields (M6)

74. **The cut picture always follows the maths.** After every step the view is put where the core's state is (`CutView.sync`); what a right answer changes and what a wrong one acts out are movements on top of that. A page picked up in the middle of a sum therefore looks exactly as it was left.
75. **Notches are dotted lines across the monster**, each at its share of the monster's width, with the number above. The pencil cuts where the typed chunk ends.
76. **A chunk shows the stolen colour on its cut face** (the chapter's colour) and keeps the place of its turn in the row, so the row reads in the order of the cuts.
77. **The written layout is a taped card beside the monster**, every `=` in one column, the roof under the number it cuts and a second roof under what was left. The box in hand is coral; blanks still to come are thin lines. It is drawn from the core's layout lines and nothing else, so school notation (§4.2) stays a matter of swapping this one drawing.
78. **A cut is asked with a pair of scissors and the box**, the sum small above it. `52 : 4 = ▢` is never shown while the box means "the chunk".
79. **Stip's ladder is a button in the corner of the page** at levels 2 and 3. Tapping it opens the rungs that fit; tapping again closes them. Opening counts as using the tool.
80. **Scratch paper is a lined sheet over the page**, opened from the corner of the sum card. What is scribbled stays while the sum is on the page and is thrown away after; nothing on it is read, judged or stored.
81. **A wrong total never shows the right one.** The typed number wobbles and trails off; the count does not run on to the answer.
82. **While what is left is being typed (level 3) the chunk is already off** and the monster's belly shows a question mark. A wrong number goes on the balance with the chunk, against the monster as it was.
83. **Mijn & Dijn have one hat**, and it changes heads with every finished sum. They leave together with the hat between them.

## The Ink Castle and the ending (M7)

84. **The Great Blot is the monster of his own last sum.** He sits on his castle in mud brown with 936 on his belly while the stamps and shares are done; for `936 : 4` he comes down onto the page and is cut like any other monster, at the player's own level. Afterwards he is back on the wall: small, smiling, and every colour in turn.
85. **Four stairs and three locks stand under the castle wall** on his page: one for every sum before the cut. A finished sum colours a stair or opens a lock, so the row is the page's progress and the plan's "stamp to climb, share to open the locks" is in the picture, not only in the words.
86. **The ending is a story scene, not a page**: the castle in colour, four lines from Stip, and everything in the player's sketchbook walking past from right to left for as long as the scene is open. It can be skipped like every scene. It comes once, after the Great Blot's page; the map afterwards keeps the small rainbow Blot on the castle and the hero beside it.
87. **A key and a crown are the Ink Castle's drawings**: the key at the gate (it is the stamp of the castle's review sums), the crown before the Great Blot (it is what the finished page is stamped with).
88. **Stip's bubble writes a long line smaller** instead of letting it run out of the bubble. The sizes go from 23 px down to 14 px; lines are still written to fit at full size where they can.
89. **The first-cut prompt names the dotted lines only when there are some** (level 1). From level 2 on it asks for "a chunk the divisor can share easily".
90. **The `=` column of the written layout moves right when a line needs the room** (three shares added up), so no line runs off the card.

## The back pages (M8)

91. **The back pages are one screen behind a third button**, "Achterin" / "Back pages", on the cover and on the map. It has three tiles: the Creature Club, today's page and the Leftovers. A tile that is not open yet stays in view, greyed, and says "after the story", so the player can see what is still to come.
92. **A remainder is a few drops nobody can share.** In the Leftovers they pop out of the last chunk (or stay behind when the cuts leave less than the divisor), wait beside Stip's jar while the rest of the sum is done, and hop into the jar when the sum is finished. The jar counts what it holds for the length of the page.
93. **The rest is typed in its own box, after the answer**: `26 : 4 = 6 rest ▢`. The word comes from the language file ("rest" in Dutch, "remainder" in English) and is written small; a sum with the long English word is set a size smaller so it stays on its card.
94. **A rest that could still be shared is acted out**: the drops that were typed come out, one hops onto every flowerbed, and the beds shake. A wrong rest that is smaller than the divisor goes on the balance like a wrong subtraction.
95. **A sum without a cut is written once on the layout card** (`26 : 4 = 6 rest 2`), not as a head line and the same line again under it.
96. **A page of the Leftovers counts whenever it is finished**, in the order of the four pages; after the fourth the tile offers the last page again. The pages are played from the back pages and lead back there.
97. **Today's page is the same page all day**: its seed is the day's number, so leaving it and coming back gives the same sums. It opens after the story's ending. Finishing it the first time on a day teaches the creatures one trick and brings Stip's joke of the day; after that the tile rests until tomorrow. Nothing counts days in a row and nothing is said about a missed day.
98. **Fourteen jokes, one a day by the day's number**, in both languages. Each language has its own jokes where a pun does not travel.
99. **Tricks are one number, shared by all creatures**: eight tricks in a fixed order, the first known from the start. A boss cut down to size teaches the next one, and so does each day's page. A poke in the Creature Club makes the creature do the next trick it knows, in turn.
100. **Who is in the Creature Club**: the hero and the first helper from day one, every drawing made for an adventure page that has been won, and every free page brought to life. Not the name on the cover. When there are more than twenty-four, the newest twenty-four are on the lawn.
101. **The club has no maths in it and nothing to finish.** The creatures stroll a little around their own spot; the panel names the trick just done and says how many tricks there are to learn and where they come from.

## The parent page (M9)

102. **The parent page is one long page with jump buttons at the top**, the learning overview first: this week, the ladder, the times-table grid, the division method, what is tricky. Settings, backups, "About this iPad" and the story's switches follow. Every number comes from `src/core/parent.ts`; the screen only words it.
103. **"Tables the player knows" ticks the times tables only.** Their facts go to box 3 without a picture; the division facts keep their own probes at the start of the Canals. A tick cannot be taken back on the page, and does not need to be: a placed fact that is missed drops like any other.
104. **Calm mode** takes away the page turns and the shimmer of living drawings and leaves a third of the confetti. It is also on whenever the device asks for less motion. Act-outs of wrong answers stay as they are: they are the explanation.
105. **School notation is a switch for when the written layout appears.** On (the default): beside the monster from the first cut. Off: only from level 4, where the layout is the method itself.
106. **There is no music switch, because there is no music.** Music was the first thing to go under the plan's cut rules; the setting stays in the save format for the day it is made.
107. **The voice reads at three speeds** (0.85, 1, 1.15), multiplied into each character's own rate.
108. **Drawing minutes are counted in the studio** while the page is in view and something was drawn in the last minute, per day, for fourteen days, in the settings. Maths minutes are the page time the core already logs.
109. **A backup is due fourteen days after the last one**, or after the first day of play when there has never been one. The gear on the cover then carries a coral dot and the parent page says so at the top. Nothing about it is said to the player.
110. **Start over keeps a copy first**, and that copy can be put back from "Copies kept on this iPad". With the first ten minutes behind the player the prologue's page counts as played, so the story starts again at the Polder with the same hero and helper. The creatures' tricks go back to one.
111. **Chapter unlock and start over ask before they act**, in a box beside the button that says what changes and what stays. A page that was half done is put away by both.
112. **Putting a copy back always shows its date and what is inside first**, also for "back to before the last import". While a backup, an import or a copy is at work every button of that section is greyed.
113. **The speed test** bobs a hundred living drawings for ten seconds and leaves the first 0.4 seconds out. It reports frames a second, the script time of the middle frame and of the frame 95% are quicker than, and the share of frames that came more than 25 ms after the one before. Script time is measured around the scene's own update and draw. The result stands beside the page and afterwards under "About this iPad".
114. **"Drawings … alive" on the overview counts the Creature Club's members**: the same rule decides who is in the club and what the page counts.


## Acceptance (M10)

115. **The release fixture is made by a scripted learner and never rewritten.** `tests/fixtures/save-schema-1-release.json` is what a "typical" simulated player leaves in the middle of the Tulip Fields: a division open in the middle of a hint, facts in every box, a log, stand-in doodles for drawings. Its tests load it the way the game does and play the page out, in the core and in both browsers. Every later version of the game has to read this file; a new save format gets a new fixture beside it, and this one stays.
116. **Save files are tracked under `tests/fixtures` only, and a test says so.** It reads the list of tracked files: a fixture must say `fixture` in its `app` field, carry no game id and no drawing of the name on the cover; nothing from `private/` and no backup or kept-copy file name may be tracked; pictures live only in `public/`, `docs/art/`, `docs/tour/` and the fixtures.
117. **The speed test's pass mark is measured with the processor slowed four times and the graphics card on**, in Chromium, on the build machine: 95% of frames within 8 ms of script time, under 2% late frames. Headless Chromium without a graphics card paints the canvas in software and measures the Mac, not the game, so the spec turns the card on and is not judged on CI.
118. **The picture tour is a test that takes pictures.** `tests/e2e/tour.spec.ts` runs only when asked (`TOUR=<folder>`), plays the game with stand-in doodles and a scripted player, and writes every screen at nine sizes. The set in `docs/tour/` is the same run at three-quarter size as JPEG. It never shows the parent page's device report. Pictures from a simulator or a real iPad are never committed.
119. **Counting lines put the noun first** ("Creatures: 2 · Tricks: 1"), so one of something never reads "1 tricks".
120. **"Reservekopie" is the one Dutch word for a backup**, everywhere.
121. **The cover's bubble makes room for the third button** in a narrow portrait window.
122. **What a page earns is earned with its last answer**, not with the green button: the creatures' trick after a boss, today's page being done for today and its trick, the day's page count, and the ending being owed. It is written in the same breath as the answer. "Turn the page" only tells the news and moves on. The little arrow on a finished page does the same as the green button.
123. **The ending is owed until it has been shown to its end.** The last answer of the last boss sets a flag; the adventure door plays the ending while the flag stands, and the ending's last line clears it. Closing the game while the Great Blot shrinks costs nothing.
124. **A drawing is alive from the third sum**, before it walks to the middle of the page: the show is not what makes it so.
125. **Every kind of page has its own place to wait.** A story page, a page of the Leftovers, today's page and the three sums of "bring to life" no longer share places two by two, so none of them can cost another its progress. The three sums are not kept in storage: they are done again if the game is closed in the middle.
126. **A finished page found at launch is only put down.** Its story moved on with its last answer; counting it again would count a detour twice.
127. **"Surprise me" never takes marks away.** What is on the page is wiped by a wipe mark like any other, so undo walks back through it to the player's own lines. Only the doodle of the surprise just before, with nothing done since, is taken back, so tapping the button twenty times does not leave twenty doodles in the drawing. Undo and redo make a drawing the player's own again: it is saved as theirs and no surprise is offered over it.
128. **Start over does nothing when its copy cannot be kept**, and says so. A game that is exactly what a start-over leaves is not copied again, so pressing the button three times cannot push out the copy that holds the real game.
129. **A story that has ended stays ended.** Doing a chapter again from the parent page moves the story's place and leaves today's page and the Leftovers open. The map shows the road ahead as usual, and its end-of-story line comes back when the last boss is beaten again.
130. **A copy from before a start-over is put back for its progress.** A start-over keeps every drawing, so drawings made or changed since then are added again on top of the copy's own; the box that asks says so. A copy from before an import still replaces everything, as its name says.
131. **Start over counts the prologue as played once the first stamp is done**, not only after the whole first ten minutes, so a start-over in the middle of them cannot leave a map with nowhere to go.
132. **While a backup, an import or a copy is at work, the settings and the way out are greyed too**, and calm mode and the left-handed layout follow the settings that come back.
133. **The scratch paper takes touches itself.** The menus' layer lets every touch fall through to the page unless an element asks for it, and the scratch paper never asked: it opened and could not be written on, by finger, pen or mouse. Found by a finger on the simulated iPad. The old test dragged across the paper and checked nothing; it now counts the ink, with the mouse and with a touch, and checks that closing keeps it and wiping clears it.
134. **Launch pictures for iPad screens.** An iPad shows a white screen while a Home Screen web app starts, whatever colour the manifest names, unless the page names a picture of exactly that screen's size. `scripts/make-icons.mjs` now draws one per iPad screen size and way of holding it (the desk, with Stip's card in the middle) and writes their link tags into `index.html`. They are not on the offline list: the iPad fetches its own one when the game is put on the Home Screen, and a copy that was installed before keeps its white screen until it is added again.
135. **The simulator's speed test is not the iPad's.** On the simulated iPad the speed test with a hundred drawings reports 8 frames a second and 120 ms a frame, while an ordinary page on the same simulator keeps to 17 ms and both desktop browsers run the test at 60 frames a second in about 1 ms. The simulator paints the canvas without the graphics card. The number is reported in the handover as what it is; nothing was changed for it, and the iPad's own number comes from the same button.


## Extras (M11)

136. **The Monster Workshop opens with the back pages, after the story.** A monster is one whole division of the kinds the last two places teach: small is a two-digit cut, big a bigger one, giant a three-digit number. The debug panel opens it sooner.
137. **Every monster is a new drawing.** The newest one that is drawn and not yet tamed stands on the workbench; the size buttons are grey until there is one. A look into the studio without drawing leaves nothing behind, and a monster that was wiped clean is drawn on again, so empty monsters do not pile up. A tamed monster is alive like any drawing that was brought to life: it lives in the Creature Club, and the newest four sit on the workshop's bench.
138. **The ink that is cut is the monster's own.** The blot on the page takes the colour the drawing is mostly made of (the one whose lines cover the most paper), deepened until white numbers can be read on it, and it has no face: the one with the face is the player's monster, on the bench above. The monster shrinks to half its size as its ink is cut away and starts at every piece it loses. When the last share is added up it hops down to the middle of the page.
139. **A monster is practice, not a page of the story.** Its answers feed the learner model like any other, but no page is counted, no trick is learned and Stip does not yawn. It waits in the place of the three "bring to life" sums and is not kept in storage: left in the middle, the monster is back on the bench as wild as before. It is tamed with the last answer, like everything a page earns (122).
140. **The back pages' tiles share the height of the page**, so each extra adds a tile without pushing another off it.
