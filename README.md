# Calcu-Sketch

A drawing-and-maths adventure for the iPad, for children of about 9 to 10 (group 6 of Dutch primary school). It runs offline from the Home Screen, in Dutch or English.

Scribbleland has lost its colour: the Evil Eraser rubbed it all out. The player holds the Magic Pencil, draws a hero and a helper, and paints the land back page by page. Every sum paints a dab. Two verbs do the maths:

- **Stamp** is multiplication: rows of the player's own drawing, the times tables to 10 × 10, then stacks of ten and a hundred, then split rows (`6 × 14`).
- **Cut & Share** is division the way Dutch schools teach it (*splitsen*): a cake, a bar of chocolate or a loaf is cut into chunks that are easy to share between the player's own creatures, the shares are added up, and the written layout from the workbook fills in beside it (`156 : 4`).

Every answer is a typed number. There is no multiple choice, no timer and no way to fail: a wrong number is acted out so the player can see why, and then the sum comes back.

![A division in the Tulip Fields: a cake of 104, its chunks shared between eight plates, and the written layout](docs/tour/land-nl-total-with-layout.jpg)

## Play it

The build is at <https://spawvn.github.io/calcu-sketch/>. On an iPad, open it in Safari and add it to the Home Screen: only there are drawings and progress kept for good.

## What is in it

- A prologue and five places with four pages and a boss each: the Polder, the Canals, the Cheese Mountains, the Tulip Fields and the Ink Castle, where the Evil Eraser (936 on his belly) is cut down to size.
- The back pages: the Leftovers (remainders), a page of the day with a joke, and the Creature Club, where everything the player drew lives and learns tricks. After the story they also hold the Monster Workshop (draw a monster and tame it with a fair share of cake), the Ink Tower (an endless climb, one sum a floor, no timer) and Stip's homework (find the line that is wrong and put it right).
- A drawing studio (pen, marker, eraser, googly eyes, sixteen colours) and free pages. Drawings are kept as lines, so the game can redraw them, make them move and bring them to life. In the puppet workshop arms and legs are drawn as parts of their own, and the drawing walks and waves from real joints.
- Sound effects and a quiet tune, both made in code. The tune is off until a grown-up switches it on.
- A learner model that decides what comes next: strength boxes per fact, support that fades from picture to bare sum, hints through a fact the player already knows.
- A page for grown-ups behind a three-second press: what was played this week, a times-table grid, where slips happen, settings, backups.

A picture tour and the list of things only a real iPad can show are in [docs/HANDOVER.md](docs/HANDOVER.md).

## Working on it

Node 24.

```bash
npm install
npm run dev      # http://localhost:5173/calcu-sketch/
npm run check    # type-check, lint, unit tests and simulated learners
npm run e2e      # Playwright in Chromium and WebKit, against the production build
npm run build    # then: npm run preview (port 4173)
```

`?debug` on the address opens a panel with every page and screen, also the ones the release list keeps closed.

| | |
|---|---|
| [docs/WHY.md](docs/WHY.md) | The idea behind the game |
| [docs/PLAN.md](docs/PLAN.md) | The design and the build plan |
| [docs/RESEARCH.md](docs/RESEARCH.md) | How Dutch schools teach the maths of groups 6 to 8, with sources |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Choices made where the plan was silent |
| [docs/STATUS.md](docs/STATUS.md) | Where the build stands |
| [docs/HANDOVER.md](docs/HANDOVER.md) | What was built, what was not, the numbers, the picture tour |
| [CLAUDE.md](CLAUDE.md) | Rules for working in this repository |

The code is TypeScript with Preact for the panels and a canvas for the page. `src/core/` is the maths and the learner model, pure and deterministic from a seed; the rest is mapped at the end of [CLAUDE.md](CLAUDE.md).

## Privacy

The game has no server, no accounts and no analytics. Everything a player makes stays on their own device, and leaves it only as a backup file that a grown-up saves by hand.

This repository and its site are public, so nothing about a real player belongs in them: no names, drawings, backup files, device reports or screenshots from a device. Every picture and save file in the repository is made by a script from stand-in doodles.

## Licence

None chosen yet.

Stip's voice (`public/voice`, `scripts/voice/stip.wav`) was made by a computer with [VoxCPM2](https://github.com/OpenBMB/VoxCPM), an open speech model under the Apache-2.0 licence. No person spoke it and no person's voice is copied. How it is made is in [docs/VOICE.md](docs/VOICE.md).
