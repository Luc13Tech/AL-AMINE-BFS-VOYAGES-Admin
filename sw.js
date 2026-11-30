/* Service worker de l'espace de gestion : fichiers de l'application en cache, données toujours en direct. */
const CACHE = 'abv-admin-v1';
const SHELL = ['/', '/index.html', '/css/admin.css', '/js/app.js', '/js/api.js', '/js/ui.js', '/js/forms.js', '/js/media.js', '/img/logo.jpg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('abv-admin-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Seuls les fichiers de l'application sont concernés : l'API et Cloudinary passent toujours par le réseau.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Réseau d'abord (toujours la dernière version), cache en secours hors connexion.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('/index.html')))
  );
});
