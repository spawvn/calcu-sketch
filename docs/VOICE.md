# Stip's recorded voice

Stip talks with a recorded voice. This page says what the voice is, how the game uses it, and how the sound files are made. The decisions behind it are entries 222 to 227, 230 to 232 and 245 of [DECISIONS.md](DECISIONS.md).

## What the voice is

The voice was made by a computer. No person spoke it, and it copies no person's voice.

- **The model** is [VoxCPM2](https://github.com/OpenBMB/VoxCPM) by OpenBMB, under the Apache-2.0 licence. It runs on a Mac; nothing is sent to an outside service.
- **The voice itself** was made from a written description: "a friendly young man with a light, warm, upbeat voice, kind and enthusiastic, speaking clearly to children". The model spoke one line with that description. That clip is `scripts/voice/stip.wav`.
- **Every other line** is made by handing the model that clip together with the text, so the voice stays the same. The same clip serves Dutch and English.

The model's makers ask that speech made with it is marked as made by a computer. The page for grown-ups says so beside the voice setting.

## What the voice says

The voice has a sound file for a piece of text. It has none for a number that changes from sum to sum. So:

- **A line that is always the same** is one sound file, whole. Where such a line has a number in it ("936 on his belly"), the number is written out for the model in `scripts/voice/said-as.ts`.
- **A line with numbers that change** is cut into its sentences. The sentences without a number are said, and those that follow one another are said in one breath. "Bijna! 156 : 4 = 39. Hoeveel blijft er over?" is said as "Bijna!" and "Hoeveel blijft er over?", and the sum stays on the page for the player to read.
- **A story of a sum** is told whole or not at all. A story with a number in it is on the page, and the voice only asks the question.
- **A question that is all numbers** ("6 rijen van 14.") is asked in a few words of the voice's own: `voice.ask.1` to `voice.ask.5` in the language files.
- **Anything else that is all numbers** is a caption without a voice.
- **What a boss says himself** (`src/i18n/said-by.ts`) is said in his own voice and never in Stip's. The clip each voice is kept by is `scripts/voice/bosses/<who>.wav`, and the name of a sound file is a hash of the boss and his text (`bossClipId`).

The rule for cutting a line is `src/i18n/clips.ts`. The game and the scripts below both use it, so they agree on what a piece is. A sound file is named after a hash of its text (`clipId`), and a line whose text changes simply has no file until one is made.

The device's own voice is still there. It reads everything, numbers too, and a grown-up can pick it on the page for grown-ups. It is also what talks in a language the recorded voice has no lines in.

## Where the files are

`public/voice/<lang>/` holds a few `.aac` files of at most about 1.5 MB, and `index.json`, which says which run of bytes in which file is which piece and how long it takes to say.

- `index.json` is on the offline list and comes with the game.
- The sound files are not on the offline list: together they are many times the size of the game. The game fetches them itself after its start, one after another, and keeps them in a cache of its own (`src/platform/voice.ts`). A line whose file is not there yet is fetched when it is first needed; a line that cannot be fetched is a caption without a voice.
- A file's name carries a hash of its content. A file that did not change is not fetched again, and files that are no longer on the list are dropped.

The page for grown-ups says how much of the voice is on the device.

## Making the sound files

This needs a Mac with an Apple chip and about 6 GB of free memory. The tools live in a folder that git ignores, here called `private/voice-lab`:

- a Python environment with `mlx-audio`, `soundfile` and `numpy`
- the model `mlx-community/VoxCPM2-8bit` (about 3.2 GB) and the speech recogniser `mlx-community/whisper-large-v3-turbo-asr-fp16` (about 1.6 GB), which the scripts download into `hf/` in the folder they are run from

The full-precision build of the model needs more than 12 GB on a Mac. The 8-bit build stays near 6 GB. `capped.sh` stops a script whose memory goes over a cap.

The steps, for Dutch (`en` for English):

```bash
# 1. list every piece the voice can say
npx vite-node scripts/voice/lines.ts nl private/voice-lab/lines-nl.json 60

# 2. make a sound file for every piece that has none yet (hours; it can be stopped and started again)
cd private/voice-lab
../../scripts/voice/capped.sh 8000 .venv-mlx/bin/python ../../scripts/voice/render.py lines-nl.json clips

# 3. listen to every new file with a speech recogniser
../../scripts/voice/capped.sh 8000 .venv-mlx/bin/python ../../scripts/voice/check.py lines-nl.json clips

# 4. make the ones that came out wrong again, and listen again; repeat until nothing is left to make
../../scripts/voice/capped.sh 8000 .venv-mlx/bin/python ../../scripts/voice/render.py lines-nl.json clips --redo clips/nl/redo.json
../../scripts/voice/capped.sh 8000 .venv-mlx/bin/python ../../scripts/voice/check.py lines-nl.json clips

# 5. pack the files that are right into public/voice
.venv-mlx/bin/python ../../scripts/voice/pack.py lines-nl.json clips ../../public/voice
```

What each script does:

- **`lines.ts`** lists the pieces. The lines of the story, the play screen, the drawing pages, the menus, the tower, the homework and the map come from the language files (`story-lines.ts`; a unit test fails when one of them has no sound file). The lines of the journeys are found by making exercises of every skill, level and kind of support with many seeds, and collecting every question, hint and wrong-answer line. Text is written the way the model has to be given it: signs as words (`src/i18n/spoken.ts`) and units in full (`scripts/voice/for-model.ts`).
- **`render.py`** makes one sound file per piece. A piece that has its file is left alone.
- **`check.py`** has Whisper write out what it hears in each file and lays that beside the text. The rule is strict: a short clip has to be heard letter for letter, a line of a sentence or two may differ in one letter, a long one in two or three, and the pace has to be that of speech. A number that was heard and not asked for is always wrong ("937" for "936"). One sound in two spellings counts as the same: the recogniser writes "comma" for "komma", and the American "meters" where the English game has "metres". A file that is not right is made again with another seed, up to five times in all, and the try that matches best is kept. What is still not right is listed at the end for a person to read: give the line other words, or mark it with `--accept` when it is the recogniser that is wrong. A piece that is neither right nor accepted gets no sound file.
- **`pack.py`** trims each clip to its speech, brings all clips to one loudness, stores them as AAC (mono, 24 kHz, about 32 kbit/s) and lays them end to end in the files the game loads.

After a change to the text of the game, steps 1 to 5 make only what is new. `scripts/voice/make.sh nl` runs steps 2 to 4 in one go. A clip is also made again when the words the model is given for it have changed (`said-as.ts`, `for-model.ts`) while its caption stayed the same.

## Words the voice cannot say

Some words do not come out right however often they are made. Then the line gets other words, in the caption too, so that what is heard is what is read:

- Sounds that are not words: "Psst!" and "Sst…" became "Hé!" and "Stil…".
- One short word on its own: "Geland!" became "Je bent geland!", and "Boem! Meer verf!" became "Boem! Daar komt nog meer verf!".
- A name of one word: "Hup!" and "Dansje!" became "Dit kunstje heet: Hup!".
- Long number words: "negenhonderdzesendertig" was said as "zevenendertig". Written for the model as "negenhonderd zes-en-dertig" it comes out right.
- A short order: "Schat eerst." became "Maak eerst een schatting.", and "Tel de tientallen nog eens.", in which the model ran two words together every time, became "Kijk nog eens naar de tientallen."

Other words come out right when the model is given another spelling of them. The caption keeps the word as it is:

- "tienduizendtallen" at the start of a line was a mush. The model is given "tien duizendtallen" (`for-model.ts`).
- "are", the piece of land, came out as the English word, as "A" or as "aarde". The model is given "aare", and `check.py` wants that word heard whole: in a long line a wrong word of three letters is within the letters that may differ.
- "honderdsten" before a colon came out as "honderd steen". For that one line the model is given "honderdste", which sounds the same (`said-as.ts`).
- "hm" and "dam" were not in the list of units that are written out for the model. It said "hmm" or "hem" for the one and read the other as a word, and the check let that pass: one short wrong word is within the letters that may differ in a line. The model is given "hectometer" and "decameter" (English: "hectometres", "decametres"). A unit that is new to the game has to be added to `for-model.ts`.
- "bootjes" in "Alle bootjes vol" came out as "boetjes" in every take. The model is given "boodjes", which sounds the same; the recogniser then writes "boordjes" (`said-as.ts`). In the other lines the word comes out right.

In English the trouble is with the parts of a whole. "Hundredths" came out as "hundreds" and "thousandths" as "thousands", which are other numbers, so `check.py` wants those two words heard as themselves. Three lines stayed wrong through five tries:

- "Hundredths have two digits behind the comma. Fewer than ten?"
- "These are thousandths: how many digits go behind the comma?"
- "Thousandths have three digits behind the comma. Fill the empty places with zeros."

Their clips were made by hand, with other seeds and, for the first two, a spelling that brings the "th" out ("hundreths", "thousand-ths"), until the recogniser heard the word. One take in two to one in ten was right. If these lines are ever made again they need the same care. Three more clips were picked by hand from other seeds: "How many centilitres is that?" (heard as "scintillators"), "Wholes with wholes, tenths with tenths." and the line that starts with "Are", the piece of land.

A first try goes wrong more often for a short hint that starts with a short word ("Tel de twee sprongen op.") than for a line of the story: about one in three against one in fourteen. The second or third seed nearly always gets it.

## The voices of the bosses

Each was made from a description of a person, not of a monster: age, build, pitch and mood. Many takes were made of each, measured for pitch and noise, and the best were picked by ear. The takes that were picked are the ones in the game. The descriptions:

- **Snurk:** "a huge soft teddy-bear giant with a low, mumbling, warm voice, just woken up and giggling"
- **Captain Splash (Plons):** "a middle-aged man with a rich, smooth, slightly posh voice, surprised but composed, warm and friendly"
- **The Big Cheese (Kaasbaas):** "a very large middle-aged man with a very deep, chesty bass voice, slow and clumsy, kind-hearted, speaking softly and a little sadly"
- **Mine (Mijn):** "an eight-year-old boy with a bright, clear, cheeky voice, playful and confident, smiling while he speaks"
- **Also-Mine (Dijn):** "a cheerful six-year-old boy with a soft high voice, thinking aloud, innocent and happy"
- **The Evil Eraser:** "a middle-aged actor with a smooth low voice, dramatic but sheepish, confessing something silly with a smile"

Three of these clips were accepted by hand: the recogniser does not write Snurk's giggle down, and writes "Uff" for "Oef".

## What was checked, and what was not

- A speech recogniser heard the right words in every clip that is packed, by the strict rule above: all 1,533 Dutch pieces and all 1,532 English ones.
  - Dutch: three in four were right the first time, and none needed more than five tries once the words above were changed. Two were accepted by hand: the recogniser writes "hebt de" where the line has "hebt het", and "tiende of honderdste" for "tienden of honderdsten", whose last n nobody says.
  - English: more than nine in ten were right the first time. Seven were accepted by hand, where the recogniser wrote a word that sounds the same: "R" for "are" (the piece of land), "60s" for "sixties" and "sense" for "cents". It also writes "tents" for "tenths" in two short lines, in every take; in the ten other lines with that word it writes "tenths".
- The game was played in Chromium and WebKit with the recorded voice: lines play from their files, with and without a network, and each file is fetched once (`tests/e2e/recorded-voice.spec.ts`).
- Two journey pages were played by hand in the production build: the opening line, the question, the line after a wrong answer and the hint each played from their file, and the sum stayed on the page.
- On the simulated iPad (iOS 27.3, Safari) the whole voice was fetched and kept, the test line on the page for grown-ups played to its end, and it played again with the server stopped. The simulator's graphics process falls over while a render is running on the same Mac: check on the simulator with the render stopped.
- In the installed game on the simulated iPad, a change to English on the page for grown-ups fetched and kept the whole English voice, and a change back showed the count of the Dutch voice again at once.
- Not checked: how it sounds, and how loud it is beside the sound effects, on a real iPad. Nobody has heard it there yet.
- Nobody has listened to all of the clips. A clip can have the right words and still sound odd: a strange stress, a breath, a change of tone. If one does, change its seed (delete its `.wav` and its entry in `check.json`, and add it to `redo.json`), or reword the line.
