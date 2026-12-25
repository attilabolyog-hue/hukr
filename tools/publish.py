"""Közzététel: a kész app a gh-pages ágra, a forrás a main ágra. python publish.py "üzenet" [--main]"""
import subprocess, shutil, sys, time, urllib.request, re
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
R = Path("C:/Hukr"); S, M, A, T = R / "site", R / "repo", R / "app", R / "tools"; LIVE = "https://attilabolyog-hue.github.io/hukr/"
msg = sys.argv[1] + "\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
def git(d, *a, ok=True):
    r = subprocess.run(["git", "-c", "http.postBuffer=524288000", "-c", "core.autocrlf=false", *a], cwd=d, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if ok and r.returncode: print("git", a[0], "HIBA:", (r.stderr or r.stdout)[-600:]); sys.exit(1)
    return r.stdout.strip()
def fresh(src, dst, ignore=None):
    if dst.exists(): shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=ignore)
def commit(d, branch):
    # Titkot, privát adatot nem viszünk ki.
    for f in git(d, "ls-files", "-m", "-o", "--exclude-standard").splitlines():
        p = d / f
        if p.name != "publish.py" and p.suffix in (".ts", ".tsx", ".js", ".json", ".txt", ".md", ".py", ".html", ".sql", "") and p.is_file() and re.search(r"gmail\.com|sb_secret_|BEGIN [A-Z ]*PRIVATE|\"privateKey\"\s*:\s*\"|C:[/\\]Users", p.read_text(encoding="utf-8", errors="ignore")): print("ÁLLJ, gyanús tartalom:", f); sys.exit(1)
    git(d, "add", "-A")
    if not git(d, "status", "--porcelain"): print(branch, "nincs változás"); return
    git(d, "commit", "-m", msg); t = time.time(); git(d, "push", "-u", "origin", branch); print(branch, git(d, "rev-parse", "--short", "HEAD"), "feltöltve", round(time.time() - t), "s", flush=True)
for p in S.iterdir():
    if p.name not in (".git", ".nojekyll"): shutil.rmtree(p) if p.is_dir() else p.unlink()
shutil.copytree(A / "dist", S, dirs_exist_ok=True); (S / ".nojekyll").touch(); commit(S, "gh-pages")
if "--main" in sys.argv:
    for f in ("README.md", "LICENSE", ".gitignore"): shutil.copy2(R / "repo_docs" / f, M / f)
    (M / "app").mkdir(exist_ok=True); (M / "tools/data").mkdir(parents=True, exist_ok=True); (M / "supabase").mkdir(exist_ok=True)
    for f in ("package.json", "package-lock.json", "tsconfig.json", "vite.config.ts", "index.html"): shutil.copy2(A / f, M / "app" / f)
    fresh(A / "src", M / "app/src"); fresh(A / "tests", M / "app/tests"); fresh(A / "public", M / "app/public", shutil.ignore_patterns("audio")); fresh(R / "content", M / "content", shutil.ignore_patterns("*.bak", "lexicon.txt")); fresh(R / "supabase", M / "supabase"); fresh(T / "voices", M / "tools/voices", shutil.ignore_patterns("*.wav"))
    for f in T.glob("*.py"): shutil.copy2(f, M / "tools" / f.name)
    shutil.copy2(T / "data/ok_words.txt", M / "tools/data/ok_words.txt"); commit(M, "main")
want = re.search(r"VERSION = '([^']+)'", (S / "sw.js").read_text(encoding="utf-8")).group(1); t = time.time()
while time.time() - t < 420:
    try: got = re.search(r"VERSION = '([^']+)'", urllib.request.urlopen(LIVE + f"sw.js?{int(time.time())}", timeout=20).read().decode()).group(1)
    except Exception as e: got = type(e).__name__
    if got == want: print("élőben fent van:", got, round(time.time() - t), "s"); break
    time.sleep(12)
else: print("MÉG NEM ÉLŐ, a lapon ez van:", got, "kellene:", want)
