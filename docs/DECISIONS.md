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
