# Groups 6, 7 and 8

The first version of Calcu-Sketch covered one thing well: the times tables and division of group 6. This
document is the plan for the rest of the maths of groups 6, 7 and 8 of Dutch primary school: one sketchbook
per group, each following the school year's program. It is written so that groups 3 to 5 can be added later
as data, without another change to the engine.

## 1. What the program is

The program was taken from public sources and cross-checked between them:

- the national in-between goals per group (SLO, "Tussendoelen rekenen-wiskunde voor het primair onderwijs",
  2017) and the reference levels 1F and 1S that the end of group 8 is measured by;
- the goal overviews and year plans of the textbooks most used in the Netherlands. The game follows the order
  and the notation of **De wereld in getallen 5** (Malmberg); Pluspunt 4 has nearly the same goals in another
  order. Getal & Ruimte Junior and the Zwijsen method were read for the differences.

What matters most for the game:

1. **One year is nine blocks of about five goals.** A goal comes back in later blocks and in the next year at
   a higher level. So a line of the program ("a fraction of an amount") is one *skill* with levels, and the
   three groups use the same skill at different levels.
2. **A few pictures carry the whole program**: the strip (strook), the ratio table (verhoudingstabel), the
   number line, the place-value chart, the sum written under each other, squared paper, charts, the clock,
   and the staircase of the metric system. The textbooks use the same pictures from group 6 to group 8.
3. **Notation.** A decimal comma. Thousands are set apart with a dot from five digits on (12.500, but 2500).
   `×` and `:`. A fraction has a horizontal bar; a mixed number has its whole in front at full height.
   "Schrijf de breuk zo klein mogelijk" for simplifying.
4. **Written sums.** Group 6 learns `kolomsgewijs` (from the left, whole amounts) and then `cijferend` (from
   the right, digits and carries) for +, − and ×. Division by a one-digit number is by splitting; from group
   7 it is `kolomsgewijs delen` with a helper table (1×, 2×, 5×, 10×). The long division is optional and late
   in group 8.
5. **Percentages** start in group 7 on a strip (amounts above, percentages below), first through fractions
   (25% is a quarter), later through 1%. Group 8 works backwards: the whole from a percentage, the old price.
6. **Not everything fits a typed number.** Comparing, drawing and reasoning goals are asked in another form
   ("type the largest", "how many twelfths is that?") or left to school.

## 2. Skills

A skill (`src/core/skills/`) is one line of the program. It has levels, and from a level and a seed it makes
an *exercise*: a short story, a picture, and one or more steps that are each completed by a typed number.
Every step can carry Stip's hint (a line and small sums that lead to the answer) and named slips (a wrong
number the game recognises, with what Stip says about it).

- A skill's **ladder** is its levels, each with its picture first (`see`) and then without (`bare`). Two clean
  exercises in a row go one rung up; two shaky ones of the last three go one down.
- A **page** names its own skills with a range of levels and the older skills that come back in between. It
  starts at its first rung for a player who is not there yet, and follows the player down when that is too
  hard. The existing page session runs the exercises, so stars, hints and "never stuck" work as before.
- An exercise is saved as an item `k:<skill>:<level><s|b>:<seed>` and made again from it.

### The skills, by line of the program

Levels are listed in the order they are learned; "6 7 8" says which groups use which levels.

**Fractions (breuken)**

| Skill | What | Levels |
|---|---|---|
| `frac.name` | which part is coloured: bottom number, then top | 1 halves to quarters (6) · 2 to eighths (6) · 3 to twelfths (6) |
| `frac.fill` | filling up to one whole: 2/7 + ?/7 = 1 | 1 to sixths (6) · 2 to tenths (6) · 3 with litres and metres (6) |
| `frac.line` | a fraction on the number line, also between whole numbers | 1 from 0 to 1 (6) · 2 mixed numbers (6) · 3 finer lines (7) |
| `frac.compare` | which is more: the same pieces, the same number of pieces, then through an amount | 1 (6) · 2 (6) · 3 through an amount such as 24 (7) |
| `frac.of` | a part of an amount: 3/4 of 60 | 1 one piece (6) · 2 several pieces (6) · 3 large amounts (7) · 4 money and measures (7 8) |
| `frac.whole` | the whole from a part: 3/4 is 60 | 1 one piece (6) · 2 several (6 7) · 3 large (7 8) |
| `frac.mixed` | taking the wholes out: 17/3 = 5 2/3, and back | 1 small (7) · 2 larger (7) · 3 back to a fraction (7 8) |
| `frac.equal` | equal fractions and the smallest form: 9/12 = 3/4 | 1 with two strips (7) · 2 a missing number (7) · 3 smallest form (7) · 4 hundredths and thousandths (8) |
| `frac.addsub` | adding and taking away | 1 same bottom number (7) · 2 past one whole (7) · 3 one bottom number fits the other (7 8) · 4 a new bottom number (8) · 5 mixed numbers (8) |
| `frac.times` | times a fraction | 1 whole × one piece (7) · 2 whole × fraction (7) · 3 whole × mixed (7 8) · 4 fraction × fraction (8) · 5 fraction × mixed (8) |
| `frac.div` | how many fit: 3 : 1/6 | 1 whole : one piece (8) · 2 mixed : fraction (8) · 3 fraction : fraction (8) |

**Decimals (kommagetallen)**

| Skill | What | Levels |
|---|---|---|
| `dec.read` | what the digits behind the comma are worth | 1 money (6) · 2 tenths and hundredths (6) · 3 thousandths (6 7) |
| `dec.line` | decimals on the number line, counting on | 1 tenths (6) · 2 hundredths (6) · 3 halfway and thousandths (7) |
| `dec.compare` | the largest, the nearest: 4,9 against 4,12 | 1 the same length (6) · 2 different lengths (6) · 3 three places (7) |
| `dec.addsub` | adding and taking away | 1 tenths in the head (6 7) · 2 prices (6 7) · 3 written, two places (7) · 4 different lengths (7 8) |
| `dec.shift` | times and divided by 10, 100, 1000 | 1 × 10 and × 100 (7) · 2 : 10 and : 100 (7) · 3 thousand, and three places (7 8) |
| `dec.times` | times a decimal | 1 whole × price (6 7) · 2 whole × decimal (7) · 3 decimal × decimal: estimate, then place the comma (7 8) |
| `dec.div` | dividing a decimal | 1 decimal : whole (7) · 2 prices (7 8) · 3 how many halves and quarters fit (8) · 4 decimal : decimal with the comma moved (8) |
| `dec.round` | rounding | 1 to a whole (7) · 2 to one place (7 8) · 3 to two places (8) |
| `dec.frac` | fraction to decimal and back | 1 tenths and hundredths (7) · 2 halves, quarters, fifths (7) · 3 back, and mixed numbers (7 8) · 4 eighths, twentieths (8) |

**Percentages (procenten)**

| Skill | What | Levels |
|---|---|---|
| `pct.read` | reading a percentage strip, filling up to 100% | 1 (7) · 2 (7) |
| `pct.of` | a percentage of an amount | 1 50, 25, 10% (7) · 2 20, 75, 30% … (7) · 3 through 1% (7 8) · 4 2,5%, 12,5%, 49% (8) |
| `pct.part` | a part as a percentage: 6 of 30 | 1 halves, quarters, tenths (7) · 2 fifths, "1 in 5" (7 8) · 3 14 of 35, 3/8 (8) |
| `pct.price` | the new price after a discount | 1 10, 20, 25, 50% (7) · 2 5, 15, 30% (7 8) · 3 cents (8) |
| `pct.rate` | which percentage: from € 20 to € 15 | 1 discount (7) · 2 harder prices (8) · 3 a rise (8) |
| `pct.over` | above 100%, growth | 1 a rise of 10, 20, 50% (7) · 2 150%, 200% (7 8) · 3 "300% more" (8) |
| `pct.total` | the whole from a percentage, the old price | 1 20% is € 30 (8) · 2 through 5% or 1% (8) · 3 the old price (8) |
| `pct.offer` | offers: 4 for the price of 3 | 1 which discount (8) · 2 what you pay (8) |

**Ratios (verhoudingen)**

| Skill | What | Levels |
|---|---|---|
| `ratio.table` | the ratio table | 1 small, through 1 (6) · 2 doubling, halving, prices (6 7) · 3 an in-between column (7 8) · 4 with decimals (8) |
| `ratio.per` | "1 in 4", "2 in 5", 1 litre for 15 km | 1 one in so many (7) · 2 several in so many (7 8) · 3 fuel (7 8) |
| `ratio.scale` | scale | 1 the scale line (6) · 2 1 : 100, map to real (7) · 3 real to map (7) · 4 working out the scale (7 8) · 5 small scales, km (8) |
| `ratio.price` | price per piece, per kilo, per litre | 1 doubling and halving (6) · 2 per piece (7 8) · 3 per 100 g (8) · 4 the best buy (8) |
| `ratio.speed` | speed | 1 so many hours (6 7) · 2 km an hour from distance and time (7) · 3 minutes (7 8) |
| `ratio.money` | foreign money, with made-up rates | 1 (7) · 2 back (7 8) |

**Numbers (getallen)**

| Skill | What | Levels |
|---|---|---|
| `num.place` | what a digit is worth, splitting | 1 to 10.000 (6) · 2 to 100.000 (6) · 3 millions (7) · 4 "5,2 miljoen", miljard (7 8) |
| `num.line` | the number row: counting on, halfway | 1 to 10.000 (6) · 2 to 100.000 (6) · 3 millions (7) |
| `num.round` | rounding | 1 tens and hundreds (6) · 2 thousands (6 7) · 3 ten and hundred thousands (7) · 4 millions, by rule (8) |
| `num.zeros` | sums with zeros: 1200 + 1300, 30 × 40, 4500 : 9 | 1 + and − (6) · 2 × and : one side (6) · 3 both sides (6 7) · 4 large (7 8) |
| `num.estimate` | estimating with round numbers | 1 + and − (6) · 2 × and prices (6 7) · 3 large (7 8) |
| `num.order` | order of operations | 1 × before + (8) · 2 brackets (8) · 3 with : (8) |
| `num.divis` | divisibility: the rest, the nearest number that can be shared | 1 by 2, 5, 10 (8) · 2 by 3, 4, 9 (8) |

**Written sums (cijferen)**

| Skill | What | Levels |
|---|---|---|
| `add.mental` | adding and taking away to 1000 in the head | 1 tens (6) · 2 filling up (6) · 3 a clever way round (6 7) |
| `add.written` | adding under each other | 1 kolomsgewijs (6) · 2 cijferend, no carry (6) · 3 with carries (6) · 4 four and five digits (7) |
| `sub.written` | taking away under each other | 1 kolomsgewijs with a shortage (6) · 2 cijferend, one borrow (6) · 3 more borrows, four digits (6 7) · 4 large (7) |
| `mul.written` | times under each other | 1 kolomsgewijs (6) · 2 cijferend, no carry (6) · 3 with carries (6 7) · 4 two digits × two digits (7) · 5 two × three digits (7 8) |
| `div.column` | kolomsgewijs delen by a two-digit number | 1 two bites (7) · 2 three bites (7 8) · 3 with a rest (8) |

Division by a one-digit number, with and without a rest, is the first story (the tables and Cut & Share).

**Measuring (meten), shapes and data**

| Skill | What | Levels |
|---|---|---|
| `meas.length` | lengths on the staircase | 1 m, cm, km (6) · 2 dm, mm, hm (6) · 3 with a comma (6 7) · 4 mixed (7 8) |
| `meas.weight` | weights | 1 kg and g (6) · 2 with a comma (6 7) · 3 the ton, mg (7 8) |
| `meas.volume` | litres | 1 l, dl, cl, ml (6) · 2 with a comma (6 7) · 3 dm³ and cm³ (7 8) |
| `meas.time` | time | 1 the clock to the minute (6) · 2 how long (6) · 3 seconds, minutes, hours (6 7) · 4 over midnight, timetables (7) · 5 time zones (8) |
| `meas.area` | perimeter and area | 1 perimeter (6) · 2 length × width (6) · 3 m², dm², cm² (7) · 4 triangle (7) · 5 put-together figures, hectare (8) |
| `meas.box` | volume of a box | 1 counting layers (7) · 2 length × width × height (7 8) · 3 litres (8) |
| `data.read` | reading tables and graphs | 1 a value (6) · 2 difference and total (6) · 3 a picture graph, one picture is several (6 7) · 4 line graph (7 8) · 5 circle graph with percentages (8) |
| `data.mean` | the average | 1 three numbers (7) · 2 more numbers (7 8) · 3 the missing number (8) |

## 3. Pictures

A picture shows the structure of a sum and never its answer. Where a typed number belongs in the picture it
has a *slot*: the step names the slot, and the number lands there when it is right.

| Picture | Used for |
|---|---|
| strip | fractions (as food to cut), a part of an amount, percentages |
| table | ratios, prices, scale, speed, percentages through 1% |
| line | fractions, decimals, large numbers, dividing by a fraction; without numbers (the empty number line) for a clever way round in the head |
| place | place value, × and : by 10, 100, 1000 |
| written | sums under each other |
| grid | perimeter and area |
| blocks | volume |
| chart | tables, bar, line, picture and circle graphs |
| clock | time |
| stairs | the metric system |
| tree | a sum worked out line by line: order of operations, estimating with round numbers |
| digits | a number in digit cards, the cards that decide coloured: divisibility |

The models are data (`src/core/skills/types.ts`); what draws them is in `src/mechanics/models/`.

## 4. Journeys

One sketchbook per group. A journey is a set of **places**, one for a line of the program; a place is a row of
pages and ends with a page that mixes everything it taught. Places are open side by side from the start, so
the player can go where school is at the moment. Inside a place the pages open one after another.

- The group is chosen at first start and can be changed at any time; every group keeps its own progress.
- Group 6 keeps its story (the tables, splitting, division: the Evil Eraser). The rest of the group 6 year is
  in new places beside it.
- Groups 7 and 8 have the same kinds of places with their own pages. The first story stays reachable for them
  as practice of the tables.
- The data is in `src/content/journeys.ts`. A new group is a new list of places there.

### Order of work

1. Groundwork: skills in the page session, the group choice, the journey screens, the strip.
2. Fractions, for all three groups.
3. Decimals, percentages, ratios.
4. Numbers and written sums.
5. Measuring, shapes and data.

Each piece goes live when it is finished and checked; what is not finished stays behind `?debug`
(`src/content/release.ts`).

## 5. Storage

Nothing that exists is rewritten, and the save format keeps its number. What the journeys need is stored
beside the old save under keys of its own: `journeys` (the group, and for every page that was finished how
often, how well and when) and `trip` (a journey page left half done). The learner gets one new field,
`skills`, which is empty in every older save. A game that has never opened a journey has none of this, and a
backup without it is read as before. An older copy of the game that meets a newer backup leaves these keys
alone. See [DECISIONS.md](DECISIONS.md), entry 211.

## 6. What is left out

- Goals that need drawing, building or reasoning in words (views, nets, symmetry, "explain why").
- The calculator lessons. Where the books allow a calculator (18,88 : 5,9), the game gives the sum without
  commas and asks for the comma to be placed.
- Negative numbers, Roman numerals, primes, squares and roots: optional in the books, and they need keys the
  numpad does not have.
- The long division. The books teach kolomsgewijs delen to everyone and offer the long division late in
  group 8 as an option.
