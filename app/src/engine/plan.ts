/** Napi terv: mi az esedékes, mennyi új fér bele, mi a következő lépés az úton. */
import { course, dialogs, drills, itemOf, patterns, stories, unitIndex, units } from '../data/content.ts';
import { cards, courseDay, prog, settings, today } from '../data/state.ts';
import type { Unit } from '../data/types.ts';
import type { LessonSpec } from '../ui/nav.ts';
import { chunks, formIndex, grammarLesson, mk, reviewEx, shuffle, unitCheck, wordLesson, type Ctx, type Ex } from './compose.ts';
import { isDue, isLearned, recallNow, type Card } from './srs.ts';

let forms: Map<string, string[]> | null = null, key = 1;
export function context(speak = settings.value.speak): Ctx {
  forms ??= formIndex(course.units);
  return { units: course.units, level: settings.value.level, speak, rnd: Math.random, forms, nextKey: () => key++ };
}

// ---------- az út ----------
export type NodeKind = 'w' | 'g1' | 'g2' | 'd' | 's' | 'c';
export interface PathNode { id: string; kind: NodeKind; i: number; title: string; sub: string; icon: string; min: number }
export function nodesOf(u: Unit): PathNode[] {
  const ws = chunks(u.items, 6), out: PathNode[] = [];
  const W = (i: number) => { const c = ws[i]; if (c) out.push({ id: `${u.id}:w${i + 1}`, kind: 'w', i, title: `Szavak és mondatok ${i + 1}`, sub: c.slice(0, 3).map((x) => x.hu[0]).join(', '), icon: 'chat', min: 6 }); };
  W(0); W(1);
  out.push({ id: `${u.id}:g1`, kind: 'g1', i: 0, title: u.grammar.title, sub: 'Nyelvtan és mondatminták', icon: 'grid', min: 7 });
  W(2); W(3);
  if (u.dialogs[0]) out.push({ id: `${u.id}:d1`, kind: 'd', i: 0, title: u.dialogs[0].title, sub: 'Párbeszéd, te is beszélsz', icon: 'people', min: 6 });
  W(4);
  out.push({ id: `${u.id}:g2`, kind: 'g2', i: 0, title: 'Mondatminták', sub: 'Ugyanaz a szabály, új szavakkal', icon: 'grid', min: 5 });
  for (let i = 5; i < ws.length; i++) W(i);
  if (u.stories[0]) out.push({ id: `${u.id}:s1`, kind: 's', i: 0, title: u.stories[0].title, sub: 'Rövid történet hanggal', icon: 'book', min: 5 });
  out.push({ id: `${u.id}:c`, kind: 'c', i: 0, title: 'Próba', sub: '15 feladat az egységből, segítség nélkül', icon: 'check', min: 5 });
  return out;
}
export const nodeDone = (id: string) => !!prog.value.nodes[id];
export const unitDone = (u: Unit) => { const c = prog.value.nodes[`${u.id}:c`]; return !!c && c.best >= 0.8; };
export const currentUnit = (): Unit => course.units.find((u) => !unitDone(u) && nodesOf(u).some((n) => !nodeDone(n.id))) ?? course.units.at(-1)!;
export function nextNode(u = currentUnit()): PathNode { const ns = nodesOf(u); return ns.find((n) => !nodeDone(n.id)) ?? ns.at(-1)!; }
/** Mennyire tudja az egységet: a megértett elem fél, a kimondott egész öltés. */
export function unitFill(u: Unit): number {
  let s = 0;
  for (const i of u.items) { const c = cards.get(i.id); if (c) s += isLearned(c) ? 1 : c.st === 'p' ? 0.6 + 0.13 * Math.min(2, c.ok) : 0.25 + 0.15 * Math.min(1, c.ok); }
  return s / Math.max(1, u.items.length);
}

export function lessonFor(u: Unit, n: PathNode): LessonSpec {
  const c = context();
  const base = { unit: u.id, node: n.id, title: n.title };
  if (n.kind === 'w') {
    const its = chunks(u.items, 6)[n.i]!, left = its.filter((i) => !cards.has(i.id));
    const warm = dueCards().filter((x) => !its.some((i) => i.id === x.id)).slice(0, 2).map((x) => asEx(x, c)).filter((x): x is Ex => !!x);
    return { ...base, kind: 'words', exs: wordLesson(u, left.length ? left : its, warm, c) };
  }
  if (n.kind === 'c') return { ...base, kind: 'check', exs: unitCheck(u, c) };
  return { ...base, kind: 'grammar', exs: grammarLesson(u, n.kind === 'g2' ? 2 : 1, c) };
}

// ---------- ismétlés ----------
const asEx = (x: Card, c: Ctx) => reviewEx(x, c, { item: itemOf, pattern: (id) => patterns.get(id), drill: (id) => drills.get(id) });
/** Esedékes kártyák: elöl, amit a legnagyobb eséllyel elfelejtene. */
export function dueCards(now = Date.now()): Card[] {
  return [...cards.values()].filter((c) => isDue(c, now) && exists(c)).map((c) => [recallNow(c, now), c] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
const exists = (c: Card) => (c.k === 'p' ? patterns.has(c.id) : c.k === 'd' ? drills.has(c.id) : !!itemOf(c.id));
/** Egy ismétlőkör: legfeljebb n kártya, hasonlók nem egymás után. */
export function reviewLesson(n = 18, only?: Card[]): LessonSpec | null {
  const c = context(), list = (only ?? dueCards()).slice(0, n);
  if (!list.length) return null;
  const mixed = spread(shuffle(list, c.rnd));
  const exs = mixed.map((x) => asEx(x, c)).filter((x): x is Ex => !!x);
  const known = [...cards.values()].filter((x) => x.k === 'i' && x.n > 1).map((x) => itemOf(x.id)).filter((i) => i && !/\s/.test(i.uk));
  if (exs.length >= 8 && known.length >= 6) {
    const p = shuffle(known, c.rnd).slice(0, 5);
    if (new Set(p.map((i) => i!.unit)).size === 1) exs.push({ t: 'pairs', items: p.map((i) => [i!.uk, i!.hu[0]!]), packs: [], pack: p[0]!.unit, key: c.nextKey() });
  }
  return { title: 'Ismétlés', kind: 'review', exs };
}
function spread(a: Card[]): Card[] {
  const out: Card[] = [], rest = [...a];
  while (rest.length) { const last = out.at(-1), i = rest.findIndex((x) => !last || x.u !== last.u || x.k !== last.k); out.push(rest.splice(Math.max(0, i), 1)[0]!); }
  return out;
}
/** Beszédedzés: amit már értesz, azt mondod is. */
export function speakLesson(n = 12): LessonSpec | null {
  const c = context(true);
  const list = shuffle([...cards.values()].filter((x) => x.k === 'i' && itemOf(x.id)), c.rnd).sort((a, b) => (a.st === 'p' ? 0 : 1) - (b.st === 'p' ? 0 : 1) || a.ok - b.ok).slice(0, n);
  if (list.length < 4) return null;
  return { title: 'Beszédedzés', kind: 'speak', exs: list.map((x) => { const i = itemOf(x.id)!; return { ...mk.say(i.uk.replace(/\s*\([^)]*\)/g, '').split('/')[0]!.trim(), i.hu[0]!, 9, i.note), key: c.nextKey(), pack: i.unit, ...(isDue(x) && x.st === 'p' ? { card: x.id, u: x.u, kind: x.k, stage: x.st } : {}) } as Ex; }) };
}
export function weakCards(): Card[] {
  return [...cards.values()].filter((c) => (c.lap >= 2 || (c.re && c.lap)) && exists(c)).sort((a, b) => b.lap - a.lap);
}

// ---------- mennyi új ----------
const CAP: Record<number, number> = { 15: 6, 30: 8, 45: 10, 60: 14, 90: 20 };
/** Új elemek kerete mára: az ismétlések után megmaradó időből. */
export function newBudget(): { cap: number; left: number; due: number } {
  const d = courseDay(), goal = settings.value.goal, share = d < 30 ? 0.6 : d < 90 ? 0.5 : 0.4;
  const due = dueCards().length, sec = goal * 60 * share - due * 14;
  const cap = Math.max(0, Math.min(CAP[goal]!, Math.floor(sec / 35)));
  return { cap: Math.max(cap, due < 25 ? 6 : 0), left: Math.max(0, cap - today().nw), due };
}

export interface Block { id: 'review' | 'new' | 'speak' | 'dialog' | 'ear' | 'story'; title: string; sub: string; min: number; done: boolean; icon: string }
export const sceneDue = () => Object.entries(prog.value.scenes).filter(([id, s]) => s.due <= Date.now() && s.pass > 0 && (dialogs.has(id) || stories.has(id))).sort((a, b) => a[1].due - b[1].due);
export function todayPlan(): Block[] {
  const t = today(), done = new Set(t.blocks ?? []), due = dueCards().length, out: Block[] = [], n = nextNode(), u = currentUnit(), goal = settings.value.goal;
  const reviewed = done.has('review') && due < 5;
  if (due >= 1 || reviewed) out.push({ id: 'review', title: 'Ismétlés', sub: reviewed ? 'Mára kész' : `${due} kártya vár`, min: Math.max(1, Math.round((Math.min(due, 40) * 15) / 60)), done: reviewed, icon: 'back7' });
  if (prog.value.letters.length < 6 && courseDay() < 21) out.push({ id: 'ear', title: 'Betűk', sub: `${prog.value.letters.length + 1}. csoport a hatból`, min: 5, done: done.has('letters'), icon: 'abc' });
  const enough = newBudget().left <= 0 && t.nw > 0;
  out.push({ id: 'new', title: n.title, sub: `${unitIndex(u.id) + 1}. egység: ${u.title}`, min: n.min, done: done.has('new') && (enough || goal <= 30), icon: n.icon });
  const sc = sceneDue()[0];
  if (sc) out.push({ id: 'dialog', title: dialogs.get(sc[0])?.title ?? stories.get(sc[0])!.title, sub: 'Visszatérő jelenet, most szöveg nélkül', min: 4, done: false, icon: 'people' });
  else if (cards.size >= 8) out.push({ id: 'speak', title: 'Beszédedzés', sub: 'Tíz mondat, csak hangosan', min: 3, done: done.has('speak'), icon: 'mic' });
  if (goal >= 45 && prog.value.letters.length >= 6) out.push({ id: 'ear', title: 'Hangok', sub: 'Hasonló hangok megkülönböztetése', min: 4, done: done.has('ear'), icon: 'ear' });
  return out;
}
export const learnedCount = () => [...cards.values()].filter((c) => c.k === 'i' && isLearned(c)).length;
export const sayableCount = () => [...cards.values()].filter((c) => c.k === 'i' && c.st === 'p').length;
/** Javaslat nehézségváltásra az utolsó válaszok alapján. */
export function levelAdvice(): 'up' | 'down' | null {
  const r = prog.value.recent, l = settings.value.level;
  if (r.length < 60 || Date.now() - settings.value.adviceAt < 3 * 864e5) return null;
  const q = r.slice(-60).reduce((a, b) => a + b, 0) / 60;
  return q >= 0.92 && l !== 'hard' ? 'up' : q < 0.7 && l !== 'easy' ? 'down' : null;
}
export const unitOf = (id: string) => units.get(id);
