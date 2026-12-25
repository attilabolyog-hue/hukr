/** Első indítás: telepítés, napi idő, betűk, mikrofon, emlékeztető. */
import { useState } from 'preact/hooks';
import { setProg, setSettings, settings } from '../data/state.ts';
import { canPush, enablePush, fetchBackup, isStandalone } from '../net/api.ts';
import { importAll } from '../data/state.ts';
import { listen, micState, canRecognise } from '../audio/mic.ts';
import { compareSpeech } from '../engine/text.ts';
import { unlock } from '../audio/player.ts';
import { toast } from '../ui/nav.ts';
import { Btn, Icon, Seg, Uk, Yi } from '../ui/base.tsx';

export const GOALS: [15 | 30 | 45 | 60 | 90, string][] = [
  [15, 'Mentőmondatok és egy kis család. Alapnak jó, beszélgetni ennyiből nem fogsz.'],
  [30, 'Fél év alatt az A1 eleje: köszönsz, kérsz, vásárolsz, bemutatkozol.'],
  [45, 'Fél év alatt nagyjából A1: egyszerű beszélgetés, ha lassan beszélnek veled.'],
  [60, 'Fél év alatt A1, a sokat gyakorolt témákban A2. Ezt ajánlom.'],
  [90, 'Fél év alatt az A2 eleje. Kényelmes, szabad beszélgetéshez (B1) 500–700 óra kell.'],
];
const ios = /iPhone|iPad/.test(navigator.userAgent);
export function Onboard() {
  const [step, setStep] = useState(ios && !isStandalone() ? -1 : 0), [goal, setGoal] = useState<15 | 30 | 45 | 60 | 90>(60), [abc, setAbc] = useState<'no' | 'yes'>('no');
  const [mic, setMic] = useState<'' | 'ok' | 'part' | 'fail'>(''), [time, setTime] = useState('19:00'), [busy, setBusy] = useState(false);
  const next = () => { unlock(); setStep(step + 1); scrollTo(0, 0); };
  const end = () => setProg(() => ({ onboarded: true, started: Date.now(), letters: abc === 'yes' ? [1, 2, 3, 4, 5, 6] : [] }));
  const last = canPush() ? 3 : 2;
  const dots = step >= 0 && <div class="dots" aria-hidden="true">{Array.from({ length: last + 1 }, (_, i) => i).map((i) => <i key={i} class={i <= step ? 'on' : ''} />)}</div>;
  if (step === -1) return (
    <div class="page onb"><div class="scroll"><Yi mood="joy" s={120} /><h1>Tedd ki a kezdőképernyőre</h1><p class="lead">Onnan nyitva működik internet nélkül is, és csak így tud emlékeztetni.</p>
      <ol class="steps"><li><Icon n="share" /><span>Koppints a <b>Megosztás</b> gombra a Safari alján.</span></li><li><Icon n="plus" /><span>Válaszd: <b>Főképernyőhöz adás</b>.</span></li><li><Icon n="check" /><span>Nyisd meg a <b>Hukr</b> ikont.</span></li></ol></div>
      <div class="foot"><Btn kind="quiet" onClick={() => setStep(0)}>Folytatom itt, a böngészőben</Btn></div></div>
  );
  return (
    <div class="page onb"><div class="scroll">{dots}
      {step === 0 && <><Yi mood="joy" s={120} /><Uk as="h1" t="Приві́т!" /><p class="lead">Ї vagyok, az ukrán ábécé legukránabb betűje. Fél évig együtt tanulunk, hogy beszélni tudj a barátnőd családjával.</p><p>Naponta mennyi időd van rá? Őszintén írom, mi várható.</p>
        <Seg label="Napi idő" v={goal} on={setGoal} opts={GOALS.map(([g]) => [g, `${g} p`] as [typeof g, string])} /><p class="note">{GOALS.find((g) => g[0] === goal)![1]}</p></>}
      {step === 1 && <><h1>Olvasod már a cirill betűket?</h1><p class="lead">Ez például a <Uk t="борщ" />.</p><div class="opts"><button type="button" class={'opt' + (abc === 'no' ? ' sel' : '')} onClick={() => setAbc('no')}>Nem, vagy csak párat<small>Hat rövid leckében megtanítom, közben magyar betűkkel is kiírom a kiejtést.</small></button><button type="button" class={'opt' + (abc === 'yes' ? ' sel' : '')} onClick={() => setAbc('yes')}>Igen, olvasom<small>Rögtön a mondatokkal kezdünk.</small></button></div></>}
      {step === 2 && <><h1>Próbáljuk ki a mikrofont</h1><p class="lead">Koppints, és mondd: <Uk t="До́брий день!" as="b" /> (dobrij deny)</p>
        <div class="speak"><button type="button" class={'mic ' + micState.value} aria-label="Mikrofonpróba" onClick={async () => { if (micState.value !== 'idle') return; const r = await listen(); setMic(r.ok ? (compareSpeech(r.alts, ['До́брий день!']).result === 'none' ? 'part' : 'ok') : 'fail'); }}><i /><i /><Icon n="mic" s={38} /></button></div>
        {mic && <p class="note">{mic === 'ok' ? 'Értettem. Így fogsz válaszolni a leckékben.' : mic === 'part' ? 'Hallak, csak mást értettem. Ez rendben van, a leckékben gyakoroljuk.' : canRecognise.value ? 'Nem hallottam. Engedélyezd a mikrofont, és próbáld újra.' : 'Ezen az eszközön nem megy a felismerés. Felvételt készítesz majd, és te hasonlítod a mintához.'}</p>}
        <p class="hint">Ha épp nem tudsz beszélni, bármelyik feladatnál átválthatsz írásra.</p></>}
      {step === 3 && <><h1>Mikor szóljak?</h1><p class="lead">Naponta egyszer küldök emlékeztetőt, egy ukrán mondattal. Ha aznap már tanultál, nem szólok.</p><label class="time"><span>Időpont</span><input type="time" value={time} onInput={(e) => setTime(e.currentTarget.value)} /></label></>}
    </div><div class="foot">
      {step < 3 ? <Btn key={step} disabled={busy} onClick={() => { if (step === 0) setSettings({ goal }); if (step === last) end(); else next(); }}>{step === last ? 'Kezdjük' : step === 2 && !mic ? 'Kihagyom' : 'Tovább'}</Btn>
        : <><Btn icon="bell" disabled={busy} onClick={() => { setSettings({ reminders: [time] }); setBusy(true); void enablePush().then((r) => { if (r === 'ok') toast('Bekapcsoltam'); else toast(r === 'denied' ? 'Nem kaptam engedélyt. Később az Én lapon bekapcsolhatod.' : 'Most nem sikerült. Az Én lapon újra próbálhatod.'); end(); }); }}>Kérek emlékeztetőt</Btn><Btn kind="quiet" onClick={end}>Nem kérek</Btn></>}
      {step === 0 && <button type="button" class="link lone" disabled={busy} onClick={() => { const c = prompt('Másold be a régi telefonod átviteli kódját:'); if (!c) return; setBusy(true); fetchBackup(c).then((b) => importAll(b.text)).then(() => toast('Visszaállítottam')).catch((e) => toast(String(e.message ?? e))).finally(() => setBusy(false)); }}>Van már mentésem</button>}
    </div></div>
  );
}
void settings;
