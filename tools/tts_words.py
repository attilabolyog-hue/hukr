"""Melyik módszer adja a legérthetőbb egyszavas felvételt? Mérce: a független felismerő visszaírja-e a szót."""
import sys, time, re, difflib
from pathlib import Path
import numpy as np, soundfile as sf
sys.stdout.reconfigure(encoding="utf-8")
from holos_onnx import HolosTTS
from ipa_uk import ipa
from asr_check import hear
D = Path(__file__).resolve().parent / "voices"
tts = HolosTTS("patriotyk/HolosTTS/onnx-int8"); SR = tts.sample_rate
W = "ка́ва за́мок п’ять сім’я́ ти ма́ма та́то хліб вода́ молоко́ дя́кую буди́нок ву́лиця мі́сто апте́ка лі́кар шко́ла за́втра вчо́ра сього́дні ї́жа ї́хати говори́ти працюва́ти га́рний смачни́й холо́дний вели́кий мале́нький брат сестра́ бабу́ся діду́сь цибу́ля карто́пля я́блуко годи́на хвили́на ті́ждень неді́ля".replace("ті́ждень", "ти́ждень").split()
def gen(t, voice, speed=1.0):
    r = tts.generate(ipa(t), voice=voice, speed=speed)
    return np.asarray(getattr(r, "audio", r)).squeeze()
def cut(a, thr=0.02, gap=0.12):
    """Az utolsó, csenddel elválasztott darab."""
    w = int(SR * 0.01); e = np.array([np.abs(a[i:i + w]).max() for i in range(0, len(a), w)]) > thr * np.abs(a).max()
    idx = np.flatnonzero(e)
    if not len(idx): return a
    end = idx[-1]; start = end; q = 0
    for i in range(end, -1, -1):
        if e[i]: start = i; q = 0
        else:
            q += 1
            if q * 0.01 >= gap: break
    return a[max(0, (start - 4) * w):min(len(a), (end + 8) * w)]
norm = lambda s: re.sub(r"[^а-яіїєґ]", "", s.lower().replace("\u0301", ""))
V = {
    "sima": lambda w, v: gen(w, v),
    "pont": lambda w, v: gen(w + ".", v),
    "lassú .85": lambda w, v: gen(w + ".", v, 0.85),
    "lassú .75": lambda w, v: gen(w + ".", v, 0.75),
    "keretből": lambda w, v: cut(gen("Ось сло́во: " + w + ".", v, 0.9)),
    "keret2": lambda w, v: cut(gen("Це сло́во, " + w + ".", v, 0.85)),
}
for vn in ("lada0", "lada1", "lada2", "mykyta0", "mykyta1", "mykyta2"):
    voice = np.load(D / f"{vn}.npy")
    for name, f in V.items():
        ok = sim = 0; d = 0
        for w in W:
            a = f(w, voice); d += len(a) / SR
            h = norm(hear(a.astype("float32"), SR)); r = difflib.SequenceMatcher(None, h, norm(w)).ratio(); sim += r; ok += r > 0.95
        print(f"{vn:9} {name:10} pontos {ok:2}/{len(W)}  hasonlóság {sim / len(W):.2f}  átlag {d / len(W):.2f} s", flush=True)
