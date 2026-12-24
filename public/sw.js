// SEES Games Hub service worker. Owner: Samuel (PWA, push).
//
// It caches ONLY the app shell, never live data:
//   - Page navigations always go to the network. If the network fails, the
//     cached /offline page is shown instead. If our server doesn't answer
//     (Cloudflare or Render sends a gateway error), the cached /waking page
//     is, and it opens the real page once the server is back. Page HTML is
//     never cached, so a score can never be shown stale.
//   - /_next/static/* files have a content hash in their name, so a cached copy
//     is never out of date. They are served from the cache first, which makes
//     repeat visits fast on poor signal.
//   - The offline and waking pages, their CSS, JS and fonts, the manifest and the icons are
//     cached when the worker installs.
//   - Everything else (Supabase data, auth, Realtime, server actions, RSC
//     payloads, POSTs, other sites) is left alone: the browser handles it as
//     if there were no service worker.
//
// When you change what this file caches, bump SHELL_VERSION so phones drop the
// old cache. Push handlers are at the bottom of this file.

const SHELL_VERSION = "v4";
const SHELL_CACHE = `sees-shell-${SHELL_VERSION}`;
const STATIC_CACHE = "sees-static";
const STATIC_CACHE_LIMIT = 120;
const OFFLINE_URL = "/offline";
const WAKING_URL = "/waking";
const FALLBACK_PAGES = [OFFLINE_URL, WAKING_URL];

// Sent by Render or Cloudflare when our server is down, restarting or too
// slow to answer. The app's own errors are 500s and have their own page.
const SERVER_DOWN = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

const SHELL_URLS = [
  ...FALLBACK_PAGES,
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/fonts/inter-normal-latin.woff2",
  "/fonts/oswald-normal-latin.woff2",
];

// Paths of the hashed build files a page needs (CSS, JS chunks, fonts).
// The RSC payload escapes quotes with backslashes, so stop at those too.
const STATIC_ASSET_PATTERN = /\/_next\/static\/[^"'\s\\()<>]+/g;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.addAll(SHELL_URLS.map((url) => new Request(url, { cache: "reload" })));

      // Cache what those pages need to render, so they are styled without the
      // server. These live in the shell cache, which is never trimmed.
      const pages = await Promise.all(FALLBACK_PAGES.map((url) => cache.match(url)));
      const html = (await Promise.all(pages.map((page) => page?.text() ?? ""))).join("");
      const assets = [...new Set(html.match(STATIC_ASSET_PATTERN) ?? [])];
      await Promise.all(
        assets.map(async (path) => {
          const response = await fetch(path);
          if (response.ok) await cache.put(path, response);
        }),
      );

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("sees-shell-") && name !== SHELL_CACHE)
          .map((name) => caches.delete(name)),
      );
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkOrFallbackPage(event));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (SHELL_URLS.includes(url.pathname) && !FALLBACK_PAGES.includes(url.pathname)) {
    event.respondWith(shellFirst(request));
  }
  // Anything else: no respondWith, so the browser fetches it normally.
});

async function networkOrFallbackPage(event) {
  try {
    const response = (await event.preloadResponse) ?? (await fetch(event.request));
    if (!SERVER_DOWN.has(response.status)) return response;
    return (await caches.match(WAKING_URL, { cacheName: SHELL_CACHE })) ?? response;
  } catch {
    const offline = await caches.match(OFFLINE_URL, { cacheName: SHELL_CACHE });
    return offline ?? Response.error();
  }
}

async function cacheFirst(request) {
  // Look in every cache: the offline page's own files sit in the shell cache.
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone());
    trimCache(cache, STATIC_CACHE_LIMIT);
  }
  return response;
}

async function shellFirst(request) {
  const cached = await caches.match(request, { cacheName: SHELL_CACHE });
  return cached ?? fetch(request);
}

// Old build files pile up across deploys; drop the oldest beyond the limit.
async function trimCache(cache, limit) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - limit))) {
    await cache.delete(key);
  }
}

// ---------------------------------------------------------------------------
// Push notifications (lib/push/send.ts sends them; payload: title, body, url, tag)
// ---------------------------------------------------------------------------

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "SEES Games", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "SEES Games";
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url: data.url || "/" },
      });
      await updateBadge();
    })(),
  );
});

// The number on the app icon: how many notifications are waiting. Installed
// apps only (Chrome and Edge on computers, iPhone home-screen apps; Android
// shows its own dot). The app clears it when it opens.
async function updateBadge() {
  if (!("setAppBadge" in self.navigator)) return;
  try {
    const waiting = await self.registration.getNotifications();
    if (waiting.length > 0) await self.navigator.setAppBadge(waiting.length);
    else await self.navigator.clearAppBadge();
  } catch {
    // Badges are a nice-to-have; never let them break a notification.
  }
}

self.addEventListener("notificationclose", (event) => {
  event.waitUntil(updateBadge());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(updateBadge());
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (client.url === url && "focus" in client) return client.focus();
      }
      const open = windows.find((c) => "navigate" in c);
      if (open) {
        await open.navigate(url);
        return open.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
