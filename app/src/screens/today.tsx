import { az, cap, outOf } from '../engine/text.ts';
import { cards, cardsRev, prog, setProg, settings, setSettings, streakNow, today } from '../data/state.ts';
import { addDays, dayKey, keyToDate } from '../engine/day.ts';
import { currentUnit, dueCards, levelAdvice, lessonFor, nextNode, reviewLesson, sayableCount, sceneDue, speakLesson, todayPlan, type Block, type PathNode } from '../engine/plan.ts';
import { course, dialogs, itemOf, unitIndex } from '../data/content.ts';
import { push, toast, type Page } from '../ui/nav.ts';
import { Btn, Hear, Icon, Uk, Yi, nf } from '../ui/base.tsx';
import type { Unit } from '../data/types.ts';
import { StitchBar } from '../ui/stitch.tsx';

const HI: [number, string, string][] = [[4, 'До́брого ра́нку!', 'Jó reggelt!'], [10, 'До́брий день!', 'Jó napot!'], [17, 'До́брий ве́чір!', 'Jó estét!'], [22, 'До́брий ве́чір!', 'Jó estét!']];

type Go = (p: Page) => void;
/** 1: külön mondat; 5, 50–59: „az”, a többi „a”. */
const streakText = (s: { n: number; today: boolean }) => !s.n ? 'Kezdjünk bele.' : s.n === 1 ? (s.today ? 'Megvan az első nap.' : 'Tegnap jól indultál, folytassuk.') : s.today ? `Ez már ${/^5/.test(String(s.n)) ? 'az' : 'a'} ${s.n}. nap egymás után.` : `Eddig ${s.n} nap egymás után.`;
export function openNode(u: Unit, n: PathNode, go: Go = push) {
  if (n.kind === 'd') go({ p: 'dialog', id: u.dialogs[n.i]!.id });
  else if (n.kind === 's') go({ p: 'story', id: u.stories[n.i]!.id });
  else go({ p: 'lesson', spec: lessonFor(u, n) });
}
export function openBlock(b: Block, go: Go = push) {
  if (b.id === 'review') { const l = reviewLesson(); if (l) go({ p: 'lesson', spec: l }); else toast('Most nincs esedékes kártya'); }
  else if (b.id === 'new') { const u = currentUnit(); openNode(u, nextNode(u), go); }
  else if (b.id === 'speak') { const l = speakLesson(10); if (l) go({ p: 'lesson', spec: l }); }
  else if (b.id === 'dialog') { const s = sceneDue()[0]; if (s) go(dialogs.has(s[0]) ? { p: 'dialog', id: s[0] } : { p: 'story', id: s[0] }); }
  else if (b.icon === 'abc') go({ p: 'letters', n: prog.value.letters.length + 1 });
  else go({ p: 'sounds' });
}
/** Egy mondat, amit ma élőben is ki lehet próbálni: minden nap másik, a már tanultakból. */
function live() {
  const list = [...cards.values()].filter((c) => c.k === 'i').map((c) => itemOf(c.id)).filter((i) => i && /\s/.test(i.uk) && i.uk.length < 60);
  const all = list.length >= 5 ? list : (course.units[0]?.items.filter((i) => /\s/.test(i.uk)) ?? []);
  return all.length ? all[Math.floor(keyToDate(dayKey()).getTime() / 864e5) % all.length]! : null;
}
export function Today() {
  cardsRev.value;
  const h = new Date().getHours(), hi = HI.filter((x) => h >= x[0]).at(-1) ?? HI[3]!;
  const plan = todayPlan(), next = plan.find((b) => !b.done), st = streakNow(), t = today(), min = Math.round(t.sec / 60), goal = settings.value.goal;
  const ph = live(), adv = levelAdvice(), said = (t.blocks ?? []).includes('live'), k = dayKey();
  const mon = addDays(k, -((keyToDate(k).getDay() + 6) % 7)), week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  return (
    <div class="screen">
      <header class="hello"><div><Uk as="h1" t={hi[1]} /><p>{hi[2]} {streakText(st)}</p></div><Yi mood={next ? 'ok' : 'joy'} s={84} /></header>
      <ul class="week" aria-label="Ez a hét">{week.map((d, i) => { const did = (prog.value.days[d]?.les ?? 0) > 0; return <li key={d} class={(did ? 'did' : st.rest.includes(d) ? 'rest' : '') + (d === k ? ' now' : '')}><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" /></svg><span>{'HKSCPSV'[i] === 'S' && i === 2 ? 'Sze' : ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'][i]}</span></li>; })}</ul>
      <section class="card plan"><div class="ph"><h2>{next ? 'Mai terv' : 'Mára kész vagy'}</h2><span>{min} / {goal} perc</span></div>
        <StitchBar total={15} done={Math.min(15, Math.round((min / goal) * 15))} />
        <ol>{plan.map((b) => <li key={b.id + b.title}><button type="button" class={b.done ? 'done' : b === next ? 'next' : ''} onClick={() => openBlock(b)}><span class="ri"><Icon n={b.done ? 'check' : b.icon} /></span><span class="rt"><b>{b.title}</b><small>{b.sub}</small></span><span class="rr">{b.done ? '' : `${b.min} perc`}</span></button></li>)}</ol>
      </section>
      {adv && <section class="card adv"><h2>{adv === 'up' ? 'Könnyen megy, nehezítsek?' : 'Sok a hiba, könnyítsek?'}</h2><p>{adv === 'up' ? 'Az utolsó 60 válaszod több mint 92%-a jó volt. Kevesebb segítséget adok, és többet kell beszélned.' : 'Az utolsó 60 válaszod 70%-a alatt volt jó. Több segítséget adok, amíg újra belejössz.'}</p>
        <div class="act"><Btn kind="quiet" onClick={() => setSettings({ adviceAt: Date.now() })}>Maradjon így</Btn><Btn kind="soft" onClick={() => { const o = ['easy', 'normal', 'hard'] as const, i = o.indexOf(settings.value.level); setSettings({ level: o[i + (adv === 'up' ? 1 : -1)]!, adviceAt: Date.now() }); toast('Átállítottam'); }}>Igen</Btn></div></section>}
      {ph && <section class="card live"><h2>Mondd ki ma élőben</h2><div class="lp"><div><Uk as="p" t={ph.uk} tap={ph.unit} /><small>{ph.hu[0]}</small></div><Hear t={ph.uk} pack={ph.unit} slow={false} /></div>
        <Btn kind="soft" icon="check" disabled={said} onClick={() => { const d = today(); setProg((p) => ({ days: { ...p.days, [k]: { ...d, blocks: [...(d.blocks ?? []), 'live'] } } })); toast('Szép, ez ér a legtöbbet'); }}>{said ? 'Ma már kimondtad' : 'Kimondtam valakinek'}</Btn></section>}
      <p class="count"><b>{nf(sayableCount())}</b> szót és mondatot tudsz már kimondani. {dueCards().length > 40 ? 'Sok az elmaradt ismétlés, ma csak azzal foglalkozz.' : `${cap(az(unitIndex(currentUnit().id) + 1))} ${unitIndex(currentUnit().id) + 1}. egységnél tartasz ${outOf(course.units.length)}.`}</p>
      {next && <div class="cta"><Btn onClick={() => openBlock(next)}>{t.les ? 'Folytatom' : 'Kezdjük'}: {next.title}</Btn></div>}
    </div>
  );
}
