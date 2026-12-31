const version = "vibesync-v8-navigation-20261231-14";
const assets = [
  "Beach.jpg",
  "City.jpg",
  "Live.jpg",
  "Peaks.jpg",
  "Sunset.jpg",
  "app.js",
  "auto.js",
  "home.js",
  "navigation.js",
  "home.css",
  "home/sources.json",
  "home/rights.json",
  "home/romantic-portrait.jpg",
  ...[
    "romantic",
    "adventure",
    "energetic",
    "cinematic",
    "emotional",
    "celebration",
    "dreamy",
    "journey",
    "ride",
    "waterfall",
    "portrait",
    "friends",
  ].flatMap((id) => [
    `home/${id}.jpg`,
    `home/${id}-small.jpg`,
    `home/${id}.mp4`,
  ]),
  "catalog.js",
  "director.js",
  "editor.js",
  "enhance.js",
  "enhance-worker.js",
  "opencv.js",
  "face-detection.onnx",
  "icon180.png",
  "icon192.png",
  "icon512.png",
  "./",
  "install.js",
  "instrument-serif-latin-400-italic.woff2",
  "labels.txt",
  "lucide.min.js",
  "manifest.webmanifest",
  "manrope-latin-wght-normal.woff2",
  "mask.png",
  "model.onnx",
  ...Array.from({ length: 20 }, (_, index) => `music/${index}.mp3`),
  "music/rights.json",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
  "ort.wasm.min.js",
  "style.css",
  "studio.css",
  "compliance.json",
  "sbom.cdx.json",
  "studio-vendor.js",
  "reel.js",
  "studio.js",
  "vision.js",
];
// Some Chromium versions cannot put the streamed model or WASM response
// directly into Cache Storage. Store decoded bytes with their MIME type.
async function storeAsset(cache, path, response) {
  if (path.endsWith(".onnx") || path.endsWith(".wasm")) {
    const bytes = await response.arrayBuffer();
    const mime = path.endsWith(".wasm")
      ? "application/wasm"
      : "application/octet-stream";
    await cache.put(
      path,
      new Response(bytes, { headers: { "Content-Type": mime } }),
    );
  } else {
    await cache.put(path, response);
  }
}

// The host redirects /index.html to /. A redirected response is invalid
// for a browser navigation with redirect mode "manual". Save the root itself.
async function populate(cache, path) {
  const response = await fetch(new URL(path, self.registration.scope), {
    redirect: "error",
  });
  if (!response.ok || response.redirected || response.status === 206)
    throw Error(path);
  await storeAsset(cache, path, response);
}

self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const critical = [
        "./",
        "app.js",
        "auto.js",
        "home.js",
        "navigation.js",
        "home.css",
        "catalog.js",
        "director.js",
        "editor.js",
        "enhance.js",
        "reel.js",
        "studio.js",
        "studio-vendor.js",
        "vision.js",
        "lucide.min.js",
        "ort.wasm.min.js",
        "style.css",
        "studio.css",
        "install.js",
      ];
      try {
        await Promise.all(critical.map((path) => populate(cache, path)));
      } catch (error) {
        await caches.delete(version);
        throw error;
      }
      const initialHome = new Set([
        "home/sources.json",
        "home/rights.json",
        "home/romantic.jpg",
        "home/romantic-small.jpg",
        "home/romantic-portrait.jpg",
        "home/romantic.mp4",
        "home/adventure-small.jpg",
      ]);
      const optional = assets.filter(
        (path) =>
          !critical.includes(path) &&
          (!path.startsWith("home/") || initialHome.has(path)),
      );
      for (let index = 0; index < optional.length; index += 5)
        await Promise.allSettled(
          optional.slice(index, index + 5).map((path) => populate(cache, path)),
        );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("vibesync-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const relative = u.pathname.slice(
    new URL(self.registration.scope).pathname.length,
  );
  const home =
    r.mode === "navigate" && ["", "index.html", "start"].includes(relative);
  const path = home ? "./" : relative;
  if (!assets.includes(path)) return;
  e.respondWith(
    (async () => {
      let cache, entry;
      try {
        cache = await caches.open(version);
        entry = await cache.match(path);
      } catch {
        return fetch(r);
      }
      if (!entry || entry.redirected) {
        const response = await fetch(r);
        if (
          response.status === 200 &&
          !response.redirected &&
          !r.headers.has("range")
        ) {
          const cachedResponse = response.clone();
          try {
            await storeAsset(cache, path, cachedResponse);
          } catch {
            /* Storage may be full. */
          }
        }
        return response;
      }
      const range = r.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
      if (!range) return entry;
      const body = await entry.arrayBuffer(),
        n = body.byteLength,
        start = Number(range[1]),
        end = Math.min(n - 1, Number(range[2] || n - 1));
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": "bytes */" + n },
        });
      return new Response(body.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": entry.headers.get("Content-Type"),
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          "Content-Range": "bytes " + start + "-" + end + "/" + n,
        },
      });
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data !== "check-offline" || !event.ports[0]) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const keys = new Set((await cache.keys()).map((r) => r.url));
      const complete = assets.every((path) =>
        keys.has(new URL(path, self.registration.scope).href),
      );
      event.ports[0].postMessage(complete);
    })(),
  );
});
