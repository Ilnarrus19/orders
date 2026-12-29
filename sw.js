// Increase VERSION before every deployment.
const VERSION = 1;
const PREFIX = 'orders-shell-v';
const CACHE = PREFIX + VERSION;
const assets = ['index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png'];
const root = new URL(self.registration.scope);
const files = new Map(assets.map(name => [new URL(name, root).pathname, name]));
files.set(root.pathname, 'index.html');

async function prepare(checkOnly = false) {
  const cache = await caches.open(CACHE);
  const existing = checkOnly ? (await cache.keys()).map(req => req.url) : [];
  const missing = assets.map(name => new URL(name, root).href)
    .filter(url => !existing.includes(url));
  if (missing.length) {
    await cache.addAll(missing.map(url => new Request(url, {cache: 'reload'})));
  }
}

self.addEventListener('install', event => {
  event.waitUntil(prepare().then(() => self.skipWaiting()));
});

// Restore missing files if the browser evicted cached resources.
self.addEventListener('message', event => {
  if (event.data === 'check-offline') event.waitUntil(prepare(true));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE)
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  const name = files.get(url.pathname);
  if (request.method !== 'GET' || url.origin !== root.origin || !name) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(new URL(name, root))) || fetch(request);
  })());
});
