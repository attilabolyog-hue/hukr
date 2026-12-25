"""Betűlap, történet, próba, ismétlés, mentés képei: python pages2.py <kimenet> [--dark]"""
import sys; from robot import *
out = sys.argv[1]; dark = "--dark" in sys.argv
with sync_playwright() as pw:
    r = Robot(pw, out, dark=dark); p = r.p
    p.goto(URL); p.wait_for_selector(".onb"); r.shot(r.out, "onb1"); r.tap("Folytatom itt"); r.shot(r.out, "onb2"); r.tap("Tovább"); r.shot(r.out, "onb3"); r.tap("Igen, olvasom"); r.tap("Tovább"); r.shot(r.out, "onb4"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar"); p.wait_for_timeout(300); r.shot(r.out, "ma")
    r.js("()=>window.hukr.push({p:'letters',n:2})"); p.wait_for_timeout(400); r.shot(r.out, "betu1")
    for k in range(2, 5):
        b = p.locator(".foot .btn")
        if b.count(): b.last.click(); p.wait_for_timeout(260); r.shot(r.out, f"betu{k}")
    r.js("()=>history.back()"); p.wait_for_timeout(300)
    r.js("()=>window.hukr.open('u01',10)"); p.wait_for_timeout(400); r.shot(r.out, "tort1")
    w = p.locator(".story .sl [role=button], .story .sl .w")
    if w.count(): w.nth(1).click(); p.wait_for_timeout(250); r.shot(r.out, "tort-szo")
    p.keyboard.press("Escape"); p.mouse.click(195, 60); p.wait_for_timeout(250)
    p.locator(".foot .btn").last.click(); p.wait_for_timeout(250); r.shot(r.out, "tort2")
    p.locator(".foot .btn").last.click(); p.wait_for_timeout(250); r.shot(r.out, "tort3")
    p.locator(".opt").first.click(); p.wait_for_timeout(200); r.shot(r.out, "tort4")
    for i in range(0, len(r.files), 15): sheet(r.files[i:i + 15], r.out / f"lap{i // 15 + 1}.jpg", 5, 300)
    print(len(r.files), "kép"); print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)) or "nincs konzolhiba")
