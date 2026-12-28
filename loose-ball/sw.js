// Keeps the game on the player's device, so that coming back is instant and it works with no connection.
// Only used on a site that gives every version of a file its own ?v= address (see main.js), which makes this safe:
// an address never changes what it holds, so what is kept never goes out of date. The page itself always comes fresh.
//
// To switch it off for everyone, publish this file with one line: self.registration.unregister()
const NAME = 'loose-ball', lasting = (url) => url.origin === location.origin && url.pathname.startsWith(new URL(registration.scope).pathname) && url.searchParams.has('v');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([self.clients.claim(), registration.navigationPreload?.enable()]))); // the page is asked for at once, not after this script has woken up

// One copy of each file: the new version takes the place of the old one.
async function keep(request, response) {
  if (!response.ok || response.type !== 'basic') return; const store = await caches.open(NAME); await store.delete(request, { ignoreSearch: true, ignoreVary: true }); await store.put(request, response);
}
async function kept(e) {
  const store = await caches.open(NAME), have = await store.match(e.request, { ignoreVary: true }); if (have) return have;
  const got = await fetch(e.request); e.waitUntil(keep(e.request, got.clone()).catch(() => {})); return got; // a full disk is no reason to stop
}
async function page(e) {
  const store = await caches.open(NAME), home = registration.scope;
  try { const got = (await e.preloadResponse) || (await fetch(e.request)); if (got.ok && !got.redirected) e.waitUntil(store.put(home, got.clone()).catch(() => {})); return got; }
  catch (err) { const have = await store.match(home); if (have) return have; throw err; }
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  const url = new URL(e.request.url), at = url.href.split(/[?#]/)[0]; if (e.request.mode === 'navigate') { if (at === registration.scope || at === registration.scope + 'index.html') e.respondWith(page(e)); } else if (lasting(url)) e.respondWith(kept(e));
});
// The first visit loads everything before this script is running, so the page sends a list of what to keep.
self.addEventListener('message', (e) => e.waitUntil((async () => {
  const store = await caches.open(NAME); if (!(await store.match(registration.scope))) await store.add(registration.scope).catch(() => {});
  for (const href of e.data) if (lasting(new URL(href)) && !(await store.match(href, { ignoreVary: true }))) await fetch(href, { cache: 'force-cache' }).then((r) => keep(href, r)).catch(() => {});
})()));
