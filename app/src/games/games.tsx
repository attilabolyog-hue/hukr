import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { allItems, extras, itemOf } from '../data/content.ts';
import { bump, cards, prog, setProg } from '../data/state.ts';
import { dueCards } from '../engine/plan.ts';
import { shuffle } from '../engine/compose.ts';
import { plain } from '../engine/text.ts';
import type { Item } from '../data/types.ts';
import { fx, loadPack, say } from '../audio/player.ts';
import { back } from '../ui/nav.ts';
import { Bar, Btn, Hear, Seg, Uk, Yi } from '../ui/base.tsx';
import { Keys } from '../ui/keyboard.tsx';

const End = ({ h, p, again }: { h: string; p: string; again: () => void }) => <div class="page finish"><div class="scroll"><div class="fin-st tall"><Yi mood="joy" s={110} /></div><h1>{h}</h1><p class="lead">{p}</p></div><div class="foot"><Btn onClick={again}>Még egyszer</Btn><Btn kind="quiet" onClick={back}>Kész</Btn></div></div>;
/** Egyszavas elemek a tanultakból; elöl az esedékesek. Ha még kevés van, az első egységekből pótol. */
function words(min: number, max: number, n: number): Item[] {
  const good = (i?: Item): i is Item => !!i && /^[а-яіїєґ’]+$/i.test(plain(i.uk)) && plain(i.uk).length >= min && plain(i.uk).length <= max && !/^(name|n\.name)/.test(i.pos);
  const due = dueCards().filter((c) => c.k === 'i').map((c) => itemOf(c.id)).filter(good), known = shuffle([...cards.values()].filter((c) => c.k === 'i').map((c) => itemOf(c.id)).filter(good), Math.random);
  const out = [...new Set([...due, ...known])]; if (out.length < n) out.push(...shuffle(allItems().slice(0, 160).filter(good).filter((i) => !out.includes(i)), Math.random));
  return out.slice(0, n);
}

// ---------- számbingó ----------
export function Bingo() {
  const [lv, setLv] = useState<0 | 1 | 2 | 3>(prog.value.letters.length < 6 || Object.keys(prog.value.nodes).length < 40 ? 0 : 1), [run, setRun] = useState(0), [i, setI] = useState(-1), [got, setGot] = useState<number[]>([]), [bad, setBad] = useState(-1), [miss, setMiss] = useState(0);
  const set = useMemo(() => shuffle(extras.numbers.filter((n) => n[2] === lv), Math.random).slice(0, 9), [lv, run]), order = useMemo(() => shuffle(set.map((_, k) => k), Math.random), [set]);
  useEffect(() => { void loadPack('num'); }, []);
  const cur = order[i]; useEffect(() => { if (cur !== undefined) void say(set[cur]![0], 'num'); }, [i]);
  const line = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]].some((l) => l.every((k) => got.includes(k)));
  const fin = i >= 0 && (line || i >= order.length); useEffect(() => { if (fin) { fx('done'); bump({ les: 1, sec: 60 }, 'game'); } }, [fin]);
  if (fin) return <End h={line ? 'Bingó!' : 'Vége a táblának'} p={miss ? `${miss} mellényúlás volt. A számok tempóval rögzülnek, játssz még egyet.` : 'Hibátlanul. Próbáld a következő fokozatot.'} again={() => { setGot([]); setMiss(0); setI(-1); setRun(run + 1); }} />;
  return (
    <div class="page"><Bar title="Számbingó" sub="Három egy sorban nyer" /><div class="scroll">{i < 0 && <Seg label="Fokozat" v={lv} on={setLv} opts={[[0, '0–20'], [1, '0–100'], [2, 'Árak'], [3, 'Idő']]} />}
      {i >= 0 && <div class="center"><Hear t={set[cur!]![0]} pack="num" big /></div>}
      <div class="bingo">{set.map((n, k) => <button type="button" key={k} disabled={i < 0 || got.includes(k)} class={got.includes(k) ? 'got' : bad === k ? 'bad' : ''} onClick={() => { if (k === cur) { fx('ok'); setGot([...got, k]); setTimeout(() => setI(i + 1), 500); } else { fx('bad'); setMiss(miss + 1); setBad(k); setTimeout(() => setBad(-1), 400); void say(set[cur!]![0], 'num'); } }}>{n[1]}</button>)}</div></div>
      <div class="foot">{i < 0 && <Btn onClick={() => setI(0)}>Kezdjük</Btn>}</div></div>
  );
}

// ---------- villámkör ----------
export function Rush() {
  const pool = useMemo(() => { const l = [...cards.values()].filter((c) => c.k === 'i').map((c) => itemOf(c.id)).filter((x): x is Item => !!x); return l.length >= 12 ? l : allItems().slice(0, 40); }, []);
  const [left, setLeft] = useState(-1), [n, setN] = useState(0), [q, setQ] = useState<{ it: Item; o: string[] } | null>(null), [bad, setBad] = useState(''), best = useRef(prog.value.games.rush ?? 0);
  const ask = () => { const it = pool[Math.floor(Math.random() * pool.length)]!, o = shuffle([it.hu[0]!, ...shuffle(pool.filter((x) => x.hu[0] !== it.hu[0]), Math.random).slice(0, 2).map((x) => x.hu[0]!)], Math.random); setQ({ it, o }); setBad(''); void say(it.uk, it.unit); };
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  useEffect(() => { if (left === 0) { fx('done'); bump({ les: 1, sec: 60 }, 'game'); if (n > best.current) setProg((p) => ({ games: { ...p.games, rush: n } })); } }, [left]);
  if (left === 0) return <End h={`${n} jó válasz`} p={n > best.current ? 'Ez az új rekordod.' : `A rekordod ${best.current}.`} again={() => { best.current = prog.value.games.rush ?? 0; setN(0); setLeft(60); ask(); }} />;
  if (!q) return <div class="page"><Bar title="Villámkör" /><div class="scroll scene0"><Yi mood="listen" s={110} /><h1>Hatvan másodperc</h1><p class="lead">Hallasz egy szót vagy mondatot, te a jelentésére koppintasz. Gyorsan, gondolkodás nélkül.</p></div><div class="foot"><Btn icon="bolt" onClick={() => { setLeft(60); ask(); }}>Mehet</Btn></div></div>;
  return <div class="page"><Bar title={`${n} jó`} right={<b class="cd">{left}</b>} /><div class="scroll ex"><div class="center"><Hear t={q.it.uk} pack={q.it.unit} big slow={false} /></div><div class="opts">{q.o.map((o) => <button type="button" key={o} class={'opt' + (bad ? (o === q.it.hu[0] ? ' good' : o === bad ? ' bad' : ' dim') : '')} onClick={() => { if (bad) return; if (o === q.it.hu[0]) { fx('ok'); setN(n + 1); ask(); } else { fx('bad'); setBad(o); setTimeout(ask, 1100); } }}>{o}</button>)}</div></div></div>;
}

// ---------- keresztrejtvény ----------
interface W { it: Item; w: string; r: number; c: number; d: 0 | 1 }
function layout(its: Item[]): { ws: W[]; rows: number; cols: number } | null {
  let best: W[] = [];
  for (let t = 0; t < 60; t++) {
    const l = shuffle(its, Math.random), g = new Map<string, string>(), ws: W[] = [], at = (r: number, c: number) => g.get(r + ',' + c);
    const put = (x: W) => { [...x.w].forEach((ch, k) => g.set(x.d ? `${x.r + k},${x.c}` : `${x.r},${x.c + k}`, ch)); ws.push(x); };
    const w0 = plain(l[0]!.uk).toLowerCase(); put({ it: l[0]!, w: w0, r: 0, c: 0, d: 0 });
    for (const it of l.slice(1)) {
      const w = plain(it.uk).toLowerCase(); let ok: W | null = null;
      for (const [k, ch] of g) { if (ok) break; const [r, c] = k.split(',').map(Number) as [number, number];
        [...w].forEach((x, i) => { if (ok || x !== ch) return; for (const d of [0, 1] as const) { const R = d ? r - i : r, C = d ? c : c - i; let hit = 0, fine = true;
          for (let j = -1; j <= w.length && fine; j++) { const a = d ? R + j : R, b = d ? C : C + j, v = at(a, b); if (j < 0 || j === w.length) { if (v) fine = false; } else if (v) { if (v !== w[j]) fine = false; else hit++; } else if (d ? at(a, b - 1) || at(a, b + 1) : at(a - 1, b) || at(a + 1, b)) fine = false; }
          if (fine && hit > 0 && hit < w.length) { const all = [...ws, { w, r: R, c: C, d } as W], rs = all.map((y) => [y.r, y.r + (y.d ? y.w.length : 1)]), cs = all.map((y) => [y.c, y.c + (y.d ? 1 : y.w.length)]); if (Math.max(...rs.map((y) => y[1]!)) - Math.min(...rs.map((y) => y[0]!)) <= 10 && Math.max(...cs.map((y) => y[1]!)) - Math.min(...cs.map((y) => y[0]!)) <= 9) { ok = { it, w, r: R, c: C, d }; return; } } } }); }
      if (ok) put(ok); if (ws.length >= 7) break;
    }
    if (ws.length > best.length) best = ws; if (best.length >= 7) break;
  }
  if (best.length < 3) return null;
  const r0 = Math.min(...best.map((x) => x.r)), c0 = Math.min(...best.map((x) => x.c)), ws = best.map((x) => ({ ...x, r: x.r - r0, c: x.c - c0 })).sort((a, b) => a.r - b.r || a.c - b.c);
  return { ws, rows: Math.max(...ws.map((x) => x.r + (x.d ? x.w.length : 1))), cols: Math.max(...ws.map((x) => x.c + (x.d ? 1 : x.w.length))) };
}
export function Cross() {
  const [run, setRun] = useState(0), g = useMemo(() => layout(words(3, 8, 16)), [run]), [v, setV] = useState<Record<string, string>>({}), [a, setA] = useState(0), [ok, setOk] = useState<number[]>([]), [no, setNo] = useState(false);
  const fin = !!g && ok.length === g.ws.length; useEffect(() => { if (fin) { fx('done'); bump({ les: 1, sec: 180 }, 'game'); } }, [fin]);
  if (!g) return <div class="page"><Bar title="Keresztrejtvény" /><div class="scroll scene0"><h1>Még kevés a szavad</h1><p class="lead">Két-három lecke után már össze tudom rakni.</p></div></div>;
  if (fin) return <End h="Kiraktad" p={`${g.ws.length} szó a sajátjaid közül.`} again={() => { setV({}); setOk([]); setA(0); setRun(run + 1); }} />;
  const cur = g.ws[a]!, cell = (w: W, k: number) => (w.d ? `${w.r + k},${w.c}` : `${w.r},${w.c + k}`), keysOf = (w: W) => [...w.w].map((_, k) => cell(w, k)), mine = keysOf(cur), at = new Map<string, number[]>(); g.ws.forEach((w, i) => keysOf(w).forEach((k) => at.set(k, [...(at.get(k) ?? []), i])));
  const starts = [...new Set(g.ws.map((w) => cell(w, 0)))];
  const fixed = new Set(ok.flatMap((i) => keysOf(g.ws[i]!))), text = mine.map((k) => v[k] ?? '').join('');
  const type = (s: string) => {
    const n = { ...v };
    if (s.length < text.length) { const k = [...mine].reverse().find((x) => n[x] && !fixed.has(x)); if (k) delete n[k]; setV(n); return; }
    const k = mine.find((x) => !n[x]); if (!k) return; n[k] = s.at(-1)!; setV(n);
    if (mine.every((x) => n[x])) { const good = g.ws.map((w, i) => ({ w, i })).filter(({ w, i }) => !ok.includes(i) && keysOf(w).every((x, j) => n[x] === w.w[j])).map((x) => x.i); if (good.includes(a)) { fx('ok'); void say(cur.it.uk, cur.it.unit); const all = [...ok, ...good]; setOk(all); const nx = g.ws.findIndex((_, i) => !all.includes(i)); if (nx >= 0) setTimeout(() => setA(nx), 300); } else { fx('bad'); setNo(true); setTimeout(() => { setNo(false); setV((o) => { const c = { ...o }; mine.forEach((x) => { if (!fixed.has(x)) delete c[x]; }); return c; }); }, 600); } }
  };
  return (
    <div class="page"><Bar title="Keresztrejtvény" sub={`${ok.length} / ${g.ws.length}`} /><div class="scroll crossw"><div class="cross uk" lang="uk" style={{ '--cols': g.cols, '--rows': g.rows }}>{[...at].map(([k, is]) => { const [r, c] = k.split(',').map(Number), num = starts.indexOf(k); return <button type="button" key={k} style={{ gridRow: r! + 1, gridColumn: c! + 1 }} class={(mine.includes(k) ? (no ? 'no' : 'cur') : '') + (fixed.has(k) ? ' ok' : '')} onClick={() => { const o = is.filter((x) => !ok.includes(x)); if (o.length) setA(o[(o.indexOf(a) + 1) % o.length]!); }}>{num >= 0 && <sup>{num + 1}</sup>}{v[k]}</button>; })}</div></div>
      <div class="turn"><p class="clue"><b>{starts.indexOf(cell(cur, 0)) + 1}.</b> {cur.it.emoji} {cur.it.hu.join(', ')} <small>({cur.w.length} betű, {cur.d ? 'le' : 'keresztbe'})</small></p><Keys v={text} set={type} space={cur.w.includes('’')} /></div></div>
  );
}

// ---------- szókereső ----------
export function Search() {
  const N = 9, [run, setRun] = useState(0), [ok, setOk] = useState<string[]>([]), [sel, setSel] = useState<number[]>([]), from = useRef(-1);
  const { grid, ws } = useMemo(() => {
    const its = words(3, 8, 7), g: string[] = Array(N * N).fill(''), ws: { it: Item; w: string }[] = [];
    for (const it of its) { const w = plain(it.uk).toLowerCase(); for (let t = 0; t < 80; t++) { const [dr, dc] = [[0, 1], [1, 0], [1, 1]][t % 3]!, r = Math.floor(Math.random() * (N - dr! * (w.length - 1))), c = Math.floor(Math.random() * (N - dc! * (w.length - 1))), ix = [...w].map((_, k) => (r + dr! * k) * N + c + dc! * k); if (ix.every((i, k) => i >= 0 && (!g[i] || g[i] === w[k]))) { ix.forEach((i, k) => (g[i] = w[k]!)); ws.push({ it, w }); break; } } }
    const abc = 'аааобвгдеееєжзииіійклмнноопрстуфхцчшюя'; return { grid: g.map((c) => c || abc[Math.floor(Math.random() * abc.length)]!), ws };
  }, [run]);
  const [hit, setHit] = useState<number[]>([]), fin = ok.length === ws.length; useEffect(() => { if (fin && ok.length) { fx('done'); bump({ les: 1, sec: 90 }, 'game'); } }, [fin]);
  if (fin) return <End h="Mind megvan" p="Most mondd ki őket sorban, hangosan." again={() => { setOk([]); setHit([]); setRun(run + 1); }} />;
  const lineTo = (a: number, b: number) => { const dr = Math.floor(b / N) - Math.floor(a / N), dc = (b % N) - (a % N), n = Math.max(Math.abs(dr), Math.abs(dc)); if (!n) return [a]; if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return [a]; return Array.from({ length: n + 1 }, (_, k) => a + k * (Math.sign(dr) * N + Math.sign(dc))); };
  const cellAt = (e: PointerEvent) => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-i]'); return t ? +t.dataset.i! : -1; };
  const up = () => { const s = sel.map((i) => grid[i]).join(''), r = [...s].reverse().join(''), f = ws.find((x) => !ok.includes(x.w) && (x.w === s || x.w === r)); if (f) { fx('ok'); setOk([...ok, f.w]); setHit([...hit, ...sel]); void say(f.it.uk, f.it.unit); } from.current = -1; setSel([]); };
  return (
    <div class="page"><Bar title="Szókereső" sub="Húzd végig az ujjad a szón" /><div class="scroll"><div class="wgrid uk" lang="uk" style={{ '--n': N }} onPointerDown={(e) => { const i = cellAt(e); from.current = i; if (i >= 0) setSel([i]); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (from.current < 0) return; const i = cellAt(e); if (i >= 0) setSel(lineTo(from.current, i)); }} onPointerUp={up} onPointerCancel={up}>{grid.map((c, i) => <span key={i} data-i={i} class={(hit.includes(i) ? 'hit' : '') + (sel.includes(i) ? ' sel' : '')}>{c}</span>)}</div>
      <ul class="find-list">{ws.map((x) => <li key={x.w} class={ok.includes(x.w) ? 'got' : ''}>{x.it.hu[0]}{ok.includes(x.w) ? <Uk t={x.it.uk} /> : <small>{x.w.length} betű</small>}</li>)}</ul></div></div>
  );
}
