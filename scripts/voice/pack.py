"""Packs the checked sound files into the few files the game loads, and writes the list of what is where.

    python pack.py <lines.json> <clips folder> <public/voice>

Each clip is trimmed to the speech, brought to one loudness, and stored as AAC (mono, 24 kHz, about
32 kbit/s) by macOS's own afconvert. Clips of one part of the game are laid end to end in one file of at
most about 1.5 MB: a clip is a run of bytes in it, and index.json says which. Only clips that check.py found
right are packed. A file's name carries a hash of what is in it, so a file that did not change is not
fetched again. See docs/VOICE.md.
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf

PACK = 1_500_000
LOUD = 0.09  # the loudness every clip is brought to (root mean square): well above the sound effects

lines = json.load(open(sys.argv[1]))
lang = lines["lang"]
folder = os.path.join(sys.argv[2], lang)
out = os.path.join(sys.argv[3], lang)
state = json.load(open(os.path.join(folder, "check.json")))


def right(p):
    e = state.get(p["id"])
    if not e or not os.path.exists(os.path.join(folder, p["id"] + ".wav")):
        return False
    # check.py's word for it, of a clip made from the words the list has now
    return bool(e.get("right")) and e.get("say") == p["say"]


def clean(path):
    """The speech of a clip: silence cut from both ends, one loudness, soft edges."""
    x, sr = sf.read(path, dtype="float32")
    if x.ndim > 1:
        x = x.mean(axis=1)
    win = sr // 100
    frames = len(x) // win
    level = np.sqrt(np.mean(x[: frames * win].reshape(frames, win) ** 2, axis=1) + 1e-12)
    loud = np.nonzero(level > max(0.004, level.max() * 0.03))[0]
    if len(loud) == 0:
        return None, sr
    start = max(0, loud[0] * win - int(0.03 * sr))
    end = min(len(x), (loud[-1] + 1) * win + int(0.12 * sr))
    x = x[start:end].copy()
    x *= LOUD / max(1e-6, float(np.sqrt(np.mean(x**2))))
    peak = float(np.max(np.abs(x)))
    if peak > 0.97:
        x *= 0.97 / peak
    edge_in, edge_out = int(0.005 * sr), int(0.04 * sr)
    x[:edge_in] *= np.linspace(0, 1, edge_in, dtype=np.float32)
    x[-edge_out:] *= np.linspace(1, 0, edge_out, dtype=np.float32)
    return x, sr


def group(p):
    # the bosses have a file of their own: a new voice for one of them leaves the files of Stip as they are
    if p.get("who"):
        return "boss"
    return "core" if p["core"] else p["from"].split(".")[0]


pieces = [p for p in lines["pieces"] if right(p)]
missing = len(lines["pieces"]) - len(pieces)
groups = {}
with tempfile.TemporaryDirectory() as tmp:
    for n, p in enumerate(pieces, 1):
        x, sr = clean(os.path.join(folder, p["id"] + ".wav"))
        if x is None:
            missing += 1
            continue
        wav, aac = os.path.join(tmp, "a.wav"), os.path.join(tmp, "a.aac")
        sf.write(wav, x, sr, subtype="PCM_16")
        subprocess.run(
            ["afconvert", "-f", "adts", "-d", "aac@24000", "-c", "1", "-b", "32000", wav, aac],
            check=True,
            capture_output=True,
        )
        data = open(aac, "rb").read()
        groups.setdefault(group(p), []).append((p["id"], data, round(len(x) / sr * 1000)))
        if n % 200 == 0:
            print(f"{n}/{len(pieces)} stored", flush=True)

os.makedirs(out, exist_ok=True)
packs, total, kept = [], 0, set()
for name in sorted(groups):
    clips = groups[name]
    size = sum(len(d) for _, d, _ in clips)
    parts = max(1, -(-size // PACK))
    for part in range(parts):
        mine = sorted((c for c in clips if int(c[0], 36) % parts == part), key=lambda c: c[0])
        if not mine:
            continue
        blob = b"".join(d for _, d, _ in mine)
        file = f"{name}-{part}.{hashlib.sha256(blob).hexdigest()[:10]}.aac"
        open(os.path.join(out, file), "wb").write(blob)
        kept.add(file)
        flat = []
        for i, d, ms in mine:
            flat += [i, len(d), ms]
        packs.append({"f": file, "n": len(blob), "c": flat})
        total += len(blob)
for old in os.listdir(out):
    if old.endswith(".aac") and old not in kept:
        os.remove(os.path.join(out, old))
json.dump({"v": 1, "lang": lang, "packs": packs}, open(os.path.join(out, "index.json"), "w"), separators=(",", ":"))
count = sum(len(p["c"]) // 3 for p in packs)
minutes = sum(sum(p["c"][2::3]) for p in packs) / 60000
print(f"{lang}: {count} clips in {len(packs)} files, {total / 1048576:.1f} MB, {minutes:.0f} minutes of speech")
print(f"  {missing} pieces have no clip yet, or one that is not right")
