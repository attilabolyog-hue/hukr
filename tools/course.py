"""Tananyag feldolgozó és ellenőrző.

Használat (Python 3.12):
  python C:/Hukr/tools/course.py check u07 u08      hibák és figyelmeztetések
  python C:/Hukr/tools/course.py check all
"""
import re, sys, unicodedata
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
UNITS = ROOT / "content" / "units"
ACUTE = "\u0301"
VOW = "аеєиіїоуюяАЕЄИІЇОУЮЯ"
UK = "абвгґдеєжзиіїйклмнопрстуфхцчшщьюя"
WORD = re.compile(rf"[{UK}{UK.upper()}{ACUTE}’]+(?:-[{UK}{UK.upper()}{ACUTE}’]+)*")
AFFIX = re.compile(rf"(?<![{UK}{UK.upper()}{ACUTE}’-])-[{UK}’]+|(?<![{UK}{UK.upper()}{ACUTE}’])[{UK}{ACUTE}’]+-(?![{UK}{UK.upper()}])")
POS = {"n.m", "n.f", "n.n", "n.pl", "v", "adj", "adv", "pron", "num", "prep", "conj", "part", "intj", "phr"}
EMOJI_OK = re.compile(r"^[^\w\s|=]+$")


def plain(s):
    return s.replace(ACUTE, "")


def words(s):
    return WORD.findall(s)


def uk_problems(s, where):
    """Betű- és hangsúlyszabályok egy ukrán szövegen."""
    out = []
    if re.search(r"[ыэёъЫЭЁЪ]", s):
        out.append(f"{where}: orosz betű: {s}")
    for t in re.findall(rf"[^\s.,!?…:;«»„”“\"()\-–/{{}}]+", s):
        has_c = re.search(r"[\u0400-\u04FF]", t)
        has_l = re.search(r"[A-Za-z]", t)
        if has_c and has_l:
            out.append(f"{where}: latin betű ukrán szóban: {t!r}")
        if has_c and re.search(r"['`ʼ′]", t):
            out.append(f"{where}: rossz aposztróf (’ kell): {t}")
    for w in words(AFFIX.sub(" ", s)):
        for part in w.split("-"):
            v = sum(ch in VOW for ch in part)
            a = part.count(ACUTE)
            if v >= 2 and a != 1:
                out.append(f"{where}: {a} hangsúly a többtagú szón: {part}  « {s} »")
            if v < 2 and a:
                out.append(f"{where}: hangsúly egytagú szón: {part}")
            for m in re.finditer(ACUTE, part):
                if m.start() == 0 or part[m.start() - 1] not in VOW:
                    out.append(f"{where}: hangsúly nem magánhangzón: {part}")
    return out


class Unit(dict):
    pass


def split_eq(s, where, err):
    if s.count(" = ") != 1:
        err.append(f"{where}: pontosan egy ' = ' kell: {s}")
        a, _, b = s.partition(" = ")
        return a.strip(), b.strip()
    a, b = s.split(" = ")
    return a.strip(), b.strip()


def slot(s):
    m = re.fullmatch(r"([^{}]*)\{([^{}]+)\}([^{}]*)", s)
    return m.groups() if m else None


def parse(path):
    err, warn = [], []
    u = Unit(id=path.stem, goal="", grammar=dict(title="", rule="", head=[], rows=[], ex=[], trap=""),
             items=[], patterns=[], drills=[], dialogs=[], stories=[])
    sec = None
    text = unicodedata.normalize("NFC", path.read_text(encoding="utf-8"))
    # NFC az ukrán magánhangzó + ékezet párt nem vonja össze, a й/ї viszont egységes lesz.
    for n, raw in enumerate(text.split("\n"), 1):
        line = raw.strip().lstrip("\ufeff")
        w = f"{path.stem}:{n}"
        if not line or line.startswith("//"):
            continue
        if line.startswith("## "):
            parts = [x.strip() for x in line[3:].split("|")]
            sec = parts[0].lower()
            if sec == "dialog":
                if len(parts) != 5 or parts[4] not in ("f", "m"):
                    err.append(f"{w}: párbeszéd fejléc: ## dialog | cím | helyzet | feladat | f vagy m")
                    parts += [""] * 5
                u["dialogs"].append(dict(title=parts[1], scene=parts[2], task=parts[3], voice=parts[4] or "f", turns=[]))
            elif sec == "story":
                if len(parts) != 3 or parts[2] not in ("f", "m"):
                    err.append(f"{w}: történet fejléc: ## story | cím | f vagy m")
                    parts += [""] * 3
                u["stories"].append(dict(title=parts[1], voice=parts[2] or "f", lines=[], q=[]))
            elif sec not in ("grammar", "items", "patterns", "drills"):
                err.append(f"{w}: ismeretlen szakasz: {sec}")
            continue
        if line.startswith("# "):
            p = [x.strip() for x in line[2:].split("|")]
            if len(p) != 4 or p[2] not in ("A0", "A1", "A2", "B1") or not p[3].isdigit():
                err.append(f"{w}: fejléc: # uNN | cím | szint | hét")
            else:
                u.update(id=p[0], title=p[1], level=p[2], week=int(p[3]))
                if p[0] != path.stem:
                    err.append(f"{w}: az azonosító nem egyezik a fájlnévvel")
            continue
        if sec is None:
            if line.startswith("goal:"):
                u["goal"] = line[5:].strip()
            else:
                err.append(f"{w}: szakasz előtti sor: {line[:60]}")
            continue
        if sec == "grammar":
            k, _, v = line.partition(":")
            v = v.strip()
            g = u["grammar"]
            if k in ("title", "rule", "trap"):
                g[k] = (g[k] + " " + v).strip()
            elif k == "table":
                g["head"] = [x.strip() for x in v.split("|")]
            elif k == "row":
                r = [x.strip() for x in v.split("|")]
                if g["head"] and len(r) != len(g["head"]):
                    err.append(f"{w}: a sor {len(r)} oszlop, a fejléc {len(g['head'])}")
                for c in r:
                    err += uk_problems(c, w)
                g["rows"].append(r)
            elif k == "ex":
                a, b = split_eq(v, w, err)
                err += uk_problems(a, w)
                g["ex"].append([a, b])
            else:
                err.append(f"{w}: ismeretlen nyelvtani sor: {line[:60]}")
        elif sec == "items":
            c = [x.strip() for x in line.split("|")]
            if len(c) != 8:
                err.append(f"{w}: {len(c)} oszlop 8 helyett: {line[:80]}")
                continue
            uk, hu, pos, forms, exu, exh, emo, note = c
            if pos not in POS:
                err.append(f"{w}: ismeretlen szófaj: {pos}")
            for t in (uk, forms, exu):
                err += uk_problems(t, w)
            if not (uk and hu and exu and exh):
                err.append(f"{w}: hiányzó mező: {line[:80]}")
            if plain(uk).lower().strip(" .!?") == plain(exu).lower().strip(" .!?"):
                warn.append(f"{w}: a példa azonos az elemmel: {uk}")
            if emo and (not EMOJI_OK.match(emo) or len(emo) > 8):
                err.append(f"{w}: az emoji oszlopban más van: {emo}")
            u["items"].append(dict(uk=uk, hu=[x.strip() for x in hu.split(" ; ")], pos=pos, forms=forms,
                                   ex=[exu, exh], emoji=emo, note=note))
        elif sec == "patterns":
            c = [x.strip() for x in line.split("|")]
            if len(c) != 2:
                err.append(f"{w}: minta: mondat = fordítás | cserék")
                continue
            a, b = split_eq(c[0], w, err)
            sa, sb = slot(a), slot(b)
            if not sa or not sb:
                err.append(f"{w}: mindkét oldalon egy {{hely}} kell: {c[0]}")
                continue
            sw = []
            for s in c[1].split(" ; "):
                x, y = split_eq(s, w, err)
                err += uk_problems(x, w)
                sw.append([x, y])
            err += uk_problems(a, w)
            if not 3 <= len(sw) <= 6:
                warn.append(f"{w}: {len(sw)} csere (4–5 kell)")
            u["patterns"].append(dict(uk=[sa[0], sa[2]], hu=[sb[0], sb[2]], swaps=[[sa[1], sb[1]]] + sw))
        elif sec == "drills":
            c = [x.strip() for x in line.split("|")]
            if len(c) != 3:
                err.append(f"{w}: feladat: mondat {{jó}} = fordítás | rossz ; rossz | ok")
                continue
            a, b = split_eq(c[0], w, err)
            sa = slot(a)
            wrong = [x.strip() for x in c[1].split(" ; ")]
            if not sa:
                err.append(f"{w}: egy {{jó alak}} kell: {a}")
                continue
            for x in [a] + wrong:
                err += uk_problems(x, w)
            if sa[1] in wrong or len(set(wrong)) != len(wrong) or not 1 <= len(wrong) <= 3:
                err.append(f"{w}: hibás rossz válaszok: {wrong}")
            u["drills"].append(dict(uk=[sa[0], sa[2]], hu=b.replace("{", "").replace("}", ""), ok=sa[1], wrong=wrong, why=c[2]))
        elif sec == "dialog":
            d = u["dialogs"][-1]
            k, body = line[:2], line[2:].strip()
            if k == "P:":
                a, b = split_eq(body, w, err)
                err += uk_problems(a, w)
                d["turns"].append(dict(who="P", uk=a, hu=b))
            elif k in ("M:", "O:"):
                main, _, react = body.partition(">>")
                cue, arrow, rest = main.partition("=>")
                if not arrow:
                    err.append(f"{w}: hiányzik a => : {line[:70]}")
                    continue
                c = [x.strip() for x in rest.split("|")]
                if len(c) != 2:
                    err.append(f"{w}: kell: jelzés => minta = fordítás | kulcsszavak")
                    continue
                a, b = split_eq(c[0], w, err)
                keys = [x.strip() for x in c[1].split(" ; ") if x.strip()]
                err += uk_problems(a, w)
                for x in keys:
                    if plain(x).lower() not in plain(a).lower():
                        err.append(f"{w}: a kulcsszó nincs a mintában: {x}")
                o = dict(cue=cue.strip(), uk=a, hu=b, keys=keys)
                if react.strip():
                    ra, rb = split_eq(react.strip(), w, err)
                    err += uk_problems(ra, w)
                    o["react"] = [ra, rb]
                if k == "M:":
                    d["turns"].append(dict(who="M", opts=[o]))
                elif d["turns"] and d["turns"][-1]["who"] == "M":
                    d["turns"][-1]["opts"].append(o)
                else:
                    err.append(f"{w}: O: csak M: után állhat")
            else:
                err.append(f"{w}: párbeszéd sor P:, M: vagy O: legyen: {line[:60]}")
        elif sec == "story":
            s = u["stories"][-1]
            if line.startswith("q:"):
                c = [x.strip() for x in line[2:].split("|")]
                if len(c) != 4:
                    err.append(f"{w}: kérdés: q: kérdés | jó | rossz | rossz")
                else:
                    s["q"].append(c)
            else:
                a, b = split_eq(line, w, err)
                err += uk_problems(a, w)
                s["lines"].append([a, b])
    g = u["grammar"]
    n = len(u["items"])
    if not u.get("title") or not u["goal"]:
        err.append(f"{path.stem}: hiányzik a fejléc vagy a goal")
    if not (g["title"] and g["rule"] and g["ex"] and g["trap"]):
        err.append(f"{path.stem}: hiányos nyelvtan (title, rule, ex, trap)")
    if len(g["rule"].split()) > 75:
        warn.append(f"{path.stem}: a szabály {len(g['rule'].split())} szó (max 60)")
    if not 34 <= n <= 44:
        warn.append(f"{path.stem}: {n} elem (36–42 kell)")
    if n and sum(i["pos"] == "phr" for i in u["items"]) < 0.42 * n:
        warn.append(f"{path.stem}: kevés a kifejezés: {sum(i['pos'] == 'phr' for i in u['items'])}/{n}")
    if not 5 <= len(u["patterns"]) <= 7:
        warn.append(f"{path.stem}: {len(u['patterns'])} minta (5–6 kell)")
    if len(u["drills"]) < 8:
        warn.append(f"{path.stem}: {len(u['drills'])} feladat (8 kell)")
    if not u["dialogs"] or not u["stories"]:
        err.append(f"{path.stem}: párbeszéd és történet is kell")
    for d in u["dialogs"]:
        if not 7 <= len(d["turns"]) <= 14:
            warn.append(f"{path.stem}: a párbeszéd {len(d['turns'])} forduló: {d['title']}")
        if d["turns"] and d["turns"][0]["who"] != "P":
            err.append(f"{path.stem}: a párbeszéd P:-vel kezdődjön")
        for a, b in zip(d["turns"], d["turns"][1:]):
            if a["who"] == b["who"] == "M":
                warn.append(f"{path.stem}: két M: egymás után (O: kellene?): {b['opts'][0]['uk']}")
    for s in u["stories"]:
        if not 7 <= len(s["lines"]) <= 14 or len(s["q"]) != 3:
            warn.append(f"{path.stem}: történet {len(s['lines'])} mondat, {len(s['q'])} kérdés")
    seen = {}
    for i in u["items"]:
        k = plain(i["uk"]).lower()
        if k in seen:
            err.append(f"{path.stem}: kétszer szerepel: {i['uk']}")
        seen[k] = 1
    return u, err, warn


def unit_texts(u):
    """Minden ukrán szöveg egy egységből: (szöveg, szerep, hely)."""
    for i in u["items"]:
        yield i["uk"], "item", i["uk"]
        yield i["ex"][0], "ex", i["uk"]
        if i["forms"]:
            yield i["forms"], "forms", i["uk"]
    for p in u["patterns"]:
        for s, _ in p["swaps"]:
            yield p["uk"][0] + s + p["uk"][1], "pattern", s
    for d in u["drills"]:
        yield d["uk"][0] + d["ok"] + d["uk"][1], "drill", d["ok"]
    for a, _ in u["grammar"]["ex"]:
        yield a, "grammar", ""
    for r in u["grammar"]["rows"]:
        for c in r:
            if re.search(r"[\u0400-\u04FF]", c):
                yield c, "table", ""
    for d in u["dialogs"]:
        for t in d["turns"]:
            if t["who"] == "P":
                yield t["uk"], "P" + d["voice"], d["title"]
            else:
                for o in t["opts"]:
                    yield o["uk"], "M", d["title"]
                    if "react" in o:
                        yield o["react"][0], "P" + d["voice"], d["title"]
    for s in u["stories"]:
        for a, _ in s["lines"]:
            yield a, "story" + s["voice"], s["title"]


def main():
    ids = sys.argv[2:] or ["all"]
    files = sorted(UNITS.glob("u*.txt")) if ids == ["all"] else [UNITS / f"{i}.txt" for i in ids]
    try:
        import lexcheck  # szótári ellenőrzés, ha elérhető
    except Exception as e:  # noqa: BLE001
        lexcheck = None
        print("(szótári ellenőrzés nem elérhető:", type(e).__name__, e, ")")
    bad = 0
    for f in files:
        if not f.exists():
            print(f"{f.stem}: NINCS ILYEN FÁJL")
            bad += 1
            continue
        u, err, warn = parse(f)
        if lexcheck:
            e2, w2 = lexcheck.check_unit(u)
            err += e2
            warn += w2
        bad += len(err)
        print(f"== {f.stem} {u.get('title','')}: {len(u['items'])} elem, {len(u['patterns'])} minta, "
              f"{len(u['drills'])} feladat, {len(u['dialogs'])} párbeszéd, {len(u['stories'])} történet | "
              f"HIBA {len(err)}, figyelmeztetés {len(warn)}")
        for x in err[:60]:
            print("  HIBA", x)
        for x in warn[:60]:
            print("  figy", x)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
