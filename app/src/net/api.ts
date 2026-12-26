/** Kapcsolat a kis szerverrel: értesítések és napi mentés. Hálózat nélkül minden más ugyanúgy megy. */
import { db } from '../data/db.ts';
import { exportAll, prog, setProg, settings, setSettings, cards } from '../data/state.ts';
import { isDue } from '../engine/srs.ts';
import { dayKey, dayStart } from '../engine/day.ts';
import { plain } from '../engine/text.ts';
import { itemOf } from '../data/content.ts';

const API = 'https://hxdwlzduowwbbriuidqu.supabase.co/functions/v1/api';
const VAPID = 'BCGVHkStdidRr35H74F7vCvLDn8ssL0x0RrJpr3nF7_RUQhtkThrPzK23KVf3xV0HUSdIKqxsVlTmMQ0fGcTVBE';
interface Device { id: string; secret: string }

/** Ugyanaz az azonosító, amit a próbaoldal hozott létre a telefonon. */
export function device(): Device {
  try { const d = JSON.parse(localStorage.getItem('hukr.device') ?? ''); if (d?.id && d?.secret) return d; } catch { /* új eszköz */ }
  const d = { id: crypto.randomUUID(), secret: [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('') };
  localStorage.setItem('hukr.device', JSON.stringify(d));
  return d;
}
export function useDevice(d: Device) { localStorage.setItem('hukr.device', JSON.stringify(d)); }

async function call(action: string, body: object = {}, dev = device()) {
  const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...dev, action, ...body }), signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || String(r.status));
  return d;
}

const manager = async (): Promise<PushManager | undefined> => (window as any).pushManager ?? (await navigator.serviceWorker?.ready)?.pushManager;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
export const canPush = () => 'Notification' in window && ('PushManager' in window || 'pushManager' in window);

/** A legutóbbi hibajelzések, amennyi a szerver 2000 karakteres keretébe belefér. */
function lastFlags() {
  const out: string[][] = [];
  for (const f of [...prog.value.flags].reverse()) { const r = [plain(f.uk), f.hu, f.why, f.note]; if (JSON.stringify([...out, r]).length > 1700) break; out.push(r); }
  return out;
}
/** Amit az emlékeztetőhöz tudni kell: esedékes kártyák holnap, a következő mondatok, beállított idők. */
function status() {
  const tomorrow = dayStart(Date.now(), 1) + 36e5, list = [...cards.values()];
  const due = list.filter((c) => isDue(c, tomorrow)).length;
  const phrases = list.filter((c) => c.k === 'i' && c.st === 'p').sort((a, b) => a.due - b.due).map((c) => itemOf(c.id)).filter((i) => i && i.uk.length < 60).slice(0, 14).map((i) => [plain(i!.uk), i!.hu[0]]);
  return {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone, reminders: settings.value.reminders, enabled: settings.value.push,
    stats: { due, ...(prog.value.flags.length ? { flags: lastFlags() } : {}) }, phrases, ...((prog.value.days[dayKey()]?.les ?? 0) > 0 ? { doneOn: dayKey() } : {}),
  };
}

/** Az iPhone csak közvetlen koppintásból engedi: a hívó ne várjon semmire előtte. */
export async function enablePush(): Promise<'ok' | 'denied' | 'unsupported' | 'error'> {
  if (!canPush()) return 'unsupported';
  try {
    if ((await Notification.requestPermission()) !== 'granted') return 'denied';
    const m = await manager();
    if (!m) return 'unsupported';
    const key = Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const sub = (await m.getSubscription()) ?? (await m.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    setSettings({ push: true });
    await call('register', { subscription: sub.toJSON(), ...status() });
    return 'ok';
  } catch (e) { console.warn('push', e); return 'error'; }
}
export const testPush = () => call('test_push').then(() => true, () => false);

/** Indításkor és lecke után: feliratkozás frissítése, emlékeztető adatai, napi mentés. */
export async function sync(): Promise<void> {
  if (!navigator.onLine || import.meta.env.DEV) return;
  try {
    if (settings.value.push && canPush() && Notification.permission === 'granted') {
      const sub = await (await manager())?.getSubscription();
      if (sub) await call('register', { subscription: sub.toJSON(), ...status() });
      else setSettings({ push: false });
    } else if (prog.value.backup) await call('sync', status());
    if (cards.size && dayKey(prog.value.backup) !== dayKey()) await backup();
  } catch (e) { console.warn('sync', e); }
}
async function pack(text: string): Promise<string> {
  const buf = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  let s = ''; const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
}
async function unpack(b64: string): Promise<string> {
  const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
export async function backup(): Promise<boolean> {
  await call('backup_put', { data: await pack(exportAll()), ...status() });
  setProg(() => ({ backup: Date.now() }));
  return true;
}
/** Visszaállítás: a saját mentés, vagy a kóddal megadott másik eszközé. */
export async function fetchBackup(code?: string): Promise<{ text: string; at: string }> {
  let dev = device();
  if (code) {
    const [id, secret] = code.trim().split('.');
    if (!id || !secret) throw new Error('Hibás kód.');
    dev = { id, secret };
  }
  const d = await call('backup_get', {}, dev);
  const text = await unpack(d.data);
  if (code) useDevice(dev);
  return { text, at: d.updated_at };
}
export const restoreCode = () => { const d = device(); return `${d.id}.${d.secret}`; };
export async function askPersist() { try { if (!(await navigator.storage?.persisted?.())) await navigator.storage?.persist?.(); } catch { /* nem baj */ } }
export async function reviewLog() { return db.all('log'); }
