// Service worker de TGBH: permite abrir la app sin conexión.
//
// Estrategia (simple a propósito):
// - Páginas (navegación): primero la red; si no hay conexión, la última copia guardada.
// - Archivos estáticos de Next (/_next/static/, íconos): primero el caché (tienen hash en el nombre).
// - APIs (/api/...): siempre la red. El último pronóstico lo guarda la app en el
//   navegador (localStorage), así puede mostrarlo sin conexión avisando la hora.
//
// Si cambia esta estrategia o los íconos/manifest, subir la versión para que
// se borre el caché viejo (los íconos no llevan hash en el nombre).
const VERSION = "v4"; // v4: logo Sol de Mayo
const CACHE = `tgbh-${VERSION}`;
const SHELL = ["/", "/manifest.webmanifest", "/icon-192x192.png", "/icon-512x512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("/", copy));
          return response;
        })
        .catch(() => caches.match("/").then((r) => r || Response.error())),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || SHELL.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});
