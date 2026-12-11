/* Dreamstragm offline cache.
   Network first, always: an online visit gets the newest files, so a new release never hides behind an old copy.
   Each file that arrives is kept, and offline the kept copy is used instead. Dreams live in IndexedDB, not here.
   Never cached: the AI endpoints (/api/), anything but GET, other sites, and the classic version (/classic/). */
const CACHE = 'dreamstragm-shell-v1';

const cacheable = url => url.origin === self.location.origin && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/classic/');

/* Pages are kept without their query (/?lang=zh-CN and / are the same page), so offline any of them opens. */
const keyOf = url => /\/$|\.html$/.test(url.pathname) ? new Request(url.origin + url.pathname) : new Request(url.href);

/* Keep one copy per file: a new ?v= release replaces the old one instead of piling up. */
async function keep(request, response) {
  request = keyOf(new URL(request.url));
  const url = new URL(request.url), cache = await caches.open(CACHE);
  for (const old of await cache.keys()) {
    const o = new URL(old.url);
    if (o.pathname === url.pathname && o.search !== url.search) await cache.delete(old);
  }
  await cache.put(request, response);
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

/* The page sends the files it loaded before this worker took over, so the very first visit also works offline. */
self.addEventListener('message', event => {
  const urls = Array.isArray(event.data?.keep) ? event.data.keep : [];
  event.waitUntil(Promise.all(urls.map(async u => {
    try {
      const url = new URL(u, self.location.origin); if (!cacheable(url)) return;
      const response = await fetch(url, { cache: 'no-store' });
      if (response.ok) await keep(new Request(url), response);
    } catch { /* offline or gone: nothing to keep */ }
  })));
});

self.addEventListener('fetch', event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || !cacheable(url)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(keep(request, response.clone()));
      return response;
    } catch (error) {
      const kept = await caches.match(keyOf(url)) || (request.mode === 'navigate' ? await caches.match('/') : null);
      if (kept) return kept;
      throw error;
    }
  })());
});
