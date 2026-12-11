/* Gym Companion service worker: app shell + pages offline. Videos live in IndexedDB. */
const SHELL_CACHE = "gc-shell-v2";
const STATIC_CACHE = "gc-static-v2";
const SHELL = [
  "/",
  "/workout",
  "/library",
  "/progress",
  "/learn",
  "/manifest.webmanifest",
  "/workout/1?mode=gym",
  "/workout/2?mode=gym",
  "/workout/3?mode=gym",
  "/workout/1?mode=home",
  "/workout/2?mode=home",
  "/workout/3?mode=home",
];

// Cache every page and the JS/CSS files it needs, so the first install is enough.
async function precache() {
  const shell = await caches.open(SHELL_CACHE);
  const assets = await caches.open(STATIC_CACHE);
  await Promise.all(
    SHELL.map(async (url) => {
      try {
        const response = await fetch(url, { cache: "reload" });
        if (!response.ok) return;
        await shell.put(url, response.clone());
        const html = await response.text();
        const files = Array.from(
          new Set(
            (html.match(/\/_next\/static\/[^"'\\\s\\]+/g) || []).map((file) =>
              file.replace(/&amp;/g, "&"),
            ),
          ),
        );
        await Promise.all(files.map((file) => assets.add(file).catch(() => undefined)));
      } catch {
        // Offline during install: pages cache as you open them.
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gym Companion — offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070809;color:#f3f5ef;font-family:system-ui,sans-serif;text-align:center;padding:24px}
h1{font-size:22px;margin:0 0 8px}p{color:#9aa3a9;font-size:14px;max-width:300px;line-height:1.5}
a{display:inline-block;margin-top:18px;background:#c9f24a;color:#0a0d02;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none}</style>
</head><body><div><h1>No internet</h1><p>Open Gym Companion from your home screen once to load the offline copy.</p><a href="/">Try again</a></div></body></html>`;

const isStatic = (pathname) =>
  pathname.startsWith("/_next/static") ||
  pathname.startsWith("/img/") ||
  pathname.startsWith("/icons/") ||
  pathname.startsWith("/videos/posters/") ||
  /\.(?:js|css|png|jpg|jpeg|svg|webp|woff2?)$/.test(pathname);

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // MP4 files are stored by the app in IndexedDB, not here.
  if (url.pathname.endsWith(".mp4")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        try {
          const fresh = await fetch(request);
          if (fresh.ok) cache.put(request, fresh.clone());
          return fresh;
        } catch {
          return (
            (await cache.match(request)) ||
            (await cache.match(url.pathname)) ||
            (await cache.match("/workout")) ||
            (await cache.match("/")) ||
            new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } })
          );
        }
      })(),
    );
    return;
  }

  if (isStatic(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const fresh = await fetch(request);
          if (fresh.ok) cache.put(request, fresh.clone());
          return fresh;
        } catch {
          return new Response("", { status: 504 });
        }
      })(),
    );
  }
});
