# Calcu-Sketch

An offline iPad web app: a drawing-and-maths adventure for children of about 9 to 10. The design and the build plan are in `docs/PLAN.md`.

## Picking the work up

1. Read `docs/STATUS.md` (where the build stands and what comes next), then the milestone in hand in `docs/PLAN.md` §7.3 and the sections it points to. Non-obvious choices are in `docs/DECISIONS.md`.
2. Run `git status` and `git diff`, and carry on from uncommitted work. Set it aside only if it cannot be understood in a few minutes.
3. Run `npm run check`. Fix what is red before starting anything new.
4. Look at the last CI run: `gh run list --branch claude/build-v1 --limit 3`.
5. `private/run-notes.md` (not in git) has the ids of the watchdog timer and the keep-awake task. Re-create the watchdog if it is gone. Open a new line in the ledger in `docs/STATUS.md`.

## Rules

- This repository and its website are public. Nothing about a real child, family, household or their device goes into anything GitHub stores: tracked files, commit messages, branch names, pull requests, issues, Actions logs, the site. No name, age, school details, play-session notes, photos, drawings, backup files, device reports or device screenshots. See `docs/PLAN.md` §7.1. Private material lives in the git-ignored `private/` folder. Public text says "the player".
- Work on the build branch `claude/build-v1`. Never push to `main`. Never merge.
- Commit small and often, push at least hourly, and update `docs/STATUS.md` with every push. Read every diff before committing it.
- The run is unattended: decide, write the non-obvious choices in `docs/DECISIONS.md`, and keep going. A problem that eats 45 minutes gets written up in `docs/STATUS.md`, worked around simply, and left behind.
- A refused action is not tried another way. It goes under "Blocked" in `docs/STATUS.md`.
- Never: anything outside this repository and its site, anything that costs money, repository settings other than Pages, deleting what the build did not create, changing the Mac's network settings.
- Sums are written the Dutch way: `156 : 4`, never `÷`, and `×` for times.
- Every answer in the game is a typed number. No multiple choice, no timers, no fail states.
- All user-facing text goes through `src/i18n/` in both Dutch and English.
- The live site opens only what the release list allows; unfinished work is reachable through `?debug` alone.

## Commands

- `npm run dev`: dev server on port 5173, served under `/calcu-sketch/`
- `npm run check`: type-check, lint and unit tests
- `npm run e2e`: Playwright in Chromium and WebKit, against the production build
- `npm run build`, then `npm run preview` (port 4173) for the production build
- Simulator checks use the simulated iPad (A16) against a server on this Mac. "Offline" means stopping that server, never the Mac's network.

## Where things live

- `src/core/`: pure logic with no browser APIs (maths, learner model, page builder, story, save migrations). Deterministic from a seed.
- `src/engine/`: canvas stage with its own clock, tweens, sketch renderer, grey and colour layers with the reveal.
- `src/draw/`: strokes, capture, tools, living drawings.
- `src/mechanics/`: the two maths verbs, Stamp and Cut & Share.
- `src/scenes/`, `src/ui/`, `src/platform/`, `src/i18n/`, `src/content/`: see `docs/PLAN.md` §6.2.
- `tests/`: unit tests, simulated learners, end-to-end tests.
