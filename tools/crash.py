"""Összeomlás keresése: lapok váltogatása sokszor. python crash.py [körök]"""
import sys, time
from robot import *
n = int(sys.argv[1]) if len(sys.argv) > 1 else 30
with sync_playwright() as pw:
    r = Robot(pw, "C:/Hukr/cook/stills/crash", 0.1); p = r.p; p.on("crash", lambda *_: print("CRASH", flush=True))
    p.goto(URL); p.wait_for_selector(".onb"); r.tap("Folytatom itt"); r.tap("Tovább"); r.tap("Igen, olvasom"); r.tap("Tovább"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar"); t = time.time()
    if "--lesson" in sys.argv:
        p.locator(".cta .btn").first.click(); p.wait_for_timeout(200)
        while r.step(): pass
        p.wait_for_selector(".finish"); p.locator(".finish .foot .btn").last.click(); p.wait_for_timeout(200)
    k = 0
    try:
        for i in range(n):
            for j in (4, 0, 1, 2, 3):
                p.locator(".tabbar button").nth(j).click(); p.wait_for_timeout(120); k += 1
                if j == 4: p.screenshot(path="C:/Hukr/cook/stills/crash/x.png")
            if time.time() - t > 75: break
        print("rendben", k, "váltás", round(time.time() - t), "s")
    except Exception as e: print("HIBA", k, "váltás után:", str(e)[:200])
    print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)))
