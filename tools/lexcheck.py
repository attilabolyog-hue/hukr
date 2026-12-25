"""Szótári ellenőrzés: létező szóalak, hangsúly, nem, orosz és rossz alakok, ismeretlen szavak aránya.

Források: VESUM (tools/data/vesum.marisa), ukrainian-word-stress szótár, lilstressor (szövegkörnyezet).
"""
import re, sys
from functools import lru_cache
from pathlib import Path

import marisa_trie
from ukrainian_word_stress import Stressifier, StressSymbol, Disambiguation

ROOT = Path(__file__).resolve().parent.parent
D = Path(__file__).resolve().parent / "data"
ACUTE = "\u0301"
VOW = "аеєиіїоуюя"
UK = "абвгґдеєжзиіїйклмнопрстуфхцчшщьюя"
WORD = re.compile(rf"[{UK}{UK.upper()}{ACUTE}’]+(?:-[{UK}{UK.upper()}{ACUTE}’]+)*")

_v = marisa_trie.BytesTrie()
_v.mmap(str(D / "vesum.marisa"))
_s = Stressifier(stress_symbol=StressSymbol.CombiningAcuteAccent, on_ambiguity="all",
                 disambiguation=Disambiguation.Dictionary)

# Saját kivételek: a szótárak hibásan vagy sehogy sem ismerik, kézzel ellenőrizve.
OK_FILE = D / "ok_words.txt"
OK = {x.strip() for x in OK_FILE.read_text(encoding="utf-8").splitlines() if x.strip()} if OK_FILE.exists() else set()


@lru_cache(None)
def readings(w):
    """[(lemma, tags)] egy ékezet nélküli szóalakra; kis- és nagybetűvel is."""
    w = w.replace("’", "'")
    out = []
    for f in dict.fromkeys((w, w.lower(), w.lower().capitalize())):
        out += [tuple(b.decode().split("\t")) for b in _v.get(f, [])]
    return out


@lru_cache(None)
def stress_options(w):
    """A szótár szerint lehetséges hangsúlyos magánhangzó-sorszámok (0-tól). Üres: nincs a szótárban."""
    for f in dict.fromkeys((w, w.lower(), w.lower().capitalize())):
        s = _s(f)
        pos, v = set(), -1
        for i, ch in enumerate(s):
            if ch.lower() in VOW:
                v += 1
            elif ch == ACUTE:
                pos.add(v)
        if pos:
            return pos
    return set()


def mark(w):
    v = -1
    for ch in w:
        if ch.lower() in VOW:
            v += 1
        elif ch == ACUTE:
            return v
    return None


_lil = None


def lil(text):
    global _lil
    if _lil is None:
        from lilstressor import OnnxStressor
        _lil = OnnxStressor.from_pretrained("skypro1111/lilstressor-uk")
    return _lil.stress(text)


BAD = re.compile(r":(bad|subst|vulg|obsc)\b")
# Végződések és igekötők a magyarázatokban (-ові, пере-): nem szavak.
AFFIX = re.compile(rf"(?<![{UK}{UK.upper()}{ACUTE}’-])-[{UK}’]+|(?<![{UK}{UK.upper()}{ACUTE}’])[{UK}{ACUTE}’]+-(?![{UK}{UK.upper()}])")
# Névmások, amelyeknél elöljáró után előrecsúszik a hangsúly: мене́, de до ме́не.
SHIFT = {"мене": 0, "тебе": 0, "себе": 0, "кого": 0, "чого": 0, "того": 0, "цього": 0, "всього": 0, "усього": 1}
LOC = {"кому": 0, "чому": 0, "тому": 0, "цьому": 0, "всьому": 0, "усьому": 1}
FIXED = {"мені": 1, "тобі": 1, "собі": 1, "його": 1, "її": 1}
# Gyakori homográfok, amelyeket a hangsúlyszótár csak a ritkább alakkal ismer (kézzel ellenőrizve).
PREF = {"коли": 1, "ніколи": 1, "нічого": 1, "нікого": 1, "нічому": 1, "нікому": 1, "нічим": 1, "усе": 1, "уже": 1, "іди": 1, "іду": 1, "поклади": 2,
        "воду": 0, "алло": 1, "новий": 1, "світить": 0, "вари": 1, "бери": 1, "аби": 1, "жили": 1, "дітьми": 1, "взяла": 1, "гірко": 0, "мета": 1, "повернешся": 1, "повернеться": 1, "повернемося": 1, "повернетеся": 1, "повернуться": 1, "повернеш": 1, "поверне": 1, "синку": 0,
        "почуваюся": 2, "почуваєшся": 2, "почувається": 2, "почувайся": 2, "почувайтеся": 2, "відбувається": 2,
        "потяг": 0, "потяга": 0, "потягу": 0, "потязі": 0, "потягом": 0, "потяги": 0, "потягів": 0}
NUM24 = {"два", "дві", "три", "чотири", "обидва", "обидві"}
PREP = set("у в до від для без біля про за на через з із зі після крім навколо замість коло проти серед між під над перед о об по при поза окрім щодо заради".split())
LPREP = set("у в на по при о об".split())


def check_text(s, where="", context=True):
    """[(súly, üzenet)] egy ukrán szövegre."""
    out, doubt = [], []
    s = AFFIX.sub(" ", s)
    prev = ""
    for n, w in enumerate(WORD.findall(s)):
        p = w.replace(ACUTE, "")
        low, before, prev = p.lower(), prev, p.lower()
        want = None
        if low in SHIFT:
            want = SHIFT[low] if before in PREP else sum(c in VOW for c in low) - 1
        elif low in LOC:
            want = LOC[low] if before in LPREP else sum(c in VOW for c in low) - 1
        elif low in FIXED:
            want = FIXED[low]
        elif low in PREF:
            want = PREF[low]
        elif low == "рази":
            want = 0 if before in NUM24 else 1
        elif low in ("одного", "одному", "одним") and before in ("один", "одне", "одна"):
            want = 0
        if low == "нічого" and re.match(r"\s+[а-яіїєґ\u0301]+т[иь]\b", s[s.find(w) + len(w):]):
            want = 0  # „ні́чого роби́ти”: nincs mit csinálni
        if want is not None:
            if mark(w) is not None and mark(w) != want:
                out.append(("hangsúly", f"{w}: itt {show(p, {want})} kell"))
            continue
        if p in OK or p.lower() in OK or w in OK or w.lower() in OK:
            continue
        r = readings(p)
        parts = w.split("-")
        if not r and len(parts) > 1 and all(readings(x.replace(ACUTE, "")) for x in parts):
            r = [("", "")]
        if not r:
            out.append(("ismeretlen", w))
        elif all(BAD.search(t) for _, t in r):
            out.append(("kerülendő", w))
        for part in parts:
            pp = part.replace(ACUTE, "")
            if sum(c.lower() in VOW for c in pp) < 2:
                continue
            opts, m = stress_options(pp), mark(part)
            if m is None:
                continue
            if not opts:
                doubt.append((n, part, "nincs a hangsúlyszótárban"))
            elif m not in opts:
                out.append(("hangsúly", f"{part} (szótár: {show(pp, opts)})"))
            elif len(opts) > 1:
                doubt.append((n, part, f"két hangsúly lehet: {show(pp, opts)}"))
    if doubt and context:
        try:
            ls = [x for x in WORD.findall(lil(s.replace(ACUTE, "")))]
            ws = WORD.findall(s)
            if len(ls) == len(ws):
                for n, part, why in doubt:
                    k = ws[n].split("-").index(part) if part in ws[n].split("-") else 0
                    lp = ls[n].split("-")
                    lm = mark(lp[k]) if k < len(lp) else None
                    if lm is not None and lm != mark(part):
                        out.append(("hangsúly?", f"{part}: {why}; a gép szerint itt {lp[k]}"))
        except Exception as e:  # noqa: BLE001
            out.append(("gép", f"lilstressor hiba: {type(e).__name__} {e}"))
    return out


def show(p, opts):
    out, v = "", -1
    for ch in p:
        out += ch
        if ch.lower() in VOW:
            v += 1
            if v in opts:
                out += ACUTE
    return out


GEN = {"n.m": "m", "n.f": "f", "n.n": "n", "n.pl": "p"}


def lemmas(s):
    """Lemmahalmazok szavanként."""
    for w in WORD.findall(s):
        p = w.replace(ACUTE, "")
        yield w, {l.replace("'", "’").lower() for l, _ in readings(p)} or {p.lower()}


_known = None


def known_upto(n):
    """A lexicon.txt 1..n egységeinek lemmái."""
    global _known
    f = ROOT / "content" / "lexicon.txt"
    if _known is None:
        _known = {}
        if f.exists():
            u = 0
            for l in f.read_text(encoding="utf-8").splitlines():
                m = re.match(r"# u(\d+)", l)
                if m:
                    u = int(m[1])
                    _known[u] = set()
                elif l[:2] in ("w:", "p:") and u:
                    for _, ls in lemmas(l[2:]):
                        _known[u] |= ls
    out = set()
    for k, v in _known.items():
        if k <= n:
            out |= v
    return out


def check_unit(u):
    import course
    err, warn, seen = [], [], set()
    uid = u["id"]
    for text, role, where in course.unit_texts(u):
        for kind, msg in check_text(text):
            if (kind, msg) in seen:
                continue
            seen.add((kind, msg))
            line = f"{uid} [{role}] {kind}: {msg}   « {text} »"
            (err if kind in ("hangsúly", "kerülendő") else warn).append(line)
        if role == "M" or role == "pattern":
            ws = [w.replace(ACUTE, "") for w in WORD.findall(text)]
            if any(w.lower() == "я" for w in ws):
                for w in ws:
                    r = readings(w)
                    if r and all(":past:f" in t for _, t in r):
                        err.append(f"{uid} [{role}] nőnemű múlt idő a tanuló szájában: {w}   « {text} »")
    for i in u["items"]:
        if i["pos"] in GEN and " " not in i["uk"]:
            r = [t for _, t in readings(i["uk"].replace(ACUTE, "")) if t.startswith("noun")]
            g = GEN[i["pos"]]
            if r and not any(re.search(rf":{g}(:|$)", t) for t in r):
                err.append(f"{uid} [item] nem egyezik a nem: {i['uk']} {i['pos']} (szótár: {r[0]})")
    n = int(re.sub(r"\D", "", uid) or 0)
    kn = known_upto(n)
    if kn:
        for i in u["items"]:
            for _, ls in lemmas(i["uk"] + " " + i["forms"]):
                kn |= ls
        for name, texts in [("párbeszéd", [x for x, r, _ in course.unit_texts(u) if r in ("M", "Pf", "Pm")]),
                            ("történet", [x for x, r, _ in course.unit_texts(u) if r.startswith("story")])]:
            tot, unk = 0, []
            for t in texts:
                for w, ls in lemmas(t):
                    tot += 1
                    if not (ls & kn) and not w[0].isupper():
                        unk.append(w)
            if tot and len(unk) / tot > 0.08:
                warn.append(f"{uid} {name}: {len(unk)}/{tot} ismeretlen szó: {', '.join(dict.fromkeys(unk))}")
    return err, warn


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    for x in sys.argv[1:]:
        print(x, readings(x.replace(ACUTE, ""))[:6], show(x.replace(ACUTE, ""), stress_options(x.replace(ACUTE, ""))), check_text(x))
