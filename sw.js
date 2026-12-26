// Hukr service worker: offline működés és értesítések. A listát a build tölti ki.
const VERSION = 'f96ec8a521';
const FILES = ["assets/fsrs-3-Cr47oAbv.js","assets/fsrs-4-CaHUntNR.js","assets/fsrs-4dot5-BDmKPZij.js","assets/fsrs-5-aFmebql0.js","assets/fsrs-6-C9U154fu.js","assets/fsrs-7-BTqN4yE0.js","assets/index-BYbBVvTR.js","assets/index-D9Ycq5aY.css","data/course.json","data/dict.json","data/extras.json","data/glosses.json","fonts/hukr-500.woff2","fonts/hukr-700.woff2","fonts/hukr-850.woff2","icons/favicon-48.png","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest"];
const SHELL = 'hukr-' + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const list = Array.isArray(FILES) ? FILES : [];
    const c = await caches.open(SHELL);
    // Ami változatlan, azt a régi tárból másoljuk át, hogy frissítéskor ne töltsön le mindent újra.
    await Promise.all(list.map(async (f) => {
      const url = new URL(f, self.registration.scope).href;
      const hashed = /-[\w-]{8}\.\w+$/.test(f);
      const old = hashed ? await caches.match(url) : null;
      const res = old || await fetch(url, { cache: 'reload' });
      if (!res.ok) throw new Error(f + ' ' + res.status);
      await c.put(url, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('hukr-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.includes('/audio/')) return; // a hangcsomagokat az app maga tárolja
  const nav = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const key = nav ? new URL('index.html', self.registration.scope).href : url.origin + url.pathname;
    const c = await caches.open(SHELL);
    const hit = await c.match(key);
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) {
      const any = await caches.match(key);
      if (any) return any;
      throw err;
    }
  })());
});

self.addEventListener('push', (e) => {
  let n = {};
  try { n = e.data.json().notification || {}; } catch { n = { title: 'Hukr', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(n.title || 'Hukr', {
    body: n.body || '', lang: 'hu', icon: 'icons/icon-192.png', data: { url: n.navigate || self.registration.scope },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((c) => (c[0] ? c[0].focus() : self.clients.openWindow(url))));
});
