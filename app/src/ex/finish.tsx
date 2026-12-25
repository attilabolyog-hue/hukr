/** A lecke vége: egy minta kivarrása, az új szavak és a hibák. */
import type { LessonSpec } from '../ui/nav.ts';
import { back, home, replace } from '../ui/nav.ts';
import { itemOf, unitIndex, units } from '../data/content.ts';
import { lessonFor, nextNode, reviewLesson, todayPlan, unitFill } from '../engine/plan.ts';
import { cardsRev, prog, streakNow, today, settings } from '../data/state.ts';
import { Btn, Hear, Uk, Yi } from '../ui/base.tsx';
import { Motif } from '../ui/stitch.tsx';
import { NextUp } from '../ui/next.tsx';

export interface Summary { sec: number; rate: number; n: number; fresh: string[]; missed: [string, string, string][]; marks: (0 | 1)[]; spec: LessonSpec }

export function Finish({ s }: { s: Summary }) {
  cardsRev.value;
  const u = s.spec.unit ? units.get(s.spec.unit) : undefined, st = streakNow(), pct = Math.round(s.rate * 100);
  const check = s.spec.kind === 'check', pass = check && s.rate >= 0.8;
  const next = u ? nextNode(u) : null, go = next && !prog.value.nodes[next.id] && ['w', 'g1', 'g2'].includes(next.kind);
  const items = s.fresh.map(itemOf).filter((i) => !!i);
  return (
    <div class="page finish">
      <div class="scroll">
        <div class="fin-art"><Motif n={u ? unitIndex(u.id) : prog.value.checks.length + today().les} animate /></div>
        <h1>{check ? (pass ? 'Ez az egység megvan' : 'Még egy kör kell') : 'Kész a lecke'}</h1>
        <p class="lead">{check
          ? pass ? `${pct}% elsőre. Mehetsz a következő egységre, ez pedig ismétlésben visszajön.` : `${pct}% elsőre, 80 kell. Nézd át a hibákat, holnap próbáld újra. Közben haladhatsz tovább.`
          : s.n ? `${pct}% ment elsőre, ${Math.max(1, Math.round(s.sec / 60))} perc alatt.` : 'Szép munka.'}</p>
        <div class="fin-st"><Yi mood={s.rate >= 0.6 ? 'joy' : 'ok'} s={64} /><p><b>{st.n > 1 ? `${st.n} nap egymás után` : 'Megvan az első nap'}</b><small>{Math.round(today().sec / 60)} perc a mai {settings.value.goal} percből{u ? ` · az egység ${Math.round(unitFill(u) * 100)}%-a kivarrva` : ''}</small></p></div>
        {items.length > 0 && <section><h2>Ma tanultad</h2><ul class="exl">{items.map((i) => <li key={i!.id}><div><Uk t={i!.uk} /><small>{i!.hu[0]}</small></div><Hear t={i!.uk} pack={i!.unit} slow={false} /></li>)}</ul></section>}
        {s.missed.length > 0 && <section><h2>{check ? 'Ezek nem mentek' : 'Ezekre figyelj'}</h2><ul class="exl">{s.missed.map(([uk, hu, pack]) => <li key={uk}><div><Uk t={uk} /><small>{hu}</small></div><Hear t={uk} pack={pack} slow={false} /></li>)}</ul></section>}
      </div>
      <div class="foot">
        {s.spec.kind === 'review' && reviewLesson(18) && <Btn onClick={() => replace({ p: 'lesson', spec: reviewLesson(18)! })}>Még egy kör ismétlés</Btn>}
        {go && u && !todayPlan().some((b) => !b.done) && <Btn kind="soft" onClick={() => replace({ p: 'lesson', spec: lessonFor(u, next!) })}>Még egy lecke: {next!.title}</Btn>}
        <NextUp main={!(s.spec.kind === 'review' && reviewLesson(18))} onDone={() => (s.spec.node ? back() : home())} />
      </div>
    </div>
  );
}
