"""Két hang a HolosTTS-hez: a nyílt OpenTTS felvételekből (Lada, Mykyta; Apache-2.0, kifejezetten beszédszintézishez készült hangok)."""
import io, json, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np, soundfile as sf

sys.stdout.reconfigure(encoding="utf-8")
D = Path(__file__).resolve().parent / "voices"
for name in ("lada", "mykyta"):
    q = urllib.parse.urlencode({"dataset": f"speech-uk/opentts-{name}", "config": "default", "split": "train", "offset": 0, "length": 60})
    try:
        rows = json.load(urllib.request.urlopen("https://datasets-server.huggingface.co/rows?" + q, timeout=60))["rows"]
    except Exception as e:
        print(name, "rows hiba", e); continue
    best = []
    for r in rows:
        a = r["row"].get("audio")
        a = a[0] if isinstance(a, list) else a
        txt = r["row"].get("transcription") or r["row"].get("text") or ""
        best.append((r["row"].get("duration") or 0, txt, a["src"]))
    print(name, len(best), "sor, oszlopok:", list(rows[0]["row"]))
    cand = [b for b in best if 6 <= (b[0] or 0) <= 10] or best
    for i, (d, txt, src) in enumerate(cand[:3]):
        raw = urllib.request.urlopen(src, timeout=60).read()
        x, sr = sf.read(io.BytesIO(raw))
        print(" ", i, round(len(x) / sr, 1), "s", sr, "Hz", txt[:90])
        sf.write(D / f"{name}{i}.wav", x, sr)
