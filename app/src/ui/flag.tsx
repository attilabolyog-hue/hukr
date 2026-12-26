/** Hibajelzés: amit a tanuló vagy egy anyanyelvi ismerőse rossznak talál, itt gyűlik, és a szinkronnal a szerverre is eljut. */
import { useEffect, useState } from 'preact/hooks';
import { prog, setProg } from '../data/state.ts';
import { sync } from '../net/api.ts';
import { plain } from '../engine/text.ts';
import { sheet, toast } from './nav.ts';
import { Bar, Btn, Icon, Uk } from './base.tsx';

const WHY = ['Nem így mondják', 'Rossz a magyar', 'Rossz a hang', 'Elírás'];
export const openFlag = (uk: string, hu: string) => { sheet.value = () => <FlagCard uk={uk} hu={hu} />; };
export const FlagBtn = ({ uk, hu }: { uk: string; hu: string }) => <button type="button" class="flagb" aria-label="Hibát találtam" onClick={() => openFlag(uk, hu)}><Icon n="flag" s={22} /></button>;

function FlagCard({ uk, hu }: { uk: string; hu: string }) {
  const [why, setWhy] = useState(''), [note, setNote] = useState('');
  // A billentyűzet fölé emeli a lapot.
  useEffect(() => {
    const v = window.visualViewport, root = document.documentElement.style;
    if (!v) return;
    const f = () => root.setProperty('--kb', `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`);
    v.addEventListener('resize', f); v.addEventListener('scroll', f);
    return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); root.removeProperty('--kb'); };
  }, []);
  function save() {
    setProg((p) => ({ flags: [...p.flags, { at: Date.now(), uk, hu, why, note: note.trim() }].slice(-300) }));
    sheet.value = null; toast('Feljegyeztem');
    void sync();
  }
  return (
    <div class="col flagc"><h2>Mi a baj vele?</h2><p class="fq"><Uk t={uk} as="b" /><small>{hu}</small></p>
      <div class="chips" role="radiogroup" aria-label="Mi a baj vele?">{WHY.map((w) => <button type="button" key={w} role="radio" aria-checked={why === w} class={'chip' + (why === w ? ' on' : '')} onClick={() => setWhy(why === w ? '' : w)}>{w}</button>)}</div>
      <label class="find"><input type="text" value={note} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Hogy lenne jó? Nem kötelező" maxLength={160} aria-label="Hogy lenne jó?" /></label>
      <Btn disabled={!why && !note.trim()} onClick={save}>Feljegyzem</Btn></div>
  );
}
const asText = () => 'Hibák a Hukr appban:\n' + prog.value.flags.map((f) => `- ${plain(f.uk)} (${f.hu})${f.why ? `: ${f.why}` : ''}${f.note ? `, helyette: ${f.note}` : ''}`).join('\n');
export function FlagsPage() {
  const l = [...prog.value.flags].reverse();
  return (
    <div class="page"><Bar title="Jelzett hibák" sub={l.length ? `${l.length} feljegyzés` : undefined} /><div class="scroll pad">
      <p class="lead">A tananyagot gép írta, maradhatott benne hiba. A zászló gombbal bármelyik mondatot megjelölheted. Mutasd meg egy anyanyelvinek is, ő hallja meg a legjobban.</p>
      {l.length ? <><ul class="exl">{l.map((f) => <li key={f.at}><div><Uk t={f.uk} /><small>{f.hu}</small><small class="sub">{[f.why, f.note].filter(Boolean).join(': ')}</small></div><button type="button" class="ibtn" aria-label="Törlöm a feljegyzést" onClick={() => setProg((p) => ({ flags: p.flags.filter((x) => x.at !== f.at) }))}><Icon n="trash" /></button></li>)}</ul>
        <Btn kind="soft" icon="copy" onClick={() => void navigator.clipboard.writeText(asText()).then(() => toast('Kimásoltam'), () => toast('Most nem sikerült'))}>Lista másolása</Btn>
        <p class="hint">Küldd el Claude-nak, ő kijavítja az appban.</p></> : <p class="note">Még nincs feljegyzés.</p>}
    </div></div>
  );
}
