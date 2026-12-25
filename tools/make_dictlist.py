"""Gyakorisági lista (uk_50k) → szótári címszavak hangsúllyal és alakokkal; a magyar jelentést az ügynökök írják.
Kimenet: tools/data/dict_todo.tsv  sorszám, ékezetes címszó, szófaj, alakok, gyakoriság
"""
import re, sys, bz2, collections
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
import lexcheck as L
D = Path("data"); N = int(sys.argv[1]) if len(sys.argv) > 1 else 10000
SKIP = re.compile(r":(bad|subst|vulg|obsc|arch|slang|rare|alt)\b|prop|abbr|fname|lname|pname|geo")
freq, pos, tags = collections.Counter(), {}, collections.defaultdict(dict)
LET = re.compile(r"^[а-яіїєґ'’-]{2,}$")
want = {}
for l in open(D / "uk_50k.txt", encoding="utf-8"):
    w, n = l.split(); 
    if LET.match(w): want[w.replace("’", "'")] = int(n)
P = {"noun": "n", "verb": "v", "adj": "adj", "adv": "adv", "prep": "prep", "conj": "conj", "part": "part", "intj": "intj", "numr": "num", "noninfl": "adv"}
form_lem = collections.defaultdict(set)
table = collections.defaultdict(list)
lemma = None
with bz2.open(D / "dict_corp_vis.txt.bz2", "rt", encoding="utf-8") as f:
    for l in f:
        p = l.split("#")[0].split()
        if len(p) < 2: continue
        if l[0] != " ": lemma, ltag = p[0], p[1]
        if SKIP.search(p[1]) or SKIP.search(ltag) or lemma[0].isupper(): continue
        t = p[1].split(":")[0]
        if t not in P: continue
        g = re.search(r":([mfnps])(:|$)", ltag) if t == "noun" else None
        key = (lemma, t)
        table[key].append((p[0], p[1]))
        if p[0] in want: form_lem[p[0]].add(key)
# egy alak gyakoriságát a lehetséges címszavai közt osztjuk el
for w, ks in form_lem.items():
    best = [k for k in ks if k[0] == w] or list(ks)
    for k in ks: freq[k] += want[w] / len(ks) * (1.5 if k in best else 0.6)
def pick(forms, *pats):
    for w, t in forms:
        if all(re.search(x, t) for x in pats) and not SKIP.search(t): return w
def st(w):
    w = w.replace("'", "’"); v = sum(c in L.VOW for c in w.lower())
    if v < 2: return w
    o = L.stress_options(w)
    if not o: return "?" + w
    if len(o) > 1:
        ls = L.lil(w); k = L.mark(ls.split()[0]) if ls else None
        return L.show(w, {k if k in o else min(o)}) + ("*" if True else "")
    return L.show(w, o)
rows = []
for (lem, t), n in freq.most_common():
    fs = table[(lem, t)]; forms = ""; ps = P[t]
    if t == "noun":
        g = next((re.search(r":([mfnp])(?::|$)", x)[1] for w, x in fs if w == lem and re.search(r":([mfnp])(?::|$)", x)), None)
        if not g: continue
        ps = "n." + {"m": "m", "f": "f", "n": "n", "p": "pl"}[g]
        pl = pick(fs, r":p:v_naz"); ge = pick(fs, rf":{g}:v_rod")
        forms = " ".join(x for x in ((f"род. {st(ge)}" if ge and g == "m" else ""), (f"мн. {st(pl)}" if pl and g != "p" and pl != lem else "")) if x)
        forms = forms.replace(" мн.", "; мн.")
    elif t == "verb":
        a, b, c = pick(fs, r"(pres|futr):s:1"), pick(fs, r"(pres|futr):s:2"), pick(fs, r"(pres|futr):p:3")
        if a and b and c: forms = f"я {st(a)}, ти {st(b)}, вони́ {st(c)}"
        ps = "v" if any(":imperf" in x for w, x in fs) else "v.p"
    elif t == "adj":
        f1, n1 = pick(fs, r":f:v_naz"), pick(fs, r":n:v_naz")
        if re.search(r"pron|numr", " ".join(x for w, x in fs[:3])): ps = "pron"
        if f1 and n1: forms = f"{st(f1)}, {st(n1)}"
    rows.append((st(lem), ps, forms, round(n)))
    if len(rows) >= N: break
with open(D / "dict_todo.tsv", "w", encoding="utf-8", newline="\n") as f:
    for i, r in enumerate(rows, 1): f.write("\t".join(map(str, (i, *r))) + "\n")
print(len(rows), "címszó; kétes hangsúly:", sum("*" in r[0] for r in rows), "ismeretlen hangsúly:", sum("?" in r[0] for r in rows))
for r in rows[:12] + rows[1000:1012] + rows[5000:5012] + rows[-12:]: print(r)
