// Offline bundle smoke test: the autonomous flow must work from file:// with
// networking disabled. Run: node scripts/test-offline.cjs
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");

(async () => {
  const file = path.resolve(process.argv[2] || "offline/VibeSync.html");
  assert(fs.existsSync(file), `Missing ${file}; run npm run offline first`);
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    const context = await browser.newContext({ offline: true });
    const page = await context.newPage();
    const errors = [];
    const requests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    page.setDefaultTimeout(60000);
    await page.goto("file://" + file);
    await page.check("#homeRights");
    await page.getByRole("button", { name: "Adventure" }).click();
    await page.waitForFunction(
      () =>
        !!document.getElementById("autoVideo") ||
        !!document.querySelector(".auto-error"),
      null,
      { timeout: 120000 },
    );
    const result = await page.evaluate(() => ({
      error: document.querySelector(".auto-error")?.textContent || null,
      scene: current.scene,
      style: VibeAuto.session?.plan.style.id,
      passed: VibeAuto.session?.output.review.passed,
      duration:
        VibeAuto.session && VibeReel.duration(VibeAuto.session.output.project),
      bytes: VibeAuto.session?.output.file.size,
    }));
    assert.equal(result.error, null);
    assert.equal(
      result.scene,
      "Outdoor adventure",
      "model inference must run offline",
    );
    assert.equal(result.passed, true, "quality review");
    assert(result.bytes > 10000);
    await page.getByRole("button", { name: "Music", exact: true }).click();
    await page.locator('[data-collection="Bollywood"]').click();
    assert.equal(await page.locator("[data-catalog-id]").count(), 6);
    await page.fill("#catalogSearch", "Ilahi");
    await page.reload();
    assert.equal(await page.locator("[data-catalog-id]").count(), 1);
    assert.match(await page.locator("#catalogSongs").innerText(), /Ilahi/);
    await page.getByRole("button", { name: "Compliance", exact: true }).click();
    await page.waitForSelector(".compliance-list");
    assert.match(
      await page.locator("#complianceContent").innerText(),
      /Bundled instrumental tracks/,
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log("offline autonomous creation OK", result);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
