"""VESUM szóalakok -> gyorsan tölthető szótár (tools/data/vesum.marisa). Csak ellenőrzéshez, az appba nem kerül."""
import bz2, sys, time
from pathlib import Path
import marisa_trie

D = Path(__file__).resolve().parent / "data"
t = time.time()
pairs, lemma, head = [], None, []
with bz2.open(D / "dict_corp_vis.txt.bz2", "rt", encoding="utf-8") as f:
    for i, l in enumerate(f):
        if i < 6:
            head.append(l.rstrip())
        p = l.split("#")[0].split()
        if len(p) < 2:
            continue
        if l[0] != " ":
            lemma = p[0]
        pairs.append((p[0], (lemma + "\t" + p[1]).encode("utf-8")))
print(len(pairs), "alak", round(time.time() - t), "s", *head, sep="\n", flush=True)
marisa_trie.BytesTrie(pairs).save(str(D / "vesum.marisa"))
print("kész", round(time.time() - t), "s", (D / "vesum.marisa").stat().st_size)
