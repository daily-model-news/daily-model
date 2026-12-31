/*
 * Keeps copies of the app and its editions, so both open without a connection.
 *
 * collector/site.py fills in the version and file list when it builds the site.
 * A new version gets a new cache, and the old app files are then removed.
 */

const version = '__VERSION__';
const appFiles = ['__APP_FILES__'];

// Other sites at this address share the same storage, so these names must be our own.
const appCachePrefix = 'daily-model-app-';
const appCacheName = `${appCachePrefix}${version}`;
const newsCacheName = 'daily-model-news';

// A past day that isn't opened for this long loses its copy. Opening it again downloads it.
// Stories the reader saved are kept elsewhere, in saved-stories.js.
const keepUnopenedFor = 14 * 24 * 60 * 60 * 1000; // milliseconds
const openedHeader = 'x-last-opened';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(appCacheName)
      // "reload" skips the browser's own copies, which may belong to the last version.
      .then((cache) => cache.addAll(appFiles.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(appCachePrefix) && name !== appCacheName)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (!url.pathname.includes('/data/')) return event.respondWith(appFile(event.request));
  const answer = newestNews(event.request);
  event.respondWith(answer);
  // The app asks for this list whenever it opens, so it is a good moment to tidy up.
  if (url.pathname.endsWith('/archive.locked')) {
    event.waitUntil(answer.then(removeUnopened).catch(() => {}));
  }
});

/** News comes from the network when possible, otherwise from the last copy. */
async function newestNews(request) {
  const cache = await caches.open(newsCacheName);
  try {
    const response = await fetch(request);
    if (!response.ok) return (await cache.match(request)) ?? response;
    await keepCopy(cache, request, response.clone());
    return response;
  } catch (problem) {
    const copy = await cache.match(request);
    if (!copy) throw problem;
    await keepCopy(cache, request, copy.clone()).catch(() => {}); // Reading offline counts too.
    return copy;
  }
}

/** Stores a copy with the time it was opened, which the phone doesn't remember by itself. */
async function keepCopy(cache, request, response) {
  const headers = new Headers(response.headers);
  headers.set(openedHeader, String(Date.now()));
  await cache.put(request, new Response(await response.blob(), { headers }));
}

async function removeUnopened() {
  const cache = await caches.open(newsCacheName);
  for (const request of await cache.keys()) {
    if (!request.url.includes('/data/editions/')) continue;
    const copy = await cache.match(request);
    const opened = Number(copy?.headers.get(openedHeader));
    // Copies from before this rule have no time, so theirs starts now.
    if (copy && !opened) await keepCopy(cache, request, copy);
    else if (Date.now() - opened > keepUnopenedFor) await cache.delete(request);
  }
}

/** App files come from the copy, since each version has its own. */
async function appFile(request) {
  const cache = await caches.open(appCacheName);
  return (await cache.match(request, { ignoreSearch: true })) ?? fetch(request);
}
