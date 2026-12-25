"""Az egységeken kívüli tananyag ellenőrzése: python check_extra.py grammar.txt [phrasebook.txt …]"""
import sys, re
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
import course as C, lexcheck as L
CY = re.compile(r"[\u0400-\u04FF]")
for name in sys.argv[1:]:
    e, w, n, seen = [], [], 0, set()
    for ln, l in enumerate((C.ROOT / "content" / name).read_text(encoding="utf-8").splitlines(), 1):
        if not l.strip() or l.startswith("//"): continue
        n += 1
        for p in C.uk_problems(l, f"{name}:{ln}"): e.append(p)
        # csak az ukrán darabok: cella, egyenlőségjel bal oldala
        for part in re.split(r"\s*\|\s*|\s=\s|\s;\s", l.split(":", 1)[-1] if re.match(r"^[a-z]+:", l) else l):
            if not CY.search(part): continue
            uk = " ".join(re.findall(r"[^\sA-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű]*[\u0400-\u04FF][^\sA-Za-záéíóöőúüű]*", part))
            for k, m in L.check_text(uk, context=len(uk.split()) > 2):
                if (k, m) in seen: continue
                seen.add((k, m)); (e if k in ("hangsúly", "kerülendő") else w).append(f"{name}:{ln} {k}: {m}   « {part.strip()[:80]} »")
    print(f"== {name}: {n} sor, hiba {len(e)}, figyelmeztetés {len(w)}")
    for x in e: print("  HIBA", x)
    for x in w[:60]: print("  figy", x)
