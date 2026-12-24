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
  event.respondWith(
    url.pathname.includes('/data/') ? newestNews(event.request) : appFile(event.request),
  );
});

/** News comes from the network when possible, otherwise from the last copy. */
async function newestNews(request) {
  const cache = await caches.open(newsCacheName);
  try {
    const response = await fetch(request);
    if (!response.ok) return (await cache.match(request)) ?? response;
    await cache.put(request, response.clone());
    return response;
  } catch (problem) {
    const copy = await cache.match(request);
    if (copy) return copy;
    throw problem;
  }
}

/** App files come from the copy, since each version has its own. */
async function appFile(request) {
  const cache = await caches.open(appCacheName);
  return (await cache.match(request, { ignoreSearch: true })) ?? fetch(request);
}
