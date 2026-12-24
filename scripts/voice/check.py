"""Listens to the sound files render.py made, with a speech recogniser, and says which came out wrong.

    python check.py <lines.json> <clips folder> [--accept id,id,...]

Nobody can listen to thousands of clips, and a voice model now and then swallows a word, adds one, or goes
on after the end. So each clip is written out again by Whisper and laid next to the text it should be. What
is found is kept in check.json beside the clips: what was heard, how well it matches (1 is exactly), how long
the clip is, and how often it was made. Pieces that do not match well enough go into redo.json, for
`render.py --redo`; a new try replaces the old clip only when it matches better. See docs/VOICE.md.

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

GOOD = 0.9
TRIES = 4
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


def norm(text):
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", text)).strip()


def distance(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def match(want, heard):
    a, b = norm(want), norm(heard)
    if not a:
        return 0.0
    return max(0.0, 1 - distance(a, b) / max(len(a), len(b)))


def seconds(path):
    info = sf.info(path)
    return info.frames / info.samplerate


def ok(entry, piece):
    if entry.get("accepted"):
        return True
    pace = len(piece["say"]) / max(0.1, entry["secs"])
    return entry["score"] >= GOOD and SLOWEST <= pace <= FASTEST


by_id = {p["id"]: p for p in lines["pieces"]}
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
        entry = {"heard": heard, "score": round(match(by_id[i]["say"], heard), 3), "secs": round(seconds(path), 2)}
        old = state.get(i)
        if not trying:
            state[i] = {**entry, "tries": 1}
        else:
            tries = (old["tries"] if old else 1) + 1
            better = old is None or (entry["score"], ok(entry, by_id[i])) > (old["score"], ok(old, by_id[i]))
            if better:
                os.replace(path, os.path.join(folder, i + ".wav"))
                state[i] = {**entry, "tries": tries}
            else:
                os.remove(path)
                state[i] = {**old, "tries": tries}
        if n % 50 == 0:
            print(f"{n}/{len(todo)} listened to", flush=True)
            json.dump(state, open(state_path, "w"), ensure_ascii=False, indent=1)

json.dump(state, open(state_path, "w"), ensure_ascii=False, indent=1)
have = [i for i in by_id if i in state]
wrong = [i for i in have if not ok(state[i], by_id[i])]
redo = [{"id": i, "tries": state[i]["tries"]} for i in wrong if state[i]["tries"] < TRIES]
json.dump(redo, open(os.path.join(folder, "redo.json"), "w"), indent=1)
print(f"{lang}: {len(have)} of {len(by_id)} pieces have a clip; {len(have) - len(wrong)} are right, {len(wrong)} are not")
print(f"  {len(redo)} to make again, {len(wrong) - len(redo)} given up on after {TRIES} tries")
for i in wrong:
    e = state[i]
    print(f"  {i} {e['score']:.2f} {e['secs']:.1f}s tries {e['tries']}\n     want:  {by_id[i]['say']}\n     heard: {e['heard']}")
