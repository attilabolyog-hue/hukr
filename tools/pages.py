"""Az összes többi lap képe: python pages.py <kimenet> [--dark]"""
import sys; from robot import *
out = sys.argv[1]; dark = "--dark" in sys.argv
PAGES = [("alphabet", {}), ("sounds", {}), ("stress", {}), ("mystory", {}), ("aiprompt", {}), ("partner", {}), ("bingo", {}), ("cross", {}), ("search", {}), ("rush", {}), ("grammar", {}), ("grammar", {"id": "g04"}), ("words", {}), ("zak", {}), ("settings", {}), ("reminders", {}), ("backup", {}), ("method", {}), ("unit", {"id": "u01"})]
with sync_playwright() as pw:
    r = Robot(pw, out, dark=dark); p = r.p
    p.goto(URL); p.wait_for_selector(".onb"); r.tap("Folytatom itt"); r.tap("Tovább"); r.tap("Igen, olvasom"); r.tap("Tovább"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar")
    for n, a in PAGES:
        r.js("(x)=>window.hukr.push(x)", {"p": n, **a}); p.wait_for_timeout(330); r.shot(r.out, n + a.get("id", ""))
        if n == "sounds": p.locator(".row").first.click(); p.wait_for_timeout(150); r.shot(r.out, "hang1"); p.locator(".foot .btn").first.click(); p.wait_for_timeout(200); p.locator(".opt").first.click(); p.wait_for_timeout(150); r.shot(r.out, "hang2")
        if n == "stress": p.locator(".syl button").first.click(); p.wait_for_timeout(250); r.shot(r.out, "stress2")
        if n == "bingo": p.locator(".foot .btn").first.click(); p.wait_for_timeout(200); p.locator(".bingo button").first.click(); p.wait_for_timeout(150); r.shot(r.out, "bingo2")
        if n == "rush": p.locator(".foot .btn").first.click(); p.wait_for_timeout(250); r.shot(r.out, "rush2")
        if n == "mystory" and p.locator(".row").count(): p.locator(".row").first.click(); p.wait_for_timeout(250); r.shot(r.out, "mystory2")
        while p.locator(".over .bar .ibtn, .over .bar button").count():
            p.locator(".over .bar .ibtn").first.click(); p.wait_for_timeout(60)
            if not p.locator(".over").count(): break
    for i in range(0, len(r.files), 15): sheet(r.files[i:i + 15], r.out / f"lap{i // 15 + 1}.jpg", 5, 300)
    print(len(r.files), "kép"); print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)) or "nincs konzolhiba")
