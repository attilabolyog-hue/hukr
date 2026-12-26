import { useState } from 'preact/hooks';
import { cardsRev, courseDay, exportAll, importAll, prog, setSettings, settings, streakNow } from '../data/state.ts';
import { course } from '../data/content.ts';
import { addDays, dayKey } from '../engine/day.ts';
import { learnedCount, sayableCount, unitDone } from '../engine/plan.ts';
import { initSrs } from '../engine/srs.ts';
import { backup, canPush, enablePush, fetchBackup, isStandalone, restoreCode, sync, testPush } from '../net/api.ts';
import { canRecognise, retryRecognition } from '../audio/mic.ts';
import { loadPack } from '../audio/player.ts';
import { push, sheet, toast } from '../ui/nav.ts';
import { Bar, Btn, Icon, Row, Seg, Switch, Yi, nf } from '../ui/base.tsx';
import { GOALS } from './onboard.tsx';

const LV = { easy: 'Könnyű', normal: 'Rendes', hard: 'Nehéz' } as const;
export function Me() {
  cardsRev.value;
  const st = streakNow(), k = dayKey(), days = Array.from({ length: 28 }, (_, i) => addDays(k, i - 27)), max = Math.max(settings.value.goal * 60, ...days.map((d) => prog.value.days[d]?.sec ?? 0));
  const tot = Object.values(prog.value.days).reduce((s, d) => s + d.sec, 0), said = Object.values(prog.value.days).reduce((s, d) => s + d.say, 0), done = course.units.filter(unitDone).length, w = Math.min(26, Math.floor(courseDay() / 7) + 1);
  return (
    <div class="screen"><header class="hello"><div><h1>Ennyit tudsz</h1><p>{w}. hét a 26-ból.</p></div><Yi mood="joy" s={76} /></header>
      <dl class="facts"><div><dt>Szó és mondat, amit kimondasz</dt><dd>{nf(sayableCount())}</dd></div><div><dt>Ebből biztosan tudod</dt><dd>{nf(learnedCount())}</dd></div><div><dt>Kész egység</dt><dd>{done} / {course.units.length}</dd></div><div><dt>Hangosan kimondott válasz</dt><dd>{nf(said)}</dd></div><div><dt>Összes tanulás</dt><dd>{tot < 5400 ? `${Math.round(tot / 60)} perc` : `${nf(Math.round(tot / 360) / 10)} óra`}</dd></div><div><dt>Napok egymás után</dt><dd>{st.n}</dd></div></dl>
      <section class="card"><h2>Az utolsó négy hét</h2><div class="bars" role="img" aria-label="Napi tanulási idő az utolsó 28 napban">{days.map((d) => { const s = prog.value.days[d]?.sec ?? 0; return <i key={d} class={s >= settings.value.goal * 60 ? 'full' : s ? 'some' : ''} style={{ height: `${Math.max(3, (s / max) * 100)}%` }} />; })}</div><p class="hint">Sárga: megvolt a napi {settings.value.goal} perc.</p></section>
      <section class="list"><h2>Beállítás</h2>
        <Row icon="bolt" title="Nehézség és napi idő" sub={`${LV[settings.value.level]}, napi ${settings.value.goal} perc`} onClick={() => push({ p: 'settings' })} />
        <Row icon="bell" title="Emlékeztetők" sub={settings.value.push ? settings.value.reminders.join(', ') || 'Nincs időpont' : 'Kikapcsolva'} onClick={() => push({ p: 'reminders' })} />
        <Row icon="cloud" title="Mentés és új telefon" sub={prog.value.backup ? `Utolsó mentés: ${new Date(prog.value.backup).toLocaleDateString('hu-HU', { month: 'long', day: 'numeric' })}` : 'Az első lecke után magától ment'} onClick={() => push({ p: 'backup' })} />
        <Row icon="bulb" title="Hogyan tanulj vele" sub="Két perc olvasás, sokat számít" onClick={() => push({ p: 'method' })} />
        <Row icon="flag" title="Jelzett hibák" sub={prog.value.flags.length ? `${prog.value.flags.length} feljegyzés` : 'Ha valami rosszul hangzik, jelöld meg'} onClick={() => push({ p: 'flags' })} /></section>
    </div>
  );
}
export function SettingsPage() {
  const s = settings.value;
  return (
    <div class="page"><Bar title="Nehézség és napi idő" /><div class="scroll set">
      <section><h2>Nehézség</h2><Seg label="Nehézség" v={s.level} on={(level) => setSettings({ level, adviceAt: Date.now() })} opts={[['easy', 'Könnyű'], ['normal', 'Rendes'], ['hard', 'Nehéz']]} /><p class="hint">{s.level === 'easy' ? 'Több választós feladat, több idő, gyakori segítség.' : s.level === 'normal' ? 'Főleg felidézés és beszéd, segítséget te kérsz.' : 'Kevés idő, diktálás, több csali, ritka segítség.'}</p></section>
      <section><h2>Napi idő</h2><Seg label="Napi idő" v={s.goal} on={(goal) => setSettings({ goal })} opts={GOALS.map(([g]) => [g, `${g} p`] as [typeof g, string])} /><p class="hint">{GOALS.find((g) => g[0] === s.goal)![1]}</p>
        <Switch label="Most kevés időm van: ritkább ismétlés" on={s.retention < 0.9} set={(v) => { const retention = v ? 0.85 : 0.9; setSettings({ retention }); void initSrs(retention); }} /></section>
      <section><h2>Hang</h2><Seg label="Hang" v={s.voice} on={(voice) => setSettings({ voice })} opts={[['mix', 'Vegyes'], ['f', 'Női'], ['m', 'Férfi']]} /><Seg label="Tempó" v={s.rate} on={(rate) => setSettings({ rate })} opts={[[0.85, 'Lassabb'], [1, 'Rendes'], [1.15, 'Gyorsabb']]} />
        <Switch label="Jelzőhangok" on={s.sounds} set={(sounds) => setSettings({ sounds })} /><Btn kind="soft" onClick={async () => { const l = [...course.units.map((u) => u.id), 'letters', 'phr', 'gram', 'story', 'num']; let n = 0; for (const id of l) { if (await loadPack(id)) n++; toast(`Letöltve: ${n} / ${l.length}`); } }}>Minden hang letöltése a telefonra</Btn><p class="hint">Utána repülőn is megy minden, a beszédfelismerést kivéve. Wifin érdemes.</p></section>
      <section><h2>Megjelenés</h2><Seg label="Téma" v={s.theme} on={(theme) => setSettings({ theme })} opts={[['auto', 'Mint a telefon'], ['light', 'Világos'], ['dark', 'Sötét']]} /><Switch label="Hangsúlyjelek a szavakon" on={s.stress} set={(stress) => setSettings({ stress })} /><Switch label="Kiejtés magyar betűkkel, amíg tanulod a betűket" on={s.translit} set={(translit) => setSettings({ translit })} /></section>
      <section><h2>Beszéd</h2><Switch label="Beszédfeladatok" on={s.speak} set={(speak) => setSettings({ speak })} /><p class="hint">Kikapcsolva írással válaszolsz. Csak ideiglenesen érdemes.</p>{!canRecognise.value && <Btn kind="soft" onClick={() => { retryRecognition(); toast('Újra megpróbálom'); }}>Beszédfelismerés újrapróbálása</Btn>}</section>
    </div></div>
  );
}
export function RemindersPage() {
  const s = settings.value, [busy, setBusy] = useState(false), set = (r: string[]) => { setSettings({ reminders: [...new Set(r)].sort() }); void sync(); };
  return (
    <div class="page"><Bar title="Emlékeztetők" /><div class="scroll set"><section>
      {!canPush() || !isStandalone() ? <p class="note">Emlékeztetőt csak a kezdőképernyőre kitett app tud küldeni. Safariban: Megosztás, majd Főképernyőhöz adás.</p> : <Switch label="Emlékeztetők" on={s.push} set={(v) => { if (!v) { setSettings({ push: false }); void sync(); return; } setBusy(true); void enablePush().then((r) => { setBusy(false); toast(r === 'ok' ? 'Bekapcsoltam' : r === 'denied' ? 'A telefon beállításaiban le van tiltva: Beállítások › Értesítések › Hukr' : 'Most nem sikerült, próbáld később'); }); }} />}
      <h2>Időpontok</h2>{s.reminders.map((t, i) => <div key={i} class="time"><input type="time" aria-label="Időpont" value={t} onChange={(e) => { if (e.currentTarget.value) set(s.reminders.map((x, j) => (j === i ? e.currentTarget.value : x))); }} /><button type="button" class="ibtn" aria-label="Törlés" onClick={() => set(s.reminders.filter((_, j) => j !== i))}><Icon n="trash" /></button></div>)}
      {s.reminders.length < 4 && <Btn kind="soft" icon="plus" onClick={() => set([...s.reminders, s.reminders.includes('07:30') ? '12:30' : '07:30'])}>Új időpont</Btn>}
      <p class="hint">A legjobb páros: reggel az ismétlés, este az új lecke. Ha aznap már tanultál, nem szólok.</p>
      {s.push && <Btn kind="quiet" disabled={busy} onClick={() => { setBusy(true); void testPush().then((ok) => { setBusy(false); toast(ok ? 'Elküldtem, pár másodperc' : 'Nem ment el, nézd meg az internetet'); }); }}>Küldj egy próbát</Btn>}</section></div></div>
  );
}
export function BackupPage() {
  const [busy, setBusy] = useState(false), run = (f: () => Promise<unknown>, ok: string) => { setBusy(true); f().then(() => toast(ok)).catch((e) => toast(e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'Nincs internet' : String(e.message ?? e))).finally(() => setBusy(false)); };
  const load = (text: string) => { sheet.value = () => <div class="col"><h2>Lecseréljem a haladásodat?</h2><p>A telefonon lévő haladás helyére a mentett kerül.</p><Btn onClick={() => { sheet.value = null; run(() => importAll(text), 'Visszaállítottam'); }}>Igen, lecserélem</Btn><Btn kind="quiet" onClick={() => (sheet.value = null)}>Mégse</Btn></div>; };
  return (
    <div class="page"><Bar title="Mentés és új telefon" /><div class="scroll set"><section><p>Naponta egyszer magától elmenti a haladásodat. {prog.value.backup ? `Utoljára: ${new Date(prog.value.backup).toLocaleString('hu-HU', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.` : ''}</p>
      <Btn disabled={busy} onClick={() => run(backup, 'Elmentettem')}>Mentés most</Btn><Btn kind="soft" disabled={busy} onClick={() => run(async () => load((await fetchBackup()).text), 'Megvan a mentés')}>Visszaállítás a mentésből</Btn></section>
      <section><h2>Új telefonra</h2><p>Ezzel a kóddal az új telefonon ugyanitt folytatod. Jelszó helyett van, ne add ki másnak.</p><Btn kind="soft" icon="copy" onClick={() => void navigator.clipboard.writeText(restoreCode()).then(() => toast('Kimásoltam'))}>Átviteli kód másolása</Btn><Btn kind="quiet" onClick={() => { const c = prompt('Másold be a kódot:'); if (c) run(async () => load((await fetchBackup(c)).text), 'Megvan a mentés'); }}>Van egy kódom</Btn></section>
      <section><h2>Fájlba</h2><Btn kind="soft" onClick={async () => { const f = new File([exportAll()], `hukr-${dayKey()}.json`, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch(() => {}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); } }}>Mentés fájlba</Btn>
        <label class="btn quiet wide"><input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void f.text().then(load); }} /><span>Betöltés fájlból</span></label></section></div></div>
  );
}
export const MethodPage = () => (
  <div class="page"><Bar title="Hogyan tanulj vele" /><div class="scroll gnote pad">
    <p class="lead">Az app a memóriát, a füledet és a szádat edzi. Beszélgetni emberekkel tanulsz meg, erre készít fel.</p>
    <h2>Napi két rövid kör</h2><p>Este az új lecke, reggel az ismétlés. Kétszer húsz perc többet ér, mint egyszer negyven, mert alvás közben ülepszik le.</p>
    <h2>Mindent hangosan</h2><p>Minden új mondatot mondj ki, akkor is, ha a feladat csak hallgatást kér. Előbb válaszolj, csak utána nézd meg a megoldást.</p>
    <h2>Hibázni kell</h2><p>Ha tízből nyolc-kilenc válaszod jó, jól van beállítva. Ha minden sikerül, vedd nehezebbre.</p>
    <h2>Mondatokat, ne szavakat</h2><p>Kész mondatokat tanulsz, amelyekben egy darab cserélhető. Így a végződések a helyükön maradnak, és nem kell fejben ragoznod.</p>
    <h2>A család a legjobb tanár</h2><p>A hatodik héttől hetente kétszer beszélgess tíz percet ukránul valakivel, egyetlen témáról. Kérd meg, hogy lassan beszéljen, és csak azt javítsa, amit nem értett.</p>
    <h2>Mit várj fél év után</h2>{GOALS.map(([g, t]) => <p key={g}><b>Napi {g} perc.</b> {t}</p>)}
    <p class="note"><Icon n="bulb" s={20} />A számok közelítések, magyar anyanyelvűekről nincs külön mérés. A hangokat gép mondja két ukrán beszélő hangján, a hangsúlyt szótárral ellenőriztem.</p></div></div>
);
