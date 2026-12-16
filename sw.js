const CACHE_NAME = "geoseparador-stems-v6";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icono.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && !key.startsWith("geoseparador-onnx")) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

function agregarCabecerasMultihilo(response) {
  if (!response || response.status === 0 || response.type === "opaque") return response;
  const newHeaders = new Headers(response.headers);
  newHeaders.set("Cross-Origin-Opener-Policy", "same-origin");
  newHeaders.set("Cross-Origin-Embedder-Policy", "credentialless");
  newHeaders.set("Cross-Origin-Resource-Policy", "cross-origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders
  });
}

function agregarCabecerasCdn(response) {
  if (!response || response.status === 0 || response.type === "opaque") return response;
  const newHeaders = new Headers(response.headers);
  newHeaders.set("Cross-Origin-Resource-Policy", "cross-origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders
  });
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = event.request.url;
  if (url.includes("huggingface.co")) return;

  if (url.includes("cdn.jsdelivr.net")) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return agregarCabecerasCdn(cached);
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return agregarCabecerasCdn(response);
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return agregarCabecerasMultihilo(response);
      })
      .catch(() => caches.match(event.request).then(agregarCabecerasMultihilo))
  );
});
