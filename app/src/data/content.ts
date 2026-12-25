import type { Course, Dialog, DictRow, Drill, Extras, Item, Pattern, Story, Unit } from './types.ts';
import { plain, strict } from '../engine/text.ts';
import { prog } from './state.ts';

export let course: Course = { v: '', units: [], packs: {} };
export let extras: Extras;
export const units = new Map<string, Unit>();
const items = new Map<string, Item>();
export const patterns = new Map<string, Pattern>();
export const drills = new Map<string, Drill>();
export const dialogs = new Map<string, Dialog>();
export const stories = new Map<string, Story>();
/** Ukrán szó → tétel, a szövegekben koppintható szavakhoz. */
const byForm = new Map<string, Item>();
/** Melyik egység csomagjában van meg egy elem hangja. */
const home = new Map<string, string>();
export const homeOf = (t: string) => home.get(t);
let dict: DictRow[] | null = null;

const url = (f: string) => import.meta.env.BASE_URL + 'data/' + f;
async function json<T>(f: string): Promise<T> {
  const r = await fetch(url(f));
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  return r.json();
}
export async function loadContent() {
  [course, extras] = await Promise.all([json<Course>('course.json'), json<Extras>('extras.json')]);
  for (const u of course.units) {
    units.set(u.id, u);
    for (const i of u.items) {
      i.unit = u.id; items.set(i.id, i); home.set(i.uk, u.id); home.set(i.ex[0], u.id);
      for (const f of [i.uk, ...i.forms.split(/[;,]/)]) {
        const w = strict(f).replace(/^(я|ти|він|вони|мн|род|док|недок|ж|с)\s+/u, '');
        if (w && !w.includes(' ') && !byForm.has(w)) byForm.set(w, i);
      }
    }
    for (const p of u.patterns) { p.unit = u.id; patterns.set(p.id, p); }
    for (const d of u.drills) { d.unit = u.id; drills.set(d.id, d); }
    for (const d of u.dialogs) { d.unit = u.id; dialogs.set(d.id, d); }
    for (const s of u.stories) { s.unit = u.id; stories.set(s.id, s); }
  }
}
export const itemOf = (id: string): Item | undefined => items.get(id) ?? prog.value.custom.find((c) => c.id === id);
export const allItems = () => [...items.values()];
export async function loadDict(): Promise<DictRow[]> { return (dict ??= await json<DictRow[]>('dict.json').catch(() => [])); }

/** A tananyag minden szóalakja: szótári alak, jelentés, nyelvtani címke. */
interface Gloss { e: [string, string][]; i: string[]; f: Record<string, [number, number]> }
let gloss: Gloss | null = null;
export async function loadGloss() { gloss ??= await json<Gloss>('glosses.json').catch(() => null); }
export interface Meaning { uk: string; hu: string; info?: string; item?: Item }
/** Egy szó jelentése: pontos alak a tananyagból, különben a tételek és a szótár címszavai. */
export function lookup(word: string): Meaning | null {
  const low = word.toLowerCase(), w = strict(word), g = gloss?.f[low];
  if (g) { const [uk, hu] = gloss!.e[g[0]]!, item = byForm.get(strict(uk)); return { uk, hu, info: gloss!.i[g[1]], item: item && strict(item.uk) === strict(uk) ? item : undefined }; }
  const hit = byForm.get(w);
  if (hit) return { uk: hit.uk, hu: hit.hu.join(', '), item: hit };
  const d = dict?.find((r) => plain(r[0]).toLowerCase() === w);
  return d ? { uk: d[0], hu: d[1] } : null;
}
export const unitIndex = (id: string) => course.units.findIndex((u) => u.id === id);
