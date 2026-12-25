import sys, time, re, unicodedata
from pathlib import Path
import numpy as np, soundfile as sf
sys.stdout.reconfigure(encoding="utf-8")
D = Path(__file__).resolve().parent / "voices"
if not (D / "mykyta.npy").exists():
    import torch
    from holos.models import VoiceEncoder
    t = time.time()
    enc = VoiceEncoder("patriotyk/HolosTTS", device="cpu")
    for n in ("lada", "mykyta"):
        for i in range(3):
            with torch.inference_mode():
                np.save(D / f"{n}{i}.npy", enc(str(D / f"{n}{i}.wav")).squeeze().cpu().numpy())
        np.save(D / f"{n}.npy", np.load(D / f"{n}0.npy"))
    print("hangok", round(time.time() - t, 1), "s")
from holos_onnx import HolosTTS
from ipa_uk import ipa
t = time.time(); tts = HolosTTS("patriotyk/HolosTTS/onnx-int8"); print("modell", round(time.time() - t, 1), "s", tts.sample_rate, "Hz")
S = ["До́брий день!", "Мене́ зва́ти Марк.", "Ви́бачте, я не розумі́ю.", "Повторі́ть, будь ла́ска.", "ка́ва", "за́мок", "замо́к", "Я люблю́ ка́ву з молоко́м.",
     "Де тут найбли́жча апте́ка?", "Ба́ба Га́нна живе́ в селі́ бі́ля Хуста́.", "Скі́льки це ко́штує?", "п’ять", "Оле́на вчо́ра була́ в шко́лі, а сього́дні вона́ вдо́ма.", "ти", "сім’я́"]
O = D / "test"; O.mkdir(exist_ok=True)
for v in ("lada", "mykyta"):
    voice = np.load(D / f"{v}.npy"); t0 = time.time(); dur = 0
    for i, s in enumerate(S):
        a = np.asarray(tts.generate(ipa(s), voice=voice, speed=1.0).audio if hasattr(tts.generate(ipa(s), voice=voice, speed=1.0), "audio") else tts.generate(ipa(s), voice=voice, speed=1.0)).squeeze()
        dur += len(a) / tts.sample_rate
        sf.write(O / f"{v}_{i:02}.wav", a * 0.89 / np.abs(a).max(), tts.sample_rate)
    print(v, round(dur, 1), "s hang,", round(time.time() - t0, 1), "s gépidő")
print([ipa(s) for s in S[:6]])
