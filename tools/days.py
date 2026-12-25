"""Több egymás utáni tanulónap: a napi terv minden részét végigjátssza a „Következő” gombbal.
python days.py <kimenet> [--days 3] [--blocks 5] [--abc] [--goal 30] [--level easy|normal|hard] [--dark]"""
import sys, random, argparse, time, datetime as dt
from robot import *
a = argparse.ArgumentParser(); a.add_argument("out"); a.add_argument("--days", type=int, default=3); a.add_argument("--blocks", type=int, default=5); a.add_argument("--abc", action="store_true"); a.add_argument("--goal", type=int, default=30); a.add_argument("--level", default=""); a.add_argument("--dark", action="store_true"); a.add_argument("--wrong", type=float, default=0.12); a.add_argument("--seed", type=int, default=1); a.add_argument("--gap", type=int, default=1); o = a.parse_args(); random.seed(o.seed)
class Day(Robot):
    def scene(s):
        """Párbeszéd vagy történet a végéig."""
        p = s.p; n = 0
        for _ in range(260):
            if p.locator(".finish").count(): return n
            if p.locator(".mic").count(): s.snap("parbeszed-valasz"); n += 1; s.js("()=>{window.hukrBad=0}"); p.locator(".mic").first.click(); p.wait_for_timeout(230)
            elif p.locator(".opts .opt:not([disabled])").count() and not p.locator(".foot .btn.main:not([disabled])").count(): s.snap("kerdes"); p.locator(".opts .opt").first.click(); p.wait_for_timeout(120)
            elif p.locator(".foot .btn.main:not([disabled])").count(): s.snap("jelenet"); p.locator(".foot .btn.main").first.click(); p.wait_for_timeout(120)
            else: p.wait_for_timeout(100)
        raise RuntimeError("a jelenet nem ért véget")
    def block(s):
        p = s.p; n0 = s.count
        for _ in range(16):
            if p.locator(".letter, .abcrow").count(): s.snap("betu"); p.locator(".foot .btn.main").click(); p.wait_for_timeout(50)
        if p.locator(".lesson").count():
            while s.step(): pass
            p.wait_for_selector(".finish", timeout=6000); return f"{s.count - n0} feladat"
        if p.locator(".scene0, .talk, .story").count(): return f"{s.scene()} megszólalás"
        s.shot(s.out, "ismeretlen"); raise RuntimeError("ismeretlen lap: " + p.locator("body").inner_text()[:120])
with sync_playwright() as pw:
    r = Day(pw, o.out, o.wrong, dark=o.dark); p = r.p; t0 = dt.datetime.now().replace(hour=18, minute=0, second=0, microsecond=0); stop = time.time() + 170
    try:
        p.clock.set_system_time(t0); p.goto(URL); p.wait_for_selector(".onb"); r.tap("Folytatom itt"); r.tap("Tovább"); o.abc and r.tap("Igen, olvasom"); r.tap("Tovább"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar")
        for d in range(o.days):
            if d: p.clock.set_system_time(t0 + dt.timedelta(days=d * o.gap)); p.reload(); p.wait_for_selector(".tabbar"); p.wait_for_timeout(250)
            print(f"{d + 1}. nap:", " | ".join(x.replace("\n", " · ") for x in p.locator(".plan ol li").all_inner_texts())); r.shot(r.out, f"nap{d + 1}")
            c = p.locator(".cta .btn")
            if not c.count(): print("   nincs mit csinálni"); continue
            name = c.first.inner_text(); c.first.click(); p.wait_for_timeout(220)
            for k in range(o.blocks):
                t = time.time(); res = r.block(); fin = p.locator(".finish h1").inner_text(); r.shot(r.out, f"nap{d + 1}-{k + 1}")
                nx = [b for b in p.locator(".finish .foot .btn").all() if b.inner_text().startswith("Következő")]; print(f"   {name}: {res}, {time.time() - t:.0f} s, „{fin}” gombok: {[b for b in p.locator('.finish .foot .btn').all_inner_texts()]}", flush=True)
                if not nx or k + 1 == o.blocks or time.time() > stop: break
                name = nx[0].inner_text(); nx[0].click(); p.wait_for_timeout(260)
                if p.locator(".finish").count(): raise RuntimeError("a Következő után is a régi összegző látszik")
            p.locator(".finish .foot .btn").last.click(); p.wait_for_timeout(250)
            if p.locator(".tabbar").count() == 0 or not p.locator(".tabbar").is_visible(): r.shot(r.out, "nem-fooldal"); r.js("()=>window.hukr && history.go(-3)"); p.wait_for_timeout(200)
            if time.time() > stop: print("   időkeret vége"); break
        p.locator(".tabbar button").nth(0).click(); p.wait_for_timeout(300); r.shot(r.out, "ma-vege"); p.locator(".tabbar button").nth(4).click(); p.wait_for_timeout(300); r.shot(r.out, "en")
    except Exception as e: print("HIBA:", type(e).__name__, str(e)[:600]); r.shot(r.out, "hiba")
    for i in range(0, len(r.files), 12): sheet(r.files[i:i + 12], r.out / f"lap{i // 12 + 1}.jpg", 6, 260)
    print("képek:", len(r.files)); print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)) or "nincs konzolhiba")
