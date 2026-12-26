"""A leckék tételeinél megadott alakok (мн., род., я/ти/вони́, nőnem…) összevetése a címkés hangsúlyszótárral."""
import glob, re, formstress as F
n = 0
for f in sorted(glob.glob('C:/Hukr/content/units/u*.txt')):
    sec = ''
    for l in open(f, encoding='utf-8'):
        if l.startswith('## '): sec = l[3:].strip()
        c = [x.strip() for x in l.rstrip('\n').split(' | ')]
        if sec != 'items' or len(c) < 4 or not c[3]: continue
        head, pos, fm = c[0], c[2], c[3]
        if ' ' in head or pos == 'phr': continue
        n += 1; out = []
        for part in re.split(r';\s*', fm):
            m = re.fullmatch(r'(мн\.|род\.) (\S+)', part); v = re.fullmatch(r'я (\S+), ти (\S+), вони́ (\S+)', part); a = re.fullmatch(r'(\S+), (\S+), (\S+)', part)
            if m or v:
                new, u = F.forms(head, pos if pos[0] in 'nv' else 'n', part)
                if new != part: out.append(f'{part} → {new}{" ?" if u else ""}')
            elif a and pos.startswith('adj'):
                new, u = F.forms(head, 'adj', f'{a[1]}, {a[2]}')
                if new != f'{a[1]}, {a[2]}': out.append(f'{part} → {new}{" ?" if u else ""}')
        if out: print(f[-7:-4], head, pos, '|', ' ;; '.join(out))
print('ellenőrzött tétel:', n)
