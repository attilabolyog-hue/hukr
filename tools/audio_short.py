"""Rövid szavak újragyártása. A hangmotor magában álló egytagú szót gyakran elken, mondatok között viszont tisztán mondja:
ezért keretmondatok közé tesszük, a két szünet között kivágjuk, és a felismerő a keretben is, magában is ellenőrzi.
python audio_short.py jobs.json [folyamatok] [--dry]   jobs: [["szó","f"|"m", régi pont], …]"""
import sys, json, difflib, time
from pathlib import Path
import numpy as np
sys.stdout.reconfigure(encoding="utf-8")
import make_audio as M
SR = M.SR
CARRIERS = [("Послу́хайте ува́жно...", "{w}...", "А тепе́р повторі́ть."), ("Як ска́зати це украї́нською?", "{w}!", "Так, пра́вильно."), ("Сього́дні ми вивча́ємо нове́ сло́во.", "{w}.", "Ще раз, будь ла́ска.")]
def segments(a, gap=0.1):
    """Beszédszakaszok a szünetek között (kezdet, vég)."""
    n = int(0.01 * SR); e = np.sqrt(np.convolve(a ** 2, np.ones(n) / n, "same")); idx = np.flatnonzero(e > 0.018 * e.max())
    if not len(idx): return []
    cut = np.flatnonzero(np.diff(idx) > gap * SR); st = np.r_[idx[0], idx[cut + 1]]; en = np.r_[idx[cut], idx[-1]]
    return [(int(s), int(t)) for s, t in zip(st, en) if t - s > 0.05 * SR]
sim = lambda a, b: difflib.SequenceMatcher(None, a.replace(" ", ""), b.replace(" ", "")).ratio()
def worker(args):
    jobs, dry = args
    from holos_onnx import HolosTTS
    from ipa_uk import ipa
    import asr_check as A
    tts = HolosTTS("patriotyk/HolosTTS/onnx-int8"); emb = {v: np.load(M.HERE / "voices" / f"{v}.npy") for vs in M.VOICES.values() for v in vs}; rep = []; tsm = A.asr.with_timestamps()
    def hear(x):
        n = int(len(x) * 16000 / SR); y = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype("float32")
        r = tsm.recognize(np.concatenate([np.zeros(4800, "float32"), y, np.zeros(4800, "float32")]), sample_rate=16000); return r.text or "", r.tokens or [], [t - 0.3 for t in (r.timestamps or [])]
    def cut(a, pre):
        """A keret első mondata után álló, szünetekkel határolt szakasz."""
        txt, toks, at = hear(a); want, acc, end = M.norm(pre).replace(" ", ""), "", None
        for k, t in enumerate(toks):
            acc += M.norm(t).replace(" ", "")
            if len(acc) >= len(want) - 1: end = at[k]; break
        if end is None or sim(acc[:len(want)], want) < 0.8: return None, txt
        for g in (0.14, 0.1, 0.07):
            sg = segments(a, g); i = next((i for i, (s, t) in enumerate(sg) if t / SR >= end + 0.02), None)
            if i is not None and i + 2 < len(sg) + 0 and 0.12 < (sg[i + 1][1] - sg[i + 1][0]) / SR < 1.5: return sg[i + 1], txt
        return None, txt
    t0 = time.time()
    for k, (text, voice, old) in enumerate(jobs):
        w = M.speakable(text).rstrip("."); want = M.norm(w); best = None; tries = 0
        try:
            for sp in (1.0, 0.9):
                for c in CARRIERS:
                    for v in M.VOICES[voice]:
                        W = w[0].upper() + w[1:]; mid = c[1].format(w=W) if w[-1] not in "!?" else W; tries += 1
                        r = tts.generate(ipa(" ".join((c[0], mid, c[2]))), voice=emb[v], speed=sp); a = np.asarray(getattr(r, "audio", r)).squeeze().astype("float32"); sg, txt = cut(a, c[0])
                        if not sg: continue
                        cl = M.trim(a[max(0, sg[0] - int(0.04 * SR)):sg[1] + int(0.06 * SR)]); d = len(cl) / SR; h = M.norm(hear(cl)[0]); hit = f" {want} " in f" {M.norm(txt)} "
                        score = (0.6 if hit else 0.0) + 0.4 * sim(h, want) - 0.3 * max(0, 0.45 - d)
                        if best is None or score > best[0]: best = (score, cl, M.norm(txt), h, v, d)
                        if score >= 0.97: break
                    if best and best[0] >= 0.97: break
                if best and best[0] >= 0.8: break
            if best is None: rep.append([text, voice, old, None, "nincs jó vágás", "", "", 0, tries]); continue
            if not dry and best[0] >= 0.6: M.mp3(M.level(best[1]), M.path(text, voice))
            rep.append([text, voice, old, round(best[0], 2), best[2], best[3], best[4], round(best[5], 2), tries])
        except Exception as e: rep.append([text, voice, old, None, f"{type(e).__name__}: {e}"[:160], "", "", 0, tries])
        if k % 20 == 19: print(f"  {k + 1}/{len(jobs)}  {time.time() - t0:.0f} s", flush=True)
    return rep
if __name__ == "__main__":
    jobs = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")); n = int(sys.argv[2]) if len(sys.argv) > 2 else 1; dry = "--dry" in sys.argv; t = time.time()
    if n == 1: rep = worker((jobs, dry))
    else:
        import multiprocessing as mp
        with mp.get_context("spawn").Pool(n) as pool: rep = [r for x in pool.map(worker, [(jobs[i::n], dry) for i in range(n)]) for r in x]
    if not dry:
        with (M.HERE / "audio_short.jsonl").open("a", encoding="utf-8") as f:
            for r in rep: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    ok = [r for r in rep if r[3] and r[3] >= 0.6]; print(f"{len(rep)} szó, jó: {len(ok)}, próbák: {sum(r[8] for r in rep)}, {time.time() - t:.0f} s")
    for r in sorted(rep, key=lambda r: r[3] or 0): print(r)
