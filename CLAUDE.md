# Calcu-Sketch

An offline iPad web app: a drawing-and-maths adventure for children of about 9 to 10. The design and the build plan are in `docs/PLAN.md`.

## Picking the work up

1. Read `docs/STATUS.md` first: its section "Open work" says what is in hand and what comes next. Then `docs/HANDOVER.md` (what was built, what was checked, what only a real iPad can show; section 10 is the latest state). The design is in `docs/PLAN.md` and, for the journeys of groups 6 to 8, `docs/GROUPS.md`; non-obvious choices are in `docs/DECISIONS.md`; the recorded voice is in `docs/VOICE.md`.
2. If the git-ignored folder `private/notes/` is there, read every file in it before anything else. It holds what may not be published: who the game is for, and how the owner wants the work done. A session that starts with no memories of this project takes them from there.
3. Run `git status` and `git diff`, and carry on from uncommitted work. Set it aside only if it cannot be understood in a few minutes.
4. Run `npm run check`. Fix what is red before starting anything new.
5. Look at the last CI run: `gh run list --limit 3`. CI checks and tests every pull request and every push to `main`; only a push to `main` puts the site out.

## Rules

- This repository and its website are public. Nothing about a real child, family, household or their device goes into anything GitHub stores: tracked files, commit messages, branch names, pull requests, issues, Actions logs, the site. No name, age, school details, play-session notes, photos, drawings, backup files, device reports or device screenshots. See `docs/PLAN.md` §7.1. Private material lives in the git-ignored `private/` folder. Public text says "the player".
- The first version was built on `claude/build-v1` in one unattended run and merged into `main` on 23 December 2026. For this repository the owner has said that pushing to `main` and merging pull requests are at the builder's discretion: changes are talked through, and carrying them out needs no approval. Look at CI before merging a pull request and after a push to `main`, and never merge past a failing check.
- Commit small and often. Read every diff before committing it.
- The unattended run has ended. Its watchdog timer and keep-awake task are gone and are not to be set up again. Non-obvious choices are still written in `docs/DECISIONS.md`.
- A refused action is not tried another way.
- Never: anything outside this repository and its site, anything that costs money, repository settings other than Pages, deleting what the build did not create, changing the Mac's network settings.
- Sums are written the Dutch way: `156 : 4`, never `÷`, and `×` for times.
- Every answer in the game is a typed number. No multiple choice, no timers, no fail states.
- All user-facing text goes through `src/i18n/` in both Dutch and English.
- The live site opens only what the release list allows; unfinished work is reachable through `?debug` alone.

## How the work is done

- One pull request per meaningful change. It is merged as soon as CI is green (squash, branch deleted), and never held back to be batched with another. A push to `main` is live a minute or two after its "Check and build" job. Then read `version.json` on the live site and tell the owner the build code: the commit's short hash and its time.
- After the automated tests, play the change by hand in the production build (`npm run build`, `npm run preview`, the address with `?debug`), and look at layout and installed-app behaviour on the simulated iPad. Say what was looked at by hand and what was not.
- A change is described in public as a design change. Where it came from is not written down in anything GitHub stores.
- For a larger change, a second model as an independent reader has found real defects more than once. Give it the diff or the area, not the conclusion, and check each finding before acting on it.
- The voice is judged by ear, by the owner: for a new voice or a change of voice, make short samples first and build after one is picked. The words of every clip are checked by a speech recogniser (`docs/VOICE.md`).
- Voice jobs run one at a time, each under `scripts/voice/capped.sh 8000`. The simulator is not used while one runs: its graphics process falls over.
- Installing local developer tools (Homebrew, npm) needs no asking. Anything that costs money, makes an account or sends text to an outside service is put to the owner first.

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
- `public/voice/`, `scripts/voice/`: Stip's recorded voice and the scripts that make it. After a change to a spoken line, its sound has to be made again: see `docs/VOICE.md`.
- `tests/`: unit tests, simulated learners, end-to-end tests.
