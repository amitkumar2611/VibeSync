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
    await page.waitForFunction(() => VibeHome.state && !VibeHome.state.loading);
    assert.equal(await page.evaluate(() => VibeHome.state.sound), false);
    assert.equal(
      await page
        .locator("#homeOriginal")
        .evaluate((image) => image.complete && image.naturalWidth > 0),
      true,
    );
    const menu = async (name) => {
      if (!(await page.locator("#appMenu").evaluate((element) => element.open)))
        await page.click("#appMenu > summary");
      await page.getByRole("button", { name, exact: true }).click();
    };
    await menu("Visual credits");
    await page.waitForSelector("#homeCreditsBody li");
    assert.equal(await page.locator("#homeCreditsBody li").count(), 12);
    await page.click("#homeCreditsClose");
    await page.waitForFunction(
      () => !document.getElementById("installInfo").open,
    );
    assert.equal(await page.locator("#app input, #app select").count(), 0);
    await page.click("#uploadMedia");
    await page.setInputFiles("#files", path.resolve("public/Peaks.jpg"));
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
    const originalURL = await page.locator("#downloadMix").getAttribute("href");
    await page.locator(".brand").click();
    await page.waitForSelector("#resumeReel");
    await page.click("#resumeReel");
    assert.equal(
      await page.locator("#downloadMix").getAttribute("href"),
      originalURL,
    );
    await menu("Music");
    await page.locator('[data-collection="Bollywood"]').click();
    assert.equal(await page.locator("[data-catalog-id]").count(), 6);
    await page.fill("#catalogSearch", "Ilahi");
    await menu("Projects");
    await page.click("#appBack");
    await page.waitForSelector("#catalogSearch");
    assert.equal(await page.locator("#catalogSearch").inputValue(), "Ilahi");
    page.once("dialog", (dialog) => {
      assert.equal(dialog.type(), "beforeunload");
      return dialog.accept();
    });
    await page.reload();
    assert.equal(await page.locator("[data-catalog-id]").count(), 1);
    assert.match(await page.locator("#catalogSongs").innerText(), /Ilahi/);
    await menu("Compliance");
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
