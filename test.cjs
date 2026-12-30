const { chromium } = require("playwright"),
  assert = require("node:assert"),
  fs = require("node:fs"),
  path = require("node:path");
const artifacts = process.env.VIBESYNC_TEST_DIR || require("node:os").tmpdir();
(async () => {
  let browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    args: ["--no-sandbox"],
  });
  try {
    let p = await browser.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => console.log(m.text().slice(0, 180)));
    p.setDefaultTimeout(8000);
    await p.goto(process.env.VIBESYNC_URL || "http://localhost:8181");
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const menu = async (name) => {
      if (!(await p.locator("#appMenu").evaluate((element) => element.open)))
        await p.click("#appMenu > summary");
      await p.getByRole("button", { name, exact: true }).click();
    };
    await p.click("#appMenu > summary");
    await p.click("#installApp");
    if (await p.locator("#installInfo").isVisible())
      await p.keyboard.press("Escape");
    await p.context().setOffline(true);
    await p.reload();
    assert(
      await p.evaluate(async () => {
        const mp3 = await fetch("music/1.mp3", {
          headers: { Range: "bytes=0-99" },
        });
        return (
          mp3.status === 206 &&
          (await mp3.arrayBuffer()).byteLength === 100 &&
          (await fetch("model.onnx")).ok
        );
      }),
    );
    for (let width of [1440, 768, 375]) {
      await p.setViewportSize({ width, height: 900 });
      await p.screenshot({ path: path.join(artifacts, width + ".png") });
      await menu("Music");
      await p.locator(".example").first().click();
      await p.waitForSelector("article");
      console.log(await p.locator(".grid p").first().innerText());
      await p.fill("#query", "peaceful Hindi songs");
      await p.press("#query", "Enter");
      assert.match(await p.locator("article").first().innerText(), /Hindi/);
      await p.locator("article button").first().click();
      await p.locator(".wide button").first().click();
      await p.getByRole("button", { name: "Saved songs" }).click();
      assert.match(await p.locator("h1").innerText(), /Saved/);
      await menu("Create");
      await p.waitForSelector("#uploadMedia");
    }
    await p.evaluate(() => {
      localStorage.clear();
      location.reload();
    });
    await p.waitForSelector("#uploadMedia");
    await menu("Music");
    await p.waitForSelector(".example");
    const choices = [];
    for (let i = 0; i < 4; i++) {
      await p.locator(".example").nth(i).click();
      await p.waitForSelector("#bedChoice");
      choices.push(
        await p.evaluate(() => [
          current.scene,
          current.mood,
          background(current),
        ]),
      );
      await p.locator(".wide button").first().click();
    }
    console.log(choices);
    assert(new Set(choices.map((c) => c[2])).size >= 3);
    await p.setInputFiles("#files", [
      "public/Beach.jpg",
      "public/City.jpg",
      path.join(artifacts, "test.webm"),
    ]);
    await p.waitForSelector("article");
    for (let i of [1, 3]) {
      await p.locator(".wide button").nth(i).click();
      await p.getByRole("button", { name: "Open studio", exact: true }).click();
      await p.check("#rights");
      if (i === 1)
        await p.setInputFiles("#sound", path.join(artifacts, "silence.wav"));
      await p.fill("#seconds", "1");
      let [download] = await Promise.all([
        p.waitForEvent("download"),
        p.click("#renderMix"),
      ]).catch(async (error) => {
        console.error(
          "Web export state:",
          await p.evaluate(() => ({
            note: document.getElementById("note")?.textContent,
            recording: window.reelEditor?.renderer.recording,
            time: window.reelEditor?.renderer.time,
          })),
        );
        throw error;
      });
      await download.saveAs(path.join(artifacts, "out" + i + ".webm"));
      await p.click("#delivery button:text('WhatsApp Status')");
      assert.match(await p.innerText("#instructions"), /Updates/);
      await p.evaluate(() => {
        navigator.canShare = () => true;
        navigator.share = async ({ files }) => (window.shared = files[0].size);
      });
      await p.click("#delivery button:text('Instagram')");
      assert(await p.evaluate(() => window.shared > 0));
      await p.keyboard.press("Escape");
    }
    assert(
      await p.evaluate(() =>
        moods.every((m) => rank(m, languages[0], genres[0], [])[0].direct),
      ),
    );
    assert(
      await p.evaluate(() =>
        languages
          .slice(1)
          .every((l) =>
            rank("Travel", l, genres[0], []).every((t) => t.lang === l),
          ),
      ),
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
