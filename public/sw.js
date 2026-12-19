/* Cache online → offline: shell, estáticos e GET públicos. Páginas/API pessoais não entram. */
const VERSION = "v6";
const SHELL = `cmm-shell-${VERSION}`;
const PAGES = `cmm-pages-${VERSION}`;
const API = `cmm-api-${VERSION}`;
const STATIC = `cmm-static-${VERSION}`;
const ALL = [SHELL, PAGES, API, STATIC];

const PRECACHE = [
  "/",
  "/offline",
  "/logo.png",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

const MAX_PAGES = 60;
const MAX_API = 100;
const MAX_STATIC = 120;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => !ALL.includes(key)).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "cmm-clear-personal-cache") {
    event.waitUntil(
      Promise.all([caches.delete(PAGES), caches.delete(API)]).then(() => {
        event.source?.postMessage?.({ type: "cmm-personal-cache-cleared" });
      })
    );
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "cmm-fila") {
    event.waitUntil(
      self.clients.matchAll({ type: "window" }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: "cmm-sync-fila" });
        }
      })
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (
    url.hostname === "cdn-images.dzcdn.net" ||
    url.hostname === "e-cdns-images.dzcdn.net" ||
    url.hostname.endsWith(".mzstatic.com")
  ) {
    event.respondWith(cacheFirst(request, STATIC, MAX_STATIC));
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    if (!apiCacheavel(url.pathname)) return;
    event.respondWith(networkFirstApi(request));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/_next/image") ||
    /\.(png|jpg|jpeg|webp|svg|ico|gif|woff2?|ttf|css|js|map)$/i.test(url.pathname)
  ) {
    event.respondWith(cacheFirst(request, STATIC, MAX_STATIC));
    return;
  }

  event.respondWith(networkFirstPage(request));
});

function apiCacheavel(pathname) {
  if (pathname.startsWith("/api/auth")) return false;
  if (pathname.startsWith("/api/admin")) return false;
  if (pathname.startsWith("/api/me")) return false;
  if (pathname.startsWith("/api/reco")) return false;
  if (pathname.startsWith("/api/onboarding")) return false;
  if (pathname === "/api/health") return false;
  if (pathname === "/api/presenca" || pathname.startsWith("/api/presenca/")) {
    return false;
  }
  if (pathname === "/api/albuns" || pathname.startsWith("/api/albuns/")) {
    return false;
  }
  if (pathname.includes("/voto")) return false;
  if (pathname.includes("/reacao")) return false;
  if (pathname.endsWith("/aleatorio")) return false;
  return true;
}

function respostaPodeCachear(res) {
  if (!res || !res.ok) return false;
  const cc = res.headers.get("Cache-Control") || "";
  if (/private|no-store/i.test(cc)) return false;
  return true;
}

async function networkFirstPage(request) {
  try {
    const res = await fetch(request);
    if (respostaPodeCachear(res) && request.mode !== "navigate") {
      const cache = await caches.open(PAGES);
      await cache.put(request, res.clone());
      await trimCache(PAGES, MAX_PAGES);
    }
    return res;
  } catch {
    const cached =
      (await caches.match(request)) ||
      (await caches.match(new URL(request.url).pathname)) ||
      (request.mode === "navigate"
        ? (await caches.match("/offline"))
        : null);
    if (cached) return cached;
    if (request.mode === "navigate") {
      return new Response(offlineHtml(), {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
    return Response.error();
  }
}

async function networkFirstApi(request) {
  try {
    const res = await fetch(request);
    if (respostaPodeCachear(res)) {
      const cache = await caches.open(API);
      await cache.put(request, res.clone());
      await trimCache(API, MAX_API);
    }
    return res;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({
        erro: "Você está offline e este conteúdo ainda não foi cacheado.",
        offline: true,
      }),
      {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    );
  }
}

async function cacheFirst(request, cacheName, max) {
  const cached = await caches.match(request);
  if (cached) {
    void atualizarEmBackground(request, cacheName, max);
    return cached;
  }
  try {
    const res = await fetch(request);
    if (res.ok || res.type === "opaque") {
      const cache = await caches.open(cacheName);
      await cache.put(request, res.clone());
      await trimCache(cacheName, max);
    }
    return res;
  } catch {
    return Response.error();
  }
}

function atualizarEmBackground(request, cacheName, max) {
  fetch(request)
    .then(async (res) => {
      if (!res.ok && res.type !== "opaque") return;
      const cache = await caches.open(cacheName);
      await cache.put(request, res.clone());
      await trimCache(cacheName, max);
    })
    .catch(() => undefined);
}

async function trimCache(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((key) => cache.delete(key)));
}

function offlineHtml() {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#C8102E" />
  <title>Offline — Padrinhos CMM</title>
  <style>
    :root{color-scheme:dark;--bg:#0A0A0A;--fg:#F5F5F5;--muted:#A3A3A3}
    @media (prefers-color-scheme: light){:root{color-scheme:light;--bg:#F7F7F7;--fg:#171717;--muted:#525252}}
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font-family:system-ui,sans-serif;padding:1.5rem;text-align:center}
    h1{font-size:1.75rem;letter-spacing:.04em;margin:0 0 .75rem}
    p{color:var(--muted);margin:0 0 1.25rem;max-width:22rem;line-height:1.45}
    a{color:#fff;background:#C8102E;text-decoration:none;padding:.7rem 1rem;border-radius:.4rem;display:inline-block}
  </style>
</head>
<body>
  <main>
    <h1>Padrinhos CMM</h1>
    <p>Você está offline. Páginas e listas que você abriu com internet ficam disponíveis aqui.</p>
    <a href="/">Tentar de novo</a>
  </main>
</body>
</html>`;
}
