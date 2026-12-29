// Newest version first; the saved copy is only used when there is no connection.
const CACHE = 'last-nut';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './dale/', './dale/index.html', './dale/phys.js', './dale/gl.js', './dale/show.js', './dale/hero.jpg', './dale/icon-192.png', './doug/', './doug/index.html', './doug/phys.js', './doug/city.js', './doug/gl.js', './doug/hero.jpg', './doug/icon-192.png', './catapult/', './catapult/index.html', './catapult/phys.js', './catapult/levels.js', './catapult/gl.js', './catapult/hero.jpg', './catapult/icon-192.png', './jar/', './jar/index.html', './jar/sim.js', './jar/folk.js', './jar/hero.jpg', './jar/icon-192.png', './bail/', './bail/index.html', './bail/engine.js', './bail/hero.jpg', './bail/icon-192.png', './aisle13/', './aisle13/index.html', './aisle13/gl.js', './aisle13/story.js', './aisle13/hero.jpg', './aisle13/icon-192.png', './lodestar/', './lodestar/index.html', './lodestar/world.js', './lodestar/gl.js', './lodestar/hero.jpg', './lodestar/icon-192.png', './leapjack/', './leapjack/index.html', './leapjack/engine.js', './leapjack/hero.jpg', './leapjack/icon-192.png', './stompy/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(e.request.url, { cache: 'no-store' });
      if (r.ok) await c.put(e.request.url, r.clone());
      return r;
    } catch { return (await c.match(e.request.url, { ignoreSearch: true })) || (await c.match('./')) || Response.error(); }
  })());
});
