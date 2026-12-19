/* Lightweight notification-only service worker for NOOR SIMU (Web / Mobile browsers).
 * Intentionally does NOT hijack fetch caching so live updates and Capacitor OTA remain reliable.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'تحديث جديد في محطة النور',
      body: event.data ? event.data.text() : 'افتح التطبيق للاطلاع على تفاصيل التحديث الجديد.',
    };
  }

  const title = typeof payload.title === 'string' && payload.title.trim()
    ? payload.title.trim()
    : 'تحديث جديد في محطة النور';
  const body = typeof payload.body === 'string' && payload.body.trim()
    ? payload.body.trim()
    : 'افتح التطبيق للاطلاع على تفاصيل التحديث الجديد.';
  const version = typeof payload.version === 'string' ? payload.version : 'latest';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
      tag: `noor-simu-update-${version}`,
      renotify: true,
      icon: './assets/aistudio/icon_05b049dc.jpg',
      badge: './assets/aistudio/icon_05b049dc.jpg',
      data: {
        type: 'OPEN_UPDATES_DIALOG',
        version,
        url: './?showUpdates=1',
      },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = typeof data.url === 'string' ? data.url : './?showUpdates=1';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.postMessage({
            type: 'OPEN_UPDATES_DIALOG',
            version: data.version || null,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
