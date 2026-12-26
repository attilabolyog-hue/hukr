import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { signal } from '@preact/signals';
import { ACUTE, UK_WORD, hasUk, isVowel, plain, translit } from '../engine/text.ts';
import { say, speaking, type SayOpts } from '../audio/player.ts';
import { prog, settings } from '../data/state.ts';
import { back, sheet, toastMsg } from './nav.ts';

const P: Record<string, string> = {
  ma: 'M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z',
  ut: 'M6 3h12v18l-2-1.6L14 21l-2-1.6L10 21l-2-1.6L6 21zM9 7l2 2m0-2L9 9M13 7l2 2m0-2-2 2M9 12l2 2m0-2-2 2M13 12l2 2m0-2-2 2',
  gyak: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6',
  szotar: 'M5 4.5h10.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h10.5M9 8h5.5',
  en: 'M12 11.5v7.5M9.5 11.5H12M9.5 19h5M8.6 6.6h.01M15.4 6.6h.01',
  speaker: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11',
  slow: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 12h.01M19.5 12h.01',
  mic: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  stop: 'M7.5 7.5h9v9h-9z', close: 'M6 6l12 12M18 6 6 18', back: 'M14.5 5 7.5 12l7 7', next: 'M9.5 5l7 7-7 7', check: 'M5 12.5l4.5 4.5L19 7.5',
  star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.700l5.6-.7z', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.900c.6.5 1 1.2 1 2.100h5c0-.9.4-1.6 1-2.100A6 6 0 0 0 12 3Z',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.5 1.500h-15zM10 20.500a2 2 0 0 0 4 0', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  chat: 'M4 5h16v11H10l-4 4v-4H4z', book: 'M12 6.500C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.500V5c-3-.5-6 0-8 1.500ZM12 6.500V19.5', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20', plus: 'M12 5v14M5 12h14', copy: 'M8 8h11v12H8zM5 16V4h11', share: 'M12 15V4M8 7.5 12 3.500l4 4M5 12v8h14v-8', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  eye: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6ZM12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.500l3 2', grid: 'M4 4h16v16H4zM4 9.300h16M4 14.600h16M9.3 4v16M14.6 4v16', heart: 'M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7.500a4.2 4.2 0 0 1 8 1.700C20 15 12 20 12 20Z',
  cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z', abc: 'M3.5 17 7 7l3.5 10M4.7 14h4.600M14 7v10h3a2.7 2.7 0 0 0 0-5.400h-3M17 11.600A2.3 2.3 0 0 0 17 7h-3', ear: 'M7 10a5 5 0 0 1 10 0c0 3-3 4-3.5 6.500A3 3 0 0 1 8 18M10 10.500a2 2 0 0 1 4 0c0 1.5-1.5 2-2 3',
  flag: 'M6 21V4M6 4.500h11.500l-2.500 4 2.500 4H6',
  bolt: 'M13 3 5 13.500h6L10 21l8-10.500h-6z', back7: 'M4 12a8 8 0 1 0 2.5-5.800M4 4v4.500h4.5', people: 'M9 11a3.2 3.2 0 1 0 0-6.400A3.2 3.2 0 0 0 9 11ZM3 19.500c0-3.3 2.7-5.5 6-5.500s6 2.2 6 5.500M16 11a2.7 2.7 0 1 0-1-5.200M17.5 14c2.1.6 3.5 2.5 3.5 5',
};
export const Icon = ({ n, s = 24 }: { n: string; s?: number }) => (
  <svg class="ic" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n] ?? ''} /></svg>
);

type BtnProps = { kind?: 'main' | 'soft' | 'quiet' | 'danger'; icon?: string; wide?: boolean; children?: ComponentChildren } & Omit<ButtonHTMLAttributes, 'icon'>;
export const Btn = ({ kind = 'main', icon, wide = true, children, class: cl, ...r }: BtnProps) => (
  <button type="button" class={`btn ${kind}${wide ? ' wide' : ''} ${cl ?? ''}`} {...r}>{icon && <Icon n={icon} s={22} />}{children && <span>{children}</span>}</button>
);

/** Koppintott szó a jelentésével (a lap az App-ban nyílik). */
export const tapped = signal<{ w: string; pack: string } | null>(null);

/** Ukrán szöveg: a hangsúlyos magánhangzó színes. tap: a szavakra koppintva megnézhető a jelentés. */
export function Uk({ t, tap, class: cl = '', as = 'span', hl }: { t: string; tap?: string; class?: string; as?: 'span' | 'p' | 'h1' | 'h2' | 'b'; hl?: string }) {
  const show = settings.value.stress ? t : plain(t);
  const out: ComponentChildren[] = [];
  let at = 0;
  for (const m of show.matchAll(UK_WORD)) {
    if (m.index > at) out.push(show.slice(at, m.index));
    at = m.index + m[0].length;
    const word = marks(m[0]);
    const cls = hl && plain(m[0]).toLowerCase() === plain(hl).toLowerCase() ? 'w hl' : 'w';
    out.push(tap ? <span key={m.index} class={cls} role="button" onClick={(e) => { e.stopPropagation(); tapped.value = { w: m[0], pack: tap }; }}>{word}</span> : hl ? <span key={m.index} class={cls}>{word}</span> : word);
  }
  if (at < show.length) out.push(show.slice(at));
  const T = as as 'span';
  return <T class={'uk ' + cl} lang="uk">{out}</T>;
}
function marks(w: string): ComponentChildren {
  const i = w.indexOf(ACUTE);
  if (i < 0) return w;
  let v = i; while (v > 0 && !isVowel(w[v]!)) v--;
  return [w.slice(0, v), <i key="s" class="st">{w.slice(v, i + 1)}</i>, w.slice(i + 1)];
}
/** Magyar betűs kiejtés: csak addig látszik, amíg az ábécé hat csoportja nincs kész. */
export const Translit = ({ t }: { t: string }) => (settings.value.translit && prog.value.letters.length < 6 && hasUk(t) ? <span class="tr">{translit(t).split(/(\p{Lu}+)/u).map((x, i) => (i % 2 ? <b key={i}>{x.toLowerCase()}</b> : x))}</span> : null);

/** Hanggomb; a hosszabb szöveg mellett lassú változat is van. */
export function Hear({ t, pack, slow = true, big, voice, auto }: { t: string; pack: string; slow?: boolean; big?: boolean; voice?: SayOpts['voice']; auto?: boolean }) {
  const on = speaking.value === t, on2 = speaking.value === t + '~';
  const first = useRef(true);
  useEffect(() => { if (auto && first.current) { first.current = false; void say(t, pack, { voice }); } }, []);
  return (
    <span class={'hear' + (big ? ' big' : '')}>
      <button type="button" class={'snd' + (on ? ' on' : '')} aria-label="Meghallgatom" onClick={(e) => { e.stopPropagation(); void say(t, pack, { voice }); }}><Icon n="speaker" s={big ? 34 : 22} /></button>
      {slow && <button type="button" class={'snd slow' + (on2 ? ' on' : '')} aria-label="Meghallgatom lassan" onClick={(e) => { e.stopPropagation(); void say(t, pack, { voice, slow: true, key: t + '~' }); }}><b>lassan</b></button>}
    </span>
  );
}

/** Ї, a kabala: a két pontja a szeme. */
export function Yi({ mood = 'ok', s = 88 }: { mood?: 'ok' | 'joy' | 'listen' | 'oops'; s?: number }) {
  return (
    <svg class={'yi ' + mood} width={s} height={s} viewBox="0 0 100 100" aria-hidden="true">
      <path class="body" d="M31 45h27a6 6 0 0 1 6 6v28h7a7 7 0 0 1 0 14H32a7 7 0 0 1 0-14h9V59H31a7 7 0 0 1 0-14Z" />
      {mood === 'joy'
        ? <g class="lid"><path d="M22 30q9-12 18 0" /><path d="M56 30q9-12 18 0" /></g>
        : <g class="eyes"><circle class="ball" cx="31" cy="25" r="13" /><circle class="ball" cx="65" cy="25" r="13" /><g class="pup"><circle cx="33" cy="26" r="5.5" /><circle cx="67" cy="26" r="5.5" /></g></g>}
      {mood === 'oops' && <path class="brow" d="M20 11l14 4M76 11l-14 4" />}
    </svg>
  );
}

export const Bar = ({ title, right, onBack, sub }: { title?: string; right?: ComponentChildren; onBack?: () => void; sub?: string }) => (
  <header class="bar"><button type="button" class="ibtn" aria-label="Vissza" onClick={onBack ?? back}><Icon n="back" /></button><div class="bt"><b>{title}</b>{sub && <small>{sub}</small>}</div><div class="br">{right}</div></header>
);
export const PageBox = ({ children, class: cl = '', foot }: { children: ComponentChildren; class?: string; foot?: ComponentChildren }) => (
  <div class={'page ' + cl}><div class="scroll">{children}</div>{foot && <div class="foot">{foot}</div>}</div>
);
export const Row = ({ icon, title, sub, right, onClick, class: cl = '' }: { icon?: string; title: ComponentChildren; sub?: ComponentChildren; right?: ComponentChildren; onClick?: () => void; class?: string }) => (
  <button type="button" class={'row ' + cl} onClick={onClick}>{icon && <span class="ri"><Icon n={icon} /></span>}<span class="rt"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right !== undefined ? <span class="rr">{right}</span> : <Icon n="next" s={20} />}</button>
);
export function Seg<T extends string | number>({ v, opts, on, label }: { v: T; opts: [T, string][]; on: (v: T) => void; label: string }) {
  return <div class="seg" role="radiogroup" aria-label={label}>{opts.map(([k, t]) => <button type="button" key={k} role="radio" aria-checked={k === v} class={k === v ? 'on' : ''} onClick={() => on(k)}>{t}</button>)}</div>;
}
export const Switch = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
  <label class="sw"><span>{label}</span><input type="checkbox" {...{ switch: true }} checked={on} onChange={(e) => set(e.currentTarget.checked)} /></label>
);

export function SheetHost() {
  const f = sheet.value;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') sheet.value = null; }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  if (!f) return null;
  return <div class="veil" onClick={() => (sheet.value = null)}><div class="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><span class="grab" />{f()}</div></div>;
}
export const Toast = () => (toastMsg.value ? <div class="toast" role="status">{toastMsg.value}</div> : null);
export const nf = (n: number) => n.toLocaleString('hu-HU');
/** Magyar névelő: a / az */
export const az = (s: string) => (/^[aáeéiíoóöőuúüű15]/i.test(s) ? 'az' : 'a');
