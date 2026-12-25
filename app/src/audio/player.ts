/**
 * Hang lejátszása. Egy csomag = egy egység minden mondata egyetlen fájlban:
 * [4 bájt fejléchossz][JSON: { "f": { szöveg: [kezdet, hossz] }, "m": {…} }][MP3 darabok].
 * Egyetlen <audio> elem szól végig, mert iOS-en csak így játszik koppintás nélkül is.
 */
import { signal } from '@preact/signals';
import { course, homeOf } from '../data/content.ts';
import type { VoiceId } from '../data/types.ts';
import { settings, setProg, prog } from '../data/state.ts';
import { plain } from '../engine/text.ts';

type Index = Record<VoiceId, Record<string, [number, number]>>;
interface Loaded { blob: Blob; base: number; ix: Index }
const CACHE = 'audio-v1', KEEP = 12;
const loaded = new Map<string, Promise<Loaded | null>>();
const el = new Audio();
el.preload = 'auto';
const fxEl = new Audio();
export const speaking = signal<string | null>(null);
export const downloading = signal<string | null>(null);
let ticket = 0, lastUrl = '', unlocked = false;
const session = () => (navigator as any).audioSession as { type: string } | undefined;
export const setSession = (t: 'playback' | 'play-and-record' | 'auto') => { const s = session(); if (s) try { s.type = t; } catch { /* régi iOS */ } };

/** Az első koppintáskor kell hívni: ettől kezdve a program magától is lejátszhat. */
export function unlock() {
  if (unlocked) return;
  unlocked = true;
  setSession('playback');
  const quiet = wav([], 0.08);
  for (const a of [el, fxEl]) { a.src = quiet; a.play().catch(() => { unlocked = false; }); }
}

const packUrl = (id: string) => { const p = course.packs[id]; return p ? import.meta.env.BASE_URL + 'audio/' + p.f : null; };
export async function hasPack(id: string): Promise<boolean> {
  const u = packUrl(id);
  if (!u || !('caches' in window)) return false;
  return !!(await (await caches.open(CACHE)).match(u));
}
export function loadPack(id: string): Promise<Loaded | null> {
  const old = loaded.get(id);
  // A legutóbb használt csomagok maradnak a memóriában, a többi a telefon tárából töltődik újra.
  if (old) { loaded.delete(id); loaded.set(id, old); return old; }
  if (loaded.size >= KEEP) loaded.delete(loaded.keys().next().value!);
  const p = (async () => {
    const u = packUrl(id);
    if (!u) return null;
    let res: Response | undefined;
    const c = 'caches' in window ? await caches.open(CACHE).catch(() => null) : null;
    res = await c?.match(u);
    if (!res) {
      downloading.value = id;
      try {
        res = await fetch(u);
        if (!res.ok) throw new Error(String(res.status));
        if (c) { await c.put(u, res.clone()).catch(() => {}); if (!prog.value.packs.includes(id)) setProg((q) => ({ packs: [...q.packs, id] })); }
      } finally { downloading.value = null; }
    }
    const blob = await res.blob();
    const n = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0);
    const ix = JSON.parse(await blob.slice(4, 4 + n).text()) as Index;
    return { blob, base: 4 + n, ix };
  })().catch((e) => { console.warn('hangcsomag', id, e); loaded.delete(id); return null; });
  loaded.set(id, p);
  return p;
}
/** Régi verziójú csomagok törlése, hogy ne foglaljanak helyet. */
export async function tidyPacks() {
  if (!('caches' in window)) return;
  const c = await caches.open(CACHE), keep = new Set(Object.keys(course.packs).map((id) => new URL(packUrl(id)!, location.href).href));
  for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
}

export interface SayOpts { voice?: VoiceId; slow?: boolean; key?: string }
let flip = false;
const pick = (v?: VoiceId): VoiceId => v ?? (settings.value.voice === 'mix' ? ((flip = !flip) ? 'f' : 'm') : settings.value.voice);

/** Lejátszik egy ukrán szöveget; akkor tér vissza, amikor véget ért vagy félbeszakadt. */
export async function say(text: string, pack: string, o: SayOpts = {}): Promise<boolean> {
  const my = ++ticket;
  el.pause();
  const key = o.key ?? text;
  speaking.value = key;
  const done = (ok: boolean) => { if (my === ticket) speaking.value = null; return ok; };
  const v = pick(o.voice), find = (x: Loaded | null) => x && (x.ix[v]?.[text] ?? x.ix[v === 'f' ? 'm' : 'f']?.[text]);
  let p = await loadPack(pack), hit = find(p);
  const other = homeOf(text);
  if (!hit && other && other !== pack) { p = await loadPack(other); hit = find(p); }
  if (my !== ticket) return false;
  const rate = settings.value.rate * (o.slow ? 0.72 : 1);
  if (!p || !hit) return done(await synth(text, rate, my));
  const src = URL.createObjectURL(p.blob.slice(p.base + hit[0], p.base + hit[0] + hit[1], 'audio/mpeg'));
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = src;
  return new Promise<boolean>((ok) => {
    const end = (r: boolean) => { el.onended = el.onerror = el.onpause = null; clearTimeout(t); ok(done(r)); };
    const t = setTimeout(() => end(false), 20000);
    el.onended = () => end(true);
    el.onerror = () => end(false);
    el.src = src;
    (el as any).preservesPitch = true;
    el.defaultPlaybackRate = el.playbackRate = rate;
    el.play().then(() => { el.onpause = () => { if (!el.ended) end(false); }; }).catch(() => end(false));
  });
}
export function stop() { ticket++; el.pause(); speaking.value = null; try { speechSynthesis.cancel(); } catch { /* nincs */ } }

/** Tartalék: a telefon saját ukrán hangja, ha egy mondathoz nincs felvétel. */
function synth(text: string, rate: number, my: number): Promise<boolean> {
  return new Promise((ok) => {
    if (!('speechSynthesis' in window)) return ok(false);
    const u = new SpeechSynthesisUtterance(plain(text));
    u.lang = 'uk-UA'; u.rate = rate;
    const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('uk'));
    if (v) u.voice = v;
    const t = setTimeout(() => ok(false), 1500 + text.length * 160);
    u.onend = () => { clearTimeout(t); ok(my === ticket); };
    u.onerror = () => { clearTimeout(t); ok(false); };
    speechSynthesis.speak(u);
  });
}

/** Saját felvétel lejátszása (összehasonlításhoz). */
export function playBlob(b: Blob): Promise<void> {
  ticket++; el.pause();
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = URL.createObjectURL(b);
  speaking.value = 'own';
  return new Promise((ok) => {
    const end = () => { el.onended = el.onerror = null; speaking.value = null; ok(); };
    el.onended = end; el.onerror = end;
    el.src = lastUrl; el.defaultPlaybackRate = el.playbackRate = 1;
    el.play().catch(end);
  });
}

// ---------- rövid jelzőhangok, helyben előállítva ----------
function wav(notes: [freq: number, from: number, len: number][], total: number): string {
  const sr = 22050, n = Math.floor(sr * total), b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / sr; let y = 0;
    for (const [f, a, l] of notes) if (t >= a && t < a + l) { const q = t - a, env = Math.min(1, q / 0.006) * Math.exp(-q * 9) * Math.min(1, (a + l - t) / 0.02); y += env * (Math.sin(6.2832 * f * q) + 0.35 * Math.sin(6.2832 * 2 * f * q) + 0.12 * Math.sin(6.2832 * 3 * f * q)); }
    b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, y * 0.3)) * 32767, true);
  }
  return URL.createObjectURL(new Blob([b.buffer as ArrayBuffer], { type: 'audio/wav' }));
}
const FX: Record<string, () => string> = {
  ok: () => wav([[659, 0, 0.25], [988, 0.09, 0.4]], 0.5),
  bad: () => wav([[262, 0, 0.3], [220, 0.12, 0.35]], 0.5),
  tap: () => wav([[880, 0, 0.09]], 0.1),
  done: () => wav([[523, 0, 0.3], [659, 0.12, 0.3], [784, 0.24, 0.3], [1047, 0.36, 0.7]], 1.1),
};
const made: Record<string, string> = {};
export function fx(k: 'ok' | 'bad' | 'tap' | 'done') {
  if (!settings.value.sounds) return;
  fxEl.src = made[k] ??= FX[k]!();
  fxEl.volume = 0.6;
  fxEl.play().catch(() => {});
}
