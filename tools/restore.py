"""Mentés és visszaállítás éles próbája: egy lecke az egyik telefonon, átviteli kód, a másik telefonon ugyanaz a haladás."""
from robot import *
READ = """async()=>{const d=await new Promise((r,j)=>{const q=indexedDB.open(DB);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const all=(s)=>new Promise((r)=>{const q=d.transaction(s).objectStore(s).getAll();q.onsuccess=()=>r(q.result)}); const c=await all('cards'); return {cards:c.length, ids:c.map(x=>x.id+x.k+x.st).sort().join('|').slice(0,4000)}}"""
import re as _re
name = _re.search(r"NAME\s*=\s*(['\"][^'\"]+['\"])", open("../app/src/data/db.ts", encoding="utf-8").read()).group(1); READ = READ.replace("DB)", name + ")")
with sync_playwright() as pw:
    a = Robot(pw, "C:/Hukr/cook/stills/restore", wrong=0, net=True); p = a.p; p.goto(URL); p.wait_for_selector(".onb"); [a.tap(t) for t in ("Folytatom itt", "Tovább", "Igen, olvasom", "Tovább", "Kezdjük")]; p.wait_for_selector(".tabbar"); a.js("()=>window.hukr.open('u01', 1)"); p.wait_for_timeout(500); n = 0
    while a.step() and n < 60: n += 1
    p.wait_for_timeout(4500); one = a.js(READ); code = a.js("()=>{const d=JSON.parse(localStorage.getItem('hukr.device'));return d.id+'.'+d.secret}"); print("első telefon: feladat", n, "kártya", one["cards"], "eszköz", code[:8])
    b = Robot(pw, "C:/Hukr/cook/stills/restore", wrong=0, net=True); q = b.p; q.on("dialog", lambda d: d.accept(code)); q.goto(URL); q.wait_for_selector(".onb"); b.tap("Folytatom itt"); b.tap("Van már mentésem"); q.wait_for_selector(".tabbar", timeout=15000); q.wait_for_timeout(600)
    two = b.js(READ); b.shot(b.out, "visszaallitva"); print("második telefon: kártya", two["cards"], "azonos:", one["ids"] == two["ids"]); q.reload(); q.wait_for_selector(".tabbar"); print("újratöltés után is a főoldal:", q.locator(".tabbar").count() == 1)
    print([x for x in a.err + b.err if "interactive-widget" not in x][:5] or "nincs konzolhiba")
