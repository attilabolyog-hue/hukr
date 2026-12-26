import { useEffect } from 'preact/hooks';
import { signal } from '@preact/signals';
import { prog } from './data/state.ts';
import { loadDict, loadGloss, lookup } from './data/content.ts';
import { sheet, stack, tab, toast, type Page, type Tab } from './ui/nav.ts';
import { Btn, Hear, Icon, SheetHost, Toast, Uk, tapped } from './ui/base.tsx';
import { Lesson } from './ex/lesson.tsx';
import { DialogPage, StoryPage, keep } from './ex/scenes.tsx';
import { Today } from './screens/today.tsx';
import { Path, UnitPage } from './screens/path.tsx';
import { Onboard } from './screens/onboard.tsx';
import { Practice, SoundsPage, StressPage, AlphabetPage, LettersPage, PartnerPage, AiPage, MyStoryPage } from './screens/practice.tsx';
import { Dict, GrammarPages, PhrasePages, WordsPage, ZakPage } from './screens/dict.tsx';
import { BackupPage, Me, MethodPage, RemindersPage, SettingsPage } from './screens/me.tsx';
import { Bingo, Cross, Rush, Search } from './games/games.tsx';
import { FlagsPage, openFlag } from './ui/flag.tsx';
import { fx, unlock } from './audio/player.ts';

export const updateReady = signal(false);
const TABS: [Tab, string, string][] = [['ma', 'Ma', 'ma'], ['ut', 'Út', 'ut'], ['gyak', 'Gyakorlás', 'gyak'], ['szotar', 'Szótár', 'szotar'], ['en', 'Én', 'en']];

function View({ p }: { p: Page }) {
  switch (p.p) {
    case 'unit': return <UnitPage id={p.id} />;
    case 'lesson': return <Lesson spec={p.spec} />;
    case 'dialog': return <DialogPage id={p.id} pass={p.pass} />;
    case 'story': return <StoryPage id={p.id} />;
    case 'alphabet': return <AlphabetPage />;
    case 'letters': return <LettersPage n={p.n} />;
    case 'sounds': return <SoundsPage />;
    case 'stress': return <StressPage />;
    case 'grammar': return <GrammarPages id={p.id} />;
    case 'phrases': return <PhrasePages id={p.id} />;
    case 'zak': return <ZakPage />;
    case 'mystory': return <MyStoryPage id={p.id} />;
    case 'bingo': return <Bingo />;
    case 'cross': return <Cross />;
    case 'search': return <Search />;
    case 'rush': return <Rush />;
    case 'settings': return <SettingsPage />;
    case 'reminders': return <RemindersPage />;
    case 'backup': return <BackupPage />;
    case 'partner': return <PartnerPage />;
    case 'aiprompt': return <AiPage />;
    case 'method': return <MethodPage />;
    case 'words': return <WordsPage />;
    case 'flags': return <FlagsPage />;
    default: return null;
  }
}
/** Koppintott szó: jelentés, hang, és egy gomb, amivel bekerül az ismétlésbe. */
function WordCard({ w, pack }: { w: string; pack: string }) {
  const r = lookup(w), uk = r?.uk ?? w, mine = r && (r.item || prog.value.custom.some((c) => c.uk === r.uk));
  return (
    <div class="col word"><div class="wh"><Uk as="h2" t={uk} /><Hear t={r?.item ? r.item.uk : uk} pack={r?.item?.unit ?? pack} auto /></div>
      {r?.info && <p class="inf"><Uk t={w} as="b" />: {r.info}</p>}
      {r ? <p class="hu">{r.hu}</p> : <p>Ehhez a szóhoz még nincs fordításom. A mondat jelentése segít.</p>}
      {r?.item?.forms && <p class="forms uk" lang="uk">{r.item.forms}</p>}
      {r && !mine && <Btn kind="soft" icon="plus" onClick={() => { keep([[r.uk, r.hu]], pack); toast('Holnap jön az ismétlésben'); sheet.value = null; }}>Meg akarom tanulni</Btn>}
      <Btn kind="quiet" icon="flag" onClick={() => openFlag(uk, r?.hu ?? '')}>Hibát találtam</Btn></div>
  );
}
export function App() {
  useEffect(() => { void loadGloss(); void loadDict(); const f = () => unlock(); addEventListener('pointerdown', f, { once: true }); return () => removeEventListener('pointerdown', f); }, []);
  useEffect(() => tapped.subscribe((t) => { if (t) { sheet.value = () => <WordCard w={t.w} pack={t.pack} />; tapped.value = null; } }), []);
  if (!prog.value.onboarded) return <><Onboard /><SheetHost /><Toast /></>;
  const s = stack.value, top = s.at(-1)!, t = tab.value;
  return (
    <>
      <main class="tabs" hidden={s.length > 1}>{t === 'ma' ? <Today /> : t === 'ut' ? <Path /> : t === 'gyak' ? <Practice /> : t === 'szotar' ? <Dict /> : <Me />}</main>
      <nav class="tabbar" hidden={s.length > 1}>{TABS.map(([k, l, ic]) => <button type="button" key={k} class={t === k ? 'on' : ''} aria-current={t === k ? 'page' : undefined} onClick={() => { fx('tap'); tab.value = k; }}><Icon n={ic} s={26} /><span>{l}</span></button>)}</nav>
      {s.length > 1 && <div class="over" key={top.k}><View p={top} /></div>}
      <SheetHost /><Toast />
      {updateReady.value && s.length === 1 && <button type="button" class="upd" onClick={() => location.reload()}>Új változat érkezett. Frissítem</button>}
    </>
  );
}
