"""Internet nélküli próba: első megnyitás, egy lecke, aztán hálózat nélkül újraindítva is megy-e, hanggal együtt (Chromium, valódi service workerrel)."""
from robot import *
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 844}, locale="hu-HU"); c.route("**/*.supabase.co/**", lambda r: r.fulfill(status=200, content_type="application/json", body='{"ok":true}')); p = c.new_page(); err = []
    p.add_init_script(MOCK); p.on("pageerror", lambda e: err.append(str(e)[:200])); p.on("requestfailed", lambda r: err.append("kérés: " + r.url[-60:]))
    p.goto(URL); p.wait_for_selector(".onb"); tap = lambda t: p.get_by_role("button", name=t).first.click(timeout=4000)
    [tap(t) for t in ("Tovább", "Igen, olvasom", "Tovább")]; p.wait_for_timeout(300); (tap("Kihagyom"), tap("Nem kérek")) if p.get_by_role("button", name="Kihagyom").count() else tap("Kezdjük")
    p.wait_for_selector(".tabbar"); p.evaluate("()=>navigator.serviceWorker.ready.then(()=>1)"); p.evaluate("()=>window.hukr.open('u01',0)"); p.wait_for_timeout(2500)
    print("tárak:", p.evaluate("async()=>{const o={};for(const k of await caches.keys())o[k]=(await (await caches.open(k)).keys()).length;return o}"), "| vezérli:", p.evaluate("()=>!!navigator.serviceWorker.controller"))
    c.set_offline(True); err.clear(); p.reload(); p.wait_for_selector(".tabbar", timeout=8000); print("hálózat nélkül elindul:", p.locator("h1").first.inner_text())
    p.evaluate("()=>window.hukr.open('u01',0)"); p.wait_for_selector(".lesson"); p.wait_for_timeout(700)
    print("hang:", p.evaluate("()=>{const a=document.querySelector('audio');return a?{src:a.src.slice(0,5),t:a.currentTime,err:a.error?.code??0}:'nincs audio elem a lapon'}")); print("hibák:", err[:6] or "nincs")
