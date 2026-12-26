import { useEffect, useMemo, useState } from 'preact/hooks';
import { allItems, extras, itemOf, loadDict } from '../data/content.ts';
import { cards, cardsRev, dropCard, prog, setProg } from '../data/state.ts';
import { isLearned } from '../engine/srs.ts';
import { az, plain, strict } from '../engine/text.ts';
import type { DictRow, Phrase } from '../data/types.ts';
import { loadPack, say } from '../audio/player.ts';
import { push, sheet, toast } from '../ui/nav.ts';
import { Bar, Btn, Hear, Icon, Row, Seg, Uk, nf } from '../ui/base.tsx';
import { GTable } from '../ex/exercises.tsx';
import { keep } from '../ex/scenes.tsx';
import { openFlag } from '../ui/flag.tsx';

const fold = (s: string) => plain(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u0305\u0307-\u036f]/g, '');
interface Hit { uk: string; hu: string; pack: string; sub?: string; rank: number }
export function Dict() {
  cardsRev.value;
  const [q, setQ] = useState(''), [d, setD] = useState<DictRow[]>([]);
  useEffect(() => { void loadDict().then(setD); }, []);
  const hits = useMemo(() => {
    const w = fold(q.trim()); if (w.length < 2) return [];
    const out: Hit[] = [], seen = new Set<string>();
    const put = (uk: string, hu: string, pack: string, bias: number, sub?: string) => {
      const u = fold(uk), h = fold(hu), k = strict(uk); if (seen.has(k)) return;
      const best = [u, ...h.split(/[,;]\s*/)].reduce((m, x) => Math.min(m, x === w ? 0 : x.startsWith(w) ? 1 + x.length / 60 : new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '')}`, 'u').test(x) ? 2 + x.length / 60 : 9), 9);
      if (best < 9) { seen.add(k); out.push({ uk, hu, pack, sub, rank: best + bias }); }
    };
    for (const i of allItems()) put(i.uk, i.hu.join(', '), i.unit, 0, i.forms);
    for (const s of extras.phrasebook) for (const l of s.lines) put(l.uk, l.hu, 'phr', 0.4);
    for (const r of d) put(r[0], r[1], 'dict', 0.6, r[3]);
    for (const z of extras.zak.words) put(z[0]!, z[2]!, 'phr', 0.8, 'tájszó');
    return out.sort((a, b) => a.rank - b.rank).slice(0, 60);
  }, [q, d]);
  return (
    <div class="screen"><header class="top"><h1>Szótár</h1></header>
      <label class="find"><Icon n="search" /><input type="search" placeholder="Magyarul vagy ukránul" value={q} onInput={(e) => setQ(e.currentTarget.value)} autocapitalize="off" autocorrect="off" spellcheck={false} aria-label="Keresés" /></label>
      {q.trim().length >= 2 ? (hits.length ? <ul class="exl pad">{hits.map((h) => <Entry key={h.uk} h={h} />)}</ul> : <p class="hint pad">Nincs találat. Próbáld a szó elejét, például „vásár”.</p>) : <>
        <section class="phr"><h2>Helyzetek</h2><p>Kész mondatok, ha azonnal kell valami. A nagy betűs nézetet meg is mutathatod.</p><div class="grid">{extras.phrasebook.map((s) => <button type="button" key={s.id} onClick={() => push({ p: 'phrases', id: s.id })}><span aria-hidden="true">{s.emoji}</span><b>{s.title}</b></button>)}</div></section>
        <section class="list"><Row icon="list" title="Az én szavaim" sub={`${nf([...cards.values()].filter((c) => c.k === 'i' || c.k === 'c').length)} elem, amit tanulsz vagy tudsz`} onClick={() => push({ p: 'words' })} /><Row icon="people" title="Kárpátaljai szavak" sub="Hogy értsd, amit az asztalnál mondanak" onClick={() => push({ p: 'zak' })} /></section>
        <p class="hint pad">{nf(allItems().length + d.length)} szó és kifejezés kereshető.</p></>}
    </div>
  );
}
function Entry({ h }: { h: Hit }) {
  const mine = allItems().find((i) => i.uk === h.uk)?.id, inSrs = (mine && cards.has(mine)) || prog.value.custom.some((c) => c.uk === h.uk);
  return <li><div><Uk t={h.uk} tap={h.pack} /><small>{h.hu}</small>{h.sub && <small class="sub uk">{h.sub}</small>}</div><button type="button" class={'snd add' + (inSrs ? ' in' : '')} aria-label={inSrs ? 'Már tanulod' : 'Meg akarom tanulni'} disabled={inSrs} onClick={() => { keep([[h.uk, h.hu]], h.pack); toast('Holnap jön az ismétlésben'); }}><Icon n={inSrs ? 'check' : 'plus'} s={20} /></button><Hear t={h.uk} pack={h.pack} slow={false} /></li>;
}
/** Nagy betűs nézet: ezt lehet megmutatni valakinek. */
const Show = ({ l }: { l: Phrase }) => <div class="col show"><Uk as="h1" t={plain(l.uk)} /><p class="hu">{l.hu}</p><Hear t={l.uk} pack="phr" big /><Btn kind="quiet" icon="flag" onClick={() => openFlag(l.uk, l.hu)}>Hibát találtam</Btn><Btn kind="quiet" onClick={() => (sheet.value = null)}>Bezárom</Btn></div>;
export function PhrasePages({ id }: { id?: string }) {
  const s = extras.phrasebook.find((x) => x.id === id), [side, setSide] = useState<'say' | 'hear'>('say');
  useEffect(() => { void loadPack('phr'); }, []);
  if (!s) return null;
  return (
    <div class="page"><Bar title={s.title} /><div class="scroll"><Seg label="Nézet" v={side} on={setSide} opts={[['say', 'Ezt mondod'], ['hear', 'Ezt hallod']]} />
      <ul class="exl pad">{s.lines.filter((l) => l.who === side).map((l) => { const f = prog.value.fav.includes(l.uk); return <li key={l.uk}><div onClick={() => (sheet.value = () => <Show l={l} />)}><Uk t={l.uk} /><small>{l.hu}</small>{l.note && <small class="sub">{l.note}</small>}</div><button type="button" class={'snd add' + (f ? ' in' : '')} aria-label="Tanulom" onClick={() => { if (f) return; keep([[l.uk, l.hu]], 'phr'); setProg((p) => ({ fav: [...p.fav, l.uk] })); toast('Holnap jön az ismétlésben'); }}><Icon n={f ? 'check' : 'plus'} s={20} /></button><Hear t={l.uk} pack="phr" slow={side === 'hear'} /></li>; })}</ul></div></div>
  );
}
export const ZakPage = () => (
  <div class="page"><Bar title="Kárpátaljai szavak" sub="Elég, ha érted őket" /><div class="scroll pad"><p class="lead">Te mondd a sima ukrán változatot, azt mindenki érti. Ezeket csak ismerd fel, ha elhangzanak.</p>
    <ul class="exl">{extras.zak.words.map(([z, st, hu, note]) => <li key={z! + hu}><div><Uk t={z!} /><small>{hu} · ukránul: <Uk t={st!} /></small>{note && <small class="sub">{note}</small>}</div><Hear t={z!} pack="phr" slow={false} /></li>)}</ul>
    <h2>Köszönések</h2><ul class="exl">{extras.zak.greetings.map(([uk, hu, when]) => <li key={uk}><div><Uk t={uk!} /><small>{hu}{when && ` · ${when}`}</small></div><Hear t={uk!} pack="phr" slow={false} /></li>)}</ul>
    <h2>Szokások</h2>{extras.zak.culture.map((c) => <p key={c} class="note">{c}</p>)}</div></div>
);
export function GrammarPages({ id }: { id?: string }) {
  const g = extras.grammar.find((x) => x.id === id);
  useEffect(() => { if (g) void loadPack('gram'); }, []);
  if (!g) return <div class="page"><Bar title="Nyelvtan" /><div class="scroll list">{['A0', 'A1', 'A2', 'B1'].map((l) => [<h2 key={l}>{l}</h2>, extras.grammar.filter((x) => x.level === l).map((x) => <Row key={x.id} title={x.title} onClick={() => push({ p: 'grammar', id: x.id })} />)])}</div></div>;
  return (
    <div class="page"><Bar title={g.title} sub={`${g.level} · ${az(+g.unit.slice(1))} ${+g.unit.slice(1)}. egységhez`} /><div class="scroll gnote pad">{g.blocks.map((b, i) => b.t === 'text' ? <p key={i}>{b.v}</p> : b.t === 'tip' ? <p key={i} class="note"><Icon n="bulb" s={20} />{b.v}</p> : b.t === 'table' ? <GTable key={i} head={b.head} rows={b.rows} /> : <ul key={i} class="exl">{b.v.map(([u, h]) => <li key={u}><div><Uk t={u} /><small>{h}</small></div><Hear t={u} pack="gram" slow={false} /></li>)}</ul>)}</div></div>
  );
}
export function WordsPage() {
  cardsRev.value;
  const [f, setF] = useState<'all' | 'p' | 'ok' | 'weak'>('all');
  const list = [...cards.values()].filter((c) => (c.k === 'i' || c.k === 'c') && itemOf(c.id) && (f === 'all' || (f === 'p' ? c.st === 'p' && !isLearned(c) : f === 'ok' ? isLearned(c) : c.lap >= 2))).sort((a, b) => b.add - a.add);
  return (
    <div class="page"><Bar title="Az én szavaim" sub={`${nf(list.length)} elem`} /><div class="scroll"><Seg label="Szűrés" v={f} on={setF} opts={[['all', 'Mind'], ['p', 'Kimondom'], ['ok', 'Biztos'], ['weak', 'Makacs']]} />
      {list.length ? <ul class="exl pad">{list.slice(0, 400).map((c) => { const i = itemOf(c.id)!; return <li key={c.id}><div><Uk t={i.uk} /><small>{i.hu[0]}</small></div>{c.k === 'c' && <button type="button" class="snd add" aria-label="Törlöm a saját szavaim közül" onClick={() => { dropCard(c.id); setProg((p) => ({ custom: p.custom.filter((x) => x.id !== c.id) })); }}><Icon n="trash" s={20} /></button>}<Hear t={i.uk} pack={i.unit} slow={false} /></li>; })}</ul> : <p class="hint pad">Itt még nincs semmi. Ahogy tanulsz, ide kerülnek a szavaid.</p>}</div></div>
  );
}
void say;
