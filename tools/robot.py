"""Végigjátssza az appot, mint egy tanuló: python robot.py <kimenet> [--dark] [--engine chromium] [--wrong 0.15] [--days 1]
Minden feladattípusról képet ment, és kiírja a hibákat."""
import sys, random, argparse, time
from shots import *
MOCK = """
class R { start(){ const t = window.hukrSay || ''; const bad = Math.random() < (window.hukrBad || 0);
  setTimeout(()=>this.onstart?.({}),20); setTimeout(()=>this.onaudiostart?.({}),30); setTimeout(()=>this.onspeechstart?.({}),50);
  const text = (bad ? 'це не те що треба' : t).replace(/\\u0301/g,'').replace(/[.!?,]/g,'').toLowerCase();
  setTimeout(()=>{ const a=[{transcript:text,confidence:.9}]; a.isFinal=true; const res=[a]; this.onresult?.({resultIndex:0,results:res}); },90);
  setTimeout(()=>{ this.onspeechend?.({}); this.onend?.({}); },130); }
  stop(){ setTimeout(()=>this.onend?.({}),10);} abort(){ setTimeout(()=>this.onend?.({}),10);} addEventListener(n,f){ this['on'+n]=f; } }
window.webkitSpeechRecognition = R; window.SpeechRecognition = R;
"""
KEYS = "[...document.querySelectorAll('.key')]"
class Robot(Phone):
    def __init__(s, pw, out, wrong=0.15, **k):
        super().__init__(pw, **k); s.out = Path(out); s.out.mkdir(parents=True, exist_ok=True); s.wrong = wrong; s.seen = set(); s.p.add_init_script(MOCK); s.count = 0; s.stuck = 0
    def snap(s, name, once=True):
        if once and name in s.seen: return
        s.seen.add(name); s.p.wait_for_timeout(260); s.shot(s.out, name)
    def js(s, code, *a): return s.p.evaluate(code, *a)
    def step(s):
        """Egy feladat megoldása. False: nincs több feladat."""
        p = s.p
        if p.locator(".fb").count(): s.snap("valasz-" + ("jo" if p.locator(".fb.good").count() else "fel" if p.locator(".fb.half").count() else "rossz")); p.locator(".fb .btn").click(); p.wait_for_timeout(30); return True
        if not p.locator(".lesson .ex").count(): return False
        ex = s.js("(()=>{const e=window.hukrEx;return {t:e.t,mode:e.mode,key:e.key,uk:e.uk,ans:e.ans,opts:e.opts,tiles:e.tiles,items:e.items,ok:e.drill?.ok,word:e.word,heard:e.heard}})()"); t = ex["t"]
        s.snap(t + (f"-{ex['mode']}" if ex.get("mode") else "") + ("-hallas" if ex.get("heard") else "")); s.count += 1; bad = random.random() < s.wrong
        if t == "intro": p.locator(".act .btn.main").click()
        elif t in ("note",): p.locator(".ex > .btn").click()
        elif t == "swap":
            for i in range(min(3, p.locator(".chip").count())): p.locator(".chip").nth(i).click(); p.wait_for_timeout(20)
            s.snap("swap-kesz"); p.locator(".ex > .btn").click()
        elif t in ("choose", "gap", "fill"):
            good = ex.get("ans") or ex.get("ok") or ex.get("word"); st = lambda x: x.replace("\u0301", "").lower(); ix = next(i for i, o in enumerate(ex["opts"]) if (o == good if t == "choose" else st(o) == st(good)))
            if bad: ix = (ix + 1) % len(ex["opts"])
            p.locator(".opt").nth(ix).click()
        elif t == "pairs":
            for u, h in ex["items"]:
                s.js("""([u,h])=>{const b=[...document.querySelectorAll('.pairs>div')];const n=x=>x.replace(/\\u0301/g,'').trim();
                 [...b[0].children].find(e=>n(e.textContent)===n(u)&&!e.disabled).click();}""", [u, h]); p.wait_for_timeout(20)
                s.js("""([u,h])=>{const b=[...document.querySelectorAll('.pairs>div')];[...b[1].children].find(e=>e.textContent.trim()===h.trim()&&!e.disabled).click();}""", [u, h]); p.wait_for_timeout(20)
            p.wait_for_timeout(420)
        elif t == "build":
            s.js("""async()=>{const e=window.hukrEx;const n=x=>x.replace(/\\u0301/g,'').toLowerCase();const w=e.uk.match(/[\\u0400-\\u04ff\\u0301’\\d]+(?:-[\\u0400-\\u04ff\\u0301’\\d]+)*/g)||[];const T=[...document.querySelectorAll('.tiles .tile')];const used=new Set();
              for(const x of w){const i=e.tiles.findIndex((t,k)=>!used.has(k)&&n(t)===n(x)); if(i<0) throw new Error('nincs csempe: '+x+' | '+e.uk+' | '+e.tiles.join(',')); used.add(i);T[i].click();await new Promise(r=>setTimeout(r,8));}}""")
            s.snap("build-kesz"); p.locator(".ex > .btn").click()
        elif t == "letters":
            s.js("""async()=>{const e=window.hukrEx;const w=[...e.uk.replace(/\\u0301/g,'').toLowerCase().replace(/[.!?…,:;«»„”"]/g,'')].filter(c=>c!==' ');const T=()=>[...document.querySelectorAll('.tiles .tile')];const used=new Set();
              for(const x of w){const i=e.tiles.findIndex((t,k)=>!used.has(k)&&t===x); if(i<0) throw new Error('nincs betű: '+x+' | '+e.uk); used.add(i);T()[i].click();await new Promise(r=>setTimeout(r,8));}}"""); p.wait_for_timeout(260)
        elif t == "type":
            txt = ex["uk"].replace("\u0301", "").lower().rstrip(".!?…")
            if bad: txt = txt[:-1] + "ш"
            for ch in txt: s.js("""(c)=>{const k=[...document.querySelectorAll('.key')].find(e=>c===' '?e.classList.contains('space'):e.textContent.trim().toLowerCase()===c); if(!k) return false; const o={bubbles:true,pointerId:1}; k.dispatchEvent(new PointerEvent('pointerdown',o)); k.dispatchEvent(new PointerEvent('pointerup',o)); k.click(); return true}""", ch)
            s.snap("type-kesz"); p.locator(".act .btn.main").click()
        elif t in ("say", "read"):
            s.js("(b)=>{window.hukrBad=b?1:0}", bad); p.locator(".mic").click(); p.wait_for_timeout(60); s.snap("beszel"); p.wait_for_timeout(260)
            if p.locator(".mic").count(): s.snap("say-ujra"); s.js("()=>{window.hukrBad=0}"); p.locator(".mic").click(); p.wait_for_timeout(330)
        else: raise RuntimeError("ismeretlen feladat " + t)
        p.wait_for_timeout(30)
        if s.js("window.hukrEx?.key") == ex["key"] and not p.locator(".fb").count() and p.locator(".lesson .ex").count():
            s.stuck += 1
            if s.stuck > 3: s.shot(s.out, "elakadt"); raise RuntimeError(f"elakadt: {ex}")
        else: s.stuck = 0
        return True
    def lesson(s, name=""):
        n0 = s.count; t = time.time()
        while s.step(): pass
        s.p.wait_for_selector(".finish", timeout=5000); s.snap("vege"); print(f"  {name}: {s.count - n0} feladat, {time.time() - t:.0f} s")
        s.p.locator(".finish .foot .btn").last.click(); s.p.wait_for_timeout(150)
    def dialog(s, name=""):
        p = s.p; s.snap("parbeszed"); p.locator(".foot .btn, .scene0 .btn").first.click(); n = 0
        for _ in range(140):
            p.wait_for_timeout(110)
            if p.locator(".finish").count(): break
            if p.locator(".mic").count(): s.snap("parbeszed-valasz"); n += 1; s.js("()=>{window.hukrBad=0}"); p.locator(".mic").first.click(); p.wait_for_timeout(250)
            elif p.locator(".foot .btn.main").count(): p.locator(".foot .btn.main").first.click()
        s.snap("parbeszed-vege"); print(f"  {name}: {n} megszólalás")
if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("out"); a.add_argument("--dark", action="store_true"); a.add_argument("--engine", default="webkit"); a.add_argument("--wrong", type=float, default=0.15); a.add_argument("--n", type=int, default=6); a.add_argument("--seed", type=int, default=1); a.add_argument("--open", default="", help="u01:2,u01:5 – ezeket a lépéseket játssza le"); a.add_argument("--abc", action="store_true"); o = a.parse_args(); random.seed(o.seed)
    with sync_playwright() as pw:
        r = Robot(pw, o.out, o.wrong, dark=o.dark, engine=o.engine); p = r.p
        try:
            p.goto(URL); p.wait_for_selector(".onb"); r.tap("Folytatom itt"); r.tap("Tovább"); o.abc and r.tap("Igen, olvasom"); r.tap("Tovább"); r.tap("Kezdjük"); p.wait_for_selector(".tabbar")
            for x in filter(None, o.open.split(",")):
                u, k = x.split(":"); r.js("([u,k])=>window.hukr.open(u,+k)", [u, k]); p.wait_for_timeout(250)
                if p.locator(".lesson").count(): r.lesson(x)
                else: r.dialog(x); p.locator(".finish .foot .btn, .bar .ibtn").last.click()
                p.wait_for_timeout(150)
            for k in range(0 if o.open else o.n):
                p.wait_for_timeout(200); b = p.locator(".cta .btn"); 
                if not b.count(): r.snap("ma-vege"); break
                name = b.first.inner_text(); b.first.click(); p.wait_for_timeout(250)
                if p.locator(".letter, .abcrow").count():
                    r.snap("betu-kezdo"); 
                    while p.locator(".abcrow, .letter").count(): p.locator(".foot .btn.main").click(); p.wait_for_timeout(60); r.snap("betu")
                if p.locator(".lesson").count(): r.lesson(name)
                elif p.locator(".scene0, .talk, .story").count(): r.dialog(name); p.locator(".finish .foot .btn, .bar .ibtn").last.click()
                else: r.shot(r.out, "ismeretlen"); print("ismeretlen lap", name); break
            p.wait_for_timeout(300); r.shot(r.out, "ma-utana")
        except Exception as e: print("HIBA:", type(e).__name__, str(e)[:500]); r.shot(r.out, "hiba")
        for i in range(0, len(r.files), 10): sheet(r.files[i:i + 10], r.out / f"lap{i // 10 + 1}.jpg")
        print("képek:", len(r.files)); print("\n".join(dict.fromkeys(x for x in r.err if "interactive-widget" not in x)) or "nincs konzolhiba")
