"""Az újravett rövid szavak visszahallgatása: ahol a szomszéd szó is hallatszik, az visszakerül a listára."""
import json, subprocess, numpy as np
import audio_short as S, make_audio as M
S.THREADS = 6; import asr_check as A
def read(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout, "float32")
rows = {(r[0], r[1]): r for r in map(json.loads, open("audio_short.jsonl", encoding="utf-8"))}; J = json.load(open("data/short_jobs2.json", encoding="utf-8")); have = {(j[0], j[1]) for j in J}; bad = []
for (t, v), r in rows.items():
    if (r[3] or 0) < 0.6 or (t, v) in have or not M.path(t, v).exists(): continue
    a = read(M.path(t, v)); h = M.norm(A.asr.recognize(np.concatenate([np.zeros(4800, "float32"), a, np.zeros(4800, "float32")]), sample_rate=16000) or "")
    if S.spill(h, M.norm(M.speakable(t)), len(a) / 16000): bad.append([t, v, 0.3]); print("  kilóg:", t, v, "|", h, f"{len(a) / 16000:.2f} s")
json.dump(bad + J, open("data/short_jobs2.json", "w", encoding="utf-8"), ensure_ascii=False); print("visszahallgatva", len(rows), "újra kell", len(bad), "lista", len(bad + J), flush=True)
