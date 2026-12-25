/** A leckék feladattípusai. Mindegyik egyszer hívja az onAnswer-t, a visszajelzést a lejátszó mutatja. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ex } from '../engine/compose.ts';
import { ACUTE, UK_WORD, compareTyped, lowerFirst, plain, strict, syllables } from '../engine/text.ts';
import { fx, say } from '../audio/player.ts';
import { cards, settings } from '../data/state.ts';
import { Btn, Hear, Icon, Translit, Uk } from '../ui/base.tsx';
import { Keys } from '../ui/keyboard.tsx';
import { HeardWords, Speak } from './speak.tsx';
import type { Heard } from '../engine/text.ts';

export interface Answer {
  /** 1 rossz, 2 segítséggel vagy részben, 3 jó */
  g: 1 | 2 | 3;
  /** nem értékelt lépés (bemutatás) */
  free?: boolean; known?: boolean;
  note?: string; given?: string; heard?: Heard; helped?: boolean; silent?: boolean;
}
export interface ExProps<T extends Ex['t']> { ex: Extract<Ex, { t: T }>; onAnswer: (a: Answer) => void; done: boolean; noSpeak: () => void }
const Ask = ({ children, sub }: { children: preact.ComponentChildren; sub?: string }) => <div class="ask"><h2>{children}</h2>{sub && <p>{sub}</p>}</div>;

export function Intro({ ex, onAnswer }: ExProps<'intro'>) {
  const i = ex.item, long = plain(i.uk).length > 14;
  const [open, setOpen] = useState(false);
  return (
    <div class="ex intro">
      <span class="tag">{i.pos.startsWith('phr') ? 'Új mondat' : 'Új szó'}</span>
      {i.emoji && <div class="emo" aria-hidden="true">{i.emoji}</div>}
      <Uk as="h1" t={i.uk} class={long ? 'mid' : 'huge'} />
      <Translit t={i.uk} />
      <p class="hu">{i.hu.join(', ')}</p>
      <Hear t={i.uk} pack={ex.pack} big auto />
      {i.forms && <p class="forms uk" lang="uk">{i.forms}</p>}
      <div class="exm">
        <div><Uk t={i.ex[0]} tap={ex.pack} hl={i.uk} />{open ? <small>{i.ex[1]}</small> : <button type="button" class="link" onClick={() => setOpen(true)}>Mit jelent?</button>}</div>
        <Hear t={i.ex[0]} pack={ex.pack} slow={false} />
      </div>
      {i.note && <p class="note"><Icon n="bulb" s={20} />{i.note}</p>}
      <p class="hint">Mondd ki hangosan kétszer, aztán tovább.</p>
      <div class="act"><Btn kind="quiet" onClick={() => onAnswer({ g: 3, free: true, known: true })}>Ezt már tudom</Btn><Btn onClick={() => onAnswer({ g: 3, free: true })}>Tovább</Btn></div>
    </div>
  );
}

export function Choose({ ex, onAnswer, done }: ExProps<'choose'>) {
  const [sel, setSel] = useState<string | null>(null);
  const uk = ex.mode === 'hu' || ex.mode === 'spell', ear = ex.mode === 'audio' || ex.mode === 'spell';
  const pick = (o: string) => { if (done || sel) return; setSel(o); if (uk) void say(o, ex.pack); onAnswer({ g: o === ex.ans ? 3 : 1, given: o }); };
  return (
    <div class="ex">
      <Ask>{ex.mode === 'spell' ? 'Melyik szót hallod?' : ex.mode === 'audio' ? 'Mit hallasz?' : ex.mode === 'uk' ? 'Mit jelent?' : 'Hogy mondod ukránul?'}</Ask>
      {ear ? <div class="center"><Hear t={ex.uk} pack={ex.pack} big auto />{done && !uk && <Uk as="h2" t={ex.uk} />}</div>
        : ex.mode === 'uk' ? <div class="center"><Uk as="h1" t={ex.uk} class="mid" /><Translit t={ex.uk} /><Hear t={ex.uk} pack={ex.pack} auto /></div>
        : <p class="prompt">{ex.hu}</p>}
      <div class="opts">{ex.opts.map((o) => (
        <button type="button" key={o} class={'opt' + (sel ? (o === ex.ans ? ' good' : o === sel ? ' bad' : ' dim') : '')} onClick={() => pick(o)}>{uk ? <><Uk t={o} /><Translit t={o} /></> : o}</button>
      ))}</div>
    </div>
  );
}

export function Pairs({ ex, onAnswer }: ExProps<'pairs'>) {
  const left = useMemo(() => [...ex.items].sort(() => Math.random() - 0.5), [ex.key]);
  const right = useMemo(() => [...ex.items].sort(() => Math.random() - 0.5), [ex.key]);
  const [a, setA] = useState<string | null>(null), [b, setB] = useState<string | null>(null);
  const [ok, setOk] = useState<string[]>([]), [bad, setBad] = useState<string | null>(null), miss = useRef(0);
  const check = (uk: string | null, hu: string | null) => {
    if (!uk || !hu) return;
    const hit = ex.items.some(([u, h]) => u === uk && h === hu);
    setA(null); setB(null);
    if (hit) { fx('tap'); const n = [...ok, uk]; setOk(n); if (n.length === ex.items.length) setTimeout(() => onAnswer({ g: miss.current > 1 ? 2 : 3, free: true, silent: true }), 350); }
    else { miss.current++; fx('bad'); setBad(uk + hu); setTimeout(() => setBad(null), 450); }
  };
  return (
    <div class="ex"><Ask>Párosítsd össze</Ask>
      <div class="pairs">
        <div>{left.map(([u]) => <button type="button" key={u} disabled={ok.includes(u)} class={'opt' + (a === u ? ' sel' : '') + (bad?.startsWith(u) ? ' bad' : '')} onClick={() => { void say(u, ex.pack); setA(u); check(u, b); }}><Uk t={u} /></button>)}</div>
        <div>{right.map(([u, h]) => <button type="button" key={u} disabled={ok.includes(u)} class={'opt' + (b === h ? ' sel' : '') + (bad?.endsWith(h) ? ' bad' : '')} onClick={() => { setB(h); check(a, h); }}>{h}</button>)}</div>
      </div>
    </div>
  );
}

export function Build({ ex, onAnswer, done }: ExProps<'build'>) {
  const [got, setGot] = useState<number[]>([]);
  const target = ex.uk.match(UK_WORD) ?? [];
  const text = got.map((i) => ex.tiles[i]!).join(' ');
  const submit = () => {
    const ok = strict(text) === strict(ex.uk);
    const w = strict(text).split(' '), t = strict(ex.uk).split(' ');
    const end = !ok && w.length === t.length && w.every((x, i) => x === t[i] || x.slice(0, 2) === t[i]!.slice(0, 2));
    onAnswer({ g: ok ? 3 : 1, given: text, note: end ? 'A szavak jók, a végződés más.' : undefined });
  };
  return (
    <div class="ex"><Ask>{ex.heard ? 'Rakd ki, amit hallasz' : 'Rakd ki ukránul'}</Ask>
      {ex.heard ? <div class="center"><Hear t={ex.uk} pack={ex.pack} big auto /></div> : <p class="prompt">{ex.hu}</p>}
      <div class="slot" aria-live="polite">{got.map((i, k) => <button type="button" key={k} class="tile" disabled={done} onClick={() => setGot(got.filter((_, j) => j !== k))}><Uk t={low(ex.tiles[i]!, ex.uk, target)} /></button>)}</div>
      <div class="tiles">{ex.tiles.map((t, i) => <button type="button" key={i} class={'tile' + (got.includes(i) ? ' used' : '')} disabled={done || got.includes(i)} onClick={() => { fx('tap'); setGot([...got, i]); }}><Uk t={low(t, ex.uk, target)} /></button>)}</div>
      {!done && <Btn disabled={!got.length} onClick={submit}>Kész</Btn>}
    </div>
  );
}
/** A mondatkezdő nagybetű elárulná az első szót, ezért kisbetűs lesz (a nevek nagyok maradnak). */
const low = (t: string, s: string, ws: string[]) => (t === ws[0] && s.startsWith(t) ? lowerFirst(t) : t);

export function Letters({ ex, onAnswer, done }: ExProps<'letters'>) {
  const [got, setGot] = useState<number[]>([]);
  const goal = plain(ex.uk).toLowerCase(), need = [...goal].filter((c) => c !== ' ').length;
  let k = 0;
  const cells = [...goal].map((c) => (c === ' ' ? ' ' : (ex.tiles[got[k++]!] ?? '')));
  const add = (i: number) => {
    fx('tap');
    const n = [...got, i]; setGot(n);
    if (n.length === need) { const w = n.map((j) => ex.tiles[j]).join(''); setTimeout(() => onAnswer({ g: w === goal.replaceAll(' ', '') ? 3 : 1, given: w }), 200); }
  };
  return (
    <div class="ex"><Ask>Rakd ki betűkből</Ask><p class="prompt">{ex.emoji && <span class="pe">{ex.emoji} </span>}{ex.hu}</p>
      <div class="cells uk" lang="uk" style={{ '--c': goal.length }}>{cells.map((c, i) => <span key={i} class={c === ' ' ? 'sp' : c ? 'full' : ''}>{c}</span>)}</div>
      <div class="tiles let">{ex.tiles.map((t, i) => <button type="button" key={i} class={'tile' + (got.includes(i) ? ' used' : '')} disabled={done || got.includes(i)} onClick={() => add(i)}><span class="uk" lang="uk">{t}</span></button>)}</div>
      {!done && <Btn kind="quiet" disabled={!got.length} onClick={() => setGot(got.slice(0, -1))}>Vissza egy betűt</Btn>}
    </div>
  );
}

export function Type({ ex, onAnswer, done }: ExProps<'type'>) {
  const [v, setV] = useState(''), [hint, setHint] = useState(0);
  const goal = plain(ex.uk).replace(/[.!?…,]+$/u, '');
  const submit = () => {
    if (done || !v.trim()) return;
    const r = compareTyped(v, ex.accept);
    onAnswer({ g: r.ok ? (hint || r.typo ? 2 : 3) : 1, given: v, helped: hint > 0, note: r.typo ? 'Kis elütés, de érthető.' : r.ending ? 'A szó jó, a végződés más.' : undefined });
  };
  return (
    <div class="ex typing"><Ask>{ex.heard ? 'Írd le, amit hallasz' : 'Írd le ukránul'}</Ask>
      {ex.heard ? <div class="center"><Hear t={ex.uk} pack={ex.pack} big auto /></div> : <p class="prompt">{ex.hu}</p>}
      <div class={'field uk' + (done ? ' off' : '')} lang="uk" aria-live="polite">{v || <span class="ph">{hint ? goal.slice(0, hint) + '…' : ''}</span>}<i class="caret" /></div>
      {!done && <><div class="act"><Btn kind="quiet" onClick={() => { const n = Math.min(goal.length, hint + 2); setHint(n); if (!v) setV(''); }}>Segíts egy kicsit</Btn><Btn disabled={!v.trim()} onClick={submit}>Kész</Btn></div>
        <Keys v={v} set={setV} onEnter={submit} /></>}
    </div>
  );
}

export function Gap({ ex, onAnswer, done }: ExProps<'gap'>) {
  const d = ex.drill, [sel, setSel] = useState<string | null>(null);
  return (
    <div class="ex"><Ask>Melyik illik ide?</Ask><p class="prompt small">{d.hu}</p>
      <p class="line uk" lang="uk"><Uk t={d.uk[0]} tap={ex.pack} /><span class={'blank' + (sel ? (sel === d.ok ? ' good' : ' bad') : '')}>{sel ? <Uk t={sel} /> : ' '}</span><Uk t={d.uk[1]} tap={ex.pack} /></p>
      <div class="opts two">{ex.opts.map((o) => <button type="button" key={o} class={'opt' + (sel ? (o === d.ok ? ' good' : o === sel ? ' bad' : ' dim') : '')} onClick={() => { if (done || sel) return; setSel(o); onAnswer({ g: o === d.ok ? 3 : 1, given: o, note: d.why }); }}><Uk t={o} /></button>)}</div>
    </div>
  );
}
export function Fill({ ex, onAnswer, done }: ExProps<'fill'>) {
  const [sel, setSel] = useState<string | null>(null);
  const at = ex.uk.indexOf(ex.word), ok = (o: string) => strict(o) === strict(ex.word);
  return (
    <div class="ex"><Ask>Melyik szót hallod?</Ask><div class="center"><Hear t={ex.uk} pack={ex.pack} big auto /></div>
      <p class="line uk" lang="uk"><Uk t={ex.uk.slice(0, at)} tap={ex.pack} /><span class={'blank' + (sel ? (ok(sel) ? ' good' : ' bad') : '')}>{sel ? <Uk t={ex.word} /> : ' '}</span><Uk t={ex.uk.slice(at + ex.word.length)} tap={ex.pack} /></p>
      <div class="opts two">{ex.opts.map((o) => <button type="button" key={o} class={'opt' + (sel ? (ok(o) ? ' good' : o === sel ? ' bad' : ' dim') : '')} onClick={() => { if (done || sel) return; setSel(o); onAnswer({ g: ok(o) ? 3 : 1, given: o }); }}><Uk t={o} /></button>)}</div>
    </div>
  );
}

/** A legfontosabb feladat: magyarból, szöveg nélkül kimondani. */
export function Say({ ex, onAnswer, done, noSpeak }: ExProps<'say'>) {
  const [hint, setHint] = useState(0), [part, setPart] = useState<{ h: Heard; t: string } | null>(null), tries = useRef(0), t0 = useRef(Date.now());
  const words = ex.uk.match(UK_WORD) ?? [];
  return (
    <div class="ex say"><Ask>Mondd ukránul</Ask>
      <p class="prompt">{ex.hu}</p>{ex.note && !done && <p class="hint">{ex.note}</p>}
      <div class="hintbox">{!done && hint === 1 && <Uk t={words.length > 1 ? words[0] + ' …' : [...plain(ex.uk)].slice(0, 2).join('') + '…'} />}{!done && hint >= 2 && <><Uk t={ex.uk} /><Hear t={ex.uk} pack={ex.pack} auto /></>}</div>
      {part && !done && <div class="part"><HeardWords h={part.h} /><p class="hint">{part.t ? `Ezt értettem: „${part.t}”. Mondd még egyszer.` : 'Mondd még egyszer.'}</p></div>}
      {!done && <Speak accept={ex.accept} model={ex.uk} pack={ex.pack} maxMs={16000} onResult={(r) => {
        tries.current++;
        const slow = (Date.now() - t0.current) / 1000 > ex.limit + 14;
        if (r.heard.result === 'ok') return onAnswer({ g: hint || slow ? 2 : 3, helped: hint > 0, heard: r.heard, given: r.text, note: r.heard.words.some((w) => w.hit === 1) ? 'Érthető, de figyelj a végződésre.' : undefined });
        if (tries.current < 2 && !r.self) { setPart({ h: r.heard, t: r.text }); return; }
        onAnswer({ g: r.heard.result === 'part' ? 2 : 1, helped: true, heard: r.heard, given: r.text });
      }} />}
      {!done && <div class="act"><Btn kind="quiet" onClick={() => setHint(hint + 1)} disabled={hint >= 2}>{hint ? 'Mutasd az egészet' : 'Segíts egy kicsit'}</Btn><Btn kind="quiet" onClick={() => onAnswer({ g: 1 })}>Nem tudom</Btn></div>}
      {!done && <button type="button" class="link lone" onClick={noSpeak}>Most nem tudok beszélni</button>}
    </div>
  );
}

/** Felolvasás: látja a szöveget, ő mondja ki először. */
export function Read({ ex, onAnswer, done, noSpeak }: ExProps<'read'>) {
  const [part, setPart] = useState<{ h: Heard; t: string } | null>(null), [help, setHelp] = useState(false);
  return (
    <div class="ex say"><Ask>Olvasd fel hangosan</Ask><Uk as="h1" t={ex.uk} tap={ex.pack} class="mid" /><Translit t={ex.uk} />
      {help && !done && <div class="center"><Hear t={ex.uk} pack={ex.pack} auto /></div>}
      {part && !done && <div class="part"><HeardWords h={part.h} /><p class="hint">Még egyszer, lassabban.</p></div>}
      {!done && <Speak accept={ex.accept} model={ex.uk} pack={ex.pack} maxMs={18000} onResult={(r) => {
        if (r.heard.result === 'ok') return onAnswer({ g: help ? 2 : 3, helped: help, heard: r.heard, given: r.text });
        if (!part && !r.self) { setPart({ h: r.heard, t: r.text }); setHelp(true); return; }
        onAnswer({ g: r.heard.result === 'part' ? 2 : 1, helped: true, heard: r.heard, given: r.text });
      }} />}
      {!done && <div class="act"><Btn kind="quiet" onClick={() => setHelp(true)} disabled={help}>Előbb meghallgatom</Btn><Btn kind="quiet" onClick={noSpeak}>Most nem beszélek</Btn></div>}
    </div>
  );
}

export function Note({ ex, onAnswer }: ExProps<'note'>) {
  const g = ex.unit.grammar;
  return (
    <div class="ex gnote"><span class="tag">Nyelvtan</span><h1>{g.title}</h1><p>{g.rule}</p>
      {g.rows.length > 0 && <GTable head={g.head} rows={g.rows} />}
      <ul class="exl">{g.ex.map(([u, h]) => <li key={u}><div><Uk t={u} tap={ex.pack} /><small>{h}</small></div><Hear t={u} pack={ex.pack} slow={false} /></li>)}</ul>
      {g.trap && <p class="note"><Icon n="bulb" s={20} />{g.trap}</p>}
      <Btn onClick={() => onAnswer({ g: 3, free: true })}>Értem, jöhet a gyakorlás</Btn>
    </div>
  );
}
export const GTable = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div class="tw"><table><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{/[а-яіїєґ]/i.test(c) && !/[a-záéíóöőúüű]{2}/i.test(c) ? <Uk t={c} /> : c}</td>)}</tr>)}</tbody></table></div>
);

/** Mondatminta: egy hely cserélődik, minden cserét meg kell hallgatni és utána mondani. */
export function Swap({ ex, onAnswer }: ExProps<'swap'>) {
  const p = ex.pattern, [k, setK] = useState(0), [seen, setSeen] = useState<Set<number>>(new Set([0]));
  const s = p.swaps[k]!, full = p.uk[0] + s[0] + p.uk[1];
  useEffect(() => { void say(full, ex.pack); }, [k]);
  return (
    <div class="ex"><Ask sub="Koppints a cserékre, és mondd utána mindet.">Egy minta, sok mondat</Ask>
      <p class="line uk mid" lang="uk"><Uk t={p.uk[0]} /><span class="blank fill"><Uk t={s[0]} /></span><Uk t={p.uk[1]} /></p>
      <p class="hu">{p.hu[0]}<b>{s[1]}</b>{p.hu[1]}</p>
      <div class="center"><Hear t={full} pack={ex.pack} /></div>
      <div class="chips">{p.swaps.map((x, i) => <button type="button" key={i} class={'chip' + (i === k ? ' on' : seen.has(i) ? ' seen' : '')} onClick={() => { setK(i); setSeen(new Set([...seen, i])); if (i === k) void say(full, ex.pack); }}><Uk t={x[0]} /></button>)}</div>
      <Btn onClick={() => onAnswer({ g: 3, free: true })} disabled={seen.size < Math.min(3, p.swaps.length)}>{seen.size < Math.min(3, p.swaps.length) ? 'Próbálj ki hármat' : 'Tovább'}</Btn>
    </div>
  );
}

export function StressTap({ uk, onAnswer, done, pack }: { uk: string; pack: string; onAnswer: (a: Answer) => void; done: boolean }) {
  const parts = useMemo(() => syllables(uk), [uk]), [sel, setSel] = useState(-1);
  return <div class="syl uk" lang="uk">{parts.map((p, i) => <button type="button" key={i} class={sel < 0 ? '' : p.stress ? 'good' : i === sel ? 'bad' : ''} disabled={done} onClick={() => { if (sel >= 0) return; setSel(i); void say(uk, pack); onAnswer({ g: p.stress ? 3 : 1, given: p.t.replace(ACUTE, '') }); }}>{sel < 0 ? p.t.replace(ACUTE, '') : p.t}</button>)}</div>;
}
export const isNewCard = (id?: string) => !!id && !cards.has(id);
export const showStress = () => settings.value.stress;
