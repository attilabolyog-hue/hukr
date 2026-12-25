/** Leckék összeállítása: melyik elemhez milyen feladat jön, és milyen sorrendben. */
import type { Drill, Item, Pattern, Unit, Pair, SoundPair } from '../data/types.ts';
import type { Card } from './srs.ts';
import { UK_WORD, plain, strict, isVowel, ACUTE, learnNames, lowerFirst } from './text.ts';

export type ExBody =
  | { t: 'intro'; item: Item }
  | { t: 'choose'; mode: 'audio' | 'uk' | 'hu' | 'spell'; uk: string; hu: string; opts: string[]; ans: string; emoji?: string }
  | { t: 'pairs'; items: Pair[]; packs: string[] }
  | { t: 'build'; uk: string; hu: string; tiles: string[]; heard: boolean }
  | { t: 'letters'; uk: string; hu: string; tiles: string[]; emoji?: string }
  | { t: 'type'; uk: string; hu: string; accept: string[]; heard: boolean }
  | { t: 'gap'; drill: Drill; opts: string[] }
  | { t: 'fill'; uk: string; hu: string; word: string; opts: string[] }
  | { t: 'say'; uk: string; hu: string; accept: string[]; limit: number; note?: string }
  | { t: 'read'; uk: string; hu: string; accept: string[] }
  | { t: 'note'; unit: Unit }
  | { t: 'swap'; pattern: Pattern }
  | { t: 'sound'; pair: SoundPair; i: number }
  | { t: 'stress'; uk: string; hu: string };
export type Ex = ExBody & {
  key: number; pack: string;
  /** a kártya, amelyet a válasz értékel */
  card?: string; isNew?: boolean; u?: string; kind?: 'i' | 'p' | 'd' | 'c'; tries?: number; stage?: string;
};
export interface Ctx {
  units: Unit[]; level: 'easy' | 'normal' | 'hard'; speak: boolean; rnd: () => number; forms: Map<string, string[]>; nextKey: () => number;
}

export const shuffle = <T,>(a: T[], rnd: () => number): T[] => {
  const o = [...a];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j]!, o[i]!]; }
  return o;
};
const wordsOf = (s: string) => s.match(UK_WORD) ?? [];
const stemKey = (w: string) => { const p = plain(w).toLowerCase(); return p.length < 4 ? '' : p.slice(0, Math.max(3, p.length - 2)); };

/** Ugyanannak a szónak a tananyagban előforduló alakjai: ebből lesznek a rossz végződésű csempék. */
export function formIndex(units: Unit[]): Map<string, string[]> {
  learnGlosses(units);
  const m = new Map<string, Map<string, string>>();
  const add = (s: string) => { for (const w of wordsOf(s)) { const k = stemKey(w); if (!k) continue; const f = m.get(k) ?? new Map(); const p = plain(w).toLowerCase(); if (!f.has(p)) f.set(p, lowerFirst(w)); m.set(k, f); } };
  for (const u of units) {
    for (const i of u.items) { learnNames(i.uk); learnNames(i.ex[0]); }
    for (const d of u.dialogs) for (const t of d.turns) (t.who === 'P' ? [t.uk ?? ''] : (t.opts ?? []).map((o) => o.uk)).forEach((x) => learnNames(x));
    for (const s of u.stories) s.lines.forEach((l) => learnNames(l[0]));
  }
  for (const u of units) {
    for (const i of u.items) { add(i.uk); add(i.forms); add(i.ex[0]); }
    for (const p of u.patterns) { add(p.uk.join(' ')); for (const s of p.swaps) add(s[0]); }
    for (const d of u.drills) { add(d.ok); d.wrong.forEach(add); }
  }
  return new Map([...m].filter(([, f]) => f.size > 1).map(([k, f]) => [k, [...f.values()]]));
}
const variants = (w: string, c: Ctx): string[] => (c.forms.get(stemKey(w)) ?? []).filter((f) => strict(f) !== strict(w));

function pool(c: Ctx, unit: string): Item[] {
  const at = c.units.findIndex((u) => u.id === unit);
  return c.units.slice(Math.max(0, at - 2), Math.max(1, at + 1)).flatMap((u) => u.items);
}
/** Rossz válaszok: hasonló szófaj és hossz, eltérő jelentés. */
export function distract(item: Item, c: Ctx, n: number, side: 'uk' | 'hu'): string[] {
  const val = (i: Item) => (side === 'uk' ? i.uk : i.hu[0]!);
  const mine = val(item), taken = new Set(item.hu.map((h) => h.toLowerCase()));
  const cand = pool(c, item.unit).filter((i) => i.id !== item.id && !i.hu.some((h) => taken.has(h.toLowerCase())) && strict(i.uk) !== strict(item.uk));
  const score = (i: Item) => (i.pos.split('.')[0] === item.pos.split('.')[0] ? 0 : 3) + Math.abs(val(i).length - mine.length) / 6 + c.rnd() * 1.5;
  const out: string[] = [];
  for (const i of cand.map((x) => [score(x), x] as const).sort((a, b) => a[0] - b[0])) { const v = val(i[1]); if (v !== mine && !out.includes(v)) out.push(v); if (out.length === n) break; }
  return out;
}
/** Azonos magyar jelentésű tételek: ha a tanuló a másikat mondja, az is jó. A zárójeles segítség számít: „hét (7)” és „hét (7 nap)” két külön szó. */
const glossKey = (h: string) => h.toLowerCase().replace(/[.!?…,„”"]/g, '').replace(/\s+/g, ' ').trim();
let byGloss = new Map<string, string[]>();
export function learnGlosses(units: Unit[]) {
  byGloss = new Map();
  for (const u of units) for (const i of u.items) for (const h of i.hu) { const k = glossKey(h), l = byGloss.get(k); if (l) l.push(i.uk); else byGloss.set(k, [i.uk]); }
}
const accepts = (uk: string, hu = '') => {
  const a = [uk];
  if (uk.includes('/')) a.push(...uk.split('/').map((x) => x.trim()));
  if (/\(.+\)/.test(uk)) a.push(uk.replace(/\s*\([^)]*\)/g, ''), uk.replace(/[()]/g, ''));
  for (const o of byGloss.get(glossKey(hu)) ?? []) if (o !== uk && !uk.startsWith(o)) a.push(say1(o));
  return a;
};
const say1 = (uk: string) => uk.replace(/\s*\([^)]*\)/g, '').split('/')[0]!.trim();

export const mk = {
  read: (uk: string, hu: string): ExBody => ({ t: 'read', uk, hu, accept: [uk] }),
  choose(i: Item, mode: 'audio' | 'uk' | 'hu' | 'spell', c: Ctx): ExBody {
    const side = mode === 'hu' || mode === 'spell' ? 'uk' : 'hu', ans = side === 'uk' ? i.uk : i.hu[0]!;
    return { t: 'choose', mode, uk: i.uk, hu: i.hu[0]!, ans, opts: shuffle([ans, ...distract(i, c, 3, side)], c.rnd), emoji: i.emoji };
  },
  build(uk: string, hu: string, c: Ctx, heard = false): ExBody {
    const ws = uk.replace(/[«»„”"]/g, '').split(/\s+/).map((w) => w.replace(/^[^а-яіїєґ\d]+|[^а-яіїєґ’\u0301\d]+$/gi, '')).filter(Boolean);
    const extra: string[] = [];
    for (const w of shuffle(ws, c.rnd)) { const v = shuffle(variants(w, c), c.rnd)[0]; if (v && !ws.some((x) => strict(x) === strict(v)) && !extra.includes(v)) extra.push(v); if (extra.length >= (c.level === 'easy' ? 1 : c.level === 'hard' ? 4 : 2)) break; }
    return { t: 'build', uk, hu, heard, tiles: shuffle([...ws, ...extra], c.rnd) };
  },
  letters(i: Item, c: Ctx): ExBody {
    const ls = [...plain(i.uk).toLowerCase()].filter((x) => x !== ' ');
    const v = 'аеиіоуяюєї', k = 'бвгґдзклмнпрстхцчшщжйь', extra = c.level === 'easy' ? 0 : c.level === 'hard' ? 4 : 2;
    const pick = Array.from({ length: extra }, (_, n) => { const s = n % 2 ? k : v; return s[Math.floor(c.rnd() * s.length)]!; });
    return { t: 'letters', uk: i.uk, hu: i.hu[0]!, tiles: shuffle([...ls, ...pick], c.rnd), emoji: i.emoji };
  },
  type: (uk: string, hu: string, heard = false): ExBody => ({ t: 'type', uk, hu, accept: heard ? accepts(uk) : accepts(uk, hu), heard }),
  say: (uk: string, hu: string, limit = 8, note = ''): ExBody => ({ t: 'say', uk, hu, accept: accepts(uk, hu), limit, note }),
  gap: (d: Drill, c: Ctx): ExBody => ({ t: 'gap', drill: d, opts: shuffle([d.ok, ...d.wrong], c.rnd) }),
  fill(uk: string, hu: string, c: Ctx, focus?: string): ExBody | null {
    const ws = wordsOf(uk).filter((w) => plain(w).length >= 3);
    if (ws.length < 2) return null;
    const fk = focus ? stemKey(focus) : '';
    const word = ws.find((w) => fk && stemKey(w) === fk) ?? ws[Math.floor(c.rnd() * ws.length)]!;
    const low = lowerFirst;
    const opts = [low(word)];
    for (const v of shuffle(variants(word, c), c.rnd)) { if (opts.length < 3 && !opts.some((o) => strict(o) === strict(v))) opts.push(v); }
    const all = shuffle(c.units.flatMap((u) => u.items).filter((i) => !i.uk.includes(' ') && Math.abs(plain(i.uk).length - plain(word).length) <= 1), c.rnd);
    for (const i of all) { if (opts.length >= 4) break; const w = lowerFirst(i.uk.replace(/[.!?…,]+$/u, '')); if (!/[/(]/.test(w) && !opts.some((o) => strict(o) === strict(w))) opts.push(w); }
    return opts.length < 3 ? null : { t: 'fill', uk, hu, word, opts: shuffle(opts, c.rnd) };
  },
  pattern(p: Pattern, k: number): Pair { const s = p.swaps[k % p.swaps.length]!; return [p.uk[0] + s[0] + p.uk[1], p.hu[0] + s[1] + p.hu[1]]; },
};
const isPhrase = (i: Item) => /\s/.test(i.uk.trim());
const wrap = (b: ExBody, c: Ctx, pack: string, x: Partial<Ex> = {}): Ex => ({ ...b, key: c.nextKey(), pack, ...x }) as Ex;
const countVowels = (s: string) => [...s].filter(isVowel).length;

/** Segített felidézés: az új elem második megjelenése. */
function guided(i: Item, c: Ctx): Ex {
  const r = c.rnd(), n = wordsOf(i.uk).length;
  if (isPhrase(i)) return wrap(r < 0.6 && n >= 3 ? mk.build(i.uk, i.hu[0]!, c, r < 0.25) : mk.choose(i, r < 0.8 ? 'audio' : 'hu', c), c, i.unit);
  if (r < 0.4 && plain(i.uk).length <= 9) return wrap(mk.letters(i, c), c, i.unit);
  return wrap(mk.choose(i, r < 0.75 ? 'audio' : 'hu', c), c, i.unit);
}
/** Önálló felidézés magyarból: beszéd, vagy ha most nem lehet, írás. */
function free(i: Item, c: Ctx, x: Partial<Ex>): Ex {
  const limit = c.level === 'easy' ? 14 : c.level === 'hard' ? 5 : 9;
  if (c.speak && c.rnd() < 0.8) return wrap(mk.say(say1(i.uk), i.hu[0]!, limit, i.note), c, i.unit, x);
  if (plain(i.uk).length <= (c.level === 'hard' ? 40 : 14)) return wrap(mk.type(i.uk, i.hu[0]!), c, i.unit, x);
  return wrap(mk.build(i.uk, i.hu[0]!, c), c, i.unit, x);
}

/** Szólecke: hat új elem, mindegyik három találkozással. */
export function wordLesson(u: Unit, items: Item[], warm: Ex[], c: Ctx): Ex[] {
  const I = (i: Item) => wrap({ t: 'intro', item: i }, c, u.id);
  const F = (i: Item) => free(i, c, { card: i.id, isNew: true, u: u.id, kind: 'i' });
  const out: Ex[] = [...warm], q = items.map((i) => ({ i, step: 0, at: -9 }));
  let live: typeof q = [], pos = 0, next = 0;
  while (next < q.length || live.length) {
    // Egyszerre legfeljebb három félkész elem; a következő találkozás előtt legalább egy, illetve három másik feladat van.
    const ready = live.filter((x) => pos - x.at > (x.step === 1 ? 1 : 3)).sort((a, b) => a.at - b.at)[0];
    if ((!ready || live.length < 2) && live.length < 3 && next < q.length) { const x = q[next++]!; out.push(I(x.i)); x.step = 1; x.at = pos++; live.push(x); continue; }
    const x = ready ?? live.sort((a, b) => a.at - b.at)[0]!;
    if (x.step === 1) { out.push(guided(x.i, c)); x.step = 2; x.at = pos++; } else { out.push(F(x.i)); pos++; live = live.filter((y) => y !== x); }
  }
  // Hallás: két példamondat az új elemekkel.
  const ls = shuffle(items.filter((i) => wordsOf(i.ex[0]).length >= 3), c.rnd).slice(0, 2);
  for (const i of ls) { const f = mk.fill(i.ex[0], i.ex[1], c, i.uk); if (f) out.push(wrap(f, c, u.id)); }
  // Felolvasás: egy mondat, amelyben minden szó ismerős.
  const rd = shuffle(items.filter((i) => wordsOf(i.ex[0]).length >= 3 && !ls.includes(i)), c.rnd)[0];
  if (rd && c.speak) out.push(wrap(mk.read(rd.ex[0], rd.ex[1]), c, u.id));
  // Párosításba nem kerülhet két azonos jelentésű elem.
  const ps = shuffle(items, c.rnd).filter((i, k, all) => all.findIndex((x) => glossKey(x.hu[0]!) === glossKey(i.hu[0]!)) === k).slice(0, 5);
  if (ps.length === 5) out.push(wrap({ t: 'pairs', items: ps.map((i) => [i.uk, i.hu[0]!] as Pair), packs: ps.map((i) => i.unit) }, c, u.id));
  return out;
}

/** Nyelvtanlecke: szabály, minta, aztán feladatok és kimondott cserék felváltva. */
export function grammarLesson(u: Unit, part: 1 | 2, c: Ctx): Ex[] {
  const half = Math.ceil(u.patterns.length / 2), ps = part === 1 ? u.patterns.slice(0, half) : u.patterns.slice(half);
  const ds = shuffle(u.drills, c.rnd).slice(0, part === 1 ? 8 : 5);
  const out: Ex[] = part === 1 ? [wrap({ t: 'note', unit: u }, c, u.id)] : [];
  let d = 0;
  const drill = () => { const x = ds[d++]; if (x) out.push(wrap(mk.gap(x, c), c, u.id, { card: x.id, kind: 'd', u: u.id, isNew: false })); };
  const sayP = (p: Pattern, k: number, x: Partial<Ex> = {}) => { const [uk, hu] = mk.pattern(p, k); out.push(wrap(c.speak ? mk.say(uk, hu, c.level === 'hard' ? 6 : 10) : mk.build(uk, hu, c), c, u.id, x)); };
  for (const p of ps) {
    out.push(wrap({ t: 'swap', pattern: p }, c, u.id));
    const ks = shuffle(p.swaps.map((_, k) => k), c.rnd);
    sayP(p, ks[0]!); drill(); drill();
    sayP(p, ks[1]!); if (part === 2) drill();
    if (ks.length > 2) sayP(p, ks[2]!, { card: p.id, isNew: true, kind: 'p', u: u.id });
  }
  while (d < ds.length) drill();
  return out;
}

/** Egy esedékes kártyához illő feladat a fokozat és a nehézség szerint. */
export function reviewEx(card: Card, c: Ctx, get: { item: (id: string) => Item | undefined; pattern: (id: string) => Pattern | undefined; drill: (id: string) => Drill | undefined }): Ex | null {
  const x: Partial<Ex> = { card: card.id, u: card.u, kind: card.k, stage: card.st };
  if (card.k === 'd') { const d = get.drill(card.id); return d ? wrap(mk.gap(d, c), c, card.u, x) : null; }
  if (card.k === 'p') {
    const p = get.pattern(card.id);
    if (!p) return null;
    const [uk, hu] = mk.pattern(p, Math.floor(c.rnd() * p.swaps.length));
    return wrap(c.speak ? mk.say(uk, hu, c.level === 'hard' ? 6 : 10) : mk.build(uk, hu, c), c, card.u, x);
  }
  const i = get.item(card.id);
  if (!i) return null;
  const pack = i.unit, n = wordsOf(i.uk).length, r = c.rnd();
  if (card.st === 'r') {
    if (c.level === 'hard' && r < 0.45 && plain(i.uk).length <= 30) return wrap(mk.type(i.uk, i.hu[0]!, true), c, pack, x);
    if (r < 0.15 && n >= 3 && c.speak) return wrap(mk.read(i.uk, i.hu[0]!), c, pack, x);
    if (r < 0.3 && n >= 3) return wrap(mk.build(i.uk, i.hu[0]!, c, true), c, pack, x);
    if (r < 0.5) { const f = mk.fill(i.ex[0], i.ex[1], c, i.uk); if (f) return wrap(f, c, pack, x); }
    return wrap(mk.choose(i, c.level === 'easy' && r < 0.75 ? 'uk' : 'audio', c), c, pack, x);
  }
  if (c.level === 'easy' && card.ok === 0) return wrap(n >= 3 ? mk.build(i.uk, i.hu[0]!, c) : plain(i.uk).length <= 9 ? mk.letters(i, c) : mk.choose(i, 'hu', c), c, pack, x);
  return free(i, c, x);
}
/** Rontás után könnyebb változat jön vissza. */
export function easier(ex: Ex, c: Ctx, item?: Item): Ex {
  const keep = { card: ex.card, u: ex.u, kind: ex.kind, isNew: ex.isNew, tries: (ex.tries ?? 0) + 1, stage: ex.stage };
  if (ex.t === 'say' && keep.tries >= 2) return wrap(wordsOf(ex.uk).length >= 3 ? mk.build(ex.uk, ex.hu, c) : mk.type(ex.uk, ex.hu), c, ex.pack, keep);
  if (ex.t === 'type' && item && keep.tries >= 1 && !isPhrase(item)) return wrap(mk.letters(item, c), c, ex.pack, keep);
  if (ex.t === 'type' && wordsOf(ex.uk).length >= 3) return wrap(mk.build(ex.uk, ex.hu, c), c, ex.pack, keep);
  if (ex.t === 'gap') return wrap(mk.gap(ex.drill, c), c, ex.pack, keep);
  if (ex.t === 'choose' && item) return wrap(mk.choose(item, ex.mode, c), c, ex.pack, keep);
  const { key: _k, ...rest } = ex;
  return { ...rest, ...keep, key: c.nextKey() } as Ex;
}
/** Záró próba: 15 feladat segítség nélkül, az egység minden részéből. */
export function unitCheck(u: Unit, c: Ctx): Ex[] {
  const it = shuffle(u.items, c.rnd), ph = it.filter(isPhrase), wd = it.filter((i) => !isPhrase(i)), out: Ex[] = [];
  const S = (uk: string, hu: string) => wrap(c.speak ? mk.say(uk, hu, 12) : wordsOf(uk).length > 3 ? mk.build(uk, hu, c) : mk.type(uk, hu), c, u.id);
  for (const i of ph.slice(0, 4)) out.push(S(say1(i.uk), i.hu[0]!));
  for (const i of wd.slice(0, 3)) out.push(plain(i.uk).length <= 12 ? wrap(mk.type(i.uk, i.hu[0]!), c, u.id) : S(say1(i.uk), i.hu[0]!));
  for (const d of shuffle(u.drills, c.rnd).slice(0, 3)) out.push(wrap(mk.gap(d, c), c, u.id));
  for (const p of shuffle(u.patterns, c.rnd).slice(0, 2)) out.push(S(...mk.pattern(p, Math.floor(c.rnd() * p.swaps.length))));
  for (const i of ph.slice(4, 6)) out.push(wrap(mk.choose(i, 'audio', c), c, u.id));
  for (const i of wd.slice(3, 5)) { const f = mk.fill(i.ex[0], i.ex[1], c, i.uk); if (f) out.push(wrap(f, c, u.id)); }
  for (const i of [...ph.slice(6), ...wd.slice(5)]) { if (out.length >= 15) break; out.push(wrap(mk.choose(i, 'audio', c), c, u.id)); }
  return shuffle(out, c.rnd).slice(0, 15);
}
export const stressable = (w: string) => !/\s/.test(w) && countVowels(w) >= 2 && w.includes(ACUTE);
export function chunks<T>(a: T[], size: number): T[][] {
  const n = Math.max(1, Math.round(a.length / size)), out: T[][] = [];
  for (let i = 0, at = 0; i < n; i++) { const len = Math.ceil((a.length - at) / (n - i)); out.push(a.slice(at, at + len)); at += len; }
  return out;
}
