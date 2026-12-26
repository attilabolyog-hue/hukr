import formstress as F, collections, re, sys
rows = [l.rstrip('\n').split(' | ') for l in open('C:/Hukr/content/dict.txt', encoding='utf-8')]
V, N, O, U = [], [], [], []
for r in rows:
    r += [''] * (4 - len(r)); new, u = F.forms(r[0], r[2], r[3])
    if new != r[3]:
        if r[2][0] == 'v': V.append(f"{r[0]}: {r[3]} → {new}{' ?' if u else ''}")
        elif r[2].startswith('n.'):
            a, b = r[3].split('; '), new.split('; '); d = [f"{x.split(' ')[-1]}→{y.split(' ')[-1]}" if len(x.split()) < 3 else y for x, y in zip(a, b) if x != y]
            N.append(f"{r[0]}: {', '.join(d)}{' ?' if u else ''}")
        else: O.append(f"{r[0]}: {r[3]} → {new}{' ?' if u else ''}")
    elif u: U.append(f"{r[0]} [{r[2]}]: {r[3]}")
print('IGÉK', len(V)); print('\n'.join(V)); print('MÁS', len(O)); print('\n'.join(O)); print('NEVEK', len(N)); print(' ; '.join(N)); print('BIZONYTALAN, VÁLTOZATLAN', len(U)); print('\n'.join(U))
