// Advaita VOICE Hub - Background Push & Notification Worker
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle incoming background push events
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : 'নতুন বিজ্ঞপ্তি' };
  }

  const title = data.title || 'Advaita VOICE Hub';
  const options = {
    body: data.body || 'নতুন আপডেট উপলব্ধ',
    icon: data.icon || '/logo.png',
    badge: '/logo.png',
    tag: data.tag || 'voice-push',
    renotify: true,
    vibrate: [180, 90, 180],
    data: {
      url: data.url || '/#/',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Handle notification tap / click and navigate to the exact route
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/#/';
  const targetPath = rawUrl.startsWith('/#')
    ? rawUrl
    : `/#${rawUrl.startsWith('/') ? rawUrl : '/' + rawUrl}`;
  const fullTargetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(fullTargetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(fullTargetUrl);
      }
    }),
  );
});
