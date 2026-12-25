"""Az élő oldal ellenőrzése iPhone méretben: python live.py"""
import json, urllib.request
from robot import *
LIVE = "https://attilabolyog-hue.github.io/hukr/"
def get(u): r = urllib.request.urlopen(LIVE + u, timeout=30); return r.status, r.headers.get("content-type"), len(r.read())
for u in ("", "manifest.webmanifest", "sw.js", "data/course.json", "data/dict.json", "icons/icon-192.png"): print(u or "index", get(u))
with sync_playwright() as pw:
    r = Robot(pw, "C:/Hukr/cook/stills/live", wrong=0.1); p = r.p; t = time.time(); p.goto(LIVE); p.wait_for_selector(".onb", timeout=20000); print("betöltés", round(time.time() - t, 1), "s"); r.shot(r.out, "elso")
    for x in ("Folytatom itt", "Tovább", "Igen, olvasom", "Tovább", "Kezdjük"): r.tap(x)
    p.wait_for_selector(".tabbar"); r.shot(r.out, "ma"); t = time.time(); r.js("()=>window.hukr.open('u01',0)"); p.wait_for_function("async()=>'caches' in window && (await (await caches.open('audio-v1')).keys()).length>0", timeout=30000); print("hangcsomag letöltve", round(time.time() - t, 1), "s"); r.lesson("u01:0")
    r.js("(x)=>window.hukr.push(x)", {"p": "grammar"}); p.wait_for_timeout(300); r.shot(r.out, "nyelvtan"); sheet(r.files, r.out / "live.jpg", 6, 300)
    print([x for x in r.err if "interactive-widget" not in x][:6] or "nincs konzolhiba")
