"""Koppintható szavak: minden, a tananyagban előforduló szóalakhoz szótári alak, magyar jelentés és nyelvtani címke.
A hangsúly alapján választunk az azonos írású alakok közt (се́стри / сестри́).
"""
import re
from pathlib import Path
from ukrainian_word_stress.stressify_ import _trie_value, _parse_dictionary_value
import lexcheck as L
ROOT = Path(__file__).resolve().parents[1]; A = "\u0301"
plain = lambda s: s.replace(A, "")
CASE = dict(v_naz=("Nom", "alanyeset"), v_rod=("Gen", "birtokos eset"), v_dav=("Dat", "részes eset"), v_zna=("Acc", "tárgyeset"), v_oru=("Ins", "eszközhatározó eset"), v_mis=("Loc", "helyhatározó eset"), v_kly=("Voc", "megszólítás"))
PER = {"s:1": "én", "s:2": "te", "s:3": "ő", "p:1": "mi", "p:2": "ti vagy ön", "p:3": "ők"}
PAST = {"m": "férfi", "f": "nő", "n": "semleges", "p": "többes szám"}
NEM = {"m": "hímnem", "f": "nőnem", "n": "semleges nem", "p": "többes szám"}
NAMES = {}
for x in """Марк=Márk;Олена=Olena;Марія=Marija;Василь=Vaszil;Богдан=Bohdan;Ганна=Hanna;Степан=Sztepan;Ярина=Jarina;Марійка=Marijka;Михайлик=Mihajlik;Іван=Ivan;Наталка=Natalka;Петро=Petro;Микола=Mikola;Андрій=Andrij;Оксана=Okszana;Юрій=Jurij;Тарас=Tarasz;Софія=Szofija;Миколай=Mikulás;Христос=Krisztus;Ісус=Jézus;Бог=Isten;Господь=az Úr;Мурко=Murko (macskanév);Мурчик=Murcsik (macskanév);Рекс=Rex;Ужгород=Ungvár;Мукачево=Munkács;Мукачеве=Munkács;Берегове=Beregszász;Берегово=Beregszász;Хуст=Huszt;Рахів=Rahó;Виноградів=Nagyszőlős;Тячів=Técső;Чоп=Csap;Синевир=Szinevér;Свалява=Szolyva;Перечин=Perecseny;Тиса=Tisza;Уж=Ung (folyó);Латориця=Latorca;Говерла=Hoverla;Карпати=Kárpátok;Закарпаття=Kárpátalja;Львів=Lviv;Київ=Kijev;Харків=Harkiv;Одеса=Odessza;Україна=Ukrajna;Угорщина=Magyarország;Будапешт=Budapest;Дебрецен=Debrecen;Європа=Európa;Польща=Lengyelország;Словаччина=Szlovákia;Німеччина=Németország;Шевченко=Sevcsenko;Різдво=karácsony;Великдень=húsvét;Дунай=Duna;Балатон=Balaton;Ніредьгаза=Nyíregyháza""".split(";"):
    k, v = x.split("="); NAMES[k] = v
def accents(form):
    """{hangsúlyos magánhangzó sorszáma: [UD-címkék halmaza]}"""
    v = _trie_value(L._s.dict, form.replace("’", "'"))
    out = {}
    if not v: return out
    for tags, acc in _parse_dictionary_value(v[0]):
        for a in acc:
            n = sum(c.lower() in L.VOW for c in form[:a]) - 1
            out.setdefault(n, []).append(set(tags))
    return out
def ud(tag):
    p = tag.split(":"); o = set()
    for c in p:
        if c in CASE: o.add("Case=" + CASE[c][0])
    if p[0] in ("noun", "adj") and "p" in p[1:4]: o.add("Number=Plur")
    elif p[0] in ("noun", "adj"): o.add("Number=Sing")
    o.add("upos=" + dict(noun="NOUN", verb="VERB", adj="ADJ", adv="ADV", numr="NUM").get(p[0], p[0].upper()))
    return o
def fits(tag, sets):
    """Összefér-e a VESUM-címke a hangsúlyszótár valamelyik címkéjével (csak a mindkettőben szereplő jegyek számítanak)."""
    u = ud(tag); k = {x.split("=")[0]: x for x in u}
    return any(all(k.get(t.split("=")[0], t) == t for t in s if t.split("=")[0] in ("Case", "Number", "upos")) for s in sets)
def info(form, lemma, tags):
    if form.lower() == lemma.lower(): return ""
    t0 = tags[0].split(":")
    if t0[0] == "verb":
        for t in tags:
            m = re.search(r":(pres|futr):([sp]:[123])", t)
            if m: return ("jelen idő, " if m[1] == "pres" else "jövő idő, ") + PER[m[2]]
            m = re.search(r":past:([mfnp])", t)
            if m: return "múlt idő, " + PAST[m[1]]
            m = re.search(r":impr:([sp]:[12])", t)
            if m: return "felszólítás, " + PER[m[1]]
            if ":impers" in t: return "kész állapot: meg van csinálva"
        return ""
    if t0[0] == "advp": return "közben: -va, -ve"
    ts = [t for t in tags if not re.search(r":rare|:arch", t)] or tags
    if len({c for t in ts for c in t.split(":") if c in CASE}) > 1: ts = [t for t in ts if "v_kly" not in t] or ts
    grp = {}
    for t in ts:
        p = t.split(":"); c = next((x for x in p if x in CASE), None)
        if not c: continue
        g = next((x for x in p[1:4] if x in ("m", "f", "n", "p")), "")
        key = ("többes szám" if g == "p" else NEM.get(g, "") if t0[0] == "adj" else "")
        l = grp.setdefault(key, [])
        if CASE[c][1] not in l: l.append(CASE[c][1])
    if not grp: return ""
    # Az azonos esetű nemeket összevonjuk: „hím- vagy semleges nem, birtokos eset”.
    by = {}
    for k, v in grp.items(): by.setdefault(tuple(v), []).append(k)
    o = []
    for v, ks in by.items(): o.append(", ".join(x for x in (" vagy ".join(k for k in ks if k), " vagy ".join(v)) if x))
    return "; ".join(o[:2])
PC = dict(noun="n", verb="v", adj="adj", adv="adv", prep="prep", conj="conj", part="part", intj="intj", numr="num", advp="v")
def compat(cls, pos, tag):
    p = pos.split(".")[0]
    return p == cls or (p == "pron" and ":pron" in tag) or (cls == "n" and ":pron" in tag and p == "n") or (p == "num" and cls in ("adj", "n")) or (p == "adv" and cls in ("part", "adv", "conj")) or (p == "part" and cls in ("adv", "conj", "intj"))
def build(texts, items, dic, extra):
    """texts: ukrán szövegek; items: [(uk, hu, pos)]; dic: [(uk, hu, pos)] gyakoriság szerint; extra: {lemma: magyar}"""
    ix = {}
    for r, src in ((0, items), (1, dic)):
        for k, (uk, hu, pos) in enumerate(src):
            key = re.sub(r"[.!?…]+$", "", plain(uk)).lower()
            if " " in key or not key: continue
            for one in key.split("/"): ix.setdefault(one, []).append((r + k / 1e5, re.sub(r"[.!?…]+$", "", uk).split("/")[0], hu, pos))
    forms, miss = {}, {}
    for s in texts:
        first = True
        for m in L.WORD.finditer(s):
            w = m.group(0); before = s[:m.start()].rstrip(); low = w.lower()
            start = not before or before[-1] in ".!?…–—:;«„“”\"»("
            if low in forms and not (w[0].isupper() and not start): continue
            p = plain(w); mk = L.mark(w); rs = L.readings(p)
            if not start and w[0].isupper(): rs = [x for x in rs if x[0][0].isupper()] or rs
            else: rs = [x for x in rs if x[0][0].islower()] or rs
            if mk is not None:
                ac = accents(p); sets = ac.get(mk)
                if sets and len(ac) > 1: rs = [x for x in rs if fits(x[1], sets)] or rs
            best = None
            for lem in dict.fromkeys(l.replace("'", "’") for l, _ in rs):
                tg = [t for l, t in rs if l.replace("'", "’") == lem]; cls = PC.get(tg[0].split(":")[0], "")
                if lem in NAMES: c = (0.5 if w[0].isupper() else 5, show(lem, w), NAMES[lem], lem, tg)
                else:
                    o = [(r + (0 if any(compat(PC.get(t.split(":")[0], ""), pos, t) for t in tg) else 3), uk, hu, lem, tg) for r, uk, hu, pos in ix.get(lem.lower(), [])]
                    c = min(o, key=lambda x: x[0]) if o else (8, stress(lem), extra[lem.lower()], lem, tg) if lem.lower() in extra else None
                    if c and c[0] < 8:
                        k = [t for t in tg if any(pos for r, uk, hu, pos in ix[lem.lower()] if uk == c[1] and compat(PC.get(t.split(":")[0], ""), pos, t))]
                        c = (*c[:4], k or tg)
                if c and (best is None or c[0] < best[0]): best = c
            own = [x for x in ix.get(p.lower(), [])]
            if own and (best is None or min(own)[0] < best[0] - 0.9): r, uk, hu, pos = min(own); best = (r, uk, hu, p, [""])
            if best is None and p.lower() in extra: best = (8, w.lower(), extra[p.lower()], p, [""])
            if best is None and w[0].isupper():
                nm = next((l for l, _ in L.readings(p) if l in NAMES), None)
                if nm: best = (0.5, stress(nm), NAMES[nm], nm, [t for l, t in L.readings(p) if l == nm])
            if best is None: miss.setdefault(low, s); continue
            forms[low] = (best[1], best[2], info(p, best[3], best[4]))
    return forms, miss
def stress(lem):
    o = L.stress_options(lem); return L.show(lem, {min(o)}) if o and sum(c in L.VOW for c in lem.lower()) > 1 else lem
def show(lem, w): return stress(lem)
def pack(forms):
    e, i, f, ei, ii = [], [], {}, {}, {}
    for w, (uk, hu, inf) in forms.items():
        a = ei.setdefault((uk, hu), len(ei)); b = ii.setdefault(inf, len(ii))
        if a == len(e): e.append([uk, hu])
        if b == len(i): i.append(inf)
        f[w] = [a, b]
    return dict(e=e, i=i, f=f)
