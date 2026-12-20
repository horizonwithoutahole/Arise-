function sanitizeRelativeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '/';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed.slice(0, 120);
}

function arrayBufferToBase64Url(buffer) {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = sanitizeRelativeUrl(event.notification?.data?.url);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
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

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Arise System',
    body: 'Daily Quest reminder ready.',
    tag: 'arise-push-alert',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 100) : payload.title,
        body: typeof parsed.body === 'string' && parsed.body.trim() ? parsed.body.trim().slice(0, 240) : payload.body,
        tag: typeof parsed.tag === 'string' && parsed.tag.trim() ? parsed.tag.trim().slice(0, 64) : payload.tag,
        url: sanitizeRelativeUrl(parsed.url),
      };
    } catch {
      const text = event.data.text();
      if (text && text.trim()) {
        payload.body = text.trim().slice(0, 240);
      }
    }
  }

  // Always call showNotification on push so iOS Safari preserves push permission
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag,
      silent: false,
      data: {
        url: payload.url,
      },
    })
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const oldSub = event.oldSubscription;
        let appServerKey = oldSub?.options?.applicationServerKey || null;
        if (!appServerKey) {
          const keyRes = await fetch('/api/push/vapid-public-key');
          if (!keyRes.ok) return;
          const { publicKey } = await keyRes.json();
          if (!publicKey) return;
          appServerKey = urlBase64ToUint8Array(publicKey);
        }

        const newSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });

        if (oldSub && oldSub.endpoint && typeof oldSub.getKey === 'function') {
          const oldAuthKey = arrayBufferToBase64Url(oldSub.getKey('auth'));
          if (oldAuthKey) {
            await fetch('/api/push/resubscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                oldEndpoint: oldSub.endpoint,
                oldAuthKey,
                newSubscription: newSub.toJSON(),
              }),
            });
          }
        }
      } catch {
        // Ignore silent rotation failure; next app open will re-sync
      }
    })()
  );
});
