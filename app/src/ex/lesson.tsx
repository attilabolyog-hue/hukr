/** A leckelejátszó: sorra veszi a feladatokat, értékel, és a hibákat visszahozza. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ex } from '../engine/compose.ts';
import { easier } from '../engine/compose.ts';
import { grade, markKnown, newCard, type Card } from '../engine/srs.ts';
import { bump, cards, courseDay, logAnswer, putCard, setProg, prog, settings, setSettings } from '../data/state.ts';
import { itemOf } from '../data/content.ts';
import { fx, say, stop, unlock } from '../audio/player.ts';
import { context } from '../engine/plan.ts';
import { sync } from '../net/api.ts';
import type { LessonSpec } from '../ui/nav.ts';
import { back, sheet } from '../ui/nav.ts';
import { Btn, Hear, Icon, Translit, Uk } from '../ui/base.tsx';
import { StitchBar } from '../ui/stitch.tsx';
import { FlagBtn } from '../ui/flag.tsx';
import { Build, Choose, Fill, Gap, Intro, Letters, Note, Pairs, Read, Say, Swap, Type, type Answer } from './exercises.tsx';
import { HeardWords } from './speak.tsx';
import { Finish, type Summary } from './finish.tsx';

const VIEW: Record<string, any> = { intro: Intro, choose: Choose, pairs: Pairs, build: Build, letters: Letters, type: Type, gap: Gap, fill: Fill, say: Say, read: Read, note: Note, swap: Swap };
const right = (ex: Ex): [string, string] | null => (ex.t === 'gap' ? [ex.drill.uk[0] + ex.drill.ok + ex.drill.uk[1], ex.drill.hu] : 'uk' in ex && 'hu' in ex ? [ex.uk as string, ex.hu as string] : null);
const PRAISE = ['Jó!', 'Pontosan.', 'Megvan!', 'Szép!', 'Így van.', 'Ez az!'];

export function Lesson({ spec }: { spec: LessonSpec }) {
  const [queue, setQueue] = useState<Ex[]>(spec.exs), [at, setAt] = useState(0), [ans, setAns] = useState<Answer | null>(null);
  const [marks, setMarks] = useState<(0 | 1)[]>([]), [sum, setSum] = useState<Summary | null>(null), [mute, setMute] = useState(false);
  const t0 = useRef(Date.now()), start = useRef(Date.now()), first = useRef({ n: 0, ok: 0 }), fresh = useRef<string[]>([]), missed = useRef<Map<string, [string, string, string]>>(new Map());
  const ctx = useMemo(() => context(!mute && settings.value.speak), [mute]);
  const ex = queue[at];
  useEffect(() => { unlock(); return stop; }, []);
  useEffect(() => { t0.current = Date.now(); }, [at]);

  function finish(list: (0 | 1)[]) {
    const sec = Math.min(3600, Math.round((Date.now() - start.current) / 1000)), f = first.current;
    const rate = f.n ? f.ok / f.n : 1;
    bump({ les: 1 }, spec.kind === 'review' ? 'review' : spec.node ? 'new' : spec.kind);
    if (spec.node) setProg((p) => { const o = p.nodes[spec.node!]; return { nodes: { ...p.nodes, [spec.node!]: { n: (o?.n ?? 0) + 1, best: Math.max(o?.best ?? 0, rate), at: Date.now() } } }; });
    if (spec.kind === 'check') setProg((p) => ({ checks: [...p.checks, { at: Date.now(), score: rate, n: f.n }].slice(-200) }));
    fx('done');
    setSum({ sec, rate, n: f.n, fresh: fresh.current, missed: [...missed.current.values()], marks: list, spec });
    void sync();
  }
  function next(q = queue, m = marks) {
    setAns(null);
    if (at + 1 >= q.length) finish(m); else setAt(at + 1);
    scrollTo(0, 0);
  }
  function answer(a: Answer) {
    if (!ex || ans) return;
    const ms = Date.now() - t0.current, ok = a.g > 1, m: (0 | 1)[] = [...marks, ok ? 1 : 0];
    setMarks(m);
    bump({ sec: Math.min(90, Math.round(ms / 1000)) });
    if (a.free) {
      let q = queue;
      if (a.known && ex.t === 'intro') {
        // Már tudja: kimondásra áll, és a mai leckéből kiesik.
        const id = ex.item.id;
        putCard(markKnown(cards.get(id) ?? newCard(id, 'i', ex.item.unit), cards.size));
        q = queue.filter((x, i) => i <= at || !(x.card === id || ('uk' in x && x.uk === ex.item.uk)));
        setQueue(q);
      }
      return next(q, m);
    }
    const again = (ex.tries ?? 0) > 0;
    if (!again) { first.current.n++; if (ok) first.current.ok++; setProg((p) => ({ recent: [...p.recent, ok && !a.helped ? 1 : 0].slice(-120) })); }
    bump({ ans: 1, ok: ok ? 1 : 0 });
    fx(ok ? 'ok' : 'bad');
    if (ex.card && spec.kind !== 'check') {
      const old: Card | undefined = cards.get(ex.card);
      // Nyelvtani feladat csak hiba után lesz kártya.
      if (old || ex.kind !== 'd' || !ok) {
        const c0 = old ?? newCard(ex.card, ex.kind ?? 'i', ex.u ?? '');
        const phrase = ex.kind === 'i' && /\s/.test(itemOf(ex.card)?.uk.trim() ?? '');
        const c = grade(c0, a.g, { helped: a.helped || again, need: phrase ? 1 : 2, courseDay: courseDay() });
        if (!old && ok && ex.kind === 'i') { bump({ nw: 1 }); fresh.current.push(ex.card); }
        putCard(c);
      }
    }
    logAnswer(ex.card ?? '', a.g, ms, ex.t, ex.stage ?? '');
    const r = right(ex);
    if (!ok && r) missed.current.set(r[0], [r[0], r[1], ex.pack]);
    if (!ok && spec.kind !== 'check' && (ex.tries ?? 0) < 4) {
      const back = easier(ex, ctx, ex.card ? itemOf(ex.card) : undefined), pos = Math.min(queue.length, at + 4 + Math.floor(Math.random() * 2));
      setQueue([...queue.slice(0, pos), back, ...queue.slice(pos)]);
    }
    setAns(a);
    if (r && ex.t !== 'choose') setTimeout(() => void say(r[0], ex.pack), ok ? 320 : 480);
  }
  /** Csendes mód: a hátralévő beszédfeladatok írásra váltanak. */
  function noSpeak() {
    setMute(true);
    const c = context(false);
    setQueue(queue.map((x, i) => (i >= at && (x.t === 'say' || x.t === 'read') ? ({ ...x, ...(x.uk.split(' ').length >= 3 ? { t: 'build', heard: false, tiles: tilesOf(x.uk, c.rnd) } : { t: 'type', heard: false }) } as Ex) : x)));
  }
  if (sum) return <Finish s={sum} />;
  if (!ex) return null;
  (globalThis as any).hukrEx = ex;
  const V = VIEW[ex.t], r = ans && right(ex);
  return (
    <div class="page lesson">
      <header class="lbar"><button type="button" class="ibtn" aria-label="Kilépés" onClick={() => (at === 0 ? back() : (sheet.value = () => <Quit />))}><Icon n="close" /></button><StitchBar total={queue.length} done={marks.length} marks={marks} /></header>
      <div class="scroll" key={ex.key}><V ex={ex} onAnswer={answer} done={!!ans} noSpeak={noSpeak} /></div>
      {ans && !ans.silent && (
        <div class={'fb ' + (ans.g > 1 ? (ans.g === 2 ? 'half' : 'good') : 'bad')} role="status">
          <div class="fbt"><b>{ans.g === 3 ? PRAISE[at % PRAISE.length] : ans.g === 2 ? (ans.helped ? 'Segítséggel megvan.' : 'Majdnem.') : 'Most nem.'}</b>{r && <Hear t={r[0]} pack={ex.pack} />}</div>
          {ans.heard && ans.heard.words.length > 0 && ans.g < 3 && <HeardWords h={ans.heard} />}
          {r && <><Uk as="p" t={r[0]} tap={ex.pack} class="fbu" /><Translit t={r[0]} />{(ex.t !== 'say' && ex.t !== 'type' && ex.t !== 'build') || ('heard' in ex && ex.heard) ? <small>{r[1]}</small> : null}</>}
          {ans.note && <p class="fbn">{ans.note}</p>}
          {ans.g === 1 && <p class="fbn">Mondd ki egyszer hangosan. Mindjárt visszajön.</p>}
          <div class="fbgo">{r && <FlagBtn uk={r[0]} hu={r[1]} />}<Btn onClick={() => next()}>Tovább</Btn></div>
        </div>
      )}
    </div>
  );
}
const tilesOf = (uk: string, rnd: () => number) => uk.split(/\s+/).map((w) => w.replace(/^[^а-яіїєґ\d]+|[^а-яіїєґ’\u0301\d]+$/gi, '')).filter(Boolean).sort(() => rnd() - 0.5);
const Quit = () => (
  <div class="col"><h2>Kilépsz?</h2><p>Az eddigi válaszaid megmaradnak. A lecke legközelebb elölről indul.</p>
    <Btn onClick={() => (sheet.value = null)}>Folytatom</Btn><Btn kind="quiet" onClick={() => { sheet.value = null; back(); }}>Kilépek</Btn></div>
);
export { prog, setSettings };
