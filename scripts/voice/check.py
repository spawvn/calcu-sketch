"""Listens to the sound files render.py made, with a speech recogniser, and says which came out wrong.

    python check.py <lines.json> <clips folder> [--accept id,id,...]

Nobody can listen to thousands of clips, and a voice model now and then swallows a word, adds one, or goes
on after the end. So each clip is written out again by Whisper and laid next to the text it should be. What
is found is kept in check.json beside the clips: what was heard, how many letters of it differ, how long the
clip is, how often it was made, and whether it is right. Pieces that are not right go into redo.json, for
`render.py --redo`; a new try replaces the old clip only when it matches better. See docs/VOICE.md.

Right is strict: a short clip has to be heard letter for letter, a line of a sentence or two may differ in one
letter, a long one in two or three. A match of nine letters in ten sounds like a lot and lets "Vul de sporten
in" through as "Wiel de sporten in". What is still not right after the last try is listed at the end: a person
reads that list, and either gives the line other words or accepts it with --accept.

The recogniser writes a number in figures where the voice was given words ("10" for "tien"), so figures are
turned back into words before the two are compared, and every number that was heard has to be one that was
asked for: "937" for "936" is one letter in a long line, and the whole point of it.

A clip also goes into redo.json when the words the voice was given have changed since it was made.

--accept   pieces a person has looked at and found right after all (the recogniser can be the one that is wrong)
"""
import json
import os
import re
import sys
import unicodedata

os.environ.setdefault("HF_HOME", os.path.join(os.getcwd(), "hf"))

import mlx.core as mx  # noqa: E402
import soundfile as sf  # noqa: E402

mx.set_cache_limit(256 * 1024**2)

TRIES = 5
# letters a second: slower is a clip that drags or went on after its end, faster one that lost words
SLOWEST, FASTEST = 5.0, 24.0

args = [a for a in sys.argv[1:] if not a.startswith("--")]
flags = sys.argv[1:]
lines = json.load(open(args[0]))
lang = lines["lang"]
folder = os.path.join(args[1], lang)
state_path = os.path.join(folder, "check.json")
state = json.load(open(state_path)) if os.path.exists(state_path) else {}
if "--accept" in flags:
    for i in flags[flags.index("--accept") + 1].split(","):
        if i in state:
            state[i]["accepted"] = True


UNITS = {
    "nl": "nul een twee drie vier vijf zes zeven acht negen tien elf twaalf dertien veertien vijftien zestien "
    "zeventien achttien negentien".split(),
    "en": "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
    "seventeen eighteen nineteen".split(),
}
TENS = {
    "nl": "- - twintig dertig veertig vijftig zestig zeventig tachtig negentig".split(),
    "en": "- - twenty thirty forty fifty sixty seventy eighty ninety".split(),
}


def words(n):
    """A number in words, written as one word: spaces and hyphens do not count in the comparison."""
    nl = lang == "nl"
    if n < 20:
        return UNITS[lang][n]
    if n < 100:
        tens, ones = divmod(n, 10)
        if not ones:
            return TENS[lang][tens]
        return UNITS[lang][ones] + "en" + TENS[lang][tens] if nl else TENS[lang][tens] + UNITS[lang][ones]
    if n < 1000:
        hundreds, rest = divmod(n, 100)
        if nl:
            return ("" if hundreds == 1 else UNITS[lang][hundreds]) + "honderd" + (words(rest) if rest else "")
        return UNITS[lang][hundreds] + "hundred" + ("and" + words(rest) if rest else "")
    if n < 1_000_000:
        thousands, rest = divmod(n, 1000)
        if nl:
            return ("" if thousands == 1 else words(thousands)) + "duizend" + (words(rest) if rest else "")
        return words(thousands) + "thousand" + (("and" if rest < 100 else "") + words(rest) if rest else "")
    return str(n)


# One sound, two spellings. The recogniser writes "comma" for "komma", and "aare" is how the model is given
# "are", the piece of land (for-model.ts). In English it writes the American spelling where the game has the
# British one ("meters" for "metres": 143 clips of the first run were marked wrong for that alone), and it
# writes "holes" for "wholes" and "root" for "route", which sound the same.
SAME = {
    "nl": [("comma", "komma"), ("aare", "are")],
    "en": [("meter", "metre"), ("liter", "litre"), ("color", "colour"), ("wholes", "holes"), ("route", "root")],
}
# Words the voice turns into another word that is a letter or two away ("are" came out as "R", "A" and
# "aarde"): in a long line that is within what may differ, so these have to be heard as themselves.
# In English the parts of a whole lose their "th" and become other numbers: "hundreds" for "hundredths".
# "tents" for "tenths" is not on the list: the recogniser writes that for every take of a line where it
# makes a sentence ("Look at the tents first."), and it is not another number.
MUST = {"nl": ["are"], "en": ["hundredths", "thousandths"]}


def same(text):
    text = text.lower()
    for a, b in SAME[lang]:
        text = text.replace(a, b)
    return text


def said(word, text):
    return re.search(rf"(?<![a-z]){word}(?![a-z])", same(text)) is not None


def figures(text):
    """The numbers written in figures in a text: "1.000" and "1,000" are a thousand."""
    return [int(re.sub(r"\D", "", m)) for m in re.findall(r"\d+(?:[.,]\d{3})*", text)]


def norm(text):
    """Only the letters, in lower case and without accents; figures and the times sign as words."""
    text = re.sub(r"(?<=\d)\s*[x×]\s*(?=\d)", " keer " if lang == "nl" else " times ", same(text))
    text = re.sub(r"\d+(?:[.,]\d{3})*", lambda m: words(int(re.sub(r"\D", "", m.group(0)))), text)
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "", text)


def distance(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def allowed(letters):
    """How many letters of a line may be heard differently: the recogniser spells a name its own way."""
    return 0 if letters < 12 else 1 if letters < 60 else 2 if letters < 120 else 3


def match(want, heard):
    """How what was heard lies next to what was asked for."""
    a, b = norm(want), norm(heard)
    off = distance(a, b)
    return {
        "score": round(max(0.0, 1 - off / max(len(a), len(b), 1)), 3),
        "off": off,
        "letters": len(a),
        # a number that was heard and not asked for is a wrong clip, however well the rest matches
        "number": any(words(n) not in a for n in figures(heard)),
        "missing": any(said(w, want) and not said(w, heard) for w in MUST[lang]),
    }


def seconds(path):
    info = sf.info(path)
    return info.frames / info.samplerate


def ok(entry, piece):
    if entry.get("accepted"):
        return True
    pace = len(piece["say"]) / max(0.1, entry["secs"])
    right = not entry["number"] and not entry.get("missing") and entry["off"] <= allowed(entry["letters"])
    return right and SLOWEST <= pace <= FASTEST


by_id = {p["id"]: p for p in lines["pieces"]}
# a clip made from other words than the list has now is thrown away, and made again with the rest
stale = []
for i, entry in list(state.items()):
    if i not in by_id:
        continue
    if entry.setdefault("say", by_id[i]["say"]) != by_id[i]["say"]:
        stale.append(i)
        del state[i]
        for end in (".wav", ".try.wav"):
            if os.path.exists(os.path.join(folder, i + end)):
                os.remove(os.path.join(folder, i + end))
# what was heard is kept: the match is worked out again, so a change to this script counts for old clips too
for i, entry in state.items():
    if i in by_id:
        entry.update(match(by_id[i]["say"], entry["heard"]))
todo = []
for name in sorted(os.listdir(folder)):
    if not name.endswith(".wav") or name.endswith(".part.wav"):
        continue
    trying = name.endswith(".try.wav")
    i = name[: -len(".try.wav" if trying else ".wav")]
    if i in by_id and (trying or i not in state):
        todo.append((i, os.path.join(folder, name), trying))

if todo:
    from mlx_audio.stt import load  # noqa: E402

    model = load("mlx-community/whisper-large-v3-turbo-asr-fp16")
    for n, (i, path, trying) in enumerate(todo, 1):
        heard = model.generate(path, language=lang).text.strip()
        entry = {
            "heard": heard,
            **match(by_id[i]["say"], heard),
            "secs": round(seconds(path), 2),
            "say": by_id[i]["say"],
        }
        old = state.get(i)
        if not trying:
            state[i] = {**entry, "tries": 1}
        else:
            tries = (old["tries"] if old else 1) + 1
            better = old is None or (ok(entry, by_id[i]), entry["score"]) > (ok(old, by_id[i]), old["score"])
            if better:
                os.replace(path, os.path.join(folder, i + ".wav"))
                state[i] = {**entry, "tries": tries}
            else:
                os.remove(path)
                state[i] = {**old, "tries": tries}
        if n % 50 == 0:
            print(f"{n}/{len(todo)} listened to", flush=True)
            json.dump(state, open(state_path, "w"), ensure_ascii=False, indent=1)

for i, entry in state.items():
    if i in by_id:
        # pack.py goes by this
        entry["right"] = ok(entry, by_id[i])
json.dump(state, open(state_path, "w"), ensure_ascii=False, indent=1)
have = [i for i in by_id if i in state]
wrong = [i for i in have if not state[i]["right"]]
redo = [{"id": i, "tries": state[i]["tries"]} for i in wrong if state[i]["tries"] < TRIES]
redo += [{"id": i, "tries": 0} for i in stale]
json.dump(redo, open(os.path.join(folder, "redo.json"), "w"), indent=1)
print(f"{lang}: {len(have)} of {len(by_id)} pieces have a clip; {len(have) - len(wrong)} are right, {len(wrong)} are not")
print(f"  {len(redo)} to make again, {len(wrong) - len(redo) + len(stale)} given up on after {TRIES} tries")
if stale:
    print(f"  {len(stale)} of those to make again have new words")
for i in wrong:
    e = state[i]
    why = ", a word is missing" if e.get("missing") else ", a wrong number" if e["number"] else ""
    print(f"  {i} {e['off']} of {e['letters']} letters off{why}, {e['secs']:.1f}s, tries {e['tries']}")
    print(f"     want:  {by_id[i]['say']}\n     heard: {e['heard']}")
