"""Tananyag → app/public/data/*.json és a hangcsomagok.
  python build_data.py            adat, és a már kész hangokból csomag
  python build_data.py audio [n]  előbb legyártja a hiányzó hangokat n folyamattal
"""
import sys, re, json, hashlib, struct
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
import course as C
ROOT = Path(__file__).resolve().parents[1]; CONTENT = ROOT / "content"; OUT = ROOT / "app" / "public"
plain = lambda s: s.replace("\u0301", "")
def hid(*p): return hashlib.sha1("|".join(p).encode()).hexdigest()[:9]
say1 = lambda s: re.sub(r"\s*\([^)]*\)", "", s).split("/")[0].strip()
UK = re.compile(r"[а-яіїєґ]", re.I)
packs = {}
def add(pack, text, *voices):
    if not text or not UK.search(text): return
    for v in voices: packs.setdefault(pack, {}).setdefault((text, v), 1)
alt = lambda k: "fm"[k % 2]
SCORE, DROPPED = {}, []
def load_scores():
    """Mennyire értette a felismerő a felvételt (0–1). Az újravett rövid szónál az új pont számít, ha az új felvétel került be."""
    T = Path(__file__).parent
    for name, k in (("audio_report.jsonl", 2), ("audio_short.jsonl", 3)):
        if (T / name).exists():
            for l in (T / name).open(encoding="utf-8"):
                r = json.loads(l)
                if k == 2 or (r[3] or 0) >= 0.6: SCORE[(r[0], r[1])] = r[k]
def voice_for(t, v):
    """Ha ez a hang elkente a szót, a másik viszont tisztán mondja, a másikat adjuk."""
    o = "m" if v == "f" else "f"
    return o if SCORE.get((t, v), 1) < 0.6 and SCORE.get((t, o), 0) >= 0.75 else v
heard = lambda t: max(SCORE.get((t, v), 1) for v in "fm") >= 0.6

def units():
    out, seen = [], {}
    for f in sorted((CONTENT / "units").glob("u*.txt")):
        u, err, _ = C.parse(f)
        if err: print("HIBÁS, kihagyva:", f.name, err[:3]); continue
        p, items = u["id"], []
        for k, i in enumerate(u["items"]):
            i["id"] = hid(plain(i["uk"]).lower())
            if i["id"] in seen: print(f"  ismétlődik: {i['uk']} ({p}, {seen[i['id']]})"); continue
            seen[i["id"]] = p; items.append(i)
            add(p, i["uk"], "f", "m"); add(p, say1(i["uk"]), "f", "m"); add(p, i["ex"][0], alt(k))
        u["items"] = items
        for k, x in enumerate(u["patterns"]):
            x["id"] = "p" + hid(p, *x["uk"])
            for s in x["swaps"]: add(p, x["uk"][0] + s[0] + x["uk"][1], "m")
        for k, x in enumerate(u["drills"]): x["id"] = "d" + hid(p, *x["uk"], x["ok"]); add(p, x["uk"][0] + x["ok"] + x["uk"][1], alt(k))
        for k, e in enumerate(u["grammar"]["ex"]): add(p, e[0], alt(k))
        for d in u["dialogs"]:
            d["id"] = "t" + hid(p, d["title"])
            for t in d["turns"]:
                if t["who"] == "P": add(p, t["uk"], "f", "m")
                else:
                    for o in t["opts"]:
                        add(p, o["uk"], "m")
                        if o.get("react"): add(p, o["react"][0], "f", "m")
        for s in u["stories"]:
            s["id"] = "s" + hid(p, s["title"])
            for l in s["lines"]: add(p, l[0], s["voice"])
        out.append(u)
    return out

def lines(name):
    f = CONTENT / name
    return [l.rstrip() for l in f.read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("//")] if f.exists() else []
cols = lambda s: [c.strip() for c in re.split(r"\s*\|(?:\s+|$)", s)]
def pair(s): a, _, b = s.partition(" = "); return [a.strip(), b.strip()]

def alphabet():
    out = []
    for l in lines("alphabet.txt"):
        if l.startswith("#"): n, t, intro = cols(l[1:].strip())[:3]; out.append(dict(n=int(n), title=t, intro=intro, letters=[], read=[]))
        elif l.startswith("letter:"):
            c = cols(l[7:].strip()); ex = [pair(x) for x in c[3:] if " = " in x]; out[-1]["letters"].append(dict(up=c[0], hint=c[1], tip=c[2], ex=ex))
            for e in ex: add("letters", e[0], "f", "m")
        elif l.startswith("read:"): e = pair(l[5:]); out[-1]["read"].append(e); add("letters", e[0], "f", "m")
    return out
def sounds():
    ps, sp, sw, cur = [], [], [], None
    for l in lines("sounds.txt"):
        if l.startswith("# pair"): c = cols(l[1:].strip()); cur = dict(a=c[1], b=c[2], tip=c[3], pairs=[]); ps.append(cur); mode = 0; continue
        if l.startswith("# stresspair"): mode = 1; continue
        if l.startswith("# stresswords"): mode = 2; continue
        c = [x for x in cols(l) if " = " in x]; pr = [pair(x) for x in c]
        for e in pr: add("letters", e[0], "f", "m")
        if mode == 0:
            # Hasonló hangokat csak tisztán hallható felvétellel gyakoroltatunk.
            if all(heard(e[0]) for e in pr[:2]): cur["pairs"].append(pr[:2])
            else: DROPPED.append(" – ".join(e[0] for e in pr[:2]))
        elif mode == 1: sp.append(pr[:2])
        else: sw += pr
    return ps, sp, sw
def grammar():
    out = []
    for l in lines("grammar.txt"):
        if l.startswith("#"): c = cols(l[1:].strip()); out.append(dict(id=c[0], title=c[1], level=c[2], unit=c[3] if len(c) > 3 else "", blocks=[])); continue
        k, _, v = l.partition(":"); v = v.strip(); b = out[-1]["blocks"]
        if k in ("text", "tip"): b.append(dict(t=k, v=v))
        elif k == "table": b.append(dict(t="table", head=cols(v), rows=[]))
        elif k == "row": b[-1]["rows"].append(cols(v))
        elif k == "ex":
            e = pair(v); add("gram", e[0], alt(len(v)))
            if b and b[-1]["t"] == "ex": b[-1]["v"].append(e)
            else: b.append(dict(t="ex", v=[e]))
    return out
def phrasebook():
    out = []
    for l in lines("phrasebook.txt"):
        if l.startswith("#"): c = cols(l[1:].strip()); out.append(dict(id=c[0], title=c[1], emoji=c[2], lines=[])); continue
        who, _, v = l.partition(":"); c = cols(v.strip()); e = pair(c[0])
        out[-1]["lines"].append(dict(who=who.strip(), uk=e[0], hu=e[1], note=c[1] if len(c) > 1 else "")); add("phr", e[0], "m" if who == "say" else "f")
    return out
def zak():
    z, mode = dict(words=[], greetings=[], culture=[]), ""
    for l in lines("zakarpattia.txt"):
        if l.startswith("#"): mode = cols(l[1:].strip())[0]; continue
        if mode == "words": c = (cols(l) + [""] * 4)[:4]; z["words"].append(c); add("phr", c[0], "f")
        elif mode == "greetings": c = cols(l); e = pair(c[0]); z["greetings"].append([*e, c[1] if len(c) > 1 else ""]); add("phr", e[0], "f")
        elif l.startswith("tip:"): z["culture"].append(l[4:].strip())
    return z
def mystory():
    out = []
    for l in lines("mystory.txt"):
        if l.startswith("#"): c = cols(l[1:].strip()); out.append(dict(id=c[0], title=c[1], unit=c[2], lines=[])); continue
        c = cols(l); uk, hu = pair(c[0]); base = [re.search(r"\{([^}]*)\}", x) for x in (uk, hu)]
        sw = [[base[0][1], base[1][1]]] if all(base) else []
        if len(c) > 1 and c[1]: sw += [pair(x) for x in c[1].split(" ; ")]
        out[-1]["lines"].append(dict(uk=uk, hu=hu, swaps=sw))
        if sw:
            for s in sw: add("story", re.sub(r"\{[^}]*\}", s[0], uk), "m")
        else: add("story", uk, "m")
    return out
U = "нуль оди́н два три чоти́ри п’ять шість сім ві́сім де́в’ять де́сять одина́дцять двана́дцять трина́дцять чотирна́дцять п’ятна́дцять шістна́дцять сімна́дцять вісімна́дцять дев’ятна́дцять".split()
T = "- - два́дцять три́дцять со́рок п’ятдеся́т шістдеся́т сімдеся́т вісімдеся́т дев’яно́сто".split()
H = "- сто дві́сті три́ста чоти́риста п’ятсо́т шістсо́т сімсо́т вісімсо́т дев’ятсо́т".split()
def num(n, fem=False):
    if n == 0: return U[0]
    o = []
    if n >= 1000: k = n // 1000; o += ([num(k, True)] if k > 1 else []) + [form(k, "ти́сяча", "ти́сячі", "ти́сяч")]; n %= 1000
    if n >= 100: o.append(H[n // 100]); n %= 100
    if n >= 20: o.append(T[n // 10]); n %= 10
    if n: o.append({1: "одна́", 2: "дві"}.get(n, U[n]) if fem else U[n])
    return " ".join(o)
def form(n, a, b, c): return c if 10 < n % 100 < 20 else a if n % 10 == 1 else b if 2 <= n % 10 <= 4 else c
def numbers():
    N = "пе́рша дру́га тре́тя четве́рта п’я́та шо́ста сьо́ма во́сьма дев’я́та деся́та одина́дцята двана́дцята".split(); A = [w[:-1] + "у" if w != "тре́тя" else "тре́тю" for w in N]
    o = [[num(i), str(i), 0] for i in range(21)]
    o += [[num(i), str(i), 1] for i in (21, 23, 24, 25, 27, 30, 32, 34, 36, 38, 40, 41, 43, 45, 47, 49, 50, 52, 54, 56, 58, 60, 61, 63, 65, 67, 69, 70, 72, 74, 76, 78, 80, 82, 85, 87, 89, 90, 91, 93, 96, 99, 100)]
    o += [[num(i, True) + " " + form(i, "гри́вня", "гри́вні", "гри́вень"), f"{i} ₴", 2] for i in (12, 21, 25, 32, 38, 44, 50, 62, 75, 81, 90, 100, 115, 125, 140, 150, 180, 199, 210, 250, 265, 299, 320, 350, 380, 420, 450, 499, 500, 560, 630, 700, 750, 840, 990, 1000, 1200, 1500, 2000, 2300, 5000)]
    for i in range(12):
        h = i + 1; o.append([N[i] + " годи́на", f"{h}:00", 3]); p = h - 1 or 12
        o += [["пів на " + A[i], f"{p}:30", 3], ["чверть на " + A[i], f"{p}:15", 3], ["за чверть " + N[i], f"{p}:45", 3]]
        if i % 3 == 0: o += [[N[i] + " де́сять", f"{h}:10", 3], [N[i] + " со́рок", f"{h}:40", 3]]
    for x in o: add("num", x[0], "f", "m")
    return o
def dictionary(known):
    out, seen = [], set(known)
    for l in lines("dict.txt"):
        c = (cols(l) + [""] * 4)[:4]; k = plain(c[0]).lower()
        if k not in seen and c[1]: seen.add(k); out.append(c)
    return out

def pack_all(us):
    import make_audio as M
    d = OUT / "audio"; d.mkdir(parents=True, exist_ok=True); info, keep, miss = {}, set(), 0
    for pid, clips in packs.items():
        ix, blobs, at, put = {"f": {}, "m": {}}, [], 0, {}
        for (t, v) in clips:
            f = M.path(t, voice_for(t, v))
            if not f.exists(): f = M.path(t, v)
            if not f.exists(): miss += 1; continue
            if f not in put: b = f.read_bytes(); put[f] = [at, len(b)]; at += len(b); blobs.append(b)
            ix[v][t] = put[f]
        if not blobs: continue
        head = json.dumps(ix, ensure_ascii=False, separators=(",", ":")).encode(); data = struct.pack(">I", len(head)) + head + b"".join(blobs)
        name = f"{pid}-{hashlib.sha1(data).hexdigest()[:8]}.bin"; keep.add(name); info[pid] = dict(f=name, n=len(data))
        if not (d / name).exists(): (d / name).write_bytes(data)
    for f in d.glob("*.bin"):
        if f.name not in keep: f.unlink()
    print(f"hangcsomag: {len(info)}, {sum(x['n'] for x in info.values()) / 1e6:.1f} MB, hiányzó felvétel: {miss}")
    return info

if __name__ == "__main__":
    load_scores(); us = units(); ps, sp, sw = sounds()
    if DROPPED: print(f"kihagyott hangpár: {len(DROPPED)}, marad: {[len(x['pairs']) for x in ps]}")
    (ROOT / "cook/pairs_dropped.txt").write_text("\n".join(DROPPED), encoding="utf-8")
    ex = dict(alphabet=alphabet(), sounds=ps, stressPairs=sp, stressWords=sw, numbers=numbers(), grammar=grammar(), phrasebook=phrasebook(), stories=mystory(), zak=zak())
    if sys.argv[1:2] == ["audio"]:
        import make_audio as M
        jobs = list(dict.fromkeys(j for p in packs.values() for j in p)); r = M.run(jobs, int(sys.argv[2]) if len(sys.argv) > 2 else 4)
        print(f"új felvétel: {len(r)}, gyanús: {sum(x[2] < 0.75 for x in r)}, hibás: {sum(x[2] < 0 for x in r)}")
    info = pack_all(us); D = OUT / "data"; D.mkdir(parents=True, exist_ok=True)
    dump = lambda n, o: (D / n).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    body = json.dumps(us, ensure_ascii=False); dump("course.json", dict(v=hashlib.sha1(body.encode()).hexdigest()[:8], units=us, packs=info)); dump("extras.json", ex)
    dc = dictionary({plain(i["uk"]).lower() for u in us for i in u["items"]}); dump("dict.json", dc)
    import glosses as G
    # Végső szűrő: minden megszólaló szöveg hangsúlya és szavai a szótár szerint (szövegkörnyezet nélkül, gyors).
    bad = {}
    for t in dict.fromkeys(k[0] for p in packs.values() for k in p):
        for kind, msg in G.L.check_text(t, context=False):
            if kind in ("hangsúly", "kerülendő"): bad.setdefault(f"{kind}: {msg}", t)
    (ROOT / "cook" / "build_bad.txt").write_text("\n".join(f"{m}   « {t} »" for m, t in bad.items()), encoding="utf-8"); print(f"gyanús hangsúly: {len(bad)} (cook/build_bad.txt)")
    seen = [i["uk"] for u in us for i in u["items"]] + [i["ex"][0] for u in us for i in u["items"]] + [x["uk"][0] + s + x["uk"][1] for u in us for x in u["patterns"] for s, _ in x["swaps"]] + [t for t in (k[0] for p in packs.values() for k in p)]
    full = [(cols(l) + [""] * 4)[:3] for l in lines("dict.txt")]; xt = {plain(a).lower(): b for a, b in (cols(l)[:2] for l in lines("gloss_extra.txt"))}
    xt.update({plain(z[0]).lower(): z[2] + " (tájszó)" for z in zak()["words"] if " " not in z[0]})
    gf, miss = G.build(dict.fromkeys(seen), [(i["uk"], ", ".join(i["hu"][:3]), i["pos"]) for u in us for i in u["items"]], full, xt); dump("glosses.json", G.pack(gf))
    (ROOT / "cook" / "gloss_missing.txt").write_text("\n".join(f"{w} | {t}" for w, t in miss.items()), encoding="utf-8")
    print(f"koppintható szóalak: {len(gf)}, jelentés nélkül: {len(miss)}")
    print(f"{len(us)} egység, {sum(len(u['items']) for u in us)} elem, {len(dc)} szótári sor, {len(ex['phrasebook'])} helyzet, {len(ex['grammar'])} nyelvtani oldal")
