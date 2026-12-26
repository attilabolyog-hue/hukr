"""Ragozott alakok hangsúlya nyelvtani címkék alapján: az egyforma írású szavak közül a megfelelő esetet, számot, nemet, szófajt választja."""
import os, re, sys
from functools import lru_cache
import marisa_trie, ukrainian_word_stress as U
from ukrainian_word_stress.stressify_ import _parse_dictionary_value as parse
A, VOW = "\u0301", "аеєиіїоуюя"
_t = marisa_trie.BytesTrie(); _t.load(os.path.join(os.path.dirname(U.__file__), "data", "stress.trie"))
plain = lambda s: s.replace(A, "")
nv = lambda s: sum(c in VOW for c in s.lower())
def syl(w):
    """Hányadik magánhangzón van az ékezet (0-tól)."""
    v = -1
    for c in w:
        if c.lower() in VOW: v += 1
        elif c == A: return v
    return None
def put(w, k):
    v, out = -1, ""
    for c in w:
        out += c
        if c.lower() in VOW:
            v += 1
            if v == k: out += A
    return out
# Kézi döntések, ahol a szótár két változatot is enged.
FIX = {"сам": "сама́, саме́", "дівчина": "мн. дівча́та", "висіти": "я вишу́, ти виси́ш, вони́ вися́ть", "передати": "я переда́м, ти передаси́, вони́ передаду́ть", "посуд": "род. по́суду",
       "коханий": "мн. коха́ні", "жалоба": "", "почет": "", "збігатися": "я збіга́юсь, ти збіга́єшся, вони́ збіга́ються", "віце-президент": "род. ві́це-президе́нта; мн. ві́це-президе́нти", "унтер-офіцер": "род. у́нтер-офіце́ра; мн. у́нтер-офіце́ри",
       "матч-реванш": "род. ма́тчу-рева́ншу; мн. ма́тчі-рева́нші", "дріб": "род. дро́бу; мн. дро́би", "харч": "род. ха́рчу; мн. харчі́", "бунт": "род. бу́нту; мн. бу́нти",
       "прикол": "род. прико́лу; мн. прико́ли", "володар": "род. воло́даря; мн. воло́дарі", "договір": "род. до́говору; мн. до́говори", "вразити": "я вра́жу, ти вра́зиш, вони́ вра́зять", "завагітніти": "я завагітні́ю, ти завагітні́єш, вони́ завагітні́ють", "купитися": "я куплю́сь, ти ку́пишся, вони́ ку́пляться", "захват": "род. за́хвату", "сапа": "мн. са́пи", "дружба": "", "туга": "", "передохнути": "я передохну́, ти передохне́ш, вони́ передохну́ть"}
@lru_cache(None)
def entries(w):
    """[(címkék, {magánhangzó-sorszámok})]"""
    out = []
    for f in dict.fromkeys((w, w.replace("’", "'"), w.replace("'", "’"), w.capitalize())):
        for b in _t.get(f, []):
            for tags, acc in parse(b): out.append((frozenset(tags), frozenset(sum(c in VOW for c in f[:a].lower()) - 1 for a in acc)))
        if out: break
    return out
def pick(form, head, *need):
    """Az alak hangsúlyos sorszáma. need: kötelező címkék; head: az ékezetes szótári alak. (sorszám, biztos-e)"""
    w = plain(form)
    if nv(w) < 2: return None, True
    es = entries(w)
    if not es: return None, False
    ok = [s for t, s in es if not t or all(n in t for n in need)]
    if not ok: ok = [s for t, s in es if any(n in t for n in need)] or [s for t, s in es]
    opts = set().union(*ok)
    if not opts: return None, False
    if len(opts) == 1: return next(iter(opts)), True
    h, old = syl(head), syl(form)
    if nv(head) == 1: return (old if old in opts else 0 if 0 in opts else min(opts)), old not in opts
    if h in opts: return h, True
    return (max(opts) if h == nv(head) - 1 else min(opts)), False
def verb(head, a, b, c):
    """Összetartozó hármas: E/2. és T/3. mindig ugyanott hangsúlyos, az E/1. vagy ott, vagy eggyel később."""
    P = [plain(x) for x in (a, b, c)]
    def opt(w, num):
        if nv(w) < 2: return {0}
        es = entries(w); ok = [s for t, s in es if not t or ("upos=VERB" in t and num in t)] or [s for t, s in es]
        return set().union(*ok) if ok else set()
    Oa, Ob, Oc = opt(P[0], "Number=Sing"), opt(P[1], "Number=Sing"), opt(P[2], "Number=Plur")
    if not (Oa and Ob and Oc): return (a, b, c), False
    done = lambda x, y: tuple(put(w, k) if nv(w) > 1 else w for w, k in zip(P, (x, y, y)))
    tri = [(x, y) for x in Oa for y in Ob & Oc if x in (y, y + 1)]
    if not tri: return (a, b, c), False
    if len(tri) == 1: return done(*tri[0]), True
    inf = plain(head).removesuffix("ся"); n, h, two = nv(inf), syl(head), plain(b).removesuffix("ся")
    if h is None: h = 0
    keeps = two.startswith(inf[:-2]) and two[len(inf) - 2:].startswith("єш")
    if (h < n - 2 or keeps) and (h, h) in tri: return done(h, h), True
    # Rag a tő végén: авати, сти, зти, чати/жати/шати (-иш): végig a rag hangsúlyos; увати: az у.
    if inf.endswith("ававати") or re.search(r"[аяи]вати$", inf) and two.endswith("єш") and not keeps or re.search(r"[сз]ти$", inf) or re.search(r"[чжш]ати$", inf) and two.endswith("иш"): return done(*max(tri)), True
    if re.search(r"[ую]вати$", inf):
        k = nv(two) - 2
        if (k, k) in tri: return done(k, k), True
    end = [t for t in tri if t[0] == nv(plain(a).removesuffix("сь")) - 1] or tri
    o = syl(b); same = [t for t in end if t[1] == o]
    return done(*max(same or end)), len(end) == 1
def forms(head, pos, src):
    """Az alaksor újrahangsúlyozva. Vissza: (szöveg, bizonytalan alakok)"""
    unsure = []
    if plain(head) in FIX: return FIX[plain(head)], unsure
    def one(w, *need):
        k, sure = pick(w, head, *need); p = plain(w)
        if nv(p) < 2: return p
        if k is None: unsure.append(p); return w
        if not sure: unsure.append(put(p, k))
        return put(p, k)
    g = {"m": "Gender=Masc", "f": "Gender=Fem", "n": "Gender=Neut"}.get(pos[2:3] if pos.startswith("n.") else "", "")
    if pos.startswith("n"):
        def r(m):
            k = m[1]; need = ["upos=NOUN", "Case=Gen" if k == "род." else "Case=Nom", "Number=Sing" if k == "род." else "Number=Plur"] + ([g] if g else [])
            return f"{k} {one(m[2], *need)}"
        return re.sub(r"(род\.|мн\.) ([^;]+)", r, src), unsure
    if pos.startswith("v"):
        m = re.fullmatch(r"я (\S+), ти (\S+), вони́ (\S+)", src)
        if not m: return src, unsure
        t, sure = verb(head, m[1], m[2], m[3])
        if not sure: unsure.extend(t)
        return "я {}, ти {}, вони́ {}".format(*t), unsure
    m = re.fullmatch(r"(\S+), (\S+)", src)
    if m: return f"{one(m[1], 'Case=Nom', 'Gender=Fem')}, {one(m[2], 'Case=Nom', 'Gender=Neut')}", unsure
    return src, unsure
