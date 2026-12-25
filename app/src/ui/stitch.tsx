/** Keresztszemes minták: a hímzett törölköző a program térképe és haladásjelzője. */
import { useMemo } from 'preact/hooks';

/** Fél minták; az utolsó oszlop a tükörtengely. r piros, k sötétkék, y sárga, b kék, g zöld */
const HALF: string[][] = [
  // nyolcágú csillag
  ['...rr...', '...rrr..', '...rrr..', 'rrr.rr.y', 'rrrr.r.y', '.rrrr...', '...yy..k', '.rrrr...', 'rrrr.r.y', 'rrr.rr.y', '...rrr..', '...rrr..', '...rr...'],
  // rombusz magokkal
  ['.......r', '......r.', '.....r.k', '....r.k.', '...r.k.r', '..r.k.r.', '.r.k.r.y', '..r.k.r.', '...r.k.r', '....r.k.', '.....r.k', '......r.', '.......r'],
  // életfa
  ['.......r', '......rr', '..r...rr', '.rrr...g', '..r.g..g', '.....g.g', 'r.....gg', 'rr.g...g', 'r...g..g', '.....g.g', '......gg', '....k..k', '...kkkkk'],
  // két madár a fa körül
  ['........', '..kk...r', '.kkkk..r', 'ykkkk.rr', '..kkkk.g', '..kbbkkg', '..kbbbkg', '...kkkkg', '....kk.g', '....y..g', '....y..g', '...yy.kk', '..kkkkkk'],
  // szőlő
  ['......gg', '...gggg.', '..gg.g.g', '.gg...gg', '.....b.b', '..b.b.b.', '...b.b.b', '..b.b.b.', '...b.b.b', '....b.b.', '.....b.b', '......b.', '.......b'],
  // napraforgó
  ['.......y', '....y.yy', '...yy.yy', '..yyyyyk', '....yykk', '.yyyykkk', 'yyyykkkk', '.yyyykkk', '....yykk', '..yyyyyk', '...yy.yy', '....y.yy', '.......y'],
  // szív
  ['........', '...rr...', '..rrrr..', '.rrrrrr.', '.rrkkrrr', '.rrkrrrr', '..rrrrkr', '...rrrkk', '....rrrk', '.....rrr', '......rr', '.......r', '........'],
  // tölgylevél
  ['.......g', '......gg', '...g..gg', '..ggg.gg', '..gggggg', '...ggggr', '.g..gggr', 'ggg.gg.r', 'ggggggg.', '.gggg.gr', '..gg.g.r', '......rr', '.......r'],
  // hullám és pontok
  ['r.......', 'rr.....k', '.rr...k.', '..rr.k.y', '...rr...', '..k.rr..', '.k.y.rr.', 'k.....rr', '.k.y.rr.', '..k.rr..', '...rr.k.', '..rr...k', '.rr.....'],
  // búzakalász
  ['.......y', '.....y.y', '......yy', '....y.yy', '.....yy.', '...y.yyy', '....yyy.', '.....y.y', '......yy', '.r.....y', 'rkr....y', '.r....gy', '.....ggy'],
  // mályva
  ['........', '....rrr.', '...rrrrr', '..rrrrrr', '..rrryyr', '..rrrryy', '...rrryk', '..rrrryy', '..rrryyr', '..rrrrrr', '...rrrrr', '....rrr.', '........'],
  // hegyek
  ['.......b', '......bb', '.....bbb', '....bb.b', '...bb..b', '..bb.g.b', '.bb.ggg.', 'bb.ggggg', 'b.ggrggg', '.ggrrrgg', 'gggrkrgg', 'gggrkrgg', 'kkkkkkkk'],
  // kereszt virágokkal
  ['r......r', 'rr....rr', '.rr..rrr', '..rk...r', '...k.y.r', '.r...r.r', 'rrrrrrrk', '.r...r.r', '...k.y.r', '..rk...r', '.rr..rrr', 'rr....rr', 'r......r'],
];
export const ROWS = 13;
const full = HALF.map((h) => h.map((r) => r + [...r.slice(0, -1)].reverse().join('')));
const COLORS: Record<string, string> = { r: 'var(--st-r)', k: 'var(--st-k)', y: 'var(--st-y)', b: 'var(--st-b)', g: 'var(--st-g)' };
const X = (c: number, r: number) => `M${c + 0.14} ${r + 0.14}l.72 .72m0-.72l-.72 .72`;

/** Egy hímzett sáv. fill: 0–1, ennyi öltés van már kivarrva balról jobbra. */
export function Band({ n, fill, reps = 4, class: cl = '' }: { n: number; fill: number; reps?: number; class?: string }) {
  const { done, ghost, W } = useMemo(() => {
    const m = full[n % full.length]!, w = m[0]!.length, W = reps * (w + 1) - 1;
    const pts: [number, number, string][] = [];
    for (let c = 0; c < W; c++) for (let r = 0; r < ROWS; r++) { const x = c % (w + 1), ch = x < w ? m[r]![x]! : '.'; if (ch !== '.') pts.push([c, r, ch]); }
    const k = Math.round(pts.length * Math.max(0, Math.min(1, fill)));
    const by: Record<string, string> = {};
    pts.slice(0, k).forEach(([c, r, ch]) => { by[ch] = (by[ch] ?? '') + X(c, r); });
    return { done: by, ghost: pts.slice(k).map(([c, r]) => `M${c + 0.42} ${r + 0.5}h.16`).join(''), W };
  }, [n, fill, reps]);
  return (
    <svg class={'band ' + cl} viewBox={`0 0 ${W} ${ROWS}`} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <path d={ghost} class="ghost" />
      {Object.entries(done).map(([k, d]) => <path key={k} d={d} stroke={COLORS[k]} class="x" />)}
    </svg>
  );
}
/** Haladás a leckében: minden kész feladat egy öltés. */
export function StitchBar({ total, done, marks }: { total: number; done: number; marks?: (0 | 1)[] }) {
  const n = Math.max(1, total);
  return (
    <svg class="stitchbar" viewBox={`0 0 ${n} 1`} preserveAspectRatio="none" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={done} style={{ '--n': n }}>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${i + 0.2} .15L${i + 0.8} .85M${i + 0.8} .15L${i + 0.2} .85`} class={i < done ? (marks?.[i] === 0 ? 'bad' : 'on') : 'off'} vector-effect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
/** Egyetlen minta, varrás közben: a lecke végén. */
export function Motif({ n, animate }: { n: number; animate?: boolean }) {
  const m = full[n % full.length]!, w = m[0]!.length, by: Record<string, [number, number][]> = {};
  m.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') (by[ch] ??= []).push([c, r]); }));
  return (
    <svg class={'motif' + (animate ? ' sew' : '')} viewBox={`0 0 ${w} ${ROWS}`} aria-hidden="true">
      {Array.from({ length: ROWS }, (_, r) => (
        <g key={r} style={{ animationDelay: `${r * 55}ms` }}>
          {Object.entries(by).map(([k, ps]) => { const d = ps.filter((p) => p[1] === r).map(([c, y]) => X(c, y)).join(''); return d && <path key={k} d={d} stroke={COLORS[k]} class="x" />; })}
        </g>
      ))}
    </svg>
  );
}
export const MOTIFS = full.length;
