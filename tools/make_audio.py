"""Hangfelvételek gyártása: minden szöveg egyszer készül el, gyorsítótárba kerül, és egy független felismerő ellenőrzi.

  python make_audio.py jobs.json [folyamatok száma]
jobs.json: [["szöveg", "f"|"m"], …]
"""
import sys, json, hashlib, re, subprocess, time, difflib, os
from pathlib import Path
import numpy as np
sys.stdout.reconfigure(encoding="utf-8")
HERE = Path(__file__).resolve().parent
CACHE = HERE / "audio_cache"; CACHE.mkdir(exist_ok=True)
VOICES = {"f": ["lada0", "lada1", "lada2"], "m": ["mykyta0", "mykyta1", "mykyta2"]}
SR = 24000
VOWEL = "аеєиіїоуюяАЕЄИІЇОУЮЯ"

def key(text, voice): return hashlib.sha1(f"v1|{voice}|{text}".encode()).hexdigest()[:20]
def path(text, voice): return CACHE / (key(text, voice) + ".mp3")
plain = lambda s: s.replace("\u0301", "")
norm = lambda s: re.sub(r"[^а-яіїєґ ]", "", re.sub(r"[-–—]", " ", plain(s).lower())).strip()

def speakable(t):
    """Írásjelek és zárójelek a felolvasáshoz."""
    t = re.sub(r"\s*\([^)]*\)", "", t).replace("…", ".").replace("«", "").replace("»", "").replace("„", "").replace("”", "").replace("“", "")
    t = re.sub(r"\s*/\s*", ", ", t).replace("–", ",").replace("—", ",").strip()
    t = re.sub(r"\s+,", ",", t)
    if t and t[-1] not in ".!?": t += "."
    return t

def trim(a, lead=0.10, tail=0.18):
    e = np.abs(a); thr = 0.012 * e.max(); idx = np.flatnonzero(e > thr)
    if not len(idx): return a
    s, t = max(0, idx[0] - int(0.03 * SR)), min(len(a), idx[-1] + int(0.05 * SR))
    x = a[s:t].copy(); f = int(0.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    return np.concatenate([np.zeros(int(lead * SR), x.dtype), x, np.zeros(int(tail * SR), x.dtype)])
def level(a):
    """Egyforma hangerő: a beszéd átlaga -19 dB körül, csúcs legfeljebb -1 dB."""
    v = a[np.abs(a) > 0.02 * np.abs(a).max()]; r = np.sqrt((v ** 2).mean()) + 1e-9
    g = min(10 ** (-19 / 20) / r, 0.89 / np.abs(a).max()); return a * g
def mp3(a, out):
    p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "48k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", str(out) + ".tmp"], input=a.astype("<f4").tobytes(), capture_output=True)
    if p.returncode: raise RuntimeError(p.stderr.decode()[:300])
    os.replace(str(out) + ".tmp", out)

def worker(args):
    jobs, n, total = args
    import onnxruntime as ort, warnings; warnings.filterwarnings("ignore")
    from holos_onnx import HolosTTS
    from ipa_uk import ipa
    from asr_check import hear
    tts = HolosTTS("patriotyk/HolosTTS/onnx-int8"); emb = {v: np.load(HERE / "voices" / f"{v}.npy") for vs in VOICES.values() for v in vs}
    rep = []; t0 = time.time()
    def gen(t, v, sp=1.0):
        r = tts.generate(ipa(t), voice=emb[v], speed=sp); return np.asarray(getattr(r, "audio", r)).squeeze().astype("float32")
    for k, (text, voice) in enumerate(jobs):
        out = path(text, voice)
        try:
            t = speakable(text); want = norm(t); words = want.split(); short = len(words) <= 2
            best = None
            for v in VOICES[voice] + ([VOICES[voice][0]] * 2 if short else []):
                a = trim(gen(t, v)); d = len(a) / SR
                h = norm(hear(a, SR)); s = difflib.SequenceMatcher(None, h.replace(" ", ""), want.replace(" ", "")).ratio()
                # Túl hosszú vagy túl rövid felvétel gyanús (ismétlés, elnyelt szó).
                exp = 0.55 + 0.075 * len(want); s -= 0.25 * max(0, d / exp - 1.9) + 0.4 * max(0, 0.45 - d / exp)
                if best is None or s > best[0]: best = (s, a, h, v, d)
                if s >= (0.97 if short else 0.9): break
            mp3(level(best[1]), out)
            rep.append([text, voice, round(best[0], 2), best[2], best[3], round(best[4], 2)])
        except Exception as e:
            rep.append([text, voice, -1, f"{type(e).__name__}: {e}"[:200], "", 0])
        if n == 0 and k % 25 == 24: print(f"  {k + 1}/{len(jobs)} (x{total})  {time.time() - t0:.0f} s", flush=True)
    return rep

def run(jobs, procs=4):
    seen, todo = set(), []
    for t, v in jobs:
        if (t, v) not in seen and not path(t, v).exists(): seen.add((t, v)); todo.append((t, v))
    if not todo: return []
    todo.sort(key=lambda x: -len(x[0])); parts = [todo[i::procs] for i in range(procs)]
    parts = [p for p in parts if p]
    if len(parts) == 1: rep = worker((parts[0], 0, 1))
    else:
        import multiprocessing as mp
        with mp.get_context("spawn").Pool(len(parts)) as pool: rep = [r for x in pool.map(worker, [(p, i, len(parts)) for i, p in enumerate(parts)]) for r in x]
    log = HERE / "audio_report.jsonl"
    with log.open("a", encoding="utf-8") as f:
        for r in rep: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return rep

if __name__ == "__main__":
    jobs = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")); t = time.time()
    rep = run([tuple(j) for j in jobs], int(sys.argv[2]) if len(sys.argv) > 2 else 4)
    bad = [r for r in rep if r[2] < 0.75]
    print(f"{len(rep)} új felvétel, {sum(r[5] for r in rep):.0f} s hang, {time.time() - t:.0f} s alatt. Gyanús: {len(bad)}")
    for r in sorted(bad, key=lambda r: r[2])[:40]: print("  ", r)
