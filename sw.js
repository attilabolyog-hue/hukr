// Próba service worker: csak értesítést kezel. A kész app ugyanerre a címre kerül.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let n = {};
  try { n = e.data.json().notification || {}; } catch { n = { title: 'Hukr', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(n.title || 'Hukr', {
    body: n.body || '', tag: n.tag || 'hukr', lang: 'hu', icon: 'icons/icon-192.png', data: { url: n.navigate || '/hukr/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || '/hukr/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((c) => (c[0] ? c[0].focus() : self.clients.openWindow(url))));
});
