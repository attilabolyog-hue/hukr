"""A második ellenőrzés javaslatai egymás mellett: python fixlist.py 1 4 6"""
import sys
sys.stdout.reconfigure(encoding="utf-8")
from formstress import plain, nv, syl, entries
ids = {p[0]: p for p in (l.rstrip("\n").split("\t") for l in open("data/dict_ids.tsv", encoding="utf-8"))}
for n in sys.argv[1:]:
    print("== fix", n)
    for l in open(f"../content/dict/fix{n}.txt", encoding="utf-8"):
        p = l.rstrip("\n").split("\t") + [""] * 4; o = ids.get(p[0])
        if not p[0].isdigit(): print("ROSSZ SOR", l.strip()[:80]); continue
        w = ""
        if p[2] and nv(plain(p[2])) > 1:
            es = entries(plain(p[2]).lower()); s = set().union(*[x for _, x in es]) if es else None
            if s is None or syl(p[2]) not in s: w = f"  <<< adat: {s}"
        print(p[0], o[1] if o else "?", o[2] if o else "", "|", o[3] if o else "?", "=>", p[1] or "=", "|", p[2] or "=", w)
