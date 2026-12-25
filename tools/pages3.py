"""Szótár, helyzetek, tájszavak, saját történet, út képei a teljes tananyaggal."""
import sys; from robot import *
out = sys.argv[1]; dark = "--dark" in sys.argv
with sync_playwright() as pw:
    r = Robot(pw, out, dark=dark); p = r.p
    p.goto(URL); p.wait_for_selector(".onb"); r.tap("Folytatom itt"); r.tap("Tovább"); r.tap("Igen, olvasom"); r.tap("Tovább"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar"); p.wait_for_timeout(300); r.shot(r.out, "ma")
    p.locator(".tabbar button").nth(1).click(); p.wait_for_timeout(300); r.shot(r.out, "ut"); r.js("()=>{const e=[...document.querySelectorAll('.tabs, .tabs *')].concat(document.scrollingElement).find(x=>x&&x.scrollHeight>x.clientHeight+400&&getComputedStyle(x).overflowY!=='visible')||document.scrollingElement; e.scrollTo(0,2600)}"); p.wait_for_timeout(300); r.shot(r.out, "ut2")
    p.locator(".tabbar button").nth(3).click(); p.wait_for_timeout(400); r.shot(r.out, "szotar")
    p.locator(".find input").fill("kórház"); p.wait_for_timeout(300); r.shot(r.out, "kereses-hu"); p.locator(".find input").fill("молоко"); p.wait_for_timeout(300); r.shot(r.out, "kereses-uk"); p.locator(".find input").fill("menni"); p.wait_for_timeout(300); r.shot(r.out, "kereses-menni"); p.locator(".find input").fill(""); p.wait_for_timeout(150)
    p.locator(".phr .grid button").nth(2).click(); p.wait_for_timeout(300); r.shot(r.out, "helyzet"); p.locator(".seg button").nth(1).click(); p.wait_for_timeout(200); r.shot(r.out, "helyzet-hall"); p.locator(".exl li > div").first.click(); p.wait_for_timeout(300); r.shot(r.out, "mutat"); r.tap("Bezárom"); r.js("()=>history.back()"); p.wait_for_timeout(250)
    r.js("()=>window.hukr.push({p:'zak'})"); p.wait_for_timeout(300); r.shot(r.out, "zak"); r.js("()=>history.back()"); p.wait_for_timeout(250)
    r.js("()=>window.hukr.push({p:'mystory'})"); p.wait_for_timeout(300); r.shot(r.out, "tortenetem"); p.locator(".over .row").first.click(); p.wait_for_timeout(300); r.shot(r.out, "tortenetem2"); r.js("()=>history.back()"); p.wait_for_timeout(250); r.js("()=>history.back()"); p.wait_for_timeout(250)
    r.js("()=>window.hukr.open('u19',10)"); p.wait_for_timeout(400); r.shot(r.out, "tort-u19"); p.locator(".story .sl .w").nth(6).click(); p.wait_for_timeout(300); r.shot(r.out, "szokartya")
    for i in range(0, len(r.files), 15): sheet(r.files[i:i + 15], r.out / f"lap{i // 15 + 1}.jpg", 5, 300)
    print(len(r.files), "kép"); print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)) or "nincs konzolhiba")
