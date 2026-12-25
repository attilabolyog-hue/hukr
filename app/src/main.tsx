import { render } from 'preact';
import './styles.css';
import { App, updateReady } from './app.tsx';
import { flush, importAll, loadState, settings } from './data/state.ts';
import { course, loadContent, units } from './data/content.ts';
import { initSrs } from './engine/srs.ts';
import { initNav, push } from './ui/nav.ts';
import { openNode } from './screens/today.tsx';
import { nodesOf } from './engine/plan.ts';
import { askPersist, sync } from './net/api.ts';
import { tidyPacks } from './audio/player.ts';
import { effect } from '@preact/signals';

const root = document.getElementById('app')!;
async function boot() {
  await Promise.all([loadState().catch((e) => console.warn('állapot', e)), loadContent()]);
  await initSrs(settings.value.retention);
  effect(() => { const t = settings.value.theme; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; });
  initNav();
  // A tesztrobot ezen keresztül nyit meg lapokat.
  (globalThis as any).hukr = { push, importAll, course, open: (u: string, k: number) => { const x = units.get(u)!; openNode(x, nodesOf(x)[k]!); } };
  root.textContent = '';
  render(<App />, root);
  setTimeout(() => { void askPersist(); void sync(); void tidyPacks().catch(() => {}); (navigator as any).clearAppBadge?.().catch?.(() => {}); }, 1500);
}
boot().catch((e) => { root.innerHTML = '<div class="crash"><h1>Nem indult el</h1><p>Első indításhoz internet kell. Ellenőrizd a kapcsolatot, aztán nyisd meg újra.</p><button onclick="location.reload()">Újra</button></div>'; console.error(e); });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) updateReady.value = true; });
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then((r) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void r.update().catch(() => {}); });
  }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { void flush(); void sync(); } });
