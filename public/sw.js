/**
 * Aurum AI - Progressive Web App Service Worker
 * Provides offline app shell availability and last-known bullion rate caching
 * without ever caching mutating or authenticated endpoints (RULE-027 OPSEC).
 */

const SHELL_CACHE = "aurum-shell-v35";
const DATA_CACHE = "aurum-market-data-v35";

const PRECACHE_URLS = [
  "/",
  "/journal",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/audio/daily_briefing.mp3",
  "/audio/briefing_meta.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          fetch(url, { cache: "no-cache" })
            .then((res) => (res.ok ? cache.put(url, res) : undefined))
            .catch(() => undefined)
        )
      );
      await self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (event) => {
  const validCaches = new Set([SHELL_CACHE, DATA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !validCaches.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirstWithCache(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const networkRes = await fetch(request);
    if (networkRes && networkRes.ok) {
      cache.put(request, networkRes.clone()).catch(() => undefined);
    }
    return networkRes;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set("X-Aurum-Offline-Cache", "1");
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers,
      });
    }
    if (fallbackUrl) {
      const fallback = await cache.match(fallbackUrl);
      if (fallback) return fallback;
    }
    throw new Error("Offline and uncached");
  }
}

async function cacheFirstOrRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((res) => {
      if (res && res.ok) {
        cache.put(request, res.clone()).catch(() => undefined);
      }
      return res;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const fresh = await networkPromise;
  if (fresh) return fresh;
  return new Response("Offline", { status: 503, statusText: "Offline" });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache alerts, telegram webhooks, health checks, or cron endpoints (RULE-027)
  if (
    url.pathname.startsWith("/api/alerts") ||
    url.pathname.startsWith("/api/telegram") ||
    url.pathname.startsWith("/api/cron") ||
    url.pathname.startsWith("/api/health")
  ) {
    return;
  }

  // Network-first for live and 2026 history bullion JSON so fresh rates persist across offline restarts
  if (url.pathname === "/api/market/live" || url.pathname === "/api/market/history") {
    event.respondWith(
      networkFirstWithCache(request, DATA_CACHE).catch(
        () =>
          new Response(JSON.stringify({ ok: false, offline: true, error: "Offline — using client rate vault" }), {
            status: 503,
            headers: { "Content-Type": "application/json", "X-Aurum-Offline-Cache": "1" },
          })
      )
    );
    return;
  }

  // Network-first for offline audio briefing metadata so new twice-daily MP3 syncs pick up seamlessly
  if (url.pathname === "/audio/daily_briefing.mp3" || url.pathname === "/audio/briefing_meta.json") {
    event.respondWith(networkFirstWithCache(request, SHELL_CACHE));
    return;
  }

  // Cache-first for immutable Next.js static bundles and app icons
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirstOrRevalidate(request, SHELL_CACHE));
    return;
  }

  // Network-first with cached "/" shell fallback for page navigations
  if (request.mode === "navigate") {
    event.respondWith(networkFirstWithCache(request, SHELL_CACHE, "/"));
  }
});
