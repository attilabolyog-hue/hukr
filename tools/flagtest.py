"""A hibajelző próbája: python flagtest.py <kimenet> [--dark]"""
import sys; from robot import *
out = sys.argv[1]; dark = "--dark" in sys.argv
with sync_playwright() as pw:
    r = Robot(pw, out, wrong=0, dark=dark); p = r.p; p.set_default_timeout(20000)
    p.goto(URL); p.wait_for_selector(".onb"); r.tap("Folytatom itt"); r.tap("Tovább"); r.tap("Igen, olvasom"); r.tap("Tovább"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar")
    r.js("()=>window.hukr.open('u01',0)"); p.wait_for_selector(".lesson")
    for _ in range(40):
        if p.locator(".fb .flagb").count(): break
        r.step()
    r.shot(r.out, "visszajelzes"); p.locator(".fb .flagb").click(); p.wait_for_timeout(350); r.shot(r.out, "jelzo1")
    p.locator(".flagc .chip").nth(0).click(); p.locator(".flagc input").fill("Краще так: добрий вечір"); r.shot(r.out, "jelzo2"); p.get_by_text("Feljegyzem").click(); p.wait_for_timeout(300); r.shot(r.out, "feljegyezve")
    p.locator(".fb .uk .w").first.click() if p.locator(".fb .uk .w").count() else None; p.wait_for_timeout(350); r.shot(r.out, "szolap"); p.keyboard.press("Escape")
    r.js("()=>window.hukr.push({p:'phrases',id:'shop'})") ; p.wait_for_timeout(500); l = p.locator(".page .exl li > div")
    if l.count(): l.first.click(); p.wait_for_timeout(300); r.shot(r.out, "mondatlap"); p.keyboard.press("Escape")
    r.js("()=>window.hukr.push({p:'flags'})"); p.wait_for_timeout(400); r.shot(r.out, "lista")
    n0 = p.locator(".page .exl li").count(); p.locator(".page .exl .ibtn").first.click(); p.wait_for_timeout(200); print("feljegyzés", n0, "törlés után", p.locator(".page .exl li").count())
    r.js("()=>history.go(-3)"); p.wait_for_timeout(500); p.locator(".tabbar button").nth(4).click(); p.wait_for_timeout(300); r.js("()=>{const s=document.querySelector(\".screen\");s.scrollTop=9999;scrollTo(0,9999)}"); p.wait_for_timeout(300); r.shot(r.out, "en")
    sheet(r.files, r.out / "lap1.jpg", 4, 300); print(len(r.files), "kép"); print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)) or "nincs konzolhiba")
