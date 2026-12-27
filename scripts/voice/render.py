"""Makes the sound files of the recorded voice: one for every piece of text in a list made by lines.ts.

    python render.py <lines.json> <clips folder> [--core] [--limit N] [--redo redo.json]

The voice is VoxCPM2 (OpenBMB, Apache-2.0) in its 8-bit build for Apple chips, through mlx-audio. Stip's
voice is kept by handing the model one clip of it, stip.wav, with every piece; what a boss says himself is
made with his own clip, bosses/<who>.wav. A piece that already has its
file is left alone, so the script can be stopped and started again. See docs/VOICE.md.

--core   only the lines of the story and the play screen
--redo   pieces that came out wrong (written by check.py): made again with another seed, as <id>.try.wav
"""
import json
import os
import signal
import sys
import time

here = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("HF_HOME", os.path.join(os.getcwd(), "hf"))
os.environ["TOKENIZERS_PARALLELISM"] = "false"

import mlx.core as mx  # noqa: E402
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
from mlx_audio.tts.utils import load  # noqa: E402

# For a Mac with 16 GB: freed memory is not kept, and the model may not grow past 7 GB.
mx.set_cache_limit(256 * 1024**2)
mx.set_memory_limit(int(float(os.environ.get("VOX_LIMIT_GB", "7")) * 1024**3))

SEED = 14
args = [a for a in sys.argv[1:] if not a.startswith("--")]
flags = sys.argv[1:]
lines = json.load(open(args[0]))
folder = os.path.join(args[1], lines["lang"])
os.makedirs(folder, exist_ok=True)
pieces = [p for p in lines["pieces"] if p["core"] or "--core" not in flags]
if "--limit" in flags:
    pieces = pieces[: int(flags[flags.index("--limit") + 1])]

jobs = []
if "--redo" in flags:
    redo = json.load(open(flags[flags.index("--redo") + 1]))
    by_id = {p["id"]: p for p in lines["pieces"]}
    for item in redo:
        if item["id"] in by_id:
            jobs.append((by_id[item["id"]], os.path.join(folder, item["id"] + ".try.wav"), SEED + item["tries"]))
else:
    for p in pieces:
        out = os.path.join(folder, p["id"] + ".wav")
        if not os.path.exists(out):
            jobs.append((p, out, SEED))

print(f"{len(jobs)} to make, {len(pieces) - len(jobs) if '--redo' not in flags else 0} already there", flush=True)
if not jobs:
    sys.exit(0)

stop = False


def ask_to_stop(*_):
    global stop
    stop = True


signal.signal(signal.SIGTERM, ask_to_stop)
signal.signal(signal.SIGINT, ask_to_stop)

t0 = time.time()
model = load(os.environ.get("VOX_MODEL", "mlx-community/VoxCPM2-8bit"))
print(f"model loaded in {time.time() - t0:.0f}s", flush=True)


def voice_of(p):
    return os.path.join(here, "bosses", p["who"] + ".wav") if p.get("who") else os.path.join(here, "stip.wav")


made, seconds, t0 = 0, 0.0, time.time()
for p, out, seed in jobs:
    if stop:
        break
    mx.random.seed(seed)
    parts, sr = [], 48000
    for r in model.generate(text=p["say"], ref_audio=voice_of(p), cfg_value=2.0, inference_timesteps=10):
        parts.append(np.array(r.audio, dtype=np.float32).reshape(-1))
        sr = getattr(r, "sample_rate", sr)
    wav = np.concatenate(parts)
    sf.write(out + ".part.wav", wav, sr)
    os.replace(out + ".part.wav", out)
    made += 1
    seconds += len(wav) / sr
    if made % 10 == 0 or made == len(jobs):
        spent = time.time() - t0
        left = (len(jobs) - made) * spent / made
        print(
            f"{made}/{len(jobs)}: {seconds / 60:.1f} min of speech in {spent / 60:.1f} min, "
            f"about {left / 60:.0f} min to go, peak memory {mx.get_peak_memory() / 1024**3:.1f} GB",
            flush=True,
        )
    mx.clear_cache()
print("stopped" if stop else "done", flush=True)
