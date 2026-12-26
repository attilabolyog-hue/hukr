"""Azonos írású, esettől vagy számtól függően más hangsúlyú főnévi alakok a tananyag folyó szövegében: python homograph.py"""
import re, sys, glob, collections
sys.stdout.reconfigure(encoding="utf-8")
from formstress import plain, nv, syl, entries, A
W = r"[А-Яа-яІіЇїЄєҐґ\u0301’'-]+"
G = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
def reading(t):
    if "upos=NOUN" not in t: return None
    c = next((x[5:] for x in t if x.startswith("Case=")), ""); n = next((x[7:] for x in t if x.startswith("Number=")), "")
    return c + n
for f in sorted(glob.glob("../content/units/*.txt") + ["../content/phrasebook.txt", "../content/mystory.txt", "../content/zakarpattia.txt"] + glob.glob("../content/grammar/*.txt")):
    for l in open(f, encoding="utf-8"):
        toks = re.findall(W, l)
        for i, t in enumerate(toks):
            p = plain(t)
            if A not in t or nv(p) < 2: continue
            by = collections.defaultdict(set)
            for tags, s in entries(p.lower()):
                r = reading(tags)
                if r: by[r] |= s
            if len({frozenset(v) for v in by.values()}) < 2: continue
            k = syl(t); G[p.lower()][k][" ".join(toks[max(0, i - 2):i + 2])] += 1; G[p.lower()]["by"] = by
for w in sorted(G):
    by = G[w].pop("by"); rd = collections.defaultdict(list)
    for r, s in by.items(): rd[tuple(sorted(s))].append(r.replace("Sing", "1").replace("Plur", "2"))
    print(f"## {w} ", "; ".join(f"{k}:{','.join(v)}" for k, v in rd.items()))
    for k, c in G[w].items(): print("  ", k, sum(c.values()), "| " + " | ".join(x for x, _ in c.most_common(5)))
