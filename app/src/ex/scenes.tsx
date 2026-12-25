/** Párbeszéd és történet. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { dialogs, stories } from '../data/content.ts';
import { bump, prog, putCard, setProg, settings, cards } from '../data/state.ts';
import { newCard } from '../engine/srs.ts';
import { dayStart } from '../engine/day.ts';
import { compareSpeech, outOf, plain, type Heard } from '../engine/text.ts';
import { fx, loadPack, say, speaking, stop, unlock } from '../audio/player.ts';
import type { Opt, Pair, VoiceId } from '../data/types.ts';
import { Bar, Btn, Hear, Icon, Seg, Uk, Yi } from '../ui/base.tsx';
import { NextUp } from '../ui/next.tsx';
import { HeardWords, Speak } from './speak.tsx';
import { sync } from '../net/api.ts';

type Msg = { who: 'P' | 'M'; uk: string; hu: string; h?: Heard; helped?: boolean };
const GAPS = [1, 3, 7, 21, 60];
export function passScene(id: string, node: string, clean: boolean, block = 'new') {
  setProg((p) => {
    const s = p.scenes[id] ?? { pass: 0, due: 0, at: 0, easy: 0 }, k = clean ? s.pass + 1 : Math.max(1, s.pass);
    const o = p.nodes[node];
    return { scenes: { ...p.scenes, [id]: { ...s, pass: k, at: Date.now(), due: dayStart(Date.now(), GAPS[Math.min(GAPS.length - 1, k - 1)]!) } }, nodes: { ...p.nodes, [node]: { n: (o?.n ?? 0) + 1, best: Math.max(o?.best ?? 0, clean ? 1 : 0.7), at: Date.now() } } };
  });
  bump({ les: 1 }, block);
  void sync();
}

export function DialogPage({ id, pass }: { id: string; pass?: number }) {
  const d = dialogs.get(id)!, done0 = prog.value.scenes[id]?.pass ?? 0;
  const [mode, setMode] = useState(Math.min(3, pass ?? done0 + 1)), [go, setGo] = useState(false), [run, setRun] = useState(0);
  const [end, setEnd] = useState<{ helped: number; msgs: Msg[] } | null>(null), t0 = useRef(Date.now());
  useEffect(() => { void loadPack(d.unit); return stop; }, []);
  const finish = (msgs: Msg[]) => {
    const helped = msgs.filter((m) => m.who === 'M' && (m.helped || m.h?.result === 'none')).length;
    bump({ sec: Math.min(900, Math.round((Date.now() - t0.current) / 1000)) });
    passScene(id, `${d.unit}:d1`, helped <= 1, done0 ? 'dialog' : 'new');
    fx('done'); setEnd({ helped, msgs });
  };
  if (end) return <SceneEnd title={d.title} end={end} mode={mode} unit={d.unit} again={() => { setEnd(null); t0.current = Date.now(); setMode(Math.min(3, end.helped <= 1 ? mode + 1 : mode)); setRun(run + 1); }} />;
  if (!go) return (
    <div class="page"><Bar title="Párbeszéd" /><div class="scroll scene0">
      <Yi mood="listen" s={92} /><h1>{d.title}</h1><p class="lead">{d.scene}</p><p class="task"><b>A feladatod:</b> {d.task}</p>
      <Seg label="Kör" v={mode} on={setMode} opts={[[1, 'Szöveggel'], [2, 'Csak hang'], [3, 'Másik hang']]} />
      <p class="hint">{mode === 1 ? 'Látod és hallod a másikat. A te sorodnál magyar támpontot kapsz.' : mode === 2 ? 'A szöveg rejtve marad, koppintásra jön elő. Pont, mint élőben.' : 'Más hangon szól, és gyorsabban kell válaszolnod.'}</p></div>
      <div class="foot"><Btn icon="mic" onClick={() => { unlock(); t0.current = Date.now(); setGo(true); }}>Kezdjük</Btn></div></div>
  );
  return <Talk key={run} id={id} mode={mode} onEnd={finish} />;
}

function Talk({ id, mode, onEnd }: { id: string; mode: number; onEnd: (m: Msg[]) => void }) {
  const d = dialogs.get(id)!, voice: VoiceId = mode === 3 ? (d.voice === 'f' ? 'm' : 'f') : d.voice;
  const [msgs, setMsgs] = useState<Msg[]>([]), [i, setI] = useState(0), [hint, setHint] = useState(0), [sel, setSel] = useState<Opt | null>(null), [text, setText] = useState(!settings.value.speak), [bad, setBad] = useState<{ h: Heard; t: string } | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set()), box = useRef<HTMLDivElement>(null), live = useRef(true), all = useRef<Msg[]>([]);
  const turn = d.turns[i], opts = turn?.who === 'M' ? turn.opts! : [];
  useEffect(() => () => { live.current = false; }, []);
  useEffect(() => { box.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [msgs.length, hint, bad, sel]);
  const add = (m: Msg) => { all.current = [...all.current, m]; setMsgs(all.current); };
  useEffect(() => {
    if (!turn) { const t = setTimeout(() => onEnd(all.current), 900); return () => clearTimeout(t); }
    if (turn.who !== 'P') return;
    add({ who: 'P', uk: turn.uk!, hu: turn.hu! });
    void say(turn.uk!, d.unit, { voice }).then(() => setTimeout(() => live.current && setI((x) => (x === i ? x + 1 : x)), 250));
  }, [i]);
  // Ha hallgat, egyre több segítséget kap; nehéz fokozaton később.
  useEffect(() => {
    if (turn?.who !== 'M') return;
    setHint(0); setSel(null); setBad(null);
    const k = settings.value.level === 'easy' ? 0.8 : settings.value.level === 'hard' ? 2 : 1.3;
    const ts = mode === 3 ? [] : [setTimeout(() => setHint((h) => Math.max(h, 1)), 9000 * k), setTimeout(() => setHint((h) => Math.max(h, 2)), 20000 * k)];
    return () => ts.forEach(clearTimeout);
  }, [i]);
  async function reply(o: Opt, h?: Heard, helped = hint > 0) {
    fx('ok'); add({ who: 'M', uk: o.uk, hu: o.hu, h, helped }); setBad(null); setSel(null); setHint(0);
    if (text || (h && h.score < 0.999)) await say(o.uk, d.unit, { voice: 'm' });
    if (o.react && live.current) { add({ who: 'P', uk: o.react[0], hu: o.react[1] }); await say(o.react[0], d.unit, { voice }); }
    if (live.current) setI(i + 1);
  }
  const main = sel ?? opts[0];
  return (
    <div class="page talk"><Bar title={d.title} sub={d.task} right={<button type="button" class={'ibtn' + (text ? '' : ' on')} aria-label={text ? 'Beszéddel válaszolok' : 'Koppintással válaszolok'} onClick={() => setText(!text)}><Icon n={text ? 'mic' : 'chat'} /></button>} />
      <div class="scroll" ref={box}>
        {msgs.map((m, k) => { const hide = m.who === 'P' && mode > 1 && !open.has(k); return (
          <div key={k} class={'msg ' + m.who}>
            {m.who === 'P' && <button type="button" class={'snd' + (speaking.value === m.uk ? ' on' : '')} aria-label="Újra" onClick={() => void say(m.uk, d.unit, { voice })}><Icon n="speaker" s={20} /></button>}
            <div class="bub" onClick={() => setOpen(new Set([...open, k]))}>{hide ? <span class="hid">Koppints, ha látni is akarod</span> : <Uk t={m.uk} tap={d.unit} />}{(open.has(k) || (m.who === 'M' && !hide)) && <small>{m.hu}</small>}</div>
          </div>); })}
      </div>
      {turn?.who === 'M' && (
        <div class="turn">
          <div class="cues">{opts.map((o) => <button type="button" key={o.uk} class={'cue' + (sel === o ? ' on' : '')} onClick={() => (text ? void reply(o, undefined, false) : setSel(sel === o ? null : o))}>{o.cue}{text && <Uk t={o.uk} />}</button>)}</div>
          {!text && <>
            {hint >= 1 && main && <p class="hintline">{hint === 1 ? <Uk t={main.uk.split(' ').slice(0, 2).join(' ') + ' …'} /> : <><Uk t={main.uk} /><Hear t={main.uk} pack={d.unit} voice="m" /></>}</p>}
            {bad && <><HeardWords h={bad.h} /><p class="hint">{bad.t ? `Ezt értettem: „${bad.t}”. Még egyszer.` : 'Még egyszer.'}</p></>}
            <Speak key={i} accept={opts.map((o) => o.uk)} keys={opts.map((o) => o.keys)} model={main!.uk} pack={d.unit} label="Válaszolj hangosan" onResult={(r) => {
              const scored = opts.map((o) => [compareSpeech([r.text], [o.uk], o.keys), o] as const).sort((a, b) => Number(b[0].result === 'ok') - Number(a[0].result === 'ok') || b[0].score - a[0].score)[0]!;
              if (r.self) return void reply(main!, undefined, r.heard.result === 'none');
              if (scored[0].result === 'ok' || (bad && scored[0].result === 'part')) return void reply(scored[1], scored[0]);
              setBad({ h: scored[0], t: r.text }); setHint(Math.min(2, hint + 1));
            }} />
            <div class="act"><Btn kind="quiet" onClick={() => setHint(Math.min(2, hint + 1))} disabled={hint >= 2}>Segíts</Btn>{(bad || hint >= 2) && <Btn kind="quiet" onClick={() => void reply(main!, undefined, true)}>Ugorjuk át</Btn>}</div></>}
        </div>
      )}
    </div>
  );
}
function SceneEnd({ title, end, mode, unit, again }: { title: string; end: { helped: number; msgs: Msg[] }; mode: number; unit: string; again: () => void }) {
  const mine = end.msgs.filter((m) => m.who === 'M'), hard = mine.filter((m) => m.helped || (m.h && m.h.result !== 'ok')).slice(0, 3), [kept, setKept] = useState(false);
  const clean = end.helped <= 1;
  return (
    <div class="page finish"><div class="scroll"><div class="fin-st tall"><Yi mood="joy" s={96} /></div><h1>{clean ? 'Megértettétek egymást' : 'Végigcsináltad'}</h1>
      <p class="lead">{title}: {mine.length} mondatot mondtál{end.helped ? `, ebből ${end.helped} segítséggel` : ', mindet segítség nélkül'}.</p>
      {hard.length > 0 && <section><h2>Ezeket gyakorold</h2><ul class="exl">{hard.map((m) => <li key={m.uk}><div><Uk t={m.uk} /><small>{m.hu}</small></div><Hear t={m.uk} pack={unit} voice="m" slow={false} /></li>)}</ul>
        <Btn kind="soft" disabled={kept} icon={kept ? 'check' : 'plus'} onClick={() => { keep(hard.map((m) => [m.uk, m.hu]), unit); setKept(true); }}>{kept ? 'Bekerült az ismétlésbe' : 'Kerüljenek az ismétlésbe'}</Btn></section>}
    </div><div class="foot">{mode < 3 || !clean ? <Btn onClick={again}>{clean ? (mode === 1 ? 'Még egyszer, csak hanggal' : 'Még egyszer, másik hanggal') : 'Még egyszer'}</Btn> : null}<NextUp main={mode >= 3 && clean} /></div></div>
  );
}
/** Mondatok saját kártyaként. */
export function keep(ps: Pair[], unit: string) {
  const add = ps.filter(([uk]) => !prog.value.custom.some((c) => c.uk === uk));
  const items = add.map(([uk, hu]) => ({ id: 'c' + hash(plain(uk)), uk, hu: [hu], pos: 'phr', forms: '', ex: [uk, hu] as Pair, emoji: '', note: '', unit }));
  setProg((p) => ({ custom: [...p.custom, ...items] }));
  for (const i of items) if (!cards.has(i.id)) putCard({ ...newCard(i.id, 'c', unit), st: 'p', due: dayStart(Date.now(), 1) });
}
const hash = (s: string) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0; return h.toString(36); };

export function StoryPage({ id }: { id: string }) {
  const s = stories.get(id)!, again = (prog.value.scenes[id]?.pass ?? 0) > 0;
  const [step, setStep] = useState<'read' | 'ear' | 'q' | 'end'>(again ? 'ear' : 'read'), [at, setAt] = useState(-1), [tr, setTr] = useState<Set<number>>(new Set()), [score, setScore] = useState(0);
  const live = useRef(true), t0 = useRef(Date.now()), playing = useRef(0);
  useEffect(() => { unlock(); void loadPack(s.unit); return () => { live.current = false; stop(); }; }, []);
  async function play(from = 0) {
    const my = ++playing.current;
    for (let i = from; i < s.lines.length; i++) { if (!live.current || my !== playing.current) return; setAt(i); const ok = await say(s.lines[i]![0], s.unit, { voice: s.voice }); if (!ok && my !== playing.current) return; await new Promise((r) => setTimeout(r, 350)); }
    if (my === playing.current) setAt(-1);
  }
  const halt = () => { playing.current++; stop(); setAt(-1); };
  if (step === 'q') return <Questions qs={s.q} onEnd={(n) => { setScore(n); passScene(id, `${s.unit}:s1`, n >= 2, again ? 'dialog' : 'new'); bump({ sec: Math.min(900, Math.round((Date.now() - t0.current) / 1000)) }); fx('done'); setStep('end'); }} />;
  if (step === 'end') return (
    <div class="page finish"><div class="scroll"><div class="fin-st tall"><Yi mood={score >= 2 ? 'joy' : 'ok'} s={96} /></div><h1>{score === s.q.length ? 'Mindent értettél' : `${score} jó válasz a háromból`}</h1><p class="lead">{score >= 2 ? 'A történet pár nap múlva visszajön, akkor már csak hanggal.' : 'Hallgasd meg még egyszer szöveggel, holnap újra előveszem.'}</p>
      <section><h2>Mondd el te is</h2><p>Meséld el két-három mondatban ukránul, mi történt. Elég, amire emlékszel.</p><Btn kind="soft" onClick={() => setStep('read')}>Megnézem újra a szöveget</Btn></section></div>
      <div class="foot"><NextUp /></div></div>
  );
  const ear = step === 'ear';
  return (
    <div class="page"><Bar title={s.title} sub={ear ? 'Csak hallgasd' : 'Olvasd és hallgasd'} /><div class="scroll story">
      {ear ? <div class="earbox"><Yi mood="listen" s={120} /><p class="lead">{at >= 0 ? `${at + 1}. mondat ${outOf(s.lines.length)}` : 'Szöveg nélkül. Figyelj arra, ki mit csinál.'}</p></div>
        : s.lines.map(([uk, hu], i) => <div key={i} class={'sl' + (i === at ? ' on' : '')}><button type="button" class="snd" aria-label="Innen hallgatom" onClick={() => { halt(); void play(i); }}><Icon n="speaker" s={20} /></button><div onClick={() => setTr(new Set(tr.has(i) ? [...tr].filter((x) => x !== i) : [...tr, i]))}><Uk t={uk} tap={s.unit} />{tr.has(i) && <small>{hu}</small>}</div></div>)}
      {!ear && <p class="hint">Koppints egy szóra a jelentéséért, a mondat mellé a fordításért.</p>}</div>
      <div class="foot"><Btn icon={at >= 0 ? 'stop' : 'speaker'} kind="soft" onClick={() => (at >= 0 ? halt() : void play())}>{at >= 0 ? 'Megállítom' : 'Lejátszom'}</Btn>
        <Btn onClick={() => { halt(); setStep(ear ? 'q' : 'ear'); }}>{ear ? 'Jöhetnek a kérdések' : 'Most szöveg nélkül'}</Btn></div></div>
  );
}
function Questions({ qs, onEnd }: { qs: string[][]; onEnd: (n: number) => void }) {
  const [i, setI] = useState(0), [n, setN] = useState(0), [sel, setSel] = useState<string | null>(null);
  const [q, ok] = qs[i]!, opts = useMemo(() => qs[i]!.slice(1).sort(() => Math.random() - 0.5), [i]);
  return (
    <div class="page"><Bar title="Mi történt?" sub={`${i + 1}. kérdés ${outOf(qs.length)}`} /><div class="scroll ex"><p class="prompt">{q}</p>
      <div class="opts">{opts.map((o) => <button type="button" key={o} class={'opt' + (sel ? (o === ok ? ' good' : o === sel ? ' bad' : ' dim') : '')} onClick={() => { if (sel) return; setSel(o); fx(o === ok ? 'ok' : 'bad'); if (o === ok) setN(n + 1); }}>{o}</button>)}</div></div>
      <div class="foot">{sel && <Btn onClick={() => { setSel(null); if (i + 1 < qs.length) setI(i + 1); else onEnd(n); }}>Tovább</Btn>}</div></div>
  );
}
