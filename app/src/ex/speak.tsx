/** Beszédfeladatok közös része: figyel, összevet, és ha a felismerő nem hall, átvált felvételre. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { canRecognise, canRecord, interim, listen, micState, record, stopRecording } from '../audio/mic.ts';
import { playBlob, say, speaking } from '../audio/player.ts';
import { compareSpeech, type Heard } from '../engine/text.ts';
import { bump } from '../data/state.ts';
import { Btn, Icon } from '../ui/base.tsx';

export interface Spoken { heard: Heard; text: string; self?: boolean }
interface Props {
  accept: string[]; keys?: string[][]; model: string; pack: string;
  onResult: (r: Spoken) => void; label?: string; auto?: boolean; maxMs?: number;
}
/** Nagy mikrofongomb. Két süket próbálkozás után: felvétel, meghallgatás, önértékelés. */
export function Speak({ accept, keys, model, pack, onResult, label = 'Koppints, és mondd', auto, maxMs }: Props) {
  const [fails, setFails] = useState(0);
  const [why, setWhy] = useState('');
  const [clip, setClip] = useState<Blob | null>(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  useEffect(() => { if (auto && canRecognise.value) void go(); }, []);
  (globalThis as any).hukrSay = accept[0];
  const st = micState.value, byEar = !canRecognise.value || fails >= 2;

  async function go() {
    if (micState.value !== 'idle') { if (micState.value === 'recording') stopRecording(); return; }
    setWhy('');
    if (byEar) {
      const b = await record(12000);
      if (!live.current) return;
      if (b) { setClip(b); bump({ say: 1 }); } else setWhy('Nem érem el a mikrofont. Engedélyezd: Beállítások › Appok › Safari › Mikrofon.');
      return;
    }
    const r = await listen({ maxMs, onHeard: (t) => accept.some((a, i) => { const c = compareSpeech([t], [a], keys?.[i]); return c.result === 'ok' && c.score >= 0.95; }) });
    if (!live.current) return;
    if (r.ok) {
      let best: Heard | null = null;
      accept.forEach((a, i) => { const c = compareSpeech(r.alts, [a], keys?.[i]); if (!best || c.score > best.score || (c.result === 'ok' && best.result !== 'ok')) best = c; });
      bump({ say: 1 });
      onResult({ heard: best!, text: r.alts[0] ?? '' });
    } else {
      setFails((n) => n + 1);
      setWhy(r.why === 'not-allowed' ? 'Nincs engedély a mikrofonhoz.' : r.why === 'network' ? 'A felismeréshez internet kell.' : 'Nem hallottam semmit. Próbáld újra, kicsit közelebb a telefonhoz.');
    }
  }
  const self = (g: 'ok' | 'part' | 'none') => onResult({ heard: { result: g, words: [], score: g === 'ok' ? 1 : g === 'part' ? 0.6 : 0 }, text: '', self: true });
  if (byEar && !canRecord) return <SelfCheck model={model} pack={pack} self={self} />;
  if (clip) return (
    <div class="own">
      <p class="hint">Hallgasd meg egymás után a kettőt.</p>
      <div class="cmp">
        <button type="button" class={'chip' + (speaking.value === model ? ' on' : '')} onClick={() => void say(model, pack)}><Icon n="speaker" /> Minta</button>
        <button type="button" class={'chip' + (speaking.value === 'own' ? ' on' : '')} onClick={() => void playBlob(clip)}><Icon n="mic" /> Te</button>
        <button type="button" class="chip" onClick={() => setClip(null)}>Újra</button>
      </div>
      <SelfGrade self={self} />
    </div>
  );
  const on = st !== 'idle';
  return (
    <div class="speak">
      <button type="button" class={'mic ' + st} onClick={() => void go()} aria-label={on ? 'Figyelek' : label}><i /><i /><Icon n={st === 'recording' ? 'stop' : 'mic'} s={38} /></button>
      <p class="mst" aria-live="polite">{st === 'starting' ? 'Pillanat…' : st === 'listening' ? interim.value || 'Mondd, figyelek' : st === 'recording' ? 'Felvétel. Koppints, ha kész.' : byEar ? 'Felveszem, és összehasonlítod a mintával' : label}</p>
      {why && <p class="why">{why}</p>}
    </div>
  );
}
const SelfGrade = ({ self }: { self: (g: 'ok' | 'part' | 'none') => void }) => (
  <div class="grade"><p class="hint">Hogy ment?</p><div><Btn kind="soft" onClick={() => self('none')}>Nem ment</Btn><Btn kind="soft" onClick={() => self('part')}>Nagyjából</Btn><Btn kind="soft" onClick={() => self('ok')}>Jól ment</Btn></div></div>
);
function SelfCheck({ model, pack, self }: { model: string; pack: string; self: (g: 'ok' | 'part' | 'none') => void }) {
  const [open, setOpen] = useState(false);
  return open ? <SelfGrade self={self} /> : <Btn icon="speaker" onClick={() => { setOpen(true); void say(model, pack); }}>Kimondtam, jöhet a minta</Btn>;
}
/** A kimondott mondat szavanként: zöld megvolt, sárga csak a vége más, piros hiányzott. */
export const HeardWords = ({ h }: { h: Heard }) => (h.words.length ? <p class="heard uk" lang="uk">{h.words.map((w, i) => <span key={i} class={'h' + w.hit}>{w.w} </span>)}</p> : null);
