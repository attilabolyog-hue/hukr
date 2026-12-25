"""Képernyőképek WebKitben, iPhone méretben. python shots.py <kimenet> [dark] [lépés …]"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
sys.stdout.reconfigure(encoding="utf-8")
URL = "http://localhost:4173/hukr/"
def sheet(files, out, cols=5, w=360):
    ims = [Image.open(f).convert("RGB") for f in files]; hs = [round(i.height * w / i.width) for i in ims]; h = max(hs); rows = -(-len(ims) // cols)
    s = Image.new("RGB", (cols * (w + 10), rows * (h + 10)), "#888")
    for k, i in enumerate(ims): s.paste(i.resize((w, hs[k])), ((k % cols) * (w + 10), (k // cols) * (h + 10)))
    s.save(out, quality=86)
class Phone:
    def __init__(self, pw, dark=False, engine="webkit", net=False):
        d = dict(pw.devices["iPhone 15"]); d.pop("default_browser_type", None); d["viewport"] = {"width": 390, "height": 844}; d["device_scale_factor"] = 2
        if engine != "webkit": d.pop("is_mobile", None)
        self.b = getattr(pw, engine).launch(); self.c = self.b.new_context(**d, color_scheme="dark" if dark else "light", locale="hu-HU", service_workers="block")
        # A gépi tanuló nem ír az éles adatbázisba.
        if not net: self.c.route("**/*.supabase.co/**", lambda r: r.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/json", body='{"ok":true}'))
        self.p = self.c.new_page(); self.err = []; self.n = 0; self.files = []
        self.p.on("pageerror", lambda e: self.err.append("PAGEERROR " + str(e)[:400])); self.p.on("console", lambda m: self.err.append("CONSOLE " + m.text[:300]) if m.type == "error" else None)
    def shot(self, out, name): f = Path(out) / f"{self.n:02d}-{name}.png"; self.n += 1; self.p.screenshot(path=str(f)); self.files.append(f)
    def tap(self, text, exact=False): self.p.get_by_role("button", name=text, exact=exact).first.click(timeout=4000)
    def start(self, abc=False):
        p = self.p; p.goto(URL); p.wait_for_selector(".onb"); self.tap("Folytatom itt"); self.tap("Tovább")
        if abc: self.tap("Igen, olvasom")
        self.tap("Tovább"); self.tap("Kihagyom"); self.tap("Nem kérek"); p.wait_for_selector(".tabbar")
