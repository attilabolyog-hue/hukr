"""A most használt felvételek közül a gyanúsak: python audio_low.py [küszöb=0.75]"""
import sys, json
sys.stdout.reconfigure(encoding="utf-8")
import build_data as B, make_audio as M
def jobs():
    B.units(); B.sounds(); B.alphabet(); B.numbers(); B.grammar(); B.phrasebook(); B.mystory(); B.zak()
    return {j: p for p, c in B.packs.items() for j in c}
if __name__ == "__main__":
    lim = float(sys.argv[1]) if len(sys.argv) > 1 else 0.75; J = jobs(); rep = {}
    for l in open(M.HERE / "audio_report.jsonl", encoding="utf-8"): r = json.loads(l); rep[(r[0], r[1])] = r
    miss = [j for j in J if not M.path(*j).exists()]; low = sorted((rep[j] + [J[j]] for j in J if j in rep and rep[j][2] < lim), key=lambda r: r[2])
    print(f"{len(J)} felvétel kell, hiányzik {len(miss)}, jegyzett {sum(j in rep for j in J)}, {lim} alatt: {len(low)}")
    for r in low: print(f"{r[2]:5} {r[1]} {r[6]:8} {r[0]}  <- {r[3]}  ({r[5]} s)")
