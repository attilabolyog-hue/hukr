import { signal } from '@preact/signals';
import { db } from './db.ts';
import type { Card } from '../engine/srs.ts';
import { dayKey, daysBetween, streak } from '../engine/day.ts';
import type { Item } from './types.ts';

export type Level = 'easy' | 'normal' | 'hard';
export interface Settings {
  goal: 15 | 30 | 45 | 60 | 90; level: Level; voice: 'mix' | 'f' | 'm'; rate: number;
  translit: boolean; speak: boolean; sounds: boolean; theme: 'auto' | 'light' | 'dark';
  reminders: string[]; push: boolean; retention: number; stress: boolean; adviceAt: number;
}
export interface DayLog { sec: number; ans: number; ok: number; nw: number; les: number; say: number; blocks?: string[] }
export interface Prog {
  v: 1; started: number; onboarded: boolean;
  /** kész leckék az úton: 'u03:w2' → hányszor, legjobb arány, utoljára mikor */
  nodes: Record<string, { n: number; best: number; at: number }>;
  days: Record<string, DayLog>;
  letters: number[];
  /** hangpárok és hangsúly: az utolsó válaszok (1 jó, 0 rossz) */
  ear: Record<string, { r: number[]; n: number; at: number }>;
  /** párbeszédek, történetek: hányadik kör, mikor jön vissza */
  scenes: Record<string, { pass: number; due: number; at: number; easy: number }>;
  my: Record<string, { pick: [string, string][]; best: number; due: number; n: number }>;
  fav: string[]; custom: Item[];
  /** az utolsó önálló válaszok eredménye a nehézségi javaslathoz */
  recent: number[]; checks: { at: number; score: number; n: number }[]; backup: number; packs: string[]; games: Record<string, number>;
  /** amit a tanuló hibásnak jelölt */
  flags: { at: number; uk: string; hu: string; why: string; note: string }[];
}
export const DEFAULTS: Settings = {
  goal: 30, level: 'normal', voice: 'mix', rate: 1, translit: true, speak: true, sounds: true, theme: 'auto',
  reminders: ['19:00'], push: false, retention: 0.9, stress: true, adviceAt: 0,
};
export const emptyProg = (): Prog => ({
  v: 1, started: Date.now(), onboarded: false, nodes: {}, days: {}, letters: [], ear: {}, scenes: {}, my: {}, fav: [], custom: [], recent: [], checks: [], backup: 0, packs: [], games: {}, flags: [],
});

export const settings = signal<Settings>(DEFAULTS);
export const prog = signal<Prog>(emptyProg());
/** A kártyák egy nagy térképben élnek; a cardsRev jelzi a változást. */
export const cards = new Map<string, Card>();
export const cardsRev = signal(0);

export async function loadState() {
  const [s, p, cs] = await Promise.all([db.get<Partial<Settings>>('settings'), db.get<Prog>('prog'), db.all<Card>('cards')]);
  if (s) settings.value = { ...DEFAULTS, ...s };
  if (p) prog.value = { ...emptyProg(), ...p };
  cards.clear();
  for (const c of cs) cards.set(c.id, c);
  cardsRev.value++;
}
let tp = 0;
export const saveProg = () => { clearTimeout(tp); tp = setTimeout(() => void db.set('prog', prog.value).catch(warn), 250) as unknown as number; };
export const flush = () => { clearTimeout(tp); return db.set('prog', prog.value).catch(warn); };
const warn = (e: unknown) => console.warn('mentés', e);

export function setSettings(p: Partial<Settings>) {
  settings.value = { ...settings.value, ...p };
  void db.set('settings', settings.value).catch(warn);
}
export function setProg(f: (p: Prog) => Partial<Prog>) {
  prog.value = { ...prog.value, ...f(prog.value) };
  saveProg();
}
export function putCard(c: Card) {
  cards.set(c.id, c); cardsRev.value++;
  void db.put('cards', c).catch(warn);
}
export function putCards(cs: Card[]) {
  for (const c of cs) cards.set(c.id, c);
  cardsRev.value++;
  void db.put('cards', cs).catch(warn);
}
export function dropCard(id: string) { cards.delete(id); cardsRev.value++; void db.del('cards', id).catch(warn); }

export const today = (): DayLog => prog.value.days[dayKey()] ?? { sec: 0, ans: 0, ok: 0, nw: 0, les: 0, say: 0 };
export function bump(p: Partial<Record<'sec' | 'ans' | 'ok' | 'nw' | 'les' | 'say', number>>, block?: string) {
  const k = dayKey(), d = { ...today() };
  for (const [a, b] of Object.entries(p) as ['sec', number][]) d[a] += b;
  if (block) d.blocks = [...new Set([...(d.blocks ?? []), block])];
  setProg((q) => ({ days: { ...q.days, [k]: d } }));
}
export const courseDay = () => Math.max(0, daysBetween(dayKey(prog.value.started), dayKey()));
export const streakNow = () => streak((k) => (prog.value.days[k]?.les ?? 0) > 0);

/** Minden helyi adat egy szövegben: mentéshez és átvitelhez. */
export function exportAll(): string {
  return JSON.stringify({ app: 'hukr', v: 1, at: Date.now(), settings: settings.value, prog: prog.value, cards: [...cards.values()] });
}
export async function importAll(text: string) {
  const d = JSON.parse(text);
  if (d.app !== 'hukr' || !Array.isArray(d.cards)) throw new Error('Ez nem Hukr mentés.');
  await db.clear('cards');
  cards.clear();
  settings.value = { ...DEFAULTS, ...d.settings }; prog.value = { ...emptyProg(), ...d.prog };
  await db.set('settings', settings.value); await db.set('prog', prog.value);
  putCards(d.cards);
}
export function logAnswer(id: string, g: number, ms: number, ex: string, st: string) {
  void db.add('log', [Date.now(), id, g, ms, ex, st]).catch(warn);
}
