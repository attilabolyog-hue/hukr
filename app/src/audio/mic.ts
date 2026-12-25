/**
 * Mikrofon: beszédfelismerés és felvétel. iOS 27-en a felismerés néha „megsüketül”:
 * ilyenkor a program észreveszi, és átvált a felvétel és összehasonlítás módra.
 */
import { signal } from '@preact/signals';
import { setSession, stop } from './player.ts';

const SR: any = (window as any).webkitSpeechRecognition ?? (window as any).SpeechRecognition;
export const canRecognise = signal(!!SR);
export const canRecord = !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window;
export const micState = signal<'idle' | 'starting' | 'listening' | 'recording'>('idle');
export const interim = signal('');
let deaf = 0, busy: Promise<void> = Promise.resolve();

export type Listen = { ok: true; alts: string[] } | { ok: false; why: string };

/** Egy felismerés. Soha nem hív stop()-ot vagy abort()-ot, mert attól iOS-en beragad. */
export async function listen(o: { onHeard?: (t: string) => boolean | void; deafMs?: number; maxMs?: number } = {}): Promise<Listen> {
  if (!SR) return { ok: false, why: 'unsupported' };
  stop();
  await Promise.race([busy, new Promise((r) => setTimeout(r, 1500))]);
  setSession('auto');
  interim.value = ''; micState.value = 'starting';
  const res = await new Promise<Listen>((resolve) => {
    let r: any;
    try { r = new SR(); } catch { return resolve({ ok: false, why: 'unsupported' }); }
    let heard = false, alts: string[] = [], timer = 0, over = false;
    let free!: () => void; busy = new Promise((f) => { free = f; });
    const finish = (v: Listen) => { if (!over) { over = true; clearTimeout(timer); clearTimeout(cap); resolve(v); } };
    const cap = setTimeout(() => finish(alts.length ? { ok: true, alts } : { ok: false, why: 'timeout' }), o.maxMs ?? 14000);
    r.lang = 'uk-UA'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 5;
    r.onaudiostart = () => {
      micState.value = 'listening';
      timer = setTimeout(() => { if (!heard) finish({ ok: false, why: 'deaf' }); }, o.deafMs ?? 7000) as unknown as number;
    };
    r.onspeechstart = () => { heard = true; };
    r.onresult = (e: any) => {
      heard = true;
      const rs = [...e.results], first = rs.map((x) => x[0].transcript).join(' ').trim();
      alts = [first, ...(rs.length === 1 ? [...rs[0]].slice(1).map((x: any) => x.transcript as string) : [])].filter(Boolean);
      interim.value = first;
      if (o.onHeard?.(first)) finish({ ok: true, alts });
    };
    r.onerror = (e: any) => finish({ ok: false, why: e.error || 'error' });
    r.onend = () => { free(); finish(alts.length ? { ok: true, alts } : { ok: false, why: heard ? 'no-result' : 'silent' }); };
    try { r.start(); } catch { free(); finish({ ok: false, why: 'start' }); }
  });
  micState.value = 'idle';
  setSession('playback');
  if (res.ok) deaf = 0;
  else if (res.why === 'deaf' || res.why === 'silent') { if (++deaf >= 3) canRecognise.value = false; }
  else if (['not-allowed', 'service-not-allowed', 'language-not-supported', 'unsupported', 'audio-capture'].includes(res.why)) canRecognise.value = false;
  return res;
}
export function retryRecognition() { deaf = 0; canRecognise.value = !!SR; }

let rec: MediaRecorder | null = null;
export const isRecording = () => rec?.state === 'recording';
export function stopRecording() { if (rec?.state === 'recording') rec.stop(); }
/** Felvétel, legfeljebb ms ideig; stopRecording() hamarabb lezárja. */
export async function record(ms: number): Promise<Blob | null> {
  if (!canRecord) return null;
  stop();
  setSession('play-and-record');
  let stream: MediaStream;
  micState.value = 'starting';
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { micState.value = 'idle'; setSession('playback'); return null; }
  try {
    const type = ['audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const stopped = new Promise<void>((r) => { rec!.onstop = () => r(); });
    rec.start(); micState.value = 'recording';
    const t = setTimeout(stopRecording, ms);
    await stopped; clearTimeout(t);
    return parts.length ? new Blob(parts, { type: rec.mimeType || type }) : null;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    micState.value = 'idle'; rec = null; setSession('playback');
  }
}
