# Calcu-Sketch

An offline iPad web app: a drawing-and-maths adventure for children of about 9 to 10. The design and the build plan are in `docs/PLAN.md`.

**Start here:** read `docs/STATUS.md` (where the build stands and what comes next), then the checklist in `docs/PLAN.md` §7.3. Non-obvious choices are in `docs/DECISIONS.md`.

## Rules

- This repository and its website are public. Nothing about a real child goes into either: no name, age, school details, play-session notes, photos, drawings, backup files or device screenshots. See `docs/PLAN.md` §7.1. Private material lives in the git-ignored `private/` folder.
- Work on the build branch `claude/build-v1`. Never push to `main`. Never merge.
- Commit small and often, push at least hourly, and update `docs/STATUS.md` with every push.
- Sums are written the Dutch way: `156 : 4`, never `÷`, and `×` for times.
- Every answer in the game is a typed number. No multiple choice, no timers, no fail states.
- All user-facing text goes through `src/i18n/` in both Dutch and English.

## Commands

- `npm run dev`: dev server on port 5173, served under `/calcu-sketch/`
- `npm run check`: type-check, lint and unit tests
- `npm run e2e`: Playwright in Chromium and WebKit
- `npm run build`, then `npm run preview` (port 4173) for the production build

## Where things live

- `src/core/`: pure logic with no browser APIs (maths, learner model, page builder, story, save migrations). Deterministic from a seed.
- `src/engine/`: canvas stage, clock, tweens, particles, sketch renderer, input.
- `src/draw/`: strokes, tools, living drawings.
- `src/mechanics/`: the two maths verbs, Stamp and Cut & Share.
- `src/scenes/`, `src/ui/`, `src/platform/`, `src/i18n/`, `src/content/`: see `docs/PLAN.md` §6.2.
- `tests/`: unit tests, simulated learners, end-to-end tests.
