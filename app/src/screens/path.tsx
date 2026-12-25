/** Az út: egy hímzett törölköző. Minden egység egy minta, ami annyira van kivarrva, amennyire tudod. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { course, units, unitIndex } from '../data/content.ts';
import { cards, cardsRev, prog } from '../data/state.ts';
import { currentUnit, nodeDone, nodesOf, unitDone, unitFill } from '../engine/plan.ts';
import { isLearned } from '../engine/srs.ts';
import { loadPack, downloading } from '../audio/player.ts';
import { push } from '../ui/nav.ts';
import { Bar, Btn, Hear, Icon, Uk } from '../ui/base.tsx';
import { Band } from '../ui/stitch.tsx';
import { openNode } from './today.tsx';

const LEVEL: Record<string, [string, string]> = { A0: ['Kezdet', 'Betűk, köszönés, mentőmondatok, család'], A1: ['Hétköznapok', 'Asztalnál, boltban, utcán, orvosnál'], A2: ['Beszélgetés', 'Történetek, ünnepek, ügyintézés'], B1: ['Vélemény és múlt', 'Viták, családi emlékek, nehéz helyzetek'] };
export function Path() {
  cardsRev.value;
  const cur = currentUnit(), here = useRef<HTMLButtonElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: 'center' }); }, []);
  let lv = '';
  return (
    <div class="screen towelwrap"><header class="top"><h1>Az utad</h1><p>Minden egység egy hímzett sáv. Annyi öltés van benne, amennyit már tudsz.</p></header>
      <div class="towel">{course.units.map((u, i) => {
        const head = u.level !== lv; lv = u.level;
        const f = unitFill(u), on = u.id === cur.id;
        return [head && <div key={u.level} class="lv"><h2>{LEVEL[u.level]?.[0]}</h2><p>{u.level} · {LEVEL[u.level]?.[1]}</p></div>,
          <button type="button" key={u.id} ref={on ? here : undefined} class={'ub' + (on ? ' on' : '') + (unitDone(u) ? ' ok' : '')} onClick={() => push({ p: 'unit', id: u.id })}>
            {on && <span class="flag">Itt tartasz</span>}<Band n={i} fill={f} /><span class="ut"><b>{i + 1}. {u.title}</b><small>{u.goal}</small></span></button>];
      })}<div class="fringe" aria-hidden="true" /></div>
    </div>
  );
}
export function UnitPage({ id }: { id: string }) {
  cardsRev.value;
  const u = units.get(id)!, i = unitIndex(id), ns = nodesOf(u), next = ns.find((n) => !nodeDone(n.id)), [list, setList] = useState(false);
  const known = u.items.filter((x) => { const c = cards.get(x.id); return c && isLearned(c); }).length, say = u.items.filter((x) => cards.get(x.id)?.st === 'p').length;
  useEffect(() => { void loadPack(id); }, [id]);
  return (
    <div class="page"><Bar title={`${i + 1}. egység`} sub={`${u.level} · ${u.week}. hét`} />
      <div class="scroll"><div class="uhead"><Band n={i} fill={unitFill(u)} /><h1>{u.title}</h1><p>{u.goal}</p><small>{downloading.value === id ? 'Hangok letöltése…' : `${say} elemet mondasz ki a ${u.items.length}-ból, ebből ${known} biztos.`}</small></div>
        <ol class="nodes">{ns.map((n) => { const d = prog.value.nodes[n.id]; return <li key={n.id}><button type="button" class={(d ? 'done' : '') + (n === next ? ' next' : '')} onClick={() => openNode(u, n)}><span class="ri"><Icon n={d ? 'check' : n.icon} /></span><span class="rt"><b>{n.title}</b><small>{n.sub}</small></span><span class="rr">{d ? `${Math.round(d.best * 100)}%` : `${n.min} perc`}</span></button></li>; })}</ol>
        {!nodeDone(`${id}:c`) && <p class="hint pad">Ezt már tudod? Menj egyből a Próbára. Ha legalább 80% sikerül, az egység kész.</p>}
        <Btn kind="quiet" onClick={() => setList(!list)}>{list ? 'Szavak elrejtése' : `Mind a ${u.items.length} szó és mondat`}</Btn>
        {list && <ul class="exl pad">{u.items.map((x) => <li key={x.id}><div><Uk t={x.uk} /><small>{x.hu.join(', ')}</small></div><Hear t={x.uk} pack={id} slow={false} /></li>)}</ul>}
      </div>
      {next && <div class="foot"><Btn onClick={() => openNode(u, next)}>{next.title}</Btn></div>}
    </div>
  );
}
