// Keeps a copy of the app on the phone so it opens without internet.
// Change the number whenever you change any file in this folder.
const CACHE = 'card-pocket-4';
const FILES = ['./', 'index.html', 'app.js', 'codes.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'vendor/bwip-js.js', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', 'vendor/gabarito.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('card-pocket-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
