# Calcu-Sketch: design and build plan

> **Status:** being built. Where the build stands is in [STATUS.md](STATUS.md). Reviewed by four independent readers and revised on 2026-12-23.
> This file is the source of truth for the build. The milestone checklist in §7.3 gets ticked as work lands.

## Contents

0. [The short version](#0-the-short-version)
1. [What changed from the first draft, and why](#1-what-changed-from-the-first-draft-and-why)
2. [Goals](#2-goals)
3. [The game](#3-the-game)
4. [Learning design](#4-learning-design)
5. [Look, sound and words](#5-look-sound-and-words)
6. [Tech](#6-tech)
7. [Build plan](#7-build-plan)
8. [Risks](#8-risks)
9. [Decisions](#9-decisions)
10. [Later, not in version 1](#10-later-not-in-version-1)

Appendices: [A. Dutch curriculum notes](#appendix-a-dutch-curriculum-notes) · [B. iPad web-app notes](#appendix-b-ipad-web-app-notes)

---

## 0. The short version

- **For whom.** Children around group 6 of Dutch primary school (ages 9 to 10) who would rather draw than do sums, in Dutch or English. "The player" in this plan is whoever holds the iPad.
- **The game.** Krabbelland, a land inside a sketchbook, has lost its colour. The player draws a hero and helpers, and they repaint it. Two maths verbs do all the work: **Stamp** (×: print the player's creature in rows) and **Cut & Share** (division: slice a cake, a bar of chocolate or a loaf into easy chunks and share them out between the player's creatures). Every action needs a number typed on a big numpad. The game then acts that number out, right or wrong.
- **Where it leads.** Five short chapters climb one ladder: times-table facts → division facts → tens and hundreds (4 × 30, 120 : 4) → small divisions by splitting (52 : 4) → three-digit divisions by splitting (156 : 4), written the way school writes it. The final boss wears his number on his belly from the first page: 936. A short sixth chapter after the ending adds remainders on big numbers, which Dutch classes reach in the second half of group 6.
- **Drawing and maths are locked together.** Drawing is never gated. But the adventure only moves through maths, and maths is what makes the drawings do things: the player's creature is the stamp, their boat sits in the canal, the credits are a parade of everything they drew.
- **It adapts.** Each fact and each step of the division method has its own strength and its own level of picture support. Missed items come back sooner. Pictures fade as the player gets secure and return after a slip. No timers, no fail states.
- **The look.** A living sketchbook: grey pencil while the colour is gone, black ink and marker scribble when it returns, everything slightly wobbly. All of it is drawn by code, so I can keep it consistent. See the [style frame](art/style-frame.svg).
- **Tech.** Offline PWA on GitHub Pages: TypeScript, Vite, Preact for menus, plain Canvas 2D for the world, IndexedDB for the player's data. No backend, no accounts, no tracking.
- **Device.** Built and tuned for the 11-inch iPad (A16) on current iPadOS, with a finger or an Apple Pencil. Other tablets should work, without being a goal (§6.3).
- **Build.** One unattended run of 12 hours to 2 days, in twelve milestones (§7). From Milestone 3 on, the live site only ever opens finished chapters (the release list, §7.3), so the run can stop anywhere and still leave something playable. It ends with everything I can test tested (§7.5) and a short list of what only the real iPad can show (§7.4).
- **Open choices:** which textbook layout to match (the default is the Malmberg *splitsen* form) and which Apple Pencil to tune for first. See §9.3.

---

## 1. What changed from the first draft, and why

| # | In the draft | Problem | Change |
|---|---|---|---|
| 1 | "Drawing is always free" and "main risk: drawing instead of maths" | The rule and the risk pull against each other, and the draft doesn't say how they meet | Drawing stays ungated. The adventure only advances through maths, and each page uses what was just drawn within seconds. The free sketchbook has a "bring to life" button that costs three sums (§3.5). The parent page shows minutes drawing vs minutes on maths. |
| 2 | "The visual must not reveal the answer" and "support: full visual first" | A full picture of 6 rows of 7 can always be counted | Sharper rule: before an answer is typed, pictures show **structure** (rows, groups, pots), never a total. Totals, counts and labels only ever appear as a consequence of the typed number. |
| 3 | "The game acts out the typed number, right or wrong" | Exploit: type anything, read off the gap, fix it | Only first-try answers move mastery up and they fill the page fastest. A missed item comes back later in the same page as a repair, which never moves mastery up (§4.3). The wrong-answer act-out is short and informative, and never funnier than success. |
| 4 | Four mechanics (+ − × ÷) | Too much for a first version, and addition and subtraction are assumed secure at this level | Two verbs with depth. Addition and subtraction appear only as steps inside division: what is left after a cut, and adding the shares. |
| 5 | Division by "the school method" as one skill | It is a chain of five: pick a chunk (needs 4 × 30), subtract it, divide each chunk (needs 36 : 4), add the shares. One weak link looks like "division is hard" | The ladder teaches the links in order, and the game records which link broke. |
| 6 | "Support fades: full visual → partial → bare sum" | Skips the step that transfers to the school workbook | The fade ends in the school's own written layout, then the bare sum. Pull-out scratch paper for Pencil workings. |
| 7 | ÷ sign everywhere | Dutch primary schools write division as `:` and never as ÷ | Sums are written 156 : 4, with a setting for ÷ (§4.2). |
| 8 | 3–5 minute rounds | With animations, a round could hold very few sums | Targets: at least 60% of adventure time spent answering; after a correct bare answer the animation takes under 2 seconds and can be skipped with a tap; a page of bare facts carries up to about 18. |
| 9 | "Spoken prompts, almost no text" | iPad speech is the least reliable part of the platform | Every spoken line also appears as a short caption in a speech bubble. The game is fully playable muted. |
| 10 | "Drawings stay on the iPad, with export" | A browser can lose data, and updates will ship while the game is in use | A set of hard rules, "drawings are sacred" (§6.4). |
| 11 | No word on getting stuck | A child who is stuck twice closes the app | No fail states. After a second miss Stip breaks the sum into steps; after a third he shows it. Bosses cannot be lost, they only take longer. |
| 12 | "One small world first, then expand" vs "work until finished" | Two different scopes | Version 1 is one sketchbook of five short chapters, built in one run. It is built as vertical slices, so from Milestone 3 on whatever exists is a complete small game. |

---

## 2. Goals

**The player's:** bring the colour back to all five places and cut the Evil Eraser down to size.

**Learning targets**, measured in the app and shown on the parent page:

| Skill | "Secure" means |
|---|---|
| Times tables to 10 × 10 | each fact right first try in at least 4 of its last 5 goes, with no picture, typically in under about 5 seconds |
| Division facts (the same facts backwards) | same |
| Tens and hundreds: 4 × 30, 120 : 4, 3 × 700, 800 : 4 | 85% first try over the last 20 |
| Small splits: an answer from 11 to 29 (52 : 4, 104 : 8) | 8 of the last 10 with no wrong step, with a freely chosen cut |
| Big splits: three-digit numbers, an answer from 30 to 99 (156 : 4, 252 : 6) | 8 of the last 10 with no wrong step, in the written school layout |
| The same with a remainder (after the ending) | 8 of the last 10 with answer and rest both right |

"Secure" is always measured on answers given without a picture. The story introduces every skill and supplies the first 20 to 25 divisions; the targets are then finished through the story's review slots and the back pages (§3.7).

**Guardrails for the experience:** the player starts sessions unprompted; a session is two or three pages; first-try success stays around 85%; at least 60% of adventure time is maths; no drawing is ever lost.

---

## 3. The game

### 3.1 Premise and cast

- **Krabbelland** (Scribbleland). A land inside a sketchbook. Flat as a sheet of paper, because it is one.
- **De Gemene Gum** (the Evil Eraser). He rubbed every colour out of Scribbleland, which is the one thing an eraser can do to a drawing. A block of rubber in a paper sleeve, with horns, angry eyes, fangs, a pointed tail and a purple mist round him. All that colour is stuck inside him and it has made him mean. Cut down to size he is small and friendly, and rubs out only mistakes.
- **Klodders** (blots). His gang. Each one sits on a place and hoards its ink. The number on a blot's belly is how much ink it holds.
- **Stip** (Dot). The last drop of colour, too small for anyone to notice. Guide, hint-giver and comic relief: vain, brave in words, terrified of tissues.
- **The hero.** Whatever the player draws. Carries the Magic Pencil.
- **Helpers.** Creatures the player draws. One of them is the stamp.

The villain's fault is hoarding, and the fix is fair sharing, which is exactly what division is. Nobody gets destroyed: beaten blots shrink into small friendly ones that stay on the map.

### 3.2 One page, three to five minutes

The whole game is a sketchbook. Its cover is the home screen, with two big doors: the adventure (a map of the places) and the player's own free pages. The very first launch skips the doors and goes straight into the prologue (§3.6). In the adventure a chapter is a place and a page is one round.

1. **Scene.** Stip says what is wrong here (15 seconds at most, tap to skip).
2. **Sometimes, a drawing.** About every second page asks for one quick thing: "Draw a boat for the canal." No timer. A "surprise me" button supplies a ready-made doodle, and anything can be redrawn later.
3. **Maths, one action at a time.** Six to eighteen actions, depending on how much picture support they need; on Cut & Share pages two or three whole divisions and a few review facts. Each one visibly repaints part of the page. A row of paint dabs shows how far along the page is: one dab per planned action, filled by the rule in §4.3.
4. **Payoff.** Colour washes over the page, the player's drawings start moving, one joke or story beat, a stamp on the map.

Saving is automatic after every action. Closing the app mid-page loses nothing.

### 3.3 The two maths verbs

#### Stamp (×)

*6 × 7: "We need 6 rows of 7 painters."*

| Support level | Before the answer | After the answer |
|---|---|---|
| **See** | An empty parade ground with 6 rows of 7 seats. The first row can be stamped by hand, to see what a row is. Nothing on the page carries a count. | The creature is stamped row by row; a running count appears at the end of each row (7, 14, 21 …). |
| **Half-see** | Only the first row and the first column of seats; the rest is under a paper flap. | The flap lifts and the stamping runs. |
| **Bare** | Just 6 × 7 = ▢ | The army arrives already formed, in under two seconds. |

A second picture is used alongside rows: **equal groups** (5 cows with 6 spots each), so multiplication is not only ever a rectangle.

The typed number, acted out:

| Typed | What happens |
|---|---|
| The product | The army cheers and runs off to paint. |
| Too few (40) | 40 get stamped. The last row has empty seats. Stip: "Almost! Some seats are still empty. How many painters is that altogether?" |
| Too many (45) | 45 get stamped. Three have no seat and stand outside the frame looking confused. |
| Wildly off | A quick tumble of far too many, then straight to a hint. Deliberately dull, so it is not worth doing for fun. |

After any wrong answer the stamps walk off and the same sum returns with an empty box. Stip's line always asks for the total again, so the gap is never the thing to type.

Later in the ladder the same verb grows: **ten-stacks** (4 × 30 is 4 rows of 3 stacks of ten) and **split rows** (6 × 14 shown as 6 × 10 in one colour and 6 × 4 in another; the player types both parts, then the total).

#### Cut & Share (division)

*156 : 4: a long cake with 156 on it sits on the page. Four of the player's creatures hold up a plate each, and are to get equal shares.*

> **What is cut is food.** The first version cut up an ink monster with a face and shared its ink between flowerbeds, and it read as hurting someone. Since decisions 203 to 208 the thing with the number on it is food and has no face: a long cake (the Tulip Fields, the back pages), a bar of chocolate (the Ink Castle), a loaf (the Leftovers), and for the facts of chapter 2 and 3 a tub of fish (carried, never cut: decision 242) or a wheel of cheese, shared between the player's boats. The ones who get the shares are the player's own creatures. The one exception is the last sum of the story: the Evil Eraser is rubber, and he is still cut. Below, and in the code of the maths core, the thing that is cut is still called "the monster": read it as the food with the number on it. Where the text says ink, drops or flowerbeds, read cake, crumbs and plates.

| Step | Prompt | Typed | The game shows |
|---|---|---|---|
| 1. Cut | "Which chunk can 4 share easily?" | 120 | The pencil slices. A chunk marked 120 comes off; the cut face shows the stolen colour inside. |
| 2. What is left | At first worked out by the game. Later typed by the player. | 36 | The monster shrinks; its belly now says 36. |
| 3. Share | 120 : 4 | 30 | The chunk splits into 4 lumps that fly to the 4 beds; each shows 30. |
| 4. Share | 36 : 4 | 9 | Same again; each bed gets a 9 on top. |
| 5. Combine | 30 + 9 | 39 | The lumps merge and the beds flood with colour. |

Beside the scene, a notation panel fills in what would be written in a school workbook. The little roof under the number is what Dutch textbooks call the *splitsdakje*. In the game it is the cut itself:

```
156 : 4 = 39
  /\
120  36
120 : 4 = 30
 36 : 4 =  9
 30 + 9 = 39
```

**The player chooses the split.** The rules of the cut:

- A **fair chunk** is a multiple of the divisor, bigger than zero and not bigger than what is left. Every fair chunk is accepted: 156 : 4 as 120 + 36 works, and so do 100 + 56, 36 + 120 and 40 + 40 + 40 + 36.
- An **easy chunk** is the divisor times 1 to 10, times 20 to 90 in tens, or times 100 to 900 in hundreds: for the divisor 4 that is 4 … 40, 80 … 360, 400 … 3600.
- After each cut the game looks at what is left. If it is an easy chunk, it becomes the last chunk and the cutting is over. If not, the game asks for the next cut, and typing all of what is left is allowed then.
- The first cut may not be the whole number. (A number that is an easy chunk as a whole needs no cut at all; see below.)
- A chunk that is not fair is undone and asked again. It is never trimmed to fit.
- A fair chunk that is not easy (100 or 56 for the divisor 4) is accepted. Its share (100 : 4) is then asked like any other step. Only if that share is missed does the chunk reopen as a small monster of its own, with notches.
- After the fourth cut Stip finishes the cutting with tidy cuts, so nobody shaves a monster 4 at a time.
- The **tidy school cut** is the largest hundreds chunk that fits (divisor × 100, × 200 …), or else the largest tens chunk (divisor × 10, × 20 …): 156 : 4 → 120, then 36. 536 : 4 → 400, 120, 16. 936 : 4 → 800, 120, 16. It earns a small flourish, not extra credit, so slower routes stay legitimate.

Small monsters need no cut at all: **42 : 7 is a one-chunk monster**. That is how division facts are practised in chapter 2, with the same verb that takes on 936 later. Both meanings of division are used: sharing out ("7 boats, how much in each?") and measuring ("7 drops per boat, how many boats?").

Support levels for a small monster, 42 : 7:

| Support level | Sharing out | Measuring |
|---|---|---|
| **See** | Seven empty boats. The monster shows the digits 42 and no countable drops. The player may deal rounds by hand: one tap sends one drop to every boat and the monster shrinks, with no running number. | No boats are drawn in advance. The player may fill boats by hand: one tap fills a boat with seven drops and it sails off, with no running number. |
| **Half-see** | No dealing. A strip reads ▢ × 7 = 42, because school teaches the division tables through the multiplication. | The same strip. |
| **Bare** | 42 : 7 = ▢ | 42 : 7 = ▢ |

Acted out, the typed number is what every boat gets (sharing out) or how many boats sail in (measuring): too small and ink is left in the monster, too big and the ink runs out before the last boat. Tens and hundreds use the Stamp pictures: stacks of ten at See, the small sum on a strip at Half-see (4 × 3 = 12, so 4 × 30 = ▢).

Support levels for the full method:

| Level | What the game does |
|---|---|
| 1. Guided | The monster has notches at the easy cuts that fit: the hundreds first when there are any (400, 800), then the tens (40, 80, 120 …). What is left after a cut is worked out by the game. |
| 2. Own cut | No notches. "Stip's ladder" is one tap away, written the way school counts: 10 × 4 = 40, 20 × 4 = 80, 30 × 4 = 120 …, with 100 × 4 = 400 and 200 × 4 = 800 on top when the monster is that big. What is left is still worked out by the game. |
| 3. Own subtraction | The player also types what is left after each cut. |
| 4. On paper | Only the written layout with blanks, and no ladder. The monster animates after each line as confirmation. |
| 5. Bare | One answer box and the scratch paper. If it is wrong, the game opens the monster up and walks through it at level 4. |

The typed number, acted out:

| Typed | What happens |
|---|---|
| A chunk bigger than what is left (200 from 156) | The pencil slides off. Stip: "It is not THAT big!" |
| A chunk that 4 cannot share fairly (150) | It comes off, wobbles, tries to split in four, and 2 drops are left over. The chunk hops back on. Stip points to his ladder. |
| Nothing (0), or the whole number as a first cut (156) | The pencil taps the monster and nothing comes off. Stip: "Cut off a piece that is easy to share." |
| A share that is too small (120 : 4 = 20) | Every bed gets 20. A lump is left hovering: "there's still some left." |
| A share that is too big (120 : 4 = 40) | The first three beds get 40 and the ink runs out. The fourth bed pouts. |
| A wrong subtraction (156 − 120 = 46) | The chunk and the number typed for what is left go on a balance against 156. It tips. |
| A wrong total (30 + 9 = 38) | The lumps merge and a count ticks up past the typed number. |

A monster that needs three chunks gets a second roof under what was left. School examples stop at two parts, so this form is the game's own, and it belongs to the replaceable layout piece (§4.2):

```
936 : 4 = 234
  /\
800  136
      /\
   120  16
800 : 4 = 200
120 : 4 =  30
 16 : 4 =   4
200 + 30 + 4 = 234
```

### 3.4 Answer rules

1. Every action takes a typed number. No multiple choice, anywhere.
2. Before an answer is typed, a picture may show structure but never a total (§1, row 2).
3. The game acts out exactly what was typed, then helps.
4. Only first tries move mastery up. A corrected answer completes the action, and the item comes back later in the page as a repair, which never moves mastery up (§4.3).
5. Success is always the more entertaining outcome.
6. Digits are always on screen. Words are spoken and captioned.
7. No countdowns, no visible clocks, no lives in the story.
8. The numpad accepts one digit more than the answer needs, so nobody can type 999999.
9. The numpad has a delete key and a confirm key (✓). Nothing is checked before the confirm key is pressed.

### 3.5 Drawing

**Tools, all available from the first minute:** pen (ink that swells and thins with pressure, or with speed when there is no pressure to read), marker (broad colour that sits under the ink lines, so colouring never hides an outline), eraser, undo and redo, clear (press and hold), 16 colours, 3 sizes, and **googly eyes** (tap to place, drag to size). Nothing in the drawing kit is ever earned.

**How drawings come alive:**

1. They redraw themselves, stroke by stroke, whenever they enter a scene.
2. **Line boil.** Strokes are stored as lines, not pixels, so the game re-draws each one three times with tiny offsets and cycles the results. The lines shimmer like hand-drawn animation.
3. Googly eyes blink, look at whatever is happening, and rattle on landing.
4. The player picks how each creature moves: hop, waddle, float, wiggle or roll.
5. Squash and stretch on every jump and landing, plus reactions: cheer, oops, surprise, sleep.

Stretch goal, built only after the whole game works: a **puppet workshop** where the hero's body, arms and legs are drawn as separate parts over a faint mannequin, so the hero walks and waves from real joints. Optional, and open from the start like every other drawing tool.

**Where the drawings end up:** the hero is in every scene. The helper is the stamp, so every army is the player's own. Props stay where they were put, for good. The player draws accessories for bosses, who keep wearing them. The sketchbook's free pages are always one tap from the map, and the Creature Club (§3.7) is where everything that has been brought to life hangs out.

**Bring to life.** A drawing on the free pages is a still picture until it is brought to life. The "bring to life" button starts a mini page of three sums, built from what is due for review (or three the player already knows, when nothing is due). Its payoff is the drawing waking up: it redraws itself, starts to shimmer, opens its eyes and moves into the Creature Club. The hero and the first helper wake through the first stamp of the prologue. Drawings made for the adventure wake when their page is won. New tricks for creatures come only from adventure pages and daily pages. This is the link between the free pages and the maths, and the parent page shows drawings made against drawings woken.

Every prompt has a built-in default doodle, so the game is complete even if a drawing is skipped.

### 3.6 Story

| | Place (colour) | Maths | Boss and gag | The player draws |
|---|---|---|---|---|
| Prologue | The blank page | First stamp: 2 × 3 | The Evil Eraser asleep on his castle, 936 on his belly. "We can't cut him yet." | A first helper, the hero, a name on the cover |
| 1 | The Polder (green) | Stamp: table facts as rows and as groups; turn-around facts; building 6 × 7 from 5 × 7 | **Snurk** uses the meadow as a mattress and snores in multiples ("zzz … 7 … 14 … 21 …"). Tickle him awake with armies. | Spots for the cows, who have lost theirs; a vegetable for the garden rows |
| 2 | The Canals (blue) | Cut & Share with small monsters: division facts; × and ÷ of one family side by side | **Kapitein Plons** keeps all the blue as his private bath. Drain it fairly. The rubber duck turns out to be the real captain. | A boat, a fish |
| 3 | The Cheese Mountains (yellow) | Tens and hundreds through "the small sum": 4 × 30, 3 × 700, 120 : 4, 800 : 4. Then 4 × 67 by splitting, and Stip's ladder | **De Kaasbaas** (the Big Cheese). "This land has no mountains. So we made some. From cheese." | A flag for the summit, a snack |
| 4 | The Tulip Fields (red) | Two-chunk monsters, the small splits (52 : 4, 104 : 8), levels 1 to 4 | **Mijn & Dijn** (Mine & Also-Mine), twins who cannot share anything, including one hat | A tulip, a scarecrow |
| 5 | The Ink Castle (purple, then everything) | Big monsters, the big splits (156 : 4, 252 : 6), then three chunks (536 : 4); everything mixed | **The Evil Eraser.** Stamp to climb, share to open the locks, then cut him: 936 : 4. He ends up small, tame and relieved. "All that colour in my belly made me SO mean." | A key, a crown for whoever earned it |

Each chapter is four pages and a boss page: 26 pages with the prologue. That is about two weeks of daily play at two or three pages a day, and a little more with detours or on school days only. Pages adapt, and bosses take as long as they take.

**The first ten minutes** (the prologue), beat by beat:

1. Language: Nederlands or English.
2. Straight into the story. The cover with its two doors appears only afterwards.
3. Stip arrives.
4. Draw the first helper. There is a done button; an empty page or "surprise me" gives the default doodle.
5. Straight away, the first stamp: two rows of three seats. The player stamps the three seats of row one by hand, with the helper just drawn. Stip asks: "Hoeveel zijn dat er samen? Typ het getal en tik op ✓." The numpad pulses.
6. Draw the hero.
7. The name on the cover, as the payoff.
8. The Evil Eraser, asleep, 936 on his belly.

So the first sum uses the first drawing within seconds, and the first drawing is on screen within a minute.

Pages per chapter. The level named is the page's ceiling (§4.3):

- **1 Polder:** meadow (rows; the placement probes) · cows (equal groups, turn-around facts) · vegetable garden (half-hidden rows, building new facts from anchor facts) · windmill (bare quick-fire, pictures only for the hard ones) · Snurk.
- **2 Canals:** first small monsters (sharing into boats; probes for the division facts) · bridge (fact families: stamp 6 × 7, then share 42 : 7 and 42 : 6) · lock (the other meaning: 7 per boat, how many boats?) · floating market (bare quick-fire, × and : mixed) · Kapitein Plons.
- **3 Cheese Mountains:** cheese market (stacks of ten and of a hundred: 4 × 30 from 4 × 3, 3 × 700 from 3 × 7) · cable car (120 : 4 from 12 : 4, 800 : 4 from 8 : 4, 4500 : 9 from 45 : 9; shared between cabins the player draws) · cheese cave (6 × 14, then 4 × 67, in two colours) · summit (filling in Stip's ladder for a divisor, the rungs 100 × and 200 × included; mixed tens and hundreds) · De Kaasbaas.
- **4 Tulip Fields** (small splits, three divisions a page): guided cuts (52 : 4, 65 : 5, 72 : 6) · own cut (also three-digit numbers with a small answer: 104 : 8, 168 : 7) · own subtraction · on paper · Mijn & Dijn.
- **5 Ink Castle** (big splits, two or three divisions a page): gate (guided: 156 : 4, 252 : 6) · stairs (own cut: 276 : 6, 584 : 8) · ink cellar (own subtraction; the first three-chunk monster, 536 : 4, with the hundreds on the ladder) · throne room (on paper, three chunks once more, small splits bare) · the Evil Eraser.

**Bosses.** A boss page works like any page, with the paint dabs as the boss's ink, no time stop, and the player's own levels:

| Boss | What the player does |
|---|---|
| Snurk | About ten multiplications. Every army tickles him; he snores back only the products the player has just made. Dabs full: he wakes up laughing. |
| Kapitein Plons | About ten division facts, × mixed in. Every share drains a bucket of his bath into the canals. |
| De Kaasbaas | Tens, hundreds and two split multiplications roll his cheese tower down to the market, wheel by wheel. |
| Mijn & Dijn | Four small splits. Each one shares out something the twins were sitting on; the hat is last. |
| The Evil Eraser | Three parts: four stamps to climb the stairs, three shares to open the locks, then the cut: 936 : 4, at the player's own level. |

**Tone.** Silly, warm, never sarcastic at the player's expense. Jokes work in the picture as well as in the words, because the iPad voice cannot deliver a punchline. Monsters are ridiculous, not scary. Cutscenes are 20 seconds at most and always skippable. Stip comments on at most one answer in three and never repeats a line within a page.

### 3.7 After the story

The back pages of the sketchbook open:

| Mode | What it is |
|---|---|
| **Daily page** | One fresh mixed page a day, built from whatever is due for review, plus Stip's joke of the day and one new trick for the player's creatures. No streaks, no guilt for a missed day. |
| **Ink Tower** | An endless climb, each floor a little harder. No timer. Three spare ink drops absorb mistakes, then the hero parachutes down and the game shows the height reached. |
| **Monster Workshop** | The player draws a monster, which is hungry, and picks the size of its cake (small, big, giant). The cake is cut and shared between the monster's family, and the monster is tamed. |
| **Stip's homework** | Stip has solved a division and got one line wrong. The player finds the line and types the right number. Spotting errors is strong practice, and Stip being overconfident is funny. |
| **Creature Club** | Everything the player has brought to life (§3.5), in one place. Poke them, make them do tricks. No maths inside; the maths is how a drawing gets in. Open from day one, with the hero and the first helper. |

**Chapter 6, The Leftovers (De Restjes).** Also in the back pages: four pages on remainders, from 26 : 4 = 6 rest 2 up to 826 : 9 = 91 rest 7 (English text says "6 remainder 2"). After the last fair chunk a few drops are left that nobody can share. They turn into tiny *restjes* that Stip keeps in a jar and is absurdly proud of. The player types two numbers, the answer and the rest. School reaches big-number remainders in the second half of group 6 (§4.2), so a switch on the parent page can open this chapter before the story is finished.

### 3.8 Why the player comes back on day 5

1. **It is theirs.** By day 5 the world is visibly full of the player's drawings and every second page adds one.
2. **A goal in plain sight.** The map turns from grey to colour, and the 936 on the Evil Eraser is waiting.
3. **Something new at the right moments.** The first division pages (fish for the boats) arrive around day 3 or 4, cutting around day 6 at three pages a day and day 9 at two.
4. **A small daily surprise.** A joke, a new creature trick, a boss with a gag.
5. **It stops while it is still fun.** After three pages Stip yawns and suggests saving the rest for tomorrow (a suggestion, not a lock; the parent can change the number or turn it off).
6. **Nothing is lost by staying away.** No streaks, no lives in the story, no visible decay.

---

## 4. Learning design

### 4.1 The ladder

```
times-table facts ─┬─► division facts ───┬─► small splits ─► big splits ─► on paper ─► bare ─► with a rest
                   │                     │     (52 : 4)        (156 : 4)
                   └─► tens and hundreds ┴─► 120 : 4, 800 : 4, Stip's ladder
                        (subtraction and addition are assumed; they are checked inside the method)
```

A struggling step always points back to its prerequisites: when a division goes wrong because 36 : 4 was wrong, the game schedules the 4-times table, not more long divisions.

### 4.2 Matching Dutch schools

Checked on 2026-12-22 against the national goals (SLO) and the publishers' own curriculum outlines. Sources and quotes are in Appendix A.

| Question | Finding | What the game does |
|---|---|---|
| The division sign | Dutch primary schools write `:` ("gedeeld door"), never ÷. Multiplication is ×, said "keer". | `:` and × by default in both languages, because that is what Dutch workbooks show. A setting switches to ÷. |
| The method for 156 : 4 | It depends on the school's textbook. Splitting 156 into 120 and 36 is the *splitsen* of De wereld in getallen and Pluspunt (Rekenrijk does the same): the child draws a *splitsdakje* under the number, writes the two parts, solves two *hulpsommen* and adds them. The taught rule: can 10 × come off? 20 ×? 30 ×? Then deal with what is left. Other splits count as correct. Some other textbooks (Getal & Ruimte Junior, Alles telt Q) move to column-style chunking in group 6 instead. | Cut & Share is *splitsen*, and the cut is the *splitsdakje*. Stip's hints use the school's own question, with the numbers in it ("Kan 10 × 4 eraf? En 20 × 4?"), and the ladder is written the same way round. The written layout is one replaceable piece of the game, so a different textbook means changing that piece only. |
| Remainders | Very likely met already in group 5 with small numbers (26 : 4 = 6 rest 2). On 3-digit numbers they come in the second half of group 6 (826 : 9). Written in full: "4 rest 3". | In version 1, as the short chapter after the ending (§3.7), with a parent switch to open it sooner. |
| Tables | National goals: every table to 10 known by the end of group 5; division tables fluent by then and memorised by the end of group 6. One publisher's yardstick for "automated" is an answer within 3 seconds. | The "secure" bar in §2 is that yardstick plus typing time. Tables come first because the split method stands on them. |
| What else belongs to the first half of group 6 | 4 × 67 by splitting; 3 × 700 and 4500 : 9 through "the small sum" (3 × 7, 45 : 9). | Chapter 3 covers these. |
| Pictures at 3-digit size | Teacher guidance in one textbook: no more counting material or drawings at this size; a child who needs them goes back to smaller numbers. | A big monster is never a countable heap. Stepping back means a smaller monster. |

The Dutch version uses the workbook's own words: keersom, deelsom, deeltafel, hulpsom, kleine som, omkeren, splitsen, splitsdakje, rest, tientallen, eenheden. The English text says "remainder" (short: "6 r 2") where the Dutch says "rest".

This document writes sums the way the game will (156 : 4) and uses ÷ only as shorthand in running text.

Which textbook layout to match is an open choice (§9.3). The build starts with the Malmberg form.

### 4.3 The adaptive engine

Every number in this section is a starting value. They live in one table of constants in `src/core/`, the simulated learners (§6.5) are tested against them, and they are tuned after real play.

**What is tracked**

| Item | Which | How it is measured |
|---|---|---|
| Multiplication facts | The 36 products with both factors from 2 to 9. A fact and its turn-around (6 × 7, 7 × 6) are one item, asked both ways round. ×1 and ×10 are only ever easy wins. | A strength box per fact |
| Division facts | The 64 that belong to them (42 : 7 and 42 : 6 are two items) | A strength box per fact |
| Tens and hundreds | 4 × 30, 120 : 4, 3 × 700, 800 : 4, 4500 : 9, each made from a fact through "the small sum" | No box per sum: the first-try rate over the last 20, for × and for : apart. A miss whose small sum was wrong also counts against that fact. |
| Split multiplication | 6 × 14, 4 × 67 | Clean problems among the last 10 |
| Small splits | Divisions with an answer from 11 to 29: 52 : 4, 72 : 6, 104 : 8, 168 : 7 | A method level from 1 to 5, and clean problems among the last 10 |
| Big splits | Three-digit divisions with an answer from 30 to 99 (156 : 4, 252 : 6, 584 : 8), and the three-chunk monsters of chapter 5 (536 : 4, 936 : 4) | The same |

A fact nobody has asked yet is in box 0.

**Words used below**

| Word | Meaning |
|---|---|
| Answer time | From the moment the sum is on screen with the numpad live until the confirm key. Speech never blocks typing. No time is ever shown. |
| Quick | 5 seconds or less for an answer of one or two digits, one second more for each further digit |
| Instant | 3 seconds or less |
| Slow | Anything longer, and any answer given after stamping or dealing by hand, or with the scratch paper or the ladder open |
| A guess | A wrong answer in under 1 second |
| First try | The first confirmed answer to a sum when it comes up, as long as that item has not been missed, hinted or shown earlier on the same page |
| Repair | An item coming back later in a page after it was missed there |
| Clean | A fact: right on the first try with no hint, at any speed. A split multiplication or a division: every step right on the first try with no hint. |
| Shaky | A problem with any step missed or hinted |

**Strength boxes.** One rule for every fact:

| What happened | The box |
|---|---|
| First try, right, quick | Up one, to 5 at most |
| First try, right, slow | Up one while below box 3, otherwise it stays |
| Right after a hint | Becomes 2 if it was higher |
| Wrong, and not a guess | Becomes 1 if it was higher |
| A repair, right or wrong | No change. A repair never moves a fact up. |
| A guess | No change. The number shakes off without being acted out, Stip says "Take your time. No rush here.", and the same sum stays. A second guess in a row is an ordinary wrong answer. |

| Box | Due again |
|---|---|
| 0 or 1 | Once more later in this page, and in the next page |
| 2 | Two pages on |
| 3 | Tomorrow; in three days if the last answer was slow |
| 4 | In three days |
| 5 | In a week, doubling after each clean review, up to four weeks |

Three more rules keep the boxes honest. An answer given with a picture (See or Half-see) can lift a fact to box 3 at most: boxes 4 and 5 need bare first tries. A fact asked while its family partner's answer is still on screen (42 : 7 next to the army of 6 × 7) is logged as taught and moves no box. A share step inside a division (36 : 4) is a bare answer to that fact and counts like any other.

**Support level per fact** (See, Half-see, Bare; §3.3). A new fact starts at See; a fact placed by the placement check starts at Bare. Two clean answers in a row fade it one level. A miss brings the previous level back for the next time. Tens and hundreds carry one level for the whole skill.

**Method level for divisions** (1 to 5; §3.3), one for small splits and one for big splits, each starting at 1. Two clean problems in a row move it up. Two shaky ones among the last three move it down. Every step is logged on its own (cut, what is left, share, total), so the engine knows which link is weak, and a wrong share step schedules that fact's table, not more divisions (§4.1).

**What a page offers.** A page has a theme (its picture and its pool of items) and a **ceiling**: the highest support or method level it may use, and the level at which it brings something new. The level shown is the lower of the page's ceiling and the player's own level for that fact or skill. A player below the ceiling plays the page at their own level and still finishes it. A boss uses the player's own level.

**Building a page.** Slots are filled in this order:

1. repairs of items missed on this page, each after two to four other items;
2. facts in box 0 or 1 that are due, oldest first;
3. other reviews that are due;
4. the page's own step: new items and the ones being learned;
5. easy wins: facts in box 3 or higher, and ×1, ×2, ×10.

On top of that order: at least a third of a fact page is its own step, unless new facts are paused. At most three new facts a page, and none while more than six facts sit in box 0 or 1. At most 30 due reviews are offered in a day; the rest roll over, lowest box first. Easy start, harder middle, and the last item is an easy win. Never the same fact twice running. A division fact is only brought in once its multiplication fact is in box 2 or higher.

**How long a page is.**

- A fact page plans 6 to 18 actions: as many as fit about three and a half minutes at the support levels in play. One timing table in `src/core/` says how long each kind of action, act-out and hint takes; the mechanics run from the same table, so the simulated learners and the real game agree.
- A Cut & Share page plans whole problems: three divisions in chapter 4, two or three in chapter 5, and at most four review facts.
- The row of stars at the top of a page has one star per planned action or problem, and each stands for a dab of paint on the picture. A first try, or a clean problem, paints a whole star. Anything else that gets finished (corrected, hinted, walked through, shaky, a repair that goes wrong again) paints half. The page is painted when the stars are full, so a page is never longer than twice its plan.
- **Page time** counts the maths part of a page: sums waiting, typing, act-outs, hints. It leaves out the opening scene, drawing, the payoff, and anything beyond 20 seconds without a touch.
- After five minutes of page time (six on a Cut & Share page), and once at least six actions or one whole division are done, the page ends at the next finished action or problem, with its normal payoff and its stamp on the map. The log marks it as cut short. Mastery and the gates carry the consequence; the player does not.
- Bosses have no time stop.

**Never stuck.** Misses are counted per item per page.

| Miss | What happens |
|---|---|
| First | The typed number is acted out (§3.3), Stip's line says what to look at (§4.4), and the same sum returns with an empty box. |
| Second | Stip breaks the sum into small steps through an anchor fact (§4.4). Each small step is typed; a small step that is missed is simply shown. Then the sum returns. |
| Third and later | Stip shows the answer. The next press of the confirm key finishes the action whatever was typed, and the game writes the right number in. |

After three shown answers in one page, the rest of that page is easy wins and it ends within four more actions. Waiting never finishes a page: the clock alone moves nobody on. Copying does finish pages, but it earns no mastery and meets the detours at every gate.

**Placement.** Nobody should sit through tables they already know.

- **Probes.** During the first two pages of chapter 1, each table from 2 to 9 gets two probe facts, asked bare between the picture sums: × 7 and × 8 of that table (7 × 7 and 7 × 8 for the table of 7; 7 × 8 and 8 × 8 for 8; 7 × 9 and 8 × 9 for 9). The order is 2, 5, 3, 4, 6, 7, 8, 9, and probing stops once two tables in a row have failed. Both probes right on the first try and instant: every fact of that table not yet asked goes to box 3 at Bare, with due dates spread over the next seven days. Probes do not count as new facts.
- **Single facts.** Any fact answered right and instant the first time it is ever asked goes straight to box 3 at Bare, with or without a picture.
- Division facts get the same probes at the start of chapter 2.
- The parent page can tick the tables a player knows, or set a focus ("this week: the table of 7"), which moves those facts to the front of the page's own step.
- A placed fact that is then missed drops to box 1 like any other, so a lucky placement repairs itself.

**Chapter gates.** Finishing a boss always moves the story on. Before the next place opens, the engine checks the chapter's skill:

| After | The gate |
|---|---|
| Chapter 1 | Of the multiplication facts asked so far, 70% in box 2 or higher; and of the last 20 first tries without a picture, at least 80% right (with fewer than ten such tries the gate is not met) |
| Chapter 2 | The same for division facts |
| Chapter 3 | At least 15 of the last 20 tens and hundreds sums right on the first try |
| Chapter 4 | Small splits at method level 2 or higher |

If the gate is not met, a **detour page** appears on the map first: a real scene with its own joke ("Stip knows a shortcut. It is not short."), built from the weakest items of that skill. After the detour the next chapter opens, whatever the gate says; when it is still not met, with more support: two new items a page, not three, and support fades after three clean answers, not two. Facts that are still unlearned carry on in later pages' review slots and in the daily page. Nobody is held for long, and nobody is told they failed.

**Steering.** The first-try rate over the last 30 first tries, repairs left out, should sit near 85%. Below 75% the builder leans easier: fewer new items, more easy wins. Above 92% it leans harder: new items up to the cap, earlier fading.

**No timers.** Answer time is recorded silently, only to tell "knows it" from "worked it out".

### 4.4 Hints and error types

Tapping Stip gives a hint at any time. A hinted answer completes the action but does not count as a first try.

A wrong answer is checked against the types below in this order, and the first that fits decides what Stip does: digits swapped, lost a zero, added instead of multiplied, next-door fact, off by one or two; then simply too few, too many or wildly off (§3.3).

| What went wrong | How the game spots it | What Stip does |
|---|---|---|
| Next-door table fact (6 × 7 = 48) | Answer is a product of a neighbouring row or column | Shows the rows in two tints: "5 × 7 is 35. One more row?" |
| Added instead of multiplied (6 × 7 = 13) | Answer equals the sum | Stamps one row, then points at the other five |
| Digits swapped (24 for 42; Dutch says "two-and-forty") | Answer is the reverse | "Right digits. Which one comes first?" |
| Off by one or two | Small gap | Recounts the last row slowly |
| Lost a zero (4 × 30 = 12, 120 : 4 = 3) | Factor of ten out | Shows the stacks of ten: "12 what?" |
| Chunk the divisor cannot share | Not a multiple | Opens the ladder for that divisor: "Kan 10 × 4 eraf? En 20 × 4?" |
| Wrong subtraction after a cut | Chunk + what is left ≠ whole | Counts up from the chunk to the whole |
| A rest that could still be shared (158 : 4 = 38 rest 6) | Rest is not smaller than the divisor | "Six left? Then everyone can have one more." |
| Forgot a share (answers 30 for 156 : 4) | Answer equals one partial result | Points at the bed: "And the 9?" |

Fact hints always go through an **anchor fact** the player already owns (×1, ×2, ×5, ×10): one more row, one row less, double, half. That is the same splitting idea used later for division.

### 4.5 The parent page

Behind a three-second press on a small corner icon.

- **This week:** days played, pages, minutes (maths vs drawing), answers given, first-try rate, drawings made and drawings woken (§3.5).
- **The ladder:** the skills from §2 with their status.
- **Times-table grid:** 10 × 10, coloured by strength; tap a cell for its history.
- **Division method:** where slips happen (cuts, subtractions, shares, totals). For example: "most slips: what is left after the cut".
- **Tricky right now:** the five most-missed facts.
- **Settings:** language, voice and speed, sounds, music, left-handed layout, calm mode (less wobble), school notation, remainders, focus tables, page-count suggestion.
- **Backup:** export, import, undo the last import, date of last backup, reminder after 14 days.
- **About this iPad:** the version that is running, and "Update now" when a newer one is waiting; whether storage is kept for good; the device report, the speech test and the speed test (§6.2).
- **Chapter unlock**, in case the player should skip ahead or redo something.
- **Start over**, which resets story and maths progress and always keeps the drawings.

---

## 5. Look, sound and words

### 5.1 Art direction: a living sketchbook

![Style frame: 40 typed for 6 × 7](art/style-frame.svg)

*A mock rendered by [a small script](art/style-frame.gen.mjs), not the game. It uses the same tricks the game will use, so it is honest about what the code can produce. The purple creature stands in for the player's drawing. Fonts are system stand-ins. The frame is drawn for a 13-inch iPad (1366 × 1024 points); the sizes for the 11-inch target are in the first point below.*

- **Paper and desk.** A cream sketchbook page on a dark desk, spiral binding on the left. Any iPad shape works: the page keeps its proportions and the desk takes up the slack. In portrait the numpad sits under the page instead of beside it. On the target iPad the app has 1180 × 820 points in landscape and 820 × 1180 in portrait: in landscape a page about 770 points wide with a panel of about 335 beside it, in portrait the page above a strip that holds the sum and the numpad. One layout function (`src/core/layout.ts`) decides all of it and is the source of truth. Everything that can be tapped or drawn on stays inside the safe area the system reports; the desk may run outside it. Numpad keys are never smaller than 64 points on any screen that can fit them; on anything smaller the whole stage scales down in one piece.
- **Colour gone.** Grey pencil lines on dulled paper, faint shading, nothing moves.
- **Colour back.** Black ink outlines, marker scribble fills that run slightly outside the lines, and everything starts to shimmer and move. Colour means life.
- **Nothing is a perfect line.** Every shape is drawn twice with a seeded wobble, so the world looks hand-made and the player's drawings fit in.
- **The reveal.** Each scene is drawn both ways; a spreading blob decides which one shows. When a page is won, the scribble fills are drawn in stroke by stroke, as if an invisible marker were colouring them.
- **Characters.** Stip is a dot with eyes. Blots are ink blobs with drips and googly eyes. Both are simple enough to animate expressively by code.
- **Palette.** Paper, ink, graphite, and one clear hue per chapter (green, blue, yellow, red, purple). The player's drawings are the only things that can use every colour from the start.
- **Type.** Fredoka for digits and buttons (round, unmistakable 1, 6, 7, 9), Patrick Hand for speech bubbles. Both open-licensed and bundled, so they work offline.

Why this is the right style for me: it is all vector shapes, noise and motion, which code does well; a naive shape is the point rather than a flaw; and the most detailed art on screen is the player's.

### 5.2 Motion

Squash and stretch, anticipation and overshoot on everything that moves. Ink splats on impacts. Page turns between scenes. Stamping has weight: a thump, a little dust, the row label popping. Calm mode (parent page) turns the shimmer and camera shake down.

### 5.3 Sound and voice

- **Voice:** Stip has a recorded voice, made by a computer and played from sound files that the game fetches after its start and keeps on the device ([VOICE.md](VOICE.md)). It says the words of a line and leaves the numbers of a sum on the page: "Bijna!" and "Hoeveel blijft er over?" are said, `156 : 4 = 39` is read by the player. The iPad's own speech is the other voice: it reads everything, numbers too, in a language the recorded voice has no lines in or when a grown-up picks it, and for it the parent can pick among installed voices and set the speed. Every line is also a caption. The game never cuts the voice off by itself: where the page moves on after a line, it waits for the voice to finish (a tap on the page ends the wait), and a line that follows another of its own accord, such as the next sum's question behind "Well done!", is read when the line before it is over. What the player does cuts in at once: an answer, a tap, a new screen. A voice that never reports its end does not hold the page up. The voice is given words where the caption has signs it does not know (`156 : 4` is said as "156 gedeeld door 4", `3/4` as "drie vierde"); the caption keeps the signs of the workbook.
- **Sound effects:** synthesized in code, soft and papery: pencil scratch, stamp thump, ink plop, page turn, a small chime for a first-try answer. No buzzer for wrong answers; a curious "hm?" instead.
- **Music:** a quiet generated loop that gains one instrument per colour won back. I cannot listen to it, so it ships **off** until someone has listened to it (§9.3). Since 25 December 2026 a button on the cover switches it, beside the switch on the page for grown-ups ([DECISIONS.md](DECISIONS.md), 234), and a new game starts with it **on**, by the owner's decision (239).

### 5.4 Language

One choice at first launch, **Nederlands** or **English**, changeable on the parent page. Everything follows it: story, maths words, numerals as spoken, voice. All text lives in one file per language so it is easy to proofread. Names differ per language where that reads better (Stip/Dot, de Gemene Gum/the Evil Eraser).

Sample lines:

| | Nederlands | English |
|---|---|---|
| Stip arrives | "Hé! Hier beneden. Nee, lager. Ik ben de stip." | "Hey! Down here. No, lower. I'm the dot." |
| Stip, modest as ever | "De laatste druppel kleur van het hele land. Heel zeldzaam. Heel knap." | "Last drop of colour in the whole land. Very rare. Very handsome." |
| The land | "Dit land is zo plat als een vel papier. Omdat het een vel papier ís." | "This land is as flat as a sheet of paper. Because it IS a sheet of paper." |
| 40 for 6 × 7 | "Oeh, bijna! Er zijn nog plekken leeg. Hoeveel zijn het er samen?" | "Ooh, almost! Some seats are still empty. How many is that altogether?" |
| The Evil Eraser | "Oef, dat lucht op! Ik wilde maar één klein vlekje uitgummen. Toen zag ik er nog een. En nog een … Oeps. Dat was het hele land." | "Oof, that is lighter! I only wanted to rub out one tiny smudge. Then I saw another one. And another one … Oops. That was the whole country." |

My Dutch is good but not native-child-perfect. A fluent Dutch reader should skim `nl.ts` once before the first play session.

---

## 6. Tech

### 6.1 Stack

| Part | Choice | Why |
|---|---|---|
| Language and build | TypeScript 7 (strict), Vite 8 | Fast, standard, static output |
| Menus, numpad, parent page | Preact 11 with signals | React-shaped and tiny |
| The world | Plain Canvas 2D with a small scene, tween and particle layer of our own | No engine to fight, behaves the same in every browser, plenty fast for this |
| Pen strokes | perfect-freehand 1.2 | Proven pressure-sensitive stroke outlines |
| Storage | IndexedDB through idb 8 | Structured, large enough for drawings |
| Offline | vite-plugin-pwa 2 (Workbox) | Precaches the whole app; it is a few megabytes |
| Hosting | GitHub Pages, deployed from this repository by GitHub Actions | Free for a public repository, static, HTTPS, and one address for good (§6.4) |
| Fonts | Fredoka, Patrick Hand via Fontsource | Open licence, bundled |
| Checks | Biome 2, Vitest 5, Playwright 1.66 (Chromium and WebKit) | Lint, unit, end-to-end |

No game engine, no analytics, no network calls after install. Runtime dependencies stay at four or five.

### 6.2 Shape of the code

```
src/
  core/        pure logic, no browser APIs: maths problems, validators, error types,
               learner model, page builder, story state, save-data migrations
  engine/      canvas stage, tweens, particles, sketch renderer (wobble, hachure, reveal), input
  draw/        strokes, tools, rasteriser, living drawings (boil, eyes, movement), puppets
  mechanics/   stamp/ and monster/: what is shown, what is typed, how a number is acted out
  scenes/      map, chapters, cutscenes (data-driven)
  ui/          Preact: numpad, speech bubbles, menus, parent page
  platform/    storage, speech, audio, install/update, share and import
  i18n/        nl.ts, en.ts (typed keys; a missing translation fails the build)
  content/     story script, page definitions, problem pools
tests/         unit, simulated learners, end-to-end
docs/          this plan, art, decisions
```

The rule that makes the rest testable: **everything about maths, adaptivity and story progress lives in `core/` and runs without a browser**, deterministically from a seed.

A debug panel (`?debug`) jumps to any page, sets a learner profile, speeds time up and lets a bot play. End-to-end tests use the same hooks. Because nothing phones home, errors are logged on the device and travel inside the backup file.

The panel also has a **device report**: one screen listing what the iPad it is running on actually supports (iPadOS and screen, Pencil pressure and extra pen samples, installed Dutch and English voices, storage granted and used, installed-to-Home-Screen or not, sharing files). It has a copy button, so after the first iPad check (§7.4) the code can be tuned against a real device rather than against documentation. The same report and the speech test are also on the parent page ("About this iPad"), because an installed app has no address bar to type `?debug` into. The report says nothing about the player, and it is passed on privately, never through the repository.

### 6.3 Living with iPadOS

Researched on 2026-12-22 against iPadOS 27.3; details and sources are in Appendix B. These are findings from documentation and bug trackers. The device report (§6.2) at the first iPad check shows which of them hold on real hardware, and the code is tuned from it. A device report is never copied into the repository.

**The target device** is the 11-inch iPad (A16) on current iPadOS (27).

| About this iPad | What follows |
|---|---|
| The screen is 2360 × 1640 pixels at 2×, so the app sees 1180 × 820 points, at 60 Hz. | Layouts are designed at this size first (§5.1). Motion aims at 60 frames a second. |
| It works with two Pencils. The Apple Pencil (USB-C) reports tilt but **no pressure**. The Apple Pencil (1st generation) reports both. Which one to tune for first is an open choice (§9.3). | Pressure is a bonus, never a requirement. Fingers and mice always get a line whose width follows drawing speed. So does a pen, until it has shown real pressure (a spread of more than 0.15 inside one stroke); from then on its pressure is used, and that is remembered. A pen that then draws five strokes in a row with no spread goes back to speed. Both paths get the same care and the same tests. |
| It is the entry-level iPad: an A16 chip, not an M-series one. | One full-screen canvas layer is about 15 MB. The game keeps to a handful of them and caches living drawings at the size they are shown. Speed is judged on this device, not on the Mac (§6.5). |

**Other tablets** are welcome but not a goal. The layout is fluid from the smallest window in which its own minimums still fit (64-point keys, the panel, the page shape) up to the largest iPad. Below that floor (a small window, Split View, a phone) the whole stage scales down in one piece and is centred; nothing is clipped and nothing overlaps. Every platform feature has a fallback (no extra pen samples: plain events; no voice: captions; no share sheet: a download link). I check the other iPad sizes in the simulator and an Android-sized window in Chromium. None of that is tried on real hardware.

**The platform in general:**

| What the platform does | What we do about it |
|---|---|
| A Pencil with pressure reports it, along with tilt. Extra pen samples between frames, and predicted points, exist from iPadOS 18.2. | Draw from the extra samples when they are there and fall back to plain events when not. The target iPad has them; the fallback is for other tablets and costs a slightly coarser line. |
| While the Pencil is down, finger events stop. A palm that lands *before* the pen still arrives as a touch. | While a pen is down, and for 60 seconds after its last contact, the drawing surface ignores fingers (buttons still work). The studio shows a pencil-only badge for that time; a finger stroke that is ignored makes the badge wobble, and a tap on the badge switches to finger drawing at once. The latch is never saved between launches. A cancelled stroke is discarded cleanly. |
| There is no way to lock orientation. In windowed mode the app window can be any size, and window controls sit over its top-left corner. | One responsive layout for any size, which the page-on-a-desk design already gives us. Nothing tappable in the top strip or the top-left corner. |
| Recent releases sometimes blur or cover the very top of an installed web app. | The top strip is decoration only. |
| An installed web app keeps its data (the 7-day wipe that applies to websites does not), in a store separate from Safari. Removing the icon has to be treated as losing the data. | Ask for persistent storage, remind about backups, and say plainly on the parent page: export a backup before removing the icon. Opened in an ordinary Safari tab on an iPad, the game first shows how to add it to the Home Screen (§6.4, rule 10). |
| System speech works offline. Web apps only see the basic voices: Xander (nl-NL), Ellen (nl-BE), Samantha and Daniel (en). Downloaded higher-quality voices are not offered to web apps. A few devices have been reported with voices missing. | Captions are the guarantee. At start the game checks for a voice in the chosen language and reports on the parent page if there is none. Lines stay short. Speech needs one tap first; the title screen provides it. |
| After the app returns from the background, sound can be silently dead until it is resumed or rebuilt. Speech also dips other audio for about a second. | Rebuild audio every time the app comes to the foreground. Effects are synthesized or WAV. Effects that matter are not scheduled right behind a spoken line. |
| A download link is a dead end in an installed web app. The share sheet works. | Backups and pictures leave through the share sheet. Import uses a file picker, with the file checked in code. |
| The app is usually resumed, not relaunched, so update checks rarely fire by themselves. | Check for an update whenever the app comes to the foreground, and whenever the cover or the map is reached (decision 209). A waiting version is applied only at a safe moment (§6.4, rule 8). |
| Icon, name and splash are read once, when the icon is added. | Fixed in M0: the name under the icon is Calcu-Sketch in both languages. Changing icon, name or splash later means re-adding the icon, which (see above) needs a backup first. |
| Canvas: generous size limit, no built-in blur or filters, total memory cap unknown. | Texture comes from drawn strokes and a pre-made grain tile, as in the style frame. Few canvases, released when done. |
| Home-screen web apps remain available in the EU. | Nothing. |
| GitHub Pages serves the game from a sub-path, `/calcu-sketch/`, on an address shared with every other Pages site of the same account. It sets its own caching and allows no custom headers. | Every URL is relative to that sub-path; the service worker and the web-app manifest are scoped to it; the database has a name of its own. `noindex` is a meta tag. Every build carries its commit and build time: on the parent page, on the debug panel and in `version.json`, since a fresh deploy can take some minutes to arrive. |

**One-time setup on the iPad:** Settings → Multitasking & Gestures → Full-Screen Apps. Turn off the Pencil corner swipes (screenshot, Quick Note). If strokes ever drop while drawing, turn off Scribble.

### 6.4 Drawings are sacred

1. Every finished stroke is written to IndexedDB the moment the pen or finger lifts, with no timer in between. Whatever is still pending (undo state, thumbnails, the answer log) is flushed when the app is hidden or the page goes away. Nothing lives only in memory.
2. The app asks the browser to keep its storage permanently, and tells the parent page whether that was granted.
3. The saved data carries a schema number from the first drawing. Updates only ever migrate data forwards. Before a migration runs, the app writes a full snapshot of the old data and keeps the last two.
4. A saved file from every milestone, and later from every released version, is kept as a test fixture and must load in the current version, or CI fails. Fixtures are made by the bot and hold only made-up doodles.
5. Nothing deletes a drawing without a press-and-hold, and "clear" in the studio can be undone.
6. Backup is a single file through the share sheet to Files or iCloud Drive, with a version number in its header. Import shows what is inside and then offers two choices. **Add the drawings:** drawings are merged by their own id, the newer copy of the same drawing wins, nothing is ever deleted, and progress is left alone. **Replace everything:** a full snapshot is written first, then the data is replaced, and the parent page offers "undo the last import". Nothing is ever overwritten silently.
7. Schema numbers, the migration runner, snapshots and backup exist from M1, long before the first play session (§7.4, check 3).
8. App updates: the app looks for a new version whenever it comes to the foreground and whenever the cover or the map is reached. A waiting version is applied, by one reload, only on the cover or the map with nothing open, or from "Update now" on the parent page. Never during a page, a stroke or a save.
9. The game lives at one address for good: `https://spawvn.github.io/calcu-sketch/`. The iPad ties saved data to the installed icon and its address. The address stands on five things: the account name, the repository name, the repository being public, Pages being switched on, and no custom domain on the account's own Pages site. If one of them changes, the installed game keeps running from its offline copy but gets no more updates, and a newly added icon would be a new, empty game. The remedy is to put the setting back. A real move goes backup, move, import, and is announced first. The same list leads `docs/HANDOVER.md`.
10. An ordinary Safari tab on an iPad is not a safe place for drawings: its data is separate from the installed app and is wiped after seven days without a visit. So on an iPad or iPhone, outside the installed app, the game opens on a page that shows how to add it to the Home Screen (Share, then Add to Home Screen). A "just look around" link starts the game with a ribbon saying that nothing is kept here. Other browsers play in the tab and ask for persistent storage. The installed app's first screen offers "import a backup" beside "start".

What is stored: settings, story progress, the learner model, an append-only log of every answer (item, typed number, time taken, support level, hints), and the drawings. Every drawing and every log entry has an id of its own. The log is what the parent page reads, and what makes tuning from real play possible, from a backup file passed on privately. Backup files never go into the repository.

### 6.5 How I check my own work

| Check | What it covers |
|---|---|
| Type-check and lint | Every commit |
| Unit tests | All of `core/`: generators only produce valid problems; the cut rule on 0, the whole number, 4 again and again, 100 + 56, 36 + 120, 150 and 200 for 156 : 4; migrations; every save fixture loads; import (adding a file to itself changes nothing, replace can be undone); translations complete in both languages |
| **Simulated learners** | Scripted children play the whole story through `core/` thousands of times. The profiles, and what is asserted for each, are in the table below |
| End-to-end | A bot plays real pages in Chromium and WebKit at iPad sizes, in both languages, including a reload in the middle of a page. Offline start in both browsers: the test waits for the service worker from inside the page, goes offline, reloads, and fails on any failed request or missing font. An app update from one build to the next keeps the save. The released story is played to its end on every push |
| Pen input | Made-up pen, finger and palm events against the drawing surface: pressure fixed at 0, at 0.5 and at 1; pressure 0.5 with a tremble of 0.01; a real ramp; a palm landing before the pen; a finger inside the pen latch and after it; a tap on the badge; a cancelled stroke; a stroke followed at once by the app being hidden, which must still be there after a reload |
| Build | After the build, every file in the output except the service worker itself, the manifest and source maps must be on the offline list, and none may be over 2 MB, or the build fails. `version.json` carries the commit |
| The live site | After a deploy: the page, the service worker, the manifest, a font and a sound each answer with status 200 from the real address, and the version matches the commit. CI runs on Linux, where a file name with the wrong capitals fails; on the Mac it would not |
| Screenshots | I look at rendered frames of every scene and mechanic at the target size (1180 × 820 points) in both orientations, at the smallest and largest iPad sizes, and at three awkward ones: 1133 × 692, 1280 × 690 and a narrow window of 600 × 800 |
| iPad simulator | Safari on a simulated iPad (A16) with iPadOS 27.3, the same model as the target, against a local server on the Mac: touch drawing, layout, Add to Home Screen, data surviving a relaunch. Offline start means stopping that server and relaunching the installed app. The Mac's own network is never switched off. The simulator has no Pencil and runs on the Mac's processor, so it says nothing about pressure, lag or speed |
| Performance | A speed test, on the debug panel and the parent page, puts 100 living drawings on screen for ten seconds and shows the script time per frame and the share of frames longer than 25 ms. Pass mark in Chromium slowed down four times: 95% of frames at 8 ms of script time or less, and under 2% long frames. In the simulator the numbers are only recorded. The real target, a steady 60 frames a second on the target iPad, is confirmed at the first iPad check |

The simulated learners:

| Profile | How it answers | Asserted |
|---|---|---|
| Knows everything | Always right, in 2 to 3 seconds | Every table placed by the probes; no detours; the story takes exactly its 26 pages |
| Typical | Knows the easy tables and about three in four of the hard facts, and learns from every answer and act-out; 3 to 8 seconds; slips are next-door facts, small gaps and now and then swapped digits | First-try rate per page between 75% and 92% after placement; median page time between 2.5 and 4.5 minutes; no fact page over 6 minutes, no Cut & Share page over 8 |
| Struggler | Knows about half the facts, learns half as fast, takes 6 to 15 seconds, counts when there is a picture | The same band from the third page on; more picture support and more repairs than the typical one; the story still ends, within 26 + 12 pages |
| Guesser | Types a random number within a second, every time | Never stuck; no fact ever leaves box 0 or 1; a detour at every gate |
| Echo | Types something wrong first, copies what the act-out showed, and repeats that on the repair | No fact passes box 1; nothing becomes secure |
| Copier | Types only what Stip has shown | Never stuck; no mastery; about twice the actions per page |
| Digit-swapper | As typical, with one two-digit answer in six reversed | The slip is recognised as swapped digits; never stuck |

For every profile: there is no state from which a page cannot be finished, no page ends through waiting alone, and at least 60% of adventure time is maths by the timing table. The profile numbers are committed before the engine is tuned; any later change to a profile or to a threshold in §4.3 is written down in `docs/DECISIONS.md`.

What I cannot check: how the Pencil feels, how the voices and sounds actually sound, and whether a child likes it. Those are the iPad checks in §7.4.

---

## 7. Build plan

### 7.1 One unattended run

The game is built in one run of 12 hours to 2 days in which I work alone: no questions, no waiting for answers. This section is what makes that safe.

**The pre-flight (done on 2026-12-22).** With the owner still at the desk, one of each kind of action that might need approval was done: install packages, start the dev server and the browser, attach the iPad simulator, push the build branch, open the draft pull request, switch on GitHub Pages and let the build branch deploy to it, start the watchdog. The Mac stays on its charger with the lid open and the Claude app running: a closed lid puts the Mac to sleep, and the build with it.

**During the run.**

- **Branch.** One build branch, `claude/build-v1`, and one draft pull request. I never push to `main` and never merge: the owner merges the pull request after seeing the result.
- **Commits.** Small and frequent, pushed at least once an hour. Nothing lives only on the Mac, and the pull request can be watched from anywhere.
- **The site.** Every push that passes type-check, lint, unit tests and the build is deployed, so the game's address always shows the latest working state. The site opens only what the release list allows (§7.3).
- **CI.** Per push: type-check, lint, unit tests, the build, and a short end-to-end pass in both browsers, in about six minutes. The whole-story bot and the long simulations run on the Mac at each milestone and in acceptance. After a push I look at the result of the run before it and fix a red one before starting something new.
- **Deciding.** I settle design details myself and note the non-obvious ones in `docs/DECISIONS.md`. Where this plan turns out to be wrong or silent, I choose what best serves the goals in §2 and the answer rules in §3.4, write it down, and keep going.
- **Stuck.** A problem that eats 45 minutes without progress gets written up in `docs/STATUS.md`, worked around in the simplest way, and left behind.
- **Refused actions.** If the app refuses something I try, I do not look for another way to do the same thing. It goes under "Blocked" in `docs/STATUS.md`, and I carry on with everything that does not depend on it.
- **Never without the owner:** anything outside this repository and its site, anything that costs money, repository settings other than Pages and its deployment branches, and deleting anything I did not create.
- **Privacy.** The repository and the site are public. Nothing about a real child, family, household or their device goes into anything GitHub stores: every tracked file (code comments, test and fixture names and text strings included), commit messages, branch names, pull-request text, issues, Actions logs, and the site. That covers name, age, sex, school, class or level, what a child can or cannot do, notes from play sessions, anything read from a real backup or device report, photos, drawings and screenshots from a real device. Such material stays on the iPad, in private chat, or in a `private/` folder that git ignores from the first commit. Lessons from real use are written down generically ("pen smoothing retuned for pens without pressure"). The bot and all fixtures use made-up doodles and a made-up name.
- **Tooling.** I install local tools as needed.

**What keeps the run going.**

- **The record.** `docs/STATUS.md` always says where the build stands: the milestone and step in hand, what comes next, what is known to be broken, what is blocked, and a ledger of the hours worked. I update it with every push. Over a run this long my working memory is summarised many times; that file and the checklist in §7.3 are what I pick the work up from. `CLAUDE.md` holds the standing rules, the commands and a short resume protocol, because it is the one file put back in front of me after every summary. Timer and task ids are in `private/run-notes.md`.
- **The clock.** Hours in this plan are working hours: time paused for a usage limit, sleep or a crash does not count. The ledger in `docs/STATUS.md` shows both clocks. I steer by the budget in §7.3.
- **Watchdog.** A timer in this session nudges me about every half hour if I have stopped for any reason. It does nothing while I am working, and it is gone if the app is quit.
- **Usage.** I read the usage meter at every milestone and note it in `private/run-notes.md`, not in the repository. If the weekly limit is reached, the session pauses by itself. A reset is a button only the account owner can press. After a reset the watchdog should pick the work up within half an hour; typing "continue" does it at once.
- **Notifications.** I send one on three occasions: the usage meter passes 80%, something lands under "Blocked", the run ends. They reach a phone only if Remote Control is connected for this session.
- **Session settings.** xhigh effort for the whole run, set before it starts, because raising it later needs an approval nobody is there to give. Ultracode stays off: it multiplies usage on every task. It was used once, on this plan, and is worth one more go on the finished game if the owner asks for it.

### 7.2 What "done" means for every milestone

All checks in §6.5 that apply to what exists so far are green; new screens reviewed as screenshots at 1180 × 820 points; both languages complete; saves from every earlier milestone still load; the release list is up to date; checklist ticked; pushed; `docs/STATUS.md` updated with the hours worked so far.

### 7.3 Milestones

In build order. The hours are a budget I steer by, not a promise: first for the milestone, then the running total.

- [x] **M0 Foundation** (2 h, total 2). The pre-flight of §7.1. Project scaffold, `CLAUDE.md` (rules, commands, resume protocol), `docs/STATUS.md`, CI, an installable offline shell with its icon and name, the sketch kit on canvas (wobble outlines, hachure fills, the grey and colour double render with its reveal, paper grain), the clock and tween layer, the page-and-panel layout at 1180 × 820 points in both orientations, the input layer, a debug panel with the device report and a speech test, a `.gitignore` that covers `private/`, and GitHub Pages deploying through GitHub Actions to `https://spawvn.github.io/calcu-sketch/`.
- [x] **M1 Drawing studio and living drawings** (5 h, total 7). Strokes with and without pressure, pen, marker, eraser, undo, colours, eyes, the pen latch with its badge; storage with a schema number, the migration runner and snapshots; thumbnails; self-drawing, line boil, movement styles, reactions; free sketchbook; picture export; backup with a versioned header and import with its two choices; default doodles; the first save fixture and the test that loads every fixture. Also here: the version stamp and `version.json`, the build check on the offline list, the Add-to-Home-Screen page for Safari tabs, and the safe area of the installed app as measured in the simulator.
- [x] **M2 Maths core** (3 h, total 10). Problem types, generators, step validators for both verbs, error classifier, hint ladder, learner model, page builder, placement, gates and detours, the maths side of every page of §3.6 as data, the timing table, and the simulated learners with their profile table. No screens.
- [x] **M3 Chapter 1 playable** (6 h, total 16). Characters (Stip, blots), speech bubbles, particles, page turns. Stamp at all three support levels, numpad, act-outs, hints, the page flow with its paint dabs. First launch and the prologue; the map; the Polder, its detour scene and Snurk; "bring to life"; the three-page yawn. Speech with captions in both languages, sound effects. Save and resume; the update flow and its test. A first parent page with language, voice, sound, backup and "About this iPad". The release list and its tests. A reviewer with no memory of the build reads storage, backup, migrations and the learner model, because the save format settles here. From this milestone on the live site is always a complete small game.
- [x] **M4 Chapter 2** (3 h, total 19). Cut & Share with small monsters at all three support levels, both meanings of division, fact families, the detour scene, Kapitein Plons.
- [x] **M5 Chapter 3** (3 h, total 22). Ten-stacks and hundred-stacks, tens monsters, split rows, Stip's ladder, the detour scene, de Kaasbaas.
- [x] **M6 Chapter 4** (4 h, total 26). The full cut-and-share method at levels 1 to 4, notation panel, scratch paper, the detour scene, Mijn & Dijn.
- [x] **M7 Chapter 5 and the ending** (3 h, total 29). Big monsters, three chunks, level 5, the Evil Eraser, credits parade.
- [x] **M8 The back pages** (3 h, total 32). Chapter 6 (remainders), daily page, Creature Club.
- [x] **M9 Parent page** (3 h, total 35). Progress views, focus settings, chapter unlock, start over, backup reminders, the speed test, and the remaining settings: left-handed layout (the panel moves to the left of the page), calm mode, school notation, the page-count suggestion.
- [x] **M10 Acceptance** (3 h, total 38). The full test pass of §7.5, fixes for what it finds, a last look at icon, name and launch screen on the simulator's Home Screen, the picture tour, README, the handover note.
- [x] **M11 Extras**, one at a time while time remains: Monster Workshop, Ink Tower, Stip's homework, motion polish, puppet workshop, music. All six are built; music shipped off, and a new game has started with it on since 25 December 2026 (§5.3).

**The release list.** One data file names the chapters and back-page modes that are released. The live site opens only those; anything unfinished is reachable through `?debug` alone. After the last released boss the story shows a real "to be continued" beat, never a dead end. Two tests guard it: no released page refers to a mechanic that is not released, and the bot plays the released story to its end on every push.

**Steering by the clock.**

- A milestone that has used one and a half times its budget stops being polished: I finish what the next milestone needs, log the rest as known issues, and move on.
- At hour 34, M8 and M9 shrink to their core whether they have started or not: the four remainder pages, and a parent page with settings, backup, "About this iPad" and the times-table grid.
- At hour 42 building stops wherever it is, even inside a chapter, and M10 runs on what exists. Anything from the never-cut list that is missing goes at the top of `docs/HANDOVER.md`.
- At hour 48 I finish the step in hand, make sure everything is pushed and `docs/STATUS.md` is exact, and stop.
- If the must-have game (M0 to M10) is done sooner, the run carries on through the extras. Each extra gets its own tests, the automated checks, screenshots of its new screens in both languages, one play-through by the bot, and an updated `docs/HANDOVER.md` before the next one starts. The run ends when the list is empty.

Never cut: backup, migrations, both languages, the parent page, remainders. First to go if something must: music, puppet workshop, Stip's homework, Ink Tower.

### 7.4 After the run: what only a real iPad can show

I cannot check how the Pencil feels, how the voices sound, how fast the real iPad is, or whether a child likes it. So the run ends with a handover note, `docs/HANDOVER.md`, that leads with this list.

| | When | Time | What |
|---|---|---|---|
| 1 | First thing | 15 minutes | The one-time iPad settings from §6.3. Open the address in Safari on the iPad and add it to the Home Screen. Draw with Pencil and finger: lag, line quality, a palm on the screen. Draw something, force-quit, reopen: still there? Export a backup to Files. From the Home Screen icon, open the parent page → "About this iPad": press the speech test (is there a Dutch voice, and is it bearable?), run the speed test, and copy the device report. |
| 2 | Same sitting | 10 minutes | Play the prologue and one page. Compare the on-paper division layout with the textbook's own worked example: same lines, same words? Open the parent page: can a parent see in a minute where a player stands? Listen to the music and decide: on or off. |
| 3 | After the fixes from 1 and 2 | One sitting | A first play session with a child from the target group, an adult watching: the prologue and a page or two. Before it, a fluent Dutch reader has skimmed the Dutch text. |
| 4 | A week or so later | 2 minutes | Export a backup. The answer log in it lets the difficulty be tuned from real play. |

Device reports and backup files are passed on privately. They never go into the repository.

After checks 1 and 2 comes a **fix-up pass** from what was found and from the device report. It is planned work, not a sign that something went wrong: the parts only the device can judge (pen input, speech, sound, speed) each sit in a small module of their own, so they can be retuned without touching the game.

**Watching a play session.** Does the player know what to do without help? Where do they hesitate? Do they think first, or guess and fix? How long do they draw before the maths starts? Which jokes land? Any sighing or random typing? Do they ask to go on? Afterwards, export a backup and pass it on privately, never through the repository: the answer log in it is what tuning from real play needs.

### 7.5 Acceptance: what "tested by me" means

Before I call the game finished, all of this has passed on the M10 build. Extras added afterwards are checked one by one (§7.3).

1. Every check in §6.5.
2. A bot plays the whole story, prologue to credits, in Chromium and in WebKit at 1180 × 820 points, once in Dutch and once in English, then chapter 6 and every back-page mode built so far. No page may be impossible to finish.
3. Each simulated learner plays the whole story through `core/` thousands of times, with the assertions of §6.5.
4. A cold start with the network off; a reload in the middle of a page; an update from the save file of every earlier milestone; an app update from one build to the next with a save in place.
5. On the simulated iPad (A16), from a local server on the Mac: add to Home Screen, draw by touch, play one page of each verb, quit and relaunch. Then stop the server and relaunch, which is the offline start. Then put a newer build on the server and watch the update arrive. Separately and briefly, the real address: it loads, installs and shows the expected version.
6. The speed test with 100 living drawings, against the pass marks in §6.5.
7. I look at every scene, every act-out of a wrong answer, the studio and the parent page as screenshots, in both orientations and both languages.
8. A reviewer with no memory of the build reads the code that guards drawings and saves (storage, migrations, backup) and the learner model, looking for ways to lose data or to get a player stuck.
9. I read every Dutch and English line in its place in the game.
10. A reviewer with no memory of the build reads the repository and the site as a stranger would (every tracked file, the commit messages, the pull request, the Actions logs) and looks for anything about a real person. Nothing may be found.

The results go into `docs/HANDOVER.md`: what was built, what was cut and why, what is known to be imperfect, the numbers from these checks, a picture tour of every scene, and the list in §7.4.

---

## 8. Risks

| Risk | What I do about it |
|---|---|
| Drawing instead of maths | Maths is what makes drawings do things; one quick prompt per page at most; "bring to life" costs three sums (§3.5); the parent page shows the split |
| Guess, read the gap, fix | Only first tries move mastery up; a repair never does; quick guesses are shaken off, not acted out; dull failure |
| Division stays hard | The prerequisite ladder; five support levels; knowing which link breaks |
| It feels like homework | Maths is the verb, not a quiz between the fun; ownership; jokes; it stops early |
| The iPad voice is flat or fails | Captions always; pitch per character; the voice can be chosen on the parent page; playable muted |
| Lost drawings | §6.4 |
| Pencil lag in a web app | Proven stroke library, drawing only what changed, the platform's extra pen samples where available; checked first after the run (§7.4) |
| Slips in my Dutch | One file per language; school vocabulary from Appendix A; a fluent reader's skim before the first play session |
| A textbook writes division differently from the layout built first | The written layout is one replaceable piece; the second iPad check compares it with the textbook's own worked example |
| The art looks cheap | The style frame is the bar; one procedural kit for everything; the player's drawings carry the detail |
| Sound I cannot hear | Simple synthesized effects; music off until approved (the owner had it start on from 25 December 2026) |
| The build is too big for the run | Vertical slices; hour budgets and a cut order (§7.3); the must-have game is accepted before any extra is started |
| A long autonomous build drifts | This plan, `docs/STATUS.md`, the decisions log, acceptance against §7.5, and a reviewer with fresh eyes after Milestone 3 and before the handover |
| The run stops early (usage limit, a crash, the Mac asleep) | Everything is pushed at least hourly; `docs/STATUS.md` says exactly where it stood; a watchdog re-prompts an idle session; after a crash, a quit or sleep nothing restarts by itself, and opening the session and typing "continue" picks the work up from `docs/STATUS.md` |
| The real iPad disagrees with the simulator (pen feel, voices, speed) | Each of those parts sits in a small module of its own; a planned fix-up pass follows the first iPad check (§7.4) |
| Something personal ends up in the public repository | The privacy rule in §7.1; `private/` ignored by git from the first commit; I read every diff before it is committed; a stranger's read-through in acceptance (§7.5, item 10) |

---

## 9. Decisions

### 9.1 The six open questions of the first draft

1. **Numpad or handwriting?** Numpad. The Pencil gets the scratch paper instead.
2. **Language of maths prompts?** One language for everything, chosen at first launch, changeable later.
3. **Remainders?** Yes, in two stages. Small ones (26 : 4 = 6 rest 2) are group 5 material in the national goals and the main textbooks, so a child in group 6 has very likely met them. Remainders on 3-digit numbers come in the second half of group 6. The game has them as chapter 6, after the ending, with a switch to open it sooner (§4.2). Timing differs a little per textbook; the parent switch covers that.
4. **How do drawings animate?** Self-drawing, line boil, googly eyes, a movement style the player picks, squash and stretch. Jointed puppet hero as a stretch goal.
5. **Voices?** The iPad's, with captions and per-character pitch.
6. **Day 5?** A story with a visible end, a world that fills with the player's drawings, new verbs arriving on schedule, and a daily page after the ending (§3.8).

### 9.2 Defaults I chose

These are built as written unless the owner says otherwise.

1. Two maths verbs. Plus and minus only as steps inside division.
2. Five chapters of four pages and a boss, in a flat paper Netherlands: polder, canals, cheese mountains, tulip fields, ink castle.
3. Nothing in the drawing kit is ever a reward. Rewards are colour in the world, story, creature tricks, jokes, and defeated blots as pets.
4. No stars or scores per page. A page is painted or not; replaying is allowed, never required.
5. Any fair chunk is accepted in a division. The tidy school cut gets a flourish only.
6. Canvas 2D and Preact, no game engine.
7. Sound effects on, music off until someone has listened to it. (Since 25 December 2026 a new game starts with the music on: [DECISIONS.md](DECISIONS.md), 239.)
8. After three pages Stip suggests stopping. Suggestion only.
9. The site carries `noindex` (a request to search engines, not a lock: the public repository links to the address) and holds no personal data. The player's name is handwritten on the cover and stored as a drawing, never as text.
10. The puppet workshop is a stretch goal and the first big thing to drop.
11. Division is written `:` in both languages, because that is what Dutch workbooks show.
12. Remainders are chapter 6, after the ending, and can be opened sooner from the parent page.
13. Built and tested for the iPad (A16) on current iPadOS (27). Other iPads from iPadOS 18.4 up, and Android tablets in Chrome, are best effort.
14. Hosted on GitHub Pages from this public repository, at one address for good (§6.4).
15. No licence file for now: anyone can read the code, nobody is licensed to reuse it. An open-source licence is an open choice (§9.3).
16. The name under the Home Screen icon is Calcu-Sketch in both languages. Krabbelland is the land inside it. Icon, name and launch screen are fixed in M0 and not changed after the first real install (§6.3).

### 9.3 Open choices

None of these blocks the build. Each has a default.

1. **The textbook layout to match.** Default: the Malmberg *splitsen* form (De wereld in getallen, Pluspunt). Other textbooks write division differently (§4.2); the written layout is one replaceable piece. Reference material for another layout is passed on privately, never through the repository.
2. **Which Apple Pencil to tune for first:** the USB-C one (no pressure), the 1st generation (pressure), or none. The game works with all three, and the device report shows which is in use.
3. **A fluent Dutch reader** for a one-time skim of the Dutch text before the first play session.
4. **An open-source licence**, if wanted (§9.2, item 15).
5. **Music:** off until someone has listened to it (§5.3). Decided on 25 December 2026: a new game starts with it on.

**Settled since the first version of this plan**

- **Hosting.** The repository is public, so the game is hosted on GitHub Pages at `https://spawvn.github.io/calcu-sketch/`. The page asks search engines not to list it, but the public repository links to it: treat the address as public. It holds no personal data.
- **Device.** The iPad (A16) on current iPadOS. Other tablets are a bonus (§6.3).
- **How the build runs.** Unattended, in one run (§7): one build branch, one draft pull request, and the builder never merges.

---

## 10. Later, not in version 1

Plus and minus as their own places · a fill bucket · handwritten digit recognition · voices recorded by family · zoom in the drawing studio · more than one player profile · further sketchbooks (fractions, area, bigger multiplication).

---

## Appendix A. Dutch curriculum notes

Condensed from a research pass on 2026-12-22. I spot-checked the quotes marked ✓ against the fetched source texts; the rest are as that pass reported them.

**Remainders** (confidence: high)

- National interim goals (SLO): a child at the end of group 5 "kan uitleggen wat 'rest' inhoudt" ✓. By the end of group 6: 2- or 3-digit numbers divided by a 1-digit number "(ook met rest)" ✓.
- Pluspunt 4 and De wereld in getallen 5 share one curriculum line. Group 5: "Je leert een deelsom met rest uitrekenen met een keersom" (48 : 5). Group 6, block 6: "826 : 9 (met rest)" ✓, base strategy *splitsen*.
- Getal & Ruimte Junior: "delen met rest" in group 5 ✓; "cijferend delen met en zonder rest" in group 6, block 7 ✓.
- Blocks 6 and 7 fall after the middle of the school year. That calendar mapping is an inference from block counts, not a quoted source.
- Written out in full: "39 : 9 = 4 rest 3".
- Not verified: what the Cito mid-year and end-of-year tests for group 6 contain.

**156 : 4 in group 6** (high on the sequence, medium on the exact layouts)

- Malmberg (De wereld in getallen, Pluspunt): *splitsen* from the end of group 5 through group 6. The child draws a *splitsdakje* ✓ under the number, writes the split, then the *hulpsommen*:

  ```
  72 : 3 =
  60 | 12          (under the splitsdakje)
  60 : 3 = 20 and 12 : 3 = 4
  20 + 4 = 24
  ```

  The taught rule: "Je kijkt eerst of het 10× eraf kan. Dan of het ook 20× of 30× eraf kan." ✓ Then what is left gets divided. The child writes the split, and other splits are explored as well. Column-style division starts in group 7; long division is optional in group 8.
- Rekenrijk: the same splitting, then chunking ("happen") in group 7.
- Getal & Ruimte Junior: "cijferend delen zoals 84 : 6 en 172 : 4" already in group 6, block 3 ✓. Alles telt Q: column-style with big chunks. Reken Zeker: long division from the second half of group 5.
- Both Malmberg and Getal & Ruimte Junior reach 3-digit ÷ 1-digit around block 3 of group 6, so the topic alone does not tell the textbooks apart. Splitting 156 into 120 and 36 is the Malmberg form.

**Tables** (high; speed norms medium)

- SLO: tables of 1, 2, 3, 4, 5 and 10 memorised by the end of group 4; all products to 10 × 10 by the end of group 5; division tables fluent by the end of group 5 and memorised by the end of group 6.
- Pluspunt 4.1, group 5: "Tafelsommen maken binnen 3 seconden" ✓. An older tempo test expects 3 to 5 seconds per sum and says these are not strict norms. No national speed norm was found.
- First half of group 6 (Malmberg): 4 × 67 by splitting; 3 × 700 and 4500 : 9 "met de kleine som". Second half: 30 × 40, 6 × 284 in columns.

**Notation and words** (high)

- SLO: "kent en begrijpt het deelteken ':' (delen door, gedeeld door)" ✓. The multiplication sign is read "keer".
- Workbook vocabulary: keersom, deelsom, tafelsom, deeltafels, hulpsom, kleine som, splitsen, splitsing, splitsdakje, rest, honderdtallen, tientallen, eenheden.

**Sequence and fading** (high)

- SLO and the textbooks agree on the order: contexts, the `:` notation, rest, division tables through the matching multiplication, tens "by analogy" (120 : 4), splitting, chunking, long division. The ladder in §4.1 follows it.
- The national protocol for children who struggle with maths (ERWD) describes four levels of acting, from informal through concrete and abstract representation to formal, and allows stepping back a level. The game's See, Half-see and Bare levels follow that idea.
- De wereld in getallen 5.1 teacher guide, on numbers of this size: "… niet meer met materiaal werken of tekenen. Mocht dit toch nodig zijn, ga dan naar het vorige doel" ✓ (no more material or drawings; if needed, go back to the previous goal).

**Main sources**

- SLO, Tussendoelen rekenen-wiskunde PO (2017): <https://www.slo.nl/publish/pages/3176/tussendoelen-rekenen-wiskunde-po-2017_1.pdf>
- SLO, Digilijn rekenen (2020): <https://www.slo.nl/publish/pages/15674/digilijnrekenen07-2020_1_1.pdf>
- Malmberg, Pluspunt 4 groep 6 kinddoelen: <https://www.onderwijsvanmorgen.nl/wp-content/uploads/2020/08/608798_PP4_6_kinddoelen_F.pdf>
- Malmberg, De wereld in getallen 5.1 visuele leerlijn groep 6: <https://www.onderwijsvanmorgen.nl/wp-content/uploads/2026/06/De-wereld-in-getallen-5.1-Visuele-leerlijn_Groep-6.pdf>
- Malmberg, Pluspunt 4.1 groep 6 instapblok handleiding: <https://www.onderwijsvanmorgen.nl/wp-content/uploads/2026/08/PP4.1-groep-6-instapblok.pdf>
- Malmberg, Pluspunt 4.1 groep 5 blok 1 handleiding: <https://www.onderwijsvanmorgen.nl/wp-content/uploads/2026/08/PP4.1-groep-5-blok-1.pdf>
- Malmberg, De wereld in getallen 5.1 groep 5 blok 9 handleiding: <https://www.onderwijsvanmorgen.nl/wp-content/uploads/2026/08/WIG-5.1-groep-5-blok-9.pdf>
- Noordhoff, Getal & Ruimte Junior, opbouw van de leerlijnen: <https://blickoponderwijs-live-cb26fad239d64869b-88ad7ed.aldryn-media.io/filer_public/70/5a/705ab9b6-0872-4056-a0c3-4017b9af4dbe/opbouw_leerlijnen_getal__ruimte_junior.pdf>
- ThiemeMeulenhoff, Alles telt Q groep 6 handleiding: <https://assets.ctfassets.net/aq6z9gr65erz/7od6GM9YbH98FKK4TAEIJt/6fb9adb320fceb2e02ebb6f3a3ea2e9c/Groep_6_handleiding_ATQ.pdf>
- Protocol ERWD (2011): <https://www.fisme.science.uu.nl/publicaties/literatuur/2011_protocol_erwd_po.pdf>

## Appendix B. iPad web-app notes

Condensed from a research pass on 2026-12-22 (current release: iPadOS and Safari 27.3). Confidence: **H** primary source, **M** secondary or developer reports, **L** thin. Items marked *unverified* could not be confirmed and are covered by the device report at the first iPad check (§7.4).

**Pencil and pointer events**

- `pointerType "pen"`, pressure, tilt: since Safari 13. `getCoalescedEvents()` and `getPredictedEvents()`: since 18.2 (H). In 18.2 coalesced events lacked `pointerId` and `target`; read those from the parent event (M).
- `pointerrawupdate`: not supported. Barrel roll (`twist`): always 0 (H). Hover: thin evidence (L).
- Sample rate: *unverified*, reports conflict.
- Pen and touch are delivered exclusively: finger events stop while the Pencil is down (M).
- Scribble only targets text fields; our numpad is not one. No web API for Pencil double-tap or squeeze.
- CSS: `touch-action: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`; `setPointerCapture`; `preventDefault` on `contextmenu` and `gesturestart`.

**Storage**

- Quota since 17.0: roughly 60% of disk per origin (H). The 7-day cap on script-writable storage does not apply to a home-screen web app's own domain (H).
- `navigator.storage.persist()` since 15.2, granted heuristically; being installed counts. `estimate()` since 17.0 (H).
- Storage is separate from Safari and per icon (M). Behaviour on icon removal: reports conflict; treat as loss.
- Fixed in 27.3: a `put()` that violated a unique index deleted the existing record. We avoid unique indexes and reopen the database on error.

**Speech**

- On-device, works offline; reported working in home-screen apps on 27.2 (M). Starting speech needs a user gesture.
- Exposed voices: the preloaded compact ones. Siri voices never; downloaded Enhanced and Premium voices are not listed (open WebKit bug 290497).
- Unresolved reports since iOS 18 of compact voices missing on some devices (bug 250665).
- `rate`, `pitch`, `volume` supported. `cancel()` swallowing the next `speak()` was fixed in 27.0. Speech ducks other audio for about a second afterwards (bug 278598, open).
- Pause and resume, long-utterance cut-off, background behaviour: *unverified*. We keep lines short and cancel when hidden.

**Web Audio**

- `resume()` inside a gesture. Backgrounding gives a WebKit-specific `"interrupted"` state (H).
- Open bugs: context "running" but silent after returning (291892); `resume()` never resolving (281566). Workaround: suspend then resume, or rebuild the context.
- `decodeAudioData` rejected valid AAC until 27.2; ship WAV or synthesize.

**Files in and out**

- `navigator.share({ files })` works, including in standalone (M): call it synchronously in the tap, with a ready-made `File`.
- `<a download>` in standalone is broken (bugs 275288, 290847). `<input type="file">` works; extension-based `accept` is unreliable.
- File System Access pickers: unsupported. `CompressionStream` (gzip): since 16.4.

**Display and install**

- `display: standalone` works; `fullscreen` falls back to it. Manifest `orientation` and `screen.orientation.lock()`: unsupported (H).
- `display-mode` can report `fullscreen` in installed apps; also check `navigator.standalone`.
- Open regressions since 26.1: a status-bar band or blur over the top of content (bug 301994); viewport-height shortfalls after launch or rotation (reported on iPhone; iPad *unverified*). Size from `innerWidth`/`innerHeight` with a `ResizeObserver`.
- Screen Wake Lock works in standalone since 18.4. Since iPadOS 26, Add to Home Screen opens as a web app by default.
- Web-app windows are resizable under Windowed Apps and Stage Manager; window controls overlay the top-left and are not reported by safe-area variables (M).

**Service worker**

- Call `registration.update()` on `visibilitychange`. Manifest, icon and startup images are read at install only. Since 26.6 a registration whose script is missing is unregistered, so `sw.js` must never 404.

**Canvas**

- Maximum area 8192 × 8192 device pixels (H). Total memory cap: *unverified*; reuse canvases and zero their size to free them.
- `OffscreenCanvas` 2D since 16.4, `createImageBitmap` since 15, blend modes including multiply. `ctx.filter` is still off by default in 27.3. No vibration API.

**EU**

- Home-screen web apps were removed in the 17.4 beta and restored on 1 March 2024. Unchanged since; WebKit only (M).

**Target device and hosting**

- iPad (A16): 11-inch display, 2360 × 1640 pixels at 264 ppi, A16 chip (H, Apple's specification page). Works with Apple Pencil (USB-C) and Apple Pencil (1st generation, paired and charged through an adapter) (H; one regional specification page lists only the USB-C Pencil, so the device report settles it).
- Apple Pencil (USB-C): tilt, no pressure. Apple Pencil (1st generation): pressure and tilt (H, Apple's Pencil comparison).
- What Safari reports as `pressure` for a Pencil without pressure: *unverified*. The stroke code treats any pressure that never changes as "no pressure".
- GitHub Pages serves a repository's site under `/<repository>/` on `<account>.github.io`, with fixed caching headers and no way to set custom ones (M).

**Main sources**

- Safari release notes: <https://developer.apple.com/documentation/safari-release-notes/>
- iOS PWA compatibility notes: <https://firt.dev/notes/pwa-ios/>
- WebKit storage policy: <https://webkit.org/blog/14403/updates-to-storage-policy/> and <https://webkit.org/tracking-prevention/>
- MDN browser-compat-data: <https://github.com/mdn/browser-compat-data>
- WebKit Bugzilla, by number: <https://bugs.webkit.org/>
- Web Speech voice inventory: <https://readium.org/speech/docs/WebSpeech.html>
- Pen and touch handling in practice: <https://tldraw.dev/blog/a-touchy-subject>
- iPad (A16) technical specifications: <https://support.apple.com/en-us/122240>
- Apple Pencil comparison: <https://www.apple.com/apple-pencil/>
- GitHub Pages documentation: <https://docs.github.com/en/pages>
