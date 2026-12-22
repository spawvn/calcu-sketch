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
