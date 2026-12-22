# Build status

_Updated 2026-12-22 23:40 CET_

## Where the build stands

- **Run started:** 2026-12-22 23:34 CET (hour 0). Budgets and cut rules: [PLAN.md §7.3](PLAN.md).
- **Milestone in hand:** M0 Foundation.
- **Done so far:** the pre-flight. Build branch `claude/build-v1` and draft pull request #1 exist; GitHub Pages is on and both `main` and the build branch may deploy to it; packages are installed (TypeScript 7.1, Vite 8.4, Preact 11.3, vite-plugin-pwa 2.0, Vitest 5.1, Playwright 1.66 with its Chromium and WebKit builds, Biome 2.6); the dev server, the headless browser and Safari on the simulated iPad (A16) all show the page. A minimal scaffold is in place: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `.claude/launch.json`.
- **Step in hand:** an independent review of the plan is still running. When it is back: fold what holds up into `docs/PLAN.md`, then commit `docs/` (it is deliberately not committed before the review's privacy check).
- **Next, the rest of M0 in this order:**
  1. Tooling: `biome.json`, Vitest and Playwright config, the CI workflow with the Pages deploy job.
  2. App shell: the page-and-panel layout (pure function, tested at many sizes), the canvas stage with an injectable clock, desk and sketchbook page drawn with the sketch kit.
  3. Input layer: pointer events in page coordinates, pen latch and palm rejection, no stray browser gestures.
  4. Debug panel (`?debug`): device report with a copy button, speech test, pointer test.
  5. Icons, manifest, service worker with "apply on next start", offline start.
  6. Checks green, screenshots at 1180 × 820 in both orientations, push, tick M0.

## Needs you

Nothing.

## Known issues

None.

## Log

| When (CET) | Hour | Fable used this week | What |
|---|---|---|---|
| 22 Dec 23:34 | 0 | 7% | Run started. Pre-flight passed. |
