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
