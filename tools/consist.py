"""Ugyanaz a szóalak hol más hangsúllyal szerepel? (homonímák kivételével hiba)"""
import re, sys, pathlib, collections
sys.stdout.reconfigure(encoding='utf-8')
A='\u0301'; C=pathlib.Path(__file__).resolve().parents[1]/'content'
W=re.compile(r"[А-ЯІЇЄҐа-яіїєґ][А-ЯІЇЄҐа-яіїєґ’'\u0301-]*"); V='аеєиіїоуюя'
d=collections.defaultdict(lambda: collections.defaultdict(set))
for f in sorted((C/'units').glob('u*.txt'))+[C/x for x in ('phrasebook.txt','zakarpattia.txt','mystory.txt','grammar.txt')]:
    for n,l in enumerate(f.read_text(encoding='utf-8').split('\n'),1):
        for m in W.finditer(l):
            w=m[0].lower().strip('-'); p=w.replace(A,'')
            if sum(c in V for c in p)<2: continue
            d[p][w].add(f'{f.stem}:{n}')
for p,v in sorted(d.items()):
    if len(v)>1: print(' | '.join(f"{w} {len(x)}× ({', '.join(sorted(x)[:4])})" for w,x in sorted(v.items(), key=lambda t:-len(t[1]))))
