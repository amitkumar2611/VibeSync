const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const mime = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};
const server = http.createServer((request, response) => {
  const file = path.resolve(
    "www",
    "." + (request.url === "/" ? "/index.html" : request.url),
  );
  if (
    !file.startsWith(path.resolve("www") + path.sep) ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    response.writeHead(404);
    response.end();
    return;
  }
  response.setHeader(
    "Content-Type",
    mime[path.extname(file)] || "application/octet-stream",
  );
  fs.createReadStream(file).pipe(response);
});
async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    for (const platform of ["android", "ios"]) {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(15000);
      await p.addInitScript((platform) => {
        window.testState = { calls: [] };
        const state = window.testState;
        window.Capacitor = {
          getPlatform: () => platform,
          Plugins: {
            App: {
              addListener: (_, callback) => (window.onBack = callback),
              minimizeApp: () => {
                state.minimized = true;
              },
            },
            Share: { share: async (data) => state.calls.push(data) },
            StudioExport: {
              begin: ({ size }) => {
                state.total = size;
                state.written = 0;
              },
              append: ({ data }) => {
                state.written += atob(data).length;
              },
              finish: () => ({ uri: "file:///cache/exports/test.mp4" }),
              save: () => (state.saved = true),
            },
          },
        };
      }, platform);
      await p.goto("http://127.0.0.1:" + server.address().port);
      const menu = async (name) => {
        if (!(await p.locator("#appMenu").evaluate((element) => element.open)))
          await p.click("#appMenu > summary");
        await p.getByRole("button", { name, exact: true }).click();
      };
      assert.equal(await p.locator("head script[src*=install]").count(), 0);
      await p.click("#appMenu > summary");
      await p.click("#installApp");
      await p.click("#sendApp");
      await p.click("#installInfo button:first-child");
      await menu("Music");
      await p.click(".example:nth-child(2)");
      await p.waitForSelector("article");
      assert.equal(await p.evaluate(() => current.mood), "Travel");
      assert.equal(await p.evaluate(() => current.scene), "Outdoor adventure");
      await p.getByRole("button", { name: "Open studio", exact: true }).click();
      await p.check("#rights");
      await p.fill("#seconds", "2");
      await p.click("#renderMix");
      await p.waitForSelector('#downloadMix[href="#"]');
      assert.match(
        await p.innerText("#downloadMix"),
        platform === "ios" ? /Photos/ : /Movies/,
      );
      await p.click("#downloadMix");
      await p.click('#delivery button:has-text("Instagram")');
      await p.click('#delivery button:has-text("Facebook")');
      await p.click('#delivery button:has-text("WhatsApp Status")');
      const state = await p.evaluate(() => window.testState);
      assert.equal(state.saved, true);
      assert(state.total > 1000);
      assert.equal(state.written, state.total);
      assert.equal(
        state.calls[0].url,
        "https://amitkumar2611.github.io/VibeSync/",
      );
      assert.equal(state.calls.length, 4);
      for (const call of state.calls.slice(1))
        assert.deepEqual(call.files, ["file:///cache/exports/test.mp4"]);
      if (platform === "android") {
        await p.evaluate(() => window.onBack());
        await p.waitForSelector("#modal", { state: "hidden" });
      } else await p.keyboard.press("Escape");
      await p.waitForSelector("#modal", { state: "hidden" });
      await p.waitForFunction(() => VibeNavigation.current.view === "match");
      assert.equal(
        await p.evaluate(() => VibeNavigation.current.view),
        "match",
      );
      await menu("Music");
      await menu("Projects");
      if (platform === "android") await p.evaluate(() => window.onBack());
      else await p.click("#appBack");
      await p.waitForSelector("#catalogSearch");
      assert.equal(
        await p.evaluate(() => VibeNavigation.current.view),
        "music",
      );
      // Autonomous creation hands the finished file to the same native bridge.
      await p.locator(".brand").click();
      if (platform === "android") {
        await p.evaluate(() => window.onBack());
        assert.equal(await p.evaluate(() => testState.minimized), true);
        assert.equal(await p.evaluate(() => batch.length), 1);
      }
      await p.click("#tryDemo");
      await p.waitForSelector("#autoVideo", { timeout: 90000 });
      await p.waitForSelector('#autoDelivery #downloadMix[href="#"]');
      assert.match(
        await p.innerText("#autoDelivery #downloadMix"),
        platform === "ios" ? /Photos/ : /Movies/,
      );
      const before = await p.evaluate(() => window.testState.calls.length);
      assert.equal(
        await p.evaluate(() => VibeAuto.preferences().consent),
        false,
      );
      await p.evaluate(() => VibeAuto.preferences().setConsent(true));
      await p.click("#autoDelivery #downloadMix");
      await p.click("#shareMix");
      assert.equal(
        await p.evaluate(() => VibeAuto.preferences().summary().accepted),
        1,
      );
      const auto = await p.evaluate(() => window.testState);
      assert.equal(auto.saved, true);
      assert.equal(auto.calls.length, before + 1);
      assert.deepEqual(auto.calls.at(-1).files, [
        "file:///cache/exports/test.mp4",
      ]);
      assert.equal(
        await p.evaluate(() => VibeAuto.session.output.review.passed),
        true,
      );
      await p.evaluate(async () => {
        window.originalNativeBegin = Capacitor.Plugins.StudioExport.begin;
        Capacitor.Plugins.StudioExport.begin = async () => {
          throw new Error("Fixture storage unavailable");
        };
        await deviceDelivery(
          VibeAuto.session.output.file,
          document.getElementById("autoDelivery"),
        );
      });
      assert.match(
        await p.locator("#shareStatus").innerText(),
        /storage unavailable/,
      );
      assert.equal(await p.locator("#autoReset").isEnabled(), true);
      assert.equal(await p.locator("#shareMix").isDisabled(), true);
      assert.equal(await p.locator("#downloadMix").innerText(), "Retry save");
      await p.evaluate(() => {
        Capacitor.Plugins.StudioExport.begin = window.originalNativeBegin;
      });
      await p.click("#downloadMix");
      await p.waitForFunction(() =>
        /Save to/.test(document.getElementById("downloadMix").textContent),
      );
      assert.equal(await p.locator("#shareMix").isEnabled(), true);
      assert.deepEqual(errors, []);
      console.log(
        platform,
        "browser bridge simulation passed",
        state.written,
        "bytes",
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
