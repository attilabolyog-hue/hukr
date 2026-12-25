"""Visszaellenőrzés: ukrán beszédfelismerő átírja a gyártott hangot."""
import sys, time
from pathlib import Path
import soundfile as sf, numpy as np
sys.stdout.reconfigure(encoding="utf-8")
import onnx_asr
t = time.time(); asr = onnx_asr.load_model("OpenVoiceOS-Model-Exports/stt_ua_fastconformer_hybrid_large_pc_onnx"); print("modell", round(time.time() - t, 1), "s")
def hear(x, sr):
    n = int(len(x) * 16000 / sr)
    y = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype("float32")
    y = np.concatenate([np.zeros(4800, "float32"), y, np.zeros(4800, "float32")])
    return asr.recognize(y, sample_rate=16000)
if __name__ == "__main__":
    t = time.time(); d = 0
    for f in sorted(Path(sys.argv[1]).glob("*.wav")):
        x, sr = sf.read(f); d += len(x) / sr
        print(f.stem, round(len(x) / sr, 2), "s |", hear(x, sr))
    print(round(d, 1), "s hang", round(time.time() - t, 1), "s gépidő")
