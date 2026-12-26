"""content/dict/partN.txt (magyar jelentések) + data/dict_todo.tsv (címszó, szófaj, alakok) → content/dict.txt
Sor: ukrán | magyar | szófaj | alakok
"""
import re, sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
import lexcheck as L
import formstress as F
ROOT = Path(__file__).resolve().parents[1]; A = "\u0301"
plain = lambda s: s.replace(A, "")
todo = {}
for l in open("data/dict_todo.tsv", encoding="utf-8"):
    c = l.rstrip("\n").split("\t"); todo[int(c[0])] = (c + [""] * 5)[:5]
gl, bad = {}, []
for f in sorted((ROOT / "content/dict").glob("part*.txt")):
    for k, l in enumerate(open(f, encoding="utf-8"), 1):
        c = [x.strip() for x in l.rstrip("\n").split("\t")]
        if len(c) < 2 or not c[0].isdigit(): bad.append((f.name, k, l.strip()[:60])); continue
        gl[int(c[0])] = (c[1], c[2] if len(c) > 2 else "")
# Második ellenőrzés javításai: sorszám, új jelentés (vagy „-” = törlés, üres = marad), új címszó (vagy üres), indok, új szófaj (vagy üres)
newpos = {}
for f in sorted((ROOT / "content/dict").glob("fix*.txt")):
    for k, l in enumerate(open(f, encoding="utf-8"), 1):
        c = [x.strip() for x in l.rstrip("\n").split("\t")]
        if len(c) < 2 or not c[0].isdigit() or int(c[0]) not in gl: bad.append((f.name, k, l.strip()[:60])); continue
        o = gl[int(c[0])]; gl[int(c[0])] = (c[1] or o[0], c[2] if len(c) > 2 and c[2] else o[1])
        if len(c) > 4 and c[4]: newpos[int(c[0])] = c[4]
nv = lambda s: sum(c in L.VOW for c in s.lower())
ids = []
out, seen, stat = [], {}, dict(drop=0, nostress=0, moved=0, cyr=0, dup=0)
for n in sorted(todo):
    if n not in gl: continue
    hu, fix = gl[n]; _, head, pos, forms, fr = todo[n]; pos = newpos.get(n, pos)
    if hu in ("-", "–", ""): stat["drop"] += 1; continue
    w = head.lstrip("?").rstrip("*"); moved = False
    if fix:
        fx = fix.replace("'", "’").strip().lstrip("?").rstrip("*")
        if plain(fx).lower() == plain(w).lower(): moved = fx != w; w = fx
        elif re.fullmatch(r"[А-Яа-яІіЇїЄєҐґ\u0301’ -]+", fx): w = fx; forms = ""
    if moved: stat["moved"] += 1
    # Ismeretlen vagy kétes hangsúlyú alakot nem tanítunk: inkább elhagyjuk.
    if nv(w) > 1 and A not in w: stat["nostress"] += 1
    fs = [x.strip() for x in re.split(r"[;,]\s*", forms) if x.strip()]
    forms = F.forms(w, pos, forms.replace("*", "").replace("?", ""))[0]
    if any(nv(x) > 1 and A not in x for x in re.findall(r"[а-яіїєґ’\u0301]+", forms)) or re.search(r"[а-яіїєґ]\?", forms): forms = ""
    # Tulajdonnév: nagybetűs alak, többes szám nélkül.
    if w[:1].isupper() and pos.startswith("n"): m = re.search(r"род\. ([^;]+)", forms); forms = f"род. {m[1][0].upper()}{m[1][1:]}" if m else ""
    if re.search(r"[а-яіїєґ]", hu, re.I): stat["cyr"] += 1
    hu = re.sub(r"\s+", " ", hu).replace("|", "/")
    key = (plain(w).lower(), pos)
    if key in seen: stat["dup"] += 1; continue
    seen[key] = 1; out.append((w, hu, pos, forms)); ids.append(n)
(ROOT / "content/dict.txt").write_text("\n".join(" | ".join(r) for r in out) + "\n", encoding="utf-8", newline="\n")
print(len(gl), "sorból", len(out), "szótári tétel;", stat, "rossz sor:", len(bad), bad[:5])
mis = [n for n in todo if n not in gl]; print("hiányzik:", len(mis), mis[:5])
(Path(__file__).parent / "data/dict_ids.tsv").write_text("".join(f"{n}\t{r[0]}\t{r[2]}\t{r[1]}\n" for n, r in zip(ids, out)), encoding="utf-8", newline="\n")
