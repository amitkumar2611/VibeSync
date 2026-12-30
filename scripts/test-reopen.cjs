const fs = require("node:fs"),
  http = require("node:http"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const base = path.resolve(process.argv[2] || "public");
// Simulate the previous worker on a host that redirects index.html to /.
let legacy = true;
const oldWorker = `
self.addEventListener('install',e=>e.waitUntil(caches.open('vibesync-v3-01').then(c=>c.add('index.html'))))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{if(new URL(e.request.url).pathname==='/')e.respondWith(caches.match('index.html'))})
`;
const server = http.createServer((req, res) => {
  const name = new URL(req.url, "http://localhost").pathname;
  if (legacy && name === "/sw.js") {
    res.writeHead(200, {
      "Content-Type": "text/javascript",
      "Cache-Control": "no-store",
    });
    res.end(oldWorker);
    return;
  }
  if (name === "/index.html") {
    res.writeHead(307, { Location: "/" });
    res.end();
    return;
  }
  const file = path.join(
    base,
    name === "/" || name === "/start" ? "index.html" : name,
  );
  if (
    !file.startsWith(base + "/") ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type":
      {
        ".html": "text/html",
        ".css": "text/css",
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
        ".mp3": "audio/mpeg",
      }[path.extname(file)] || "application/octet-stream",
  });
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const c = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    const url = "http://127.0.0.1:" + server.address().port + "/";
    await p.goto(url);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert(
      await p.evaluate(async () => {
        localStorage.saved = "[2]";
        return (await caches.match("index.html")).redirected;
      }),
    );
    // The failed navigation is asserted above. Error page text differs
    // between Chromium builds, so wait for the error page to settle instead.
    await assert.rejects(p.goto(url), /ERR_FAILED/);
    await p.waitForURL(/^chrome-error:/);
    await p.waitForLoadState();
    legacy = false;
    await p.goto(url + "start");
    await p.evaluate(async () => {
      for (let n = 0; n < 120; n++) {
        if (
          (await caches.match("./")) &&
          !(await caches.keys()).includes("vibesync-v3-01")
        )
          return;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw Error("Old cache still controls the homepage");
    });
    await p.goto(url);
    assert.equal(await p.evaluate(() => localStorage.saved), "[2]");
    assert.equal(
      await p.evaluate(async () => (await caches.match("./")).redirected),
      false,
    );
    await p.waitForSelector("#uploadMedia");
    console.log("repeat navigation OK");
    await p.context().setOffline(true);
    await p.reload();
    await p.click("#appMenu > summary");
    await p.getByRole("button", { name: "Music", exact: true }).click();
    await p.getByRole("button", { name: "Adventure" }).click();
    await p.waitForSelector("article");
    assert.equal(await p.evaluate(() => current.scene), "Outdoor adventure");
    assert(
      await p.evaluate(
        () => current.metrics.sharpness > 0 && current.signature.length === 64,
      ),
    );
    console.log("offline analysis OK");
  } finally {
    await c.close();
    server.close();
  }
})();
