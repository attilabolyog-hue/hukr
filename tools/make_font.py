"""Hukr Sans: a Fixel (MacPaw, OFL 1.1) módosított változata, ukrán hangsúlyjellel (U+0301) és horgonyokkal."""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

sys.stdout.reconfigure(encoding="utf-8")
src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "app" / "public" / "fonts"
UK = "АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯабвгґдеєжзиіїйклмнопрстуфхцчшщьюя" "ыЫэЭёЁъЪ"
HU = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÁÉÍÓÖŐÚÜŰáéíóöőúüűÄäß"
SYM = "0123456789 \u00a0.,:;!?…-–—„”“’'«»()[]{}/\\+×÷=%°₴&@#*<>|_~^•·←→↑↓©"
for wght in (500, 700, 850):
    f = instantiateVariableFont(TTFont(src), {"wght": wght, "wdth": 100})
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    def box(g):
        p = BoundsPen(gs); gs[g].draw(p); return p.bounds
    # Az ékezetes magánhangzókat kész jelként rakjuk be (ccmp), mert így minden böngészőben jó helyre kerül a hangsúly.
    ac = box("acute")
    xh = box(cmap[ord("a")])[3]
    gap = ac[1] - xh
    subs = []
    order = f.getGlyphOrder()
    f["glyf"]["hukracute"] = TTGlyphPen(None).glyph()
    f["hmtx"]["hukracute"] = (0, 0)
    new = ["hukracute"]
    for t in f["cmap"].tables:
        if t.isUnicode():
            t.cmap[0x301] = "hukracute"
    for ch in "аеєиіїоуюяАЕЄИІЇОУЮЯыэёЫЭЁ":
        g = cmap.get(ord(ch))
        if not g:
            continue
        # Az і pontja helyére kerül az ékezet, mint a magyar í-nél.
        stem = cmap[0x131] if ch == "і" else g
        x0, y0, x1, y1 = box(stem)
        top = xh if ch == "і" else y1
        tight = 0.45 if ch in "їЇ" else 0.75 if ch.isupper() else 1
        pen = TTGlyphPen(gs)
        ox = round((f["hmtx"][g][0] - f["hmtx"][stem][0]) / 2)
        pen.addComponent(stem, (1, 0, 0, 1, ox, 0))
        pen.addComponent("acute", (1, 0, 0, 1, round((x0 + x1) / 2 + ox - (ac[0] + ac[2]) / 2), round(top + gap * tight - ac[1])))
        n = g + ".stress"
        f["glyf"][n] = pen.glyph()
        f["hmtx"][n] = (f["hmtx"][g][0], 0)
        new.append(n)
        subs.append(f"  sub {g} hukracute by {n};")
    f.setGlyphOrder(list(dict.fromkeys(order + new)))
    addOpenTypeFeaturesFromString(f, "languagesystem DFLT dflt; languagesystem cyrl dflt; languagesystem latn dflt;\nfeature ccmp {\n" + "\n".join(subs) + "\n} ccmp;", tables=["GSUB"])
    for n in f["name"].names:
        if n.nameID in (1, 3, 4, 6, 16):
            n.string = ("HukrSans" if n.nameID == 6 else "Hukr Sans") + ("" if n.nameID in (1, 16) else str(wght))
    o = subset.Options(); o.layout_features = ["kern", "ccmp"]; o.flavor = "woff2"; o.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(text=UK + HU + SYM + "\u0301"); s.subset(f)
    p = out / f"hukr-{wght}.woff2"; f.flavor = "woff2"; f.save(p)
    print(p.name, p.stat().st_size, len(subs), "hangsúlyos jel")
