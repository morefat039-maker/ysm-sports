self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (x) { d = { title: 'YSM Sports', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || 'YSM Sports', {
      body: d.body || '',
      icon: '/icon.png',
      badge: '/icon.png',
      tag: d.tag || 'ysm',
      renotify: true,
      dir: 'rtl',
      lang: 'ar',
      data: { url: d.url || '/' },
    });
    const cls = await clients.matchAll({ type: 'window' });
    cls.forEach(c => c.postMessage({ type: 'ysm-push', payload: d }));
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cls => {
    for (const c of cls) { if (c.url.indexOf(self.location.host) >= 0) return c.focus(); }
    return clients.openWindow(self.location.origin + url);
  }));
});
