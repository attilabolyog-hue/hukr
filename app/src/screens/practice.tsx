import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { course, dialogs, extras, itemOf, stories, units } from '../data/content.ts';
import { bump, cards, cardsRev, prog, setProg } from '../data/state.ts';
import { context, nodeDone, reviewLesson, speakLesson, unitDone, weakCards } from '../engine/plan.ts';
import type { Ex } from '../engine/compose.ts';
import { mk, shuffle } from '../engine/compose.ts';
import { outOf, plain } from '../engine/text.ts';
import { dayStart } from '../engine/day.ts';
import { back, push, replace, toast } from '../ui/nav.ts';
import { Bar, Btn, Hear, Icon, Row, Seg, Uk, Yi } from '../ui/base.tsx';
import { StressTap } from '../ex/exercises.tsx';
import { fx, loadPack, playBlob, say } from '../audio/player.ts';
import { record, stopRecording, micState } from '../audio/mic.ts';
import type { Letter, Pair } from '../data/types.ts';

const pct = (r: number[]) => (r.length ? Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 100) : 0);
export function Practice() {
  cardsRev.value;
  const sp = speakLesson(), weak = weakCards(), ds = course.units.flatMap((u) => u.dialogs).filter((d) => nodeDone(`${d.unit}:d1`)), open = course.units.filter((u) => unitDone(u) || nodeDone(`${u.id}:w1`)).length, [all, setAll] = useState(false);
  return (
    <div class="screen"><header class="top"><h1>Gyakorlás</h1><p>Itt bármit előveszhetsz. Beszédből soha nem elég.</p></header>
      <section class="list"><h2>Beszéd</h2>
        <Row icon="mic" title="Beszédedzés" sub={sp ? 'Tizenkét mondat, csak hangosan' : 'Az első két lecke után nyílik meg'} onClick={() => (sp ? push({ p: 'lesson', spec: sp }) : toast('Előbb tanulj meg pár mondatot az Úton'))} />
        {(all ? ds : ds.slice(-3)).map((d) => <Row key={d.id} icon="people" title={d.title} sub={`Párbeszéd · ${prog.value.scenes[d.id]?.pass ?? 0}. kör megvan`} onClick={() => push({ p: 'dialog', id: d.id })} />)}
        {ds.length > 3 && !all && <Btn kind="quiet" onClick={() => setAll(true)}>Mind a {ds.length} párbeszéd</Btn>}
        <Row icon="heart" title="Az én történetem" sub="Rólad szól: egy perc, aztán 45, végül 30 másodperc" onClick={() => push({ p: 'mystory' })} />
        <Row icon="chat" title="Beszélgetés MI-vel" sub="Kész kérés a ChatGPT vagy a Claude hangos módjához" onClick={() => push({ p: 'aiprompt' })} />
        <Row icon="people" title="Heti próba élőben" sub="Tíz mondat, amit a barátnőd pontoz" onClick={() => push({ p: 'partner' })} /></section>
      <section class="list"><h2>Hallás</h2>
        <Row icon="ear" title="Hasonló hangok" sub="и vagy і, г vagy х: melyik szót hallod?" onClick={() => push({ p: 'sounds' })} />
        <Row icon="abc" title="Hangsúly" sub="Koppints a hosszú szótagra" onClick={() => push({ p: 'stress' })} />
        <Row icon="grid" title="Számbingó" sub="Árak, időpontok, évek hallás után" onClick={() => push({ p: 'bingo' })} /></section>
      <section class="list"><h2>Szavak</h2>
        {weak.length > 0 && <Row icon="back7" title="Makacs szavak" sub={`${weak.length} elem, amit többször elrontottál`} onClick={() => { const l = reviewLesson(15, weak); if (l) push({ p: 'lesson', spec: { ...l, title: 'Makacs szavak' } }); }} />}
        <Row icon="bolt" title="Villámkör" sub={`60 másodperc, hallás után${prog.value.games.rush ? ` · rekordod ${prog.value.games.rush}` : ''}`} onClick={() => push({ p: 'rush' })} />
        <Row icon="grid" title="Keresztrejtvény" sub="A tanult szavaidból, mindig új" onClick={() => push({ p: 'cross' })} />
        <Row icon="search" title="Szókereső" sub="Főleg az első hetekben, a betűk miatt" onClick={() => push({ p: 'search' })} /></section>
      <section class="list"><h2>Alapok</h2>
        <Row icon="abc" title="Betűk" sub={`${prog.value.letters.length} csoport kész a hatból`} onClick={() => push({ p: 'alphabet' })} />
        <Row icon="book" title="Nyelvtan" sub={`${extras.grammar.length} rövid oldal, táblázatokkal`} onClick={() => push({ p: 'grammar' })} /></section>
      <p class="hint pad">{open ? '' : 'Az Úton haladva egyre több gyakorlat nyílik meg.'}</p>
    </div>
  );
}

// ---------- betűk ----------
export const AlphabetPage = () => (
  <div class="page"><Bar title="Betűk" sub="33 betű, hat csoportban" /><div class="scroll list">{extras.alphabet.map((g) => (
    <Row key={g.n} title={g.title} sub={g.letters.map((l) => l.up.split(' ')[0]).join(' ')} right={prog.value.letters.includes(g.n) ? <Icon n="check" /> : undefined} onClick={() => push({ p: 'letters', n: g.n })} />))}
    <p class="hint pad">A telefonodra is érdemes felvenni az ukrán billentyűzetet: Beállítások › Általános › Billentyűzet › Billentyűzetek.</p></div></div>
);
function LetterCard({ l }: { l: Letter }) {
  return <div class="letter"><span class="big uk" lang="uk">{l.up}</span><p class="lead">{l.hint}</p>{l.tip && <p>{l.tip}</p>}<ul class="exl">{l.ex.map(([u, h]) => <li key={u}><div><Uk t={u} class="mid" /><small>{h}</small></div><Hear t={u} pack="letters" slow={false} /></li>)}</ul></div>;
}
export function LettersPage({ n }: { n: number }) {
  const g = extras.alphabet.find((x) => x.n === n), [i, setI] = useState(-1);
  useEffect(() => { void loadPack('letters'); }, []);
  useEffect(() => { const e = g?.letters[i]?.ex[0]; if (e) void say(e[0], 'letters'); }, [i]);
  if (!g) return null;
  const L = g.letters[i], c = context();
  /** Betűk után: hallott szó kiválasztása, olvasás, betűrakás. */
  const drill = () => {
    const rd = shuffle(g.read, c.rnd), ws = rd.map((r) => r[0]), exs: Ex[] = [], add = (b: any) => exs.push({ ...b, key: c.nextKey(), pack: 'letters' });
    const others = (w: string, side: 0 | 1) => shuffle(g.read.filter((r) => r[0] !== w), c.rnd).slice(0, 3).map((r) => r[side]!);
    rd.slice(0, 5).forEach(([uk, hu]) => add({ t: 'choose', mode: 'spell', uk, hu, ans: uk, opts: shuffle([uk, ...others(uk, 0)], c.rnd) }));
    rd.slice(5, 9).forEach(([uk, hu]) => add({ t: 'choose', mode: 'uk', uk, hu, ans: hu, opts: shuffle([hu, ...others(uk, 1)], c.rnd) }));
    if (c.speak) rd.slice(0, 4).forEach(([uk, hu]) => add(mk.read(uk, hu)));
    rd.slice(8, 12).forEach(([uk, hu]) => { const x = [...plain(uk).toLowerCase()].filter((q) => q !== ' '); add({ t: 'letters', uk, hu, tiles: shuffle([...x, ...shuffle([...plain(ws.join(''))].filter((q) => /[а-яіїєґ]/.test(q)), c.rnd).slice(0, 2)], c.rnd) }); });
    if (!prog.value.letters.includes(n)) setProg((p) => ({ letters: [...p.letters, n] }));
    bump({}, 'letters');
    replace({ p: 'lesson', spec: { title: g.title, kind: 'mix', exs } });
  };
  return (
    <div class="page"><Bar title={`${n}. csoport`} sub={L ? `${i + 1}. betű ${outOf(g.letters.length)}` : g.title} />
      <div class="scroll">{L ? <LetterCard key={i} l={L} /> : <div class="scene0"><p class="abcrow uk" lang="uk">{g.letters.map((l) => l.up.split(' ')[0]).join(' ')}</p><h1>{g.title}</h1><p class="lead">{g.intro}</p></div>}</div>
      <div class="foot">{i > 0 && <Btn kind="quiet" onClick={() => setI(i - 1)}>Vissza</Btn>}<Btn onClick={() => (i + 1 < g.letters.length ? setI(i + 1) : drill())}>{i < 0 ? 'Mutasd a betűket' : i + 1 < g.letters.length ? 'Következő betű' : 'Gyakoroljuk'}</Btn></div></div>
  );
}

// ---------- hangok ----------
export function SoundsPage() {
  const [k, setK] = useState(-1), [q, setQ] = useState<{ p: [Pair, Pair]; a: 0 | 1; v: 'f' | 'm' } | null>(null), [sel, setSel] = useState(-1), [n, setN] = useState(0), [ok, setOk] = useState(0);
  const ear = (i: number) => prog.value.ear['s' + i];
  useEffect(() => { void loadPack('letters'); }, []);
  const S = extras.sounds[k];
  const ask = (s = S!) => { const p = s.pairs[Math.floor(Math.random() * s.pairs.length)]!, a = Math.random() < 0.5 ? 0 : 1, v = Math.random() < 0.5 ? 'f' : 'm'; setQ({ p, a, v }); setSel(-1); void say(p[a][0], 'letters', { voice: v }); };
  if (!S) return (
    <div class="page"><Bar title="Hasonló hangok" sub="Húsz kérdés, kb. három perc" /><div class="scroll list">{extras.sounds.map((s, i) => { const e = ear(i); return <Row key={i} title={<span class="uk" lang="uk">{s.a} – {s.b}</span>} sub={e ? `Az utolsó ${e.r.length} válasz ${pct(e.r)}%-a jó` : 'Még nem próbáltad'} right={e && e.r.length >= 20 && pct(e.r) >= 90 ? <Icon n="check" /> : undefined} onClick={() => { setK(i); setN(0); setOk(0); }} />; })}</div></div>
  );
  if (!q) return <div class="page"><Bar title={`${S.a} – ${S.b}`} onBack={() => setK(-1)} /><div class="scroll scene0"><p class="abcrow uk" lang="uk">{S.a} – {S.b}</p><p class="lead">{S.tip}</p></div><div class="foot"><Btn onClick={() => ask()}>Hallgassuk</Btn></div></div>;
  if (n >= 20) return <div class="page finish"><div class="scroll"><div class="fin-st tall"><Yi mood={ok >= 16 ? 'joy' : 'ok'} s={96} /></div><h1>{ok} jó a húszból</h1><p class="lead">{ok >= 18 ? 'Ezt már hallod. Két nap múlva ellenőrizd újra.' : ok >= 14 ? 'Alakul. Holnap még egy kör, és beül.' : 'Ez normális, a magyar fül ezt még nem különbözteti meg. Naponta egy kör kell hozzá.'}</p></div><div class="foot"><Btn onClick={() => { setN(0); setOk(0); ask(); }}>Még húsz</Btn><Btn kind="quiet" onClick={back}>Kész</Btn></div></div>;
  const pick = (i: 0 | 1) => {
    if (sel >= 0) return;
    const hit = i === q.a; setSel(i); setN(n + 1); if (hit) setOk(ok + 1); fx(hit ? 'ok' : 'bad');
    setProg((p) => { const o = p.ear['s' + k] ?? { r: [], n: 0, at: 0 }; return { ear: { ...p.ear, ['s' + k]: { r: [...o.r, hit ? 1 : 0].slice(-40), n: o.n + 1, at: Date.now() } } }; });
    if (n + 1 >= 20) bump({ les: 1, sec: 150 }, 'ear');
    if (hit) setTimeout(() => ask(), 900); else setTimeout(() => void say(q.p[q.a][0], 'letters', { voice: q.v }), 500);
  };
  return (
    <div class="page"><Bar title={`${S.a} – ${S.b}`} sub={`${n} / 20`} /><div class="scroll ex"><div class="ask"><h2>Melyik szót hallod?</h2></div><div class="center"><Hear t={q.p[q.a][0]} pack="letters" voice={q.v} big /></div>
      <div class="opts duo">{q.p.map((w, i) => <button type="button" key={i} class={'opt' + (sel >= 0 ? (i === q.a ? ' good' : i === sel ? ' bad' : '') : '')} onClick={() => (sel >= 0 ? void say(w[0], 'letters', { voice: q.v }) : pick(i as 0 | 1))}><Uk t={w[0]} class="mid" /><small>{w[1]}</small></button>)}</div>
      {sel >= 0 && sel !== q.a && <p class="hint">Koppints mindkettőre, és hasonlítsd össze őket.</p>}</div>
      <div class="foot">{sel >= 0 && sel !== q.a && <Btn onClick={() => ask()}>Tovább</Btn>}</div></div>
  );
}
export function StressPage() {
  const list = useMemo(() => shuffle([...extras.stressWords, ...extras.stressPairs.flat()], Math.random).slice(0, 20), []), [i, setI] = useState(0), [ok, setOk] = useState(0), [done, setDone] = useState(false), w = list[i];
  useEffect(() => { if (w) void say(w[0], 'letters'); else { bump({ les: 1, sec: 120 }, 'ear'); } }, [i]);
  if (!w) return <div class="page finish"><div class="scroll"><div class="fin-st tall"><Yi mood="joy" s={96} /></div><h1>{ok} jó a húszból</h1><p class="lead">Az ukránban bárhol lehet a hangsúly, és a hangsúlyos szótag hosszabb. Magyarul mindig az elsőt nyomnánk meg, ezért kell ezt külön gyakorolni.</p></div><div class="foot"><Btn onClick={back}>Kész</Btn></div></div>;
  return (
    <div class="page"><Bar title="Hangsúly" sub={`${i + 1} / 20`} /><div class="scroll ex"><div class="ask"><h2>Melyik szótag a hosszú?</h2></div><div class="center"><Hear t={w[0]} pack="letters" big /></div><StressTap key={i} uk={w[0]} pack="letters" done={done} onAnswer={(a) => { setDone(true); fx(a.g > 1 ? 'ok' : 'bad'); if (a.g > 1) setOk(ok + 1); }} />
      {done && <p class="hu">{w[1]}</p>}{done && <p class="hint">Mondd ki te is, jó hosszan azon a szótagon.</p>}</div><div class="foot">{done && <Btn onClick={() => { setDone(false); setI(i + 1); }}>Tovább</Btn>}</div></div>
  );
}

// ---------- az én történetem ----------
export function MyStoryPage({ id }: { id?: string }) {
  const s = extras.stories.find((x) => x.id === id), my = id ? prog.value.my[id] : undefined;
  const [pick, setPick] = useState<Record<number, number>>({}), [round, setRound] = useState(0), [left, setLeft] = useState(0), [clip, setClip] = useState<Blob | null>(null), [show, setShow] = useState(false), tm = useRef(0);
  useEffect(() => { void loadPack('story'); return () => { clearInterval(tm.current); stopRecording(); }; }, []);
  if (!s) return <div class="page"><Bar title="Az én történetem" /><div class="scroll list">{extras.stories.map((x) => <Row key={x.id} title={x.title} sub={prog.value.my[x.id] ? `${prog.value.my[x.id]!.n} alkalommal mondtad el` : 'Állítsd be magadra, aztán mondd el'} onClick={() => push({ p: 'mystory', id: x.id })} />)}</div></div>;
  const sel = (i: number): Pair => { const l = s.lines[i]!, k = pick[i] ?? my?.pick[i]?.[0] as unknown as number ?? 0, sw = l.swaps[k]; return sw ? [l.uk.replace(/\{[^}]*\}/, sw[0]), l.hu.replace(/\{[^}]*\}/, sw[1])] : [l.uk.replace(/[{}]/g, ''), l.hu.replace(/[{}]/g, '')]; };
  const T = [60, 45, 30];
  const start = async () => {
    setClip(null); setShow(false); const lim = T[round]!; setLeft(lim);
    clearInterval(tm.current); tm.current = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000) as unknown as number;
    const b = await record(lim * 1000); clearInterval(tm.current); setClip(b); if (b) bump({ say: 1, sec: lim - 5 });
  };
  const done = () => { setProg((p) => { const o = p.my[s.id]; return { my: { ...p.my, [s.id]: { pick: s.lines.map((_, i) => [String(pick[i] ?? 0), ''] as [string, string]), best: T[Math.min(2, round)]!, n: (o?.n ?? 0) + 1, due: dayStart(Date.now(), [3, 7, 14, 30][Math.min(3, o?.n ?? 0)]!) } } }; }); bump({ les: 1 }, 'story'); fx('done'); toast('Szép volt. Pár nap múlva mondd el újra.'); back(); };
  if (round > 0 || left > 0 || clip) return (
    <div class="page"><Bar title={s.title} sub={`${round + 1}. kör: ${T[round]} másodperc`} /><div class="scroll scene0">
      {micState.value === 'recording' ? <><div class="clock">{left}</div><p class="lead">Mondd el jegyzet nélkül. Nem baj, ha kimarad valami.</p></> : clip ? <><Yi mood="joy" s={92} /><h1>Megvan</h1><Btn kind="soft" icon="speaker" onClick={() => void playBlob(clip)}>Visszahallgatom</Btn></> : <><h1>{T[round]} másodperc</h1><p class="lead">Ugyanaz a történet, kicsit gyorsabban.</p></>}
      <ul class="keys2">{s.lines.map((_, i) => <li key={i}>{show ? <Uk t={sel(i)[0]} /> : sel(i)[1].split(/\s+/).slice(0, 4).join(' ') + '…'}</li>)}</ul>
      {micState.value !== 'recording' && <Btn kind="quiet" onClick={() => setShow(!show)}>{show ? 'Elrejtem a szöveget' : 'Megnézem a szöveget'}</Btn>}</div>
      <div class="foot">{micState.value === 'recording' ? <Btn icon="stop" onClick={stopRecording}>Kész, elmondtam</Btn> : clip ? <><Btn onClick={() => { if (round < 2) { setRound(round + 1); setClip(null); } else done(); }}>{round < 2 ? `Most ${T[round + 1]} másodpercben` : 'Befejezem'}</Btn><Btn kind="quiet" onClick={() => void start()}>Ezt még egyszer</Btn></> : <Btn icon="mic" onClick={() => void start()}>Mondom</Btn>}</div></div>
  );
  return (
    <div class="page"><Bar title={s.title} sub="Állítsd be, ami rád igaz" /><div class="scroll"><ol class="mine">{s.lines.map((l, i) => { const [uk, hu] = sel(i); return <li key={i}><div class="lp"><div><Uk as="p" t={uk} tap="story" /><small>{hu}</small></div><Hear t={uk} pack="story" /></div>{l.swaps.length > 1 && <div class="chips">{l.swaps.map((w, k) => <button type="button" key={k} class={'chip' + ((pick[i] ?? 0) === k ? ' on' : '')} onClick={() => setPick({ ...pick, [i]: k })}>{w[1]}</button>)}</div>}</li>; })}</ol><p class="hint pad">Mondd végig egyszer hangosan, mondatonként. Aztán jöhet egyben, óra mellett.</p></div>
      <div class="foot"><Btn icon="mic" onClick={() => void start()}>Elmondom egy percben</Btn></div></div>
  );
}

// ---------- élő próba és MI-partner ----------
export function PartnerPage() {
  const list = useMemo(() => shuffle([...cards.values()].filter((c) => c.k === 'i' && c.st === 'p').map((c) => itemOf(c.id)!).filter((i) => i && /\s/.test(i.uk)), Math.random).slice(0, 10), []), [i, setI] = useState(-1), [r, setR] = useState<number[]>([]);
  const it = list[i];
  if (list.length < 6) return <div class="page"><Bar title="Heti próba élőben" /><div class="scroll scene0"><Yi s={110} /><h1>Még kevés a mondatod</h1><p class="lead">Legalább hat olyan mondat kell, amit már ki tudsz mondani. Pár lecke, és meglesz.</p></div></div>;
  if (i < 0) return <div class="page"><Bar title="Heti próba élőben" /><div class="scroll scene0"><Yi mood="listen" s={110} /><h1>Üljetek le egymással szemben</h1><p class="lead">Tíz mondatot kérek. Te magyarul látod, és ukránul mondod. A barátnőd a képernyő túloldalán ukránul látja, és megnyomja, mennyire értette.</p></div><div class="foot"><Btn onClick={() => setI(0)}>Kezdjük</Btn></div></div>;
  if (!it) { const ok = r.filter((x) => x === 2).length; return <div class="page finish"><div class="scroll"><div class="fin-st tall"><Yi mood="joy" s={96} /></div><h1>{ok} mondatot értett elsőre a {list.length}-ből</h1><p class="lead">Ez a legigazibb mérce. Jövő héten ugyanígy, más mondatokkal.</p></div><div class="foot"><Btn onClick={() => { bump({ les: 1, sec: 240 }, 'partner'); setProg((p) => ({ checks: [...p.checks, { at: Date.now(), score: ok / list.length, n: list.length }] })); back(); }}>Kész</Btn></div></div>; }
  const g = (x: number) => { setR([...r, x]); setI(i + 1); };
  return (
    <div class="page face"><section class="her"><p>Зрозуміло, що він сказав?</p><Uk as="h1" t={it.uk} class="mid" /><div class="grade"><div><Btn kind="soft" onClick={() => g(0)}>Ні</Btn><Btn kind="soft" onClick={() => g(1)}>Майже</Btn><Btn onClick={() => g(2)}>Так!</Btn></div></div></section>
      <section class="me"><small>{i + 1} / {list.length} · Mondd ukránul:</small><h1>{it.hu[0]}</h1>{it.note && <p class="hint">{it.note}</p>}<Btn kind="quiet" onClick={back}>Abbahagyom</Btn></section></div>
  );
}
export function AiPage() {
  const us = course.units.filter((u) => prog.value.nodes[`${u.id}:w1`]), [id, setId] = useState(us.at(-1)?.id ?? 'u01'), [lv, setLv] = useState<'5' | '10'>('5'), u = units.get(id)!;
  const words = u.items.slice(0, 20).map((i) => plain(i.uk).replace(/[.!…]+$/, '')).join(', ');
  const text = `Játssz velem egy ukrán beszélgetést, hangban. Én Márk vagyok, magyar, kezdő. A helyzet: „${u.title}”. Ezt gyakorlom: ${u.goal} Te egy kedves ukrán ismerős vagy, aki illik a helyzetbe.\n\nSzabályok:\n1. Csak ukránul beszélj, lassan, legfeljebb 7 szavas mondatokban. Egyszerre egy kérdést tegyél fel, aztán várj. Adj időt.\n2. Főleg ezeket használd: ${words}. Legfeljebb 3 új szót hozz be.\n3. Ha azt mondom: „Повторіть, будь ласка”, mondd el ugyanazt lassabban. Ne válts nyelvet.\n4. Ha a hibám miatt mást jelent a mondat, add meg az első szót, és hagyd, hogy újra próbáljam. A kis hibákat engedd el.\n5. Ha azt mondom: „стоп”, vagy letelt ${lv} perc, állj meg, és írd le magyarul a három legfontosabb javítást: mit mondtam, és hogyan jó.\n\nKezdd egy köszönéssel.`;
  return (
    <div class="page"><Bar title="Beszélgetés MI-vel" /><div class="scroll pad"><p class="lead">Másold ki, illeszd be a ChatGPT vagy a Claude alkalmazásba, és kapcsold be a hangos módot.</p>
      <label class="time"><span>Helyzet</span><select value={id} onChange={(e) => setId(e.currentTarget.value)}>{(us.length ? us : course.units.slice(0, 1)).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label><Seg label="Hossz" v={lv} on={setLv} opts={[['5', '5 perc'], ['10', '10 perc']]} /><pre class="prompt2">{text}</pre><p class="hint">Valódi neveket és személyes adatokat ne írj bele. A kiejtésedet az MI sem tudja megbízhatóan megítélni.</p></div>
      <div class="foot"><Btn icon="copy" onClick={() => void navigator.clipboard.writeText(text).then(() => toast('Kimásoltam'), () => toast('Nem sikerült a másolás'))}>Másolás</Btn></div></div>
  );
}
void dialogs; void stories;
