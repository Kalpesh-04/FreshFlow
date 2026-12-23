/**
 * FreshFlow Service Worker — Web Push Alerts
 * Receives background push alerts for temperature breaches, expiry warnings,
 * high-risk batches, delivery delays, and NGO donation updates.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'FreshFlow Cold-Chain Alert',
    body: 'New cold-chain alert received.',
    url: '/notifications',
    tag: 'freshflow-alert',
    severity: 'info',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: '/images/smart-produce.jpg',
    badge: '/images/smart-produce.jpg',
    tag: payload.tag || 'freshflow-alert',
    renotify: true,
    vibrate: payload.severity === 'danger' ? [200, 100, 200, 100, 200] : [120, 60, 120],
    requireInteraction: payload.severity === 'danger',
    data: {
      url: payload.url || '/notifications',
      type: payload.type || 'system',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
