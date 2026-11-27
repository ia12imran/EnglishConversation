/*
 * Cross-origin isolation shim for static hosts without custom headers
 * (GitHub Pages). Adds COOP/COEP to same-origin responses so
 * SharedArrayBuffer, and therefore expo-sqlite, works in the browser.
 *
 * Based on the coi-serviceworker approach by Guido Zuidhof (MIT).
 */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const request = event.request;

    // Let the browser handle cache-only requests it already owns.
    if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;

    event.respondWith(
      fetch(request)
        .then((response) => {
          // Opaque responses cannot be reconstructed with new headers.
          if (response.type === 'opaque' || response.status === 0) return response;

          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Resource-Policy', 'cross-origin');

          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch(() => fetch(request)),
    );
  });
} else {
  (() => {
    if (window.crossOriginIsolated || !('serviceWorker' in navigator)) return;

    const reloadKey = 'coi-serviceworker-reloaded';

    const reloadOnce = () => {
      if (sessionStorage.getItem(reloadKey)) return;
      sessionStorage.setItem(reloadKey, '1');
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', reloadOnce);

    navigator.serviceWorker
      .register('coi-serviceworker.js', { scope: './' })
      .then((registration) => {
        if (registration.active && navigator.serviceWorker.controller) reloadOnce();
      })
      .catch((error) => {
        console.warn('Cross-origin isolation service worker failed to register.', error);
      });
  })();
}
