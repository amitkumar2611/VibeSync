const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFileSync, spawnSync } = require("node:child_process");
const { chromium, webkit } = require("playwright");
const AxeBuilder = require("@axe-core/playwright").default;

const root = path.resolve(__dirname, "..");
const publicRoot = path.join(root, "public");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "vibesync-studio-"));
const videoFile = path.join(work, "trip.webm");
const aacVideoFile = path.join(work, "trip.mp4");
const audioFile = path.join(work, "music.wav");
const shakyVideoFile = path.join(work, "shaky.webm");
execFileSync("ffmpeg", [
  "-nostdin",
  "-v",
  "error",
  "-f",
  "lavfi",
  "-i",
  "testsrc=size=384x288:rate=24,drawgrid=width=24:height=24:thickness=2:color=white@0.7,loop=loop=-1:size=1:start=0",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=880:sample_rate=48000",
  "-t",
  "4",
  "-vf",
  "crop=320:240:32+4*sin(n*PI/6):24+3*cos(n*PI/4)",
  "-c:v",
  "libvpx-vp9",
  "-pix_fmt",
  "yuv420p",
  "-profile:v",
  "0",
  "-c:a",
  "libopus",
  shakyVideoFile,
]);
execFileSync("ffmpeg", [
  "-nostdin",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "testsrc2=size=320x240:rate=24",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=880:sample_rate=48000",
  "-t",
  "3",
  "-c:v",
  "libvpx-vp9",
  "-c:a",
  "libopus",
  videoFile,
]);
execFileSync("ffmpeg", [
  "-nostdin",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "testsrc2=size=320x240:rate=24",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=880:sample_rate=48000",
  "-t",
  "3",
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-profile:v",
  "baseline",
  "-c:a",
  "aac",
  aacVideoFile,
]);
execFileSync("ffmpeg", [
  "-nostdin",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=440:sample_rate=48000",
  "-t",
  "3",
  audioFile,
]);
let server;

async function waitForCreation(page) {
  await page.waitForFunction(
    () =>
      !!document.getElementById("autoVideo") ||
      !!document.querySelector(".auto-error"),
    null,
    { timeout: 120000 },
  );
}

async function clickMenu(page, name) {
  if (!(await page.locator("#appMenu").evaluate((menu) => menu.open)))
    await page.click("#appMenu > summary");
  await page.getByRole("button", { name, exact: true }).click();
}

async function openDetails(page, id) {
  if (!(await page.locator(`#${id}`).evaluate((details) => details.open)))
    await page.click(`#${id} > summary`);
}

async function musicOptions(page) {
  await openDetails(page, "autoAdjust");
  await openDetails(page, "autoMusicOptions");
}
async function createAnother(page) {
  const accept = (dialog) => {
    assert.match(dialog.message(), /^Create another Reel and discard/);
    return dialog.accept();
  };
  page.once("dialog", accept);
  try {
    await page.click("#autoReset");
  } finally {
    page.removeListener("dialog", accept);
  }
}

async function main() {
  const { createStaticServer } = await import("./serve.mjs");
  server = createStaticServer(publicRoot);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const safari = process.env.BROWSER === "webkit";
  const browser = await (safari ? webkit : chromium).launch({
    executablePath: safari
      ? undefined
      : process.env.CHROMIUM ||
        (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  const results = [];
  let checkpoint = "initialization";
  const checking = (name) => {
    checkpoint = name;
    console.log(`Checking ${name}`);
  };
  const watchdog = setTimeout(() => {
    console.error(
      `Studio validation exceeded its time budget during ${checkpoint}`,
    );
    browser.close().catch(() => {});
  }, 12 * 60000);
  try {
    if (
      !process.env.STUDIO_CHECK ||
      process.env.STUDIO_CHECK === "navigation"
    ) {
      checking("logo returns home without discarding the Reel");
      for (const width of [1440, 390]) {
        const context = await browser.newContext({
          viewport: { width, height: 960 },
          serviceWorkers: "block",
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        const checkNavigation = async (label) => {
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth > innerWidth,
            ),
            false,
            label + " overflow",
          );
          const accessibility = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          assert.deepEqual(
            accessibility.violations.map((issue) => ({
              id: issue.id,
              nodes: issue.nodes.map((node) => node.target),
            })),
            [],
            label + " accessibility",
          );
        };
        await page.goto(base);
        assert.equal(await page.locator("#appBack").isVisible(), false);
        await page.evaluate(() => {
          const original = analyze;
          window.heldAnalysis = false;
          analyze = async (...args) => {
            window.heldAnalysis = true;
            await new Promise((resolve) => {
              window.releaseNavigationAnalysis = resolve;
            });
            analyze = original;
            return original(...args);
          };
        });
        await page.click("#uploadMedia");
        await page.setInputFiles("#files", path.join(publicRoot, "Peaks.jpg"));
        await page.waitForFunction(() => window.heldAnalysis);
        await clickMenu(page, "Create");
        assert.equal(await page.locator("#analysisProgress").isVisible(), true);
        assert.equal(await page.evaluate(() => pendingWork.running), true);
        await page.click("#appBack");
        await page.waitForSelector("#uploadMedia");
        assert.equal(await page.evaluate(() => pendingWork.items.length), 1);
        const heldId = await page.evaluate(() => batch[0].id);
        await page.evaluate(() => window.releaseNavigationAnalysis());
        await page.goForward();
        await page.waitForSelector("#resumeProcessing");
        await page.click("#resumeProcessing");
        await waitForCreation(page);
        assert.equal(await page.locator(".auto-error").count(), 0);
        await page.fill("#autoCaption", "My retained navigation caption");
        const original = await page.evaluate(() => ({
          url: VibeAuto.session.output.url,
          version: VibeAuto.session.versionId,
          media: batch[0].id,
        }));
        assert.equal(original.media, heldId);
        await page.locator(".brand").click();
        await page.waitForSelector("#uploadMedia");
        assert(await page.evaluate(() => !!VibeHome.state));
        assert.deepEqual(
          await page.evaluate(() => ({
            url: VibeAuto.session.output.url,
            version: VibeAuto.session.versionId,
            media: batch[0].id,
          })),
          original,
        );
        await page.click("#resumeReel");
        await page.waitForSelector("#autoVideo");
        assert.equal(
          await page.locator("#autoCaption").inputValue(),
          "My retained navigation caption",
        );
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        assert.equal(await page.locator("#appBack").isVisible(), true);
        await clickMenu(page, "Music");
        await page.fill("#catalogSearch", "Ilahi");
        await clickMenu(page, "Projects");
        await page.click("#appBack");
        await page.waitForSelector("#catalogSearch");
        assert.equal(
          await page.locator("#catalogSearch").inputValue(),
          "Ilahi",
        );
        await page.goBack();
        await page.waitForSelector("#autoVideo");
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        assert.equal(
          await page.locator("#autoCaption").inputValue(),
          "My retained navigation caption",
        );
        await page.goForward();
        await page.waitForSelector("#catalogSearch");
        assert.equal(
          await page.locator("#catalogSearch").inputValue(),
          "Ilahi",
        );
        await clickMenu(page, "Create");
        const decline = page
          .waitForEvent("dialog")
          .then((dialog) => dialog.dismiss());
        await page.click("#autoReset");
        await decline;
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        await page.locator(".brand").click();
        const declinedUpload = page
          .waitForEvent("dialog")
          .then((dialog) => dialog.dismiss());
        await page.click("#uploadMedia");
        await page.setInputFiles("#files", path.join(publicRoot, "Beach.jpg"));
        await declinedUpload;
        assert.equal(
          await page.evaluate(() => VibeAuto.session.output.url),
          original.url,
        );
        await page.click("#resumeReel");
        await page.evaluate(() =>
          document.getElementById("autoOpenStudio").click(),
        );
        await page.waitForFunction(() => !!window.reelEditor?.renderer.audio);
        await page.locator("#projectName").fill("Navigation draft");
        await page.locator("#projectName").press("Tab");
        const editorProject = await page.evaluate(() => reelEditor.project.id);
        await page.check("#rights");
        await page.locator("#seconds").fill("2");
        await page.locator("#seconds").press("Tab");
        const editorDownload = page.waitForEvent("download");
        await page.click("#renderMix");
        const editorBytes = fs.readFileSync(
          await (await editorDownload).path(),
        );
        await page
          .locator("#exportCaption")
          .fill("Retained editor export caption");
        await page.evaluate(() => {
          window.navigationPreview = document.getElementById("exportPreview");
          navigationPreview.muted = true;
          return navigationPreview.play();
        });
        await page.waitForFunction(() => navigationPreview.currentTime > 0.05);
        await page.goBack();
        await page.waitForFunction(
          () => !document.getElementById("modal").open,
        );
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        assert.equal(await page.evaluate(() => navigationPreview.paused), true);
        await page.goForward();
        await page.waitForFunction(() => !!window.reelEditor?.renderer.audio);
        assert.equal(
          await page.locator("#projectName").inputValue(),
          "Navigation draft",
        );
        assert.equal(
          await page.evaluate(() => reelEditor.project.id),
          editorProject,
        );
        await page.waitForSelector("#delivery:not([hidden])");
        assert.equal(
          await page.locator("#exportCaption").inputValue(),
          "Retained editor export caption",
        );
        const restoredDownload = page.waitForEvent("download");
        await page.locator("#modal #downloadMix").click();
        assert.deepEqual(
          fs.readFileSync(await (await restoredDownload).path()),
          editorBytes,
        );
        await page.evaluate(() => {
          const video = document.getElementById("exportPreview");
          video.muted = true;
          return video.play();
        });
        await page.waitForFunction(
          () => document.getElementById("exportPreview").readyState >= 2,
        );
        await page.evaluate(async () => {
          const video = document.getElementById("exportPreview");
          await VibeStudio.mediaReady(video, "seeked", () => {
            video.currentTime = 1;
          });
          video.pause();
        });
        for (const viewportWidth of width === 390
          ? [320, 390, 768]
          : [1024, 1440]) {
          await page.setViewportSize({ width: viewportWidth, height: 960 });
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          assert.equal(await page.locator("#closeStudio").isVisible(), true);
          assert.equal(await page.locator(".studio-brand").isVisible(), true);
          assert.equal(
            await page.evaluate(
              () =>
                document.getElementById("delivery").getBoundingClientRect()
                  .top >=
                document.querySelector(".studio-topbar").getBoundingClientRect()
                  .bottom,
            ),
            true,
          );
          await checkNavigation(`editor ${viewportWidth}`);
          await page.screenshot({
            path: path.join(work, `navigation-editor-${viewportWidth}.png`),
          });
        }
        await page.setViewportSize({ width, height: 960 });
        await page.evaluate(() => {
          window.originalDraftSave = VibeStudio.drafts.save;
          VibeStudio.drafts.save = async () => {
            throw new Error("Test storage unavailable");
          };
        });
        await page.locator("#projectName").fill("Unsaved navigation draft");
        await page.locator("#projectName").press("Tab");
        const declinedBack = page
          .waitForEvent("dialog")
          .then((dialog) => dialog.dismiss());
        await page.goBack();
        await declinedBack;
        await page.waitForFunction(
          () =>
            location.hash === "#view=studio" &&
            document.getElementById("modal").open,
        );
        assert.equal(
          await page.locator("#projectName").inputValue(),
          "Unsaved navigation draft",
        );
        await page.evaluate(() => {
          VibeStudio.drafts.save = window.originalDraftSave;
        });
        await page.locator(".studio-brand").click();
        await page.waitForSelector("#resumeReel");
        assert.equal(await page.locator("#modal").isVisible(), false);
        await page.click("#resumeReel");
        await page.click("#autoRegenerate");
        await page.waitForSelector("#autoStages");
        await page.click("#appBack");
        await page.waitForSelector("#autoVideo");
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        await page.locator(".brand").click();
        await page.click("#resumeReel");
        await page.waitForSelector("#autoVideo");
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        await createAnother(page);
        await page.waitForSelector("#uploadMedia");
        assert.equal(await page.evaluate(() => VibeAuto.session), null);
        await clickMenu(page, "Music");
        await page.click(".example:nth-child(2)");
        await page.waitForSelector("#copyText");
        await page.locator("#styleChoice").selectOption("Emotional");
        await page.locator("#place").fill("Mountain trail");
        await page.locator("#copyText").fill("My retained match caption");
        await page.locator("#query").fill("Unsubmitted music search");
        const matchId = await page.evaluate(() => current.id);
        await clickMenu(page, "Projects");
        await page.click("#appBack");
        await page.waitForSelector("#copyText");
        assert.equal(await page.evaluate(() => current.id), matchId);
        assert.equal(
          await page.locator("#copyText").inputValue(),
          "My retained match caption",
        );
        assert.equal(
          await page.locator("#place").inputValue(),
          "Mountain trail",
        );
        assert.equal(
          await page.locator("#styleChoice").inputValue(),
          "Emotional",
        );
        assert.equal(
          await page.locator("#query").inputValue(),
          "Unsubmitted music search",
        );
        const matchRoute = await page.evaluate(() => VibeNavigation.current);
        await page.locator('a[href="#app"]').focus();
        await page.keyboard.press("Enter");
        assert.deepEqual(
          await page.evaluate(() => VibeNavigation.current),
          matchRoute,
        );
        await clickMenu(page, "Visual credits");
        await page.waitForSelector("#homeCreditsTitle");
        await page.goBack();
        await page.waitForFunction(
          () => !document.getElementById("installInfo").open,
        );
        assert.equal(
          await page.locator("#copyText").inputValue(),
          "My retained match caption",
        );
        await page.goForward();
        await page.waitForSelector("#homeCreditsTitle");
        await page.keyboard.press("Escape");
        await page.waitForFunction(
          () => !document.getElementById("installInfo").open,
        );
        await clickMenu(page, "Install app");
        await page.waitForSelector("#appAddress");
        await page
          .locator('#installInfo a[aria-label="VibeSync home"]')
          .click();
        await page.waitForSelector("#resumeReel");
        assert.equal(await page.locator("#installInfo").isVisible(), false);
        for (const [label, route] of [
          ["Projects", "projects"],
          ["Preferences", "preferences"],
          ["Compliance", "compliance"],
          ["Music", "music"],
        ]) {
          await clickMenu(page, label);
          await page.waitForFunction(
            (view) => VibeNavigation.current.view === view,
            route,
          );
          if (route === "compliance")
            await page.waitForSelector(".compliance-list");
          assert.equal(await page.locator("#appBack").isVisible(), true);
          await checkNavigation(`${label} ${width}`);
          await page.screenshot({
            path: path.join(work, `navigation-${route}-${width}.png`),
            fullPage: true,
          });
          await page.click("#appBack");
          await page.waitForSelector("#resumeReel");
          assert.equal(await page.locator("#appBack").isVisible(), false);
        }
        await clickMenu(page, "Music");
        for (const name of ["Saved songs", "History"]) {
          await page.getByRole("button", { name, exact: true }).click();
          await page.waitForSelector("#songList");
          await checkNavigation(`${name} ${width}`);
          await page.click("#appBack");
          await page.waitForSelector("#catalogSearch");
        }
        assert.deepEqual(errors, []);
        await clickMenu(page, "Projects");
        await page.waitForSelector("[data-project]");
        await page.evaluate(() => {
          const load = VibeStudio.drafts.load;
          VibeStudio.drafts.load = async (id) => {
            await new Promise((resolve) => {
              window.releaseProjectLoad = resolve;
            });
            const draft = await load(id);
            window.projectLoadFinished = true;
            return draft;
          };
        });
        await page.locator("[data-project]").first().click();
        await page.waitForFunction(() => !!window.releaseProjectLoad);
        await page.locator(".brand").click();
        await page.evaluate(() => window.releaseProjectLoad());
        await page.waitForFunction(() => window.projectLoadFinished);
        assert.equal(await page.locator("#uploadMedia").isVisible(), true);
        assert.equal(await page.locator("#modal").isVisible(), false);
        await context.close();
        results.push({
          navigationWidth: width,
          logoHome: true,
          reelPreserved: true,
        });
      }
      const links = await browser.newContext({ serviceWorkers: "block" });
      const linked = await links.newPage();
      await linked.goto(base + "#view=music&collection=Bollywood&query=Ilahi");
      await linked.waitForSelector("#catalogSearch");
      assert.equal(
        await linked.locator("#catalogSearch").inputValue(),
        "Ilahi",
      );
      await linked.reload();
      assert.equal(
        await linked.locator("#catalogSearch").inputValue(),
        "Ilahi",
      );
      await linked.click("#appBack");
      await linked.waitForSelector("#uploadMedia");
      for (const fragment of [
        "#view=reel",
        "#view=studio",
        "#view=unknown",
        "#view=home&dialog=install",
      ]) {
        await linked.goto(base + fragment);
        await linked.reload();
        if (fragment.includes("dialog")) {
          await linked.waitForSelector("#appAddress");
          await linked.locator("#installInfo .header-back").click();
          await linked.waitForFunction(
            () => !document.getElementById("installInfo").open,
          );
        } else await linked.waitForSelector("#uploadMedia");
      }
      await links.close();
      if (process.env.STUDIO_CHECK === "navigation") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (!process.env.STUDIO_CHECK || process.env.STUDIO_CHECK === "home") {
      checking("cinematic home lifecycle and reduced motion");
      for (const [reducedMotion, economy] of [
        ["no-preference", false],
        ["reduce", false],
        ["no-preference", true],
      ]) {
        const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
          serviceWorkers: "block",
          reducedMotion,
        });
        if (economy)
          await context.addInitScript(() =>
            Object.defineProperty(navigator, "connection", {
              configurable: true,
              value: { saveData: true },
            }),
          );
        const page = await context.newPage();
        const errors = [];
        const external = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("request", (request) => {
          if (/^https?:/.test(request.url()) && !request.url().startsWith(base))
            external.push(request.url());
        });
        await page.goto(base);
        await page.waitForFunction(
          () => VibeHome.state && !VibeHome.state.loading,
        );
        const initial = await page.evaluate(() => VibeHome.state);
        assert(initial);
        assert.equal(initial.reduced, reducedMotion === "reduce" || economy);
        assert.equal(initial.sound, false);
        assert.equal(initial.audioPlaying, false);
        assert.equal(
          await page.locator("#homeReel").evaluate((video) => video.muted),
          true,
        );
        assert.equal(await page.locator("#uploadMedia").count(), 1);
        assert.equal(await page.locator("#app input, #app select").count(), 0);
        if (initial.reduced) {
          assert.equal(await page.evaluate(() => VibeHome.advance()), false);
          assert.equal(
            await page.locator("#homeReel").getAttribute("src"),
            null,
          );
        } else {
          await page.waitForFunction(() => {
            const video = document.getElementById("homeReel");
            return video.readyState >= 2 && video.currentTime > 0;
          });
          await page.click("#homeSound");
          await page.waitForFunction(
            () => VibeHome.state.audioPlaying && VibeHome.state.level > 0,
          );
          await page.evaluate(() => {
            Object.defineProperty(document, "hidden", {
              configurable: true,
              get: () => true,
            });
            document.dispatchEvent(new Event("visibilitychange"));
          });
          assert.equal(
            await page.evaluate(() => VibeHome.state.audioPlaying),
            false,
          );
          assert.equal(
            await page.locator("#homeReel").evaluate((video) => video.paused),
            true,
          );
          await page.evaluate(() => {
            delete document.hidden;
            document.dispatchEvent(new Event("visibilitychange"));
          });
          await page.waitForFunction(() => VibeHome.state.audioPlaying);
          await page.click("#homeSound");
          assert.equal(
            await page.evaluate(() => VibeHome.state.audioPlaying),
            false,
          );
          assert.equal(await page.evaluate(() => VibeHome.advance()), true);
          await page.waitForFunction(
            (theme) => VibeHome.state.theme !== theme,
            initial.theme,
          );
          assert.notEqual(
            await page.evaluate(() => VibeHome.state.theme),
            initial.theme,
          );
          await page.click("#homeMotion");
          assert.equal(await page.evaluate(() => VibeHome.advance()), false);
        }
        await clickMenu(page, "Music");
        assert.equal(await page.evaluate(() => VibeHome.state), null);
        assert.equal(
          await page
            .locator("body")
            .evaluate((body) => body.classList.contains("cinematic-home")),
          false,
        );
        await clickMenu(page, "Create");
        assert(await page.evaluate(() => !!VibeHome.state));
        await page.waitForFunction(
          () => VibeHome.state && !VibeHome.state.loading,
        );
        if (!initial.reduced) {
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.waitForFunction(() => VibeHome.state.reduced);
          assert.equal(
            await page.locator("#homeReel").getAttribute("src"),
            null,
          );
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await page.waitForFunction(
            () => !VibeHome.state.reduced && !VibeHome.state.loading,
          );
        }
        for (const viewport of [
          { width: 320, height: 640 },
          { width: 390, height: 844 },
          { width: 768, height: 1024 },
          { width: 1440, height: 900 },
          { width: 844, height: 390 },
        ]) {
          await page.setViewportSize(viewport);
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.evaluate(() => document.fonts.ready);
          const geometry = await page.evaluate(() => {
            const button = document
              .getElementById("uploadMedia")
              .getBoundingClientRect();
            const heading = document
              .getElementById("uploadHeading")
              .getBoundingClientRect();
            const label = document
              .querySelector(".upload-tagline")
              .getBoundingClientRect();
            return {
              overflow: document.documentElement.scrollWidth > innerWidth,
              buttonVisible: button.top >= 0 && button.bottom <= innerHeight,
              textSeparated: heading.bottom <= label.top + 1,
            };
          });
          assert.deepEqual(
            geometry,
            { overflow: false, buttonVisible: true, textSeparated: true },
            JSON.stringify(viewport),
          );
          const access = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          assert.deepEqual(
            access.violations.map((violation) => ({
              id: violation.id,
              targets: violation.nodes.map((node) => ({
                target: node.target,
                reason: node.failureSummary,
              })),
            })),
            [],
            JSON.stringify(viewport),
          );
          if (!initial.reduced)
            await page.screenshot({
              path: path.join(
                work,
                `home-cinema-${viewport.width}x${viewport.height}.png`,
              ),
              fullPage: true,
            });
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await clickMenu(page, "Visual credits");
        await page.waitForSelector("#homeCreditsBody li");
        assert.equal(await page.locator("#homeCreditsBody li").count(), 12);
        await page.click("#homeCreditsClose");
        if (!initial.reduced) {
          await page.bringToFront();
          await page.waitForFunction(
            () =>
              !document.hidden &&
              !document.getElementById("installInfo").open &&
              !VibeHome.state.paused,
          );
          const seen = new Set();
          for (let index = 0; index < 12; index++) {
            await page.waitForFunction(
              () => VibeHome.state && !VibeHome.state.loading,
            );
            const before = await page.evaluate(() => VibeHome.state.theme);
            seen.add(before);
            await page.waitForFunction(() => {
              const video = document.getElementById("homeReel");
              return video.readyState >= 2 && video.currentTime > 0.15;
            });
            assert.equal(
              await page.evaluate(() => VibeHome.advance()),
              true,
              JSON.stringify(
                await page.evaluate(() => ({
                  state: VibeHome.state,
                  hidden: document.hidden,
                })),
              ),
            );
            await page.waitForFunction(
              (theme) => VibeHome.state.theme !== theme,
              before,
            );
          }
          assert.equal(seen.size, 12);
          const selected = await page.evaluate(() =>
            VibeHome.scenes.find((scene) => scene.id === VibeHome.state.theme),
          );
          await page.click("#tryDemo");
          await waitForCreation(page);
          assert.equal(
            await page.locator(".auto-error").count(),
            0,
            (await page.locator(".auto-error").allTextContents()).join(" "),
          );
          assert.equal(await page.evaluate(() => VibeHome.state), null);
          assert.equal(
            await page.evaluate(() => VibeAuto.session.options.demo),
            true,
          );
          assert.equal(
            await page.evaluate(() => VibeAuto.session.output.project.style),
            selected.style,
          );
          assert.equal(
            await page.locator("#autoVideo").evaluate((video) => video.muted),
            true,
          );
          assert(
            await page.evaluate(
              () => VibeAuto.session.output.levels.rms > 0.01,
            ),
          );
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(external, []);
        await context.close();
        results.push({
          homeLifecycle: true,
          reducedMotion,
          economy,
          accessibleViewports: 5,
          scenes: initial.reduced ? "static" : 12,
          realMutedDemo: !initial.reduced,
        });
      }
      const fallback = await browser.newContext({ serviceWorkers: "block" });
      await fallback.route("**/home/*.mp4", (route) =>
        route.fulfill({ status: 503, body: "Preview unavailable" }),
      );
      await fallback.route("**/music/*.mp3", (route) =>
        route.fulfill({ status: 503, body: "Sound unavailable" }),
      );
      const fallbackPage = await fallback.newPage();
      await fallbackPage.goto(base);
      await fallbackPage.waitForFunction(
        () => VibeHome.state && !VibeHome.state.loading,
      );
      assert.equal(
        await fallbackPage.locator("#uploadMedia").isEnabled(),
        true,
      );
      await fallbackPage.click("#homeSound");
      await fallbackPage.waitForFunction(() => !VibeHome.state.sound);
      assert.match(
        await fallbackPage.locator("#homeStatus").innerText(),
        /Sound preview unavailable/,
      );
      assert.equal(
        await fallbackPage.locator("#uploadMedia").isEnabled(),
        true,
      );
      await clickMenu(fallbackPage, "Music");
      assert.equal(await fallbackPage.evaluate(() => VibeHome.state), null);
      await fallback.close();
      if (process.env.STUDIO_CHECK === "home") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (
      !process.env.STUDIO_CHECK ||
      process.env.STUDIO_CHECK === "enhancement"
    ) {
      checking("on-device portrait enhancement and safe model fallback");
      const context = await browser.newContext({
        viewport: { width: 390, height: 900 },
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(base);
      await page.click("#uploadMedia");
      await page.setInputFiles(
        "#files",
        path.join(root, "scripts/fixtures/astronaut.png"),
      );
      await waitForCreation(page);
      assert.equal(
        await page.locator(".auto-error").count(),
        0,
        (await page.locator(".auto-error").allTextContents()).join(" "),
      );
      const portrait = await page.evaluate(() => ({
        faces: batch[0].faces.length,
        subject: batch[0].subjectDetection,
        style: VibeAuto.session.plan.style.id,
        fit: VibeAuto.session.output.project.framing,
        audio: VibeAuto.session.output.levels.rms,
        measuredFrom: VibeAuto.session.output.levels.source,
        review: VibeAuto.session.output.review.passed,
      }));
      assert.equal(portrait.faces, 1);
      assert.equal(portrait.subject, "verified");
      assert.equal(portrait.style, "cinematic");
      assert.equal(portrait.fit, "cover");
      assert(portrait.audio > 0.01 && portrait.review);
      assert.equal(portrait.measuredFrom, "encoded output");
      const security = await page.evaluate(async () => ({
        main: (await fetch("./")).headers.get("Content-Security-Policy"),
        worker: (await fetch("enhance-worker.js")).headers.get(
          "Content-Security-Policy",
        ),
        mainRuntimeAbsent: typeof window.cv === "undefined",
      }));
      assert(!security.main.includes("'unsafe-eval'"));
      assert(
        security.worker.includes("connect-src 'none'") &&
          security.mainRuntimeAbsent,
      );
      const verifiedTracks = await page.evaluate(async () =>
        Promise.all(
          beds.map(async (_, index) =>
            VibeStudio.verifyMusic(
              index,
              await (await fetch(`music/${index}.mp3`)).arrayBuffer(),
            ),
          ),
        ),
      );
      assert.equal(verifiedTracks.length, 20);
      assert(verifiedTracks.every((track) => track.verified));
      await createAnother(page);
      await page.click("#uploadMedia");
      await page.setInputFiles("#files", shakyVideoFile);
      await waitForCreation(page);
      assert.equal(
        await page.locator(".auto-error").count(),
        0,
        (await page.locator(".auto-error").allTextContents()).join(" "),
      );
      const stabilization = await page.evaluate(() => ({
        status: VibeAuto.session.output.project.clips[0].stabilizationStatus,
        points: VibeAuto.session.output.project.clips[0].stabilization?.length,
        sync: VibeAuto.session.output.metadata.sync,
        width: VibeAuto.session.output.metadata.width,
        height: VibeAuto.session.output.metadata.height,
        duration: VibeAuto.session.output.project.clips[0].duration,
        panX: VibeAuto.session.output.project.clips[0].panX,
        panY: VibeAuto.session.output.project.clips[0].panY,
      }));
      assert.equal(stabilization.status, "applied");
      assert(stabilization.points >= 6);
      assert(
        stabilization.sync.startDrift <= 0.25 &&
          stabilization.sync.endDrift <= 0.25,
      );
      const downloadEvent = page.waitForEvent("download");
      await page.click("#downloadMix");
      const download = await downloadEvent;
      const stabilizedFile = path.join(
        work,
        `stabilized${path.extname(download.suggestedFilename())}`,
      );
      await download.saveAs(stabilizedFile);
      const cv = await require("@techstark/opencv-js");
      const motionEngine = require("../public/enhance.js").create(cv);
      const measureMotion = (file, crop = "") => {
        const bytes = execFileSync(
          "ffmpeg",
          [
            "-nostdin",
            "-v",
            "error",
            "-ss",
            "0.6",
            "-i",
            file,
            "-t",
            String(Math.max(0.5, stabilization.duration - 1.2)),
            "-vf",
            `${crop}fps=8,scale=192:144`,
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "pipe:1",
          ],
          { maxBuffer: 16 * 1024 * 1024 },
        );
        const stride = 192 * 144 * 4;
        const motions = [];
        for (let index = 1; (index + 1) * stride <= bytes.length; index++) {
          const before = {
            width: 192,
            height: 144,
            data: bytes.subarray((index - 1) * stride, index * stride),
          };
          const after = {
            ...before,
            data: bytes.subarray(index * stride, (index + 1) * stride),
          };
          const movement = motionEngine.motion(before, after);
          if (movement) motions.push(Math.hypot(movement.x, movement.y));
        }
        assert(motions.length >= 8, `Only ${motions.length} measurable frames`);
        return motions.reduce((sum, value) => sum + value, 0) / motions.length;
      };
      const fillScale =
        Math.max(stabilization.width / 320, stabilization.height / 240) * 1.06;
      const cropWidth = Math.floor(stabilization.width / fillScale / 2) * 2;
      const cropHeight = Math.floor(stabilization.height / fillScale / 2) * 2;
      const cropLeft = Math.floor(
        ((320 - cropWidth) * (1 - stabilization.panX)) / 2,
      );
      const cropTop = Math.floor(
        ((240 - cropHeight) * (1 - stabilization.panY)) / 2,
      );
      const sourceMotion = measureMotion(
        shakyVideoFile,
        `crop=${cropWidth}:${cropHeight}:${cropLeft}:${cropTop},`,
      );
      const exportedMotion = measureMotion(stabilizedFile);
      motionEngine.close();
      assert(
        exportedMotion < sourceMotion * 0.85,
        JSON.stringify({ sourceMotion, exportedMotion }),
      );
      assert.deepEqual(errors, []);
      await context.close();
      const fallback = await browser.newContext({ serviceWorkers: "block" });
      await fallback.route("**/face-detection.onnx", (route) =>
        route.fulfill({ status: 200, body: "invalid model" }),
      );
      const fallbackPage = await fallback.newPage();
      await fallbackPage.goto(base);
      await fallbackPage.click("#uploadMedia");
      await fallbackPage.setInputFiles(
        "#files",
        path.join(publicRoot, "Peaks.jpg"),
      );
      await waitForCreation(fallbackPage);
      assert.equal(
        await fallbackPage.evaluate(() => batch[0].subjectDetection),
        "unavailable",
      );
      assert.equal(
        await fallbackPage.evaluate(
          () => VibeAuto.session.output.review.passed,
        ),
        true,
      );
      await fallback.close();
      results.push({
        portrait,
        stabilization: { ...stabilization, sourceMotion, exportedMotion },
        verifiedSoundtracks: 20,
        tamperedModelFallback: true,
      });
      if (process.env.STUDIO_CHECK === "enhancement") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (
      !process.env.STUDIO_CHECK ||
      process.env.STUDIO_CHECK === "permission"
    ) {
      checking("one-upload automatic creation");
      for (const width of [1440, 390]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          serviceWorkers: "block",
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(base);
        assert.equal(await page.locator("#app select").count(), 0);
        assert.equal(await page.locator("#app input").count(), 0);
        assert.equal(await page.locator("#appMenu").getAttribute("open"), null);
        assert.equal(await page.locator("#homeRights").count(), 0);
        assert.match(
          await page.locator("#uploadNotice").innerText(),
          /permission/,
        );
        assert.equal(
          await page.evaluate(() => VibeAuto.preferences().consent),
          false,
        );
        await page.screenshot({
          path: path.join(work, `home-${width}.png`),
          fullPage: true,
        });
        const chooser = page.waitForEvent("filechooser");
        await page.click("#uploadMedia");
        await (await chooser).setFiles(path.join(publicRoot, "Peaks.jpg"));
        await page.waitForSelector("#autoStages:not([hidden])");
        assert.equal(await page.locator("#autoRights").isVisible(), false);
        assert.equal(await page.locator("#autoRightsContinue").count(), 0);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
        const accessibility = await new AxeBuilder({ page })
          .include("#app")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        assert.deepEqual(
          accessibility.violations.map((violation) => ({
            id: violation.id,
            targets: violation.nodes.map((node) => node.target),
          })),
          [],
        );
        await page.screenshot({
          path: path.join(work, `permission-${width}.png`),
          fullPage: true,
        });
        await waitForCreation(page);
        assert.equal(
          await page.locator(".auto-error").count(),
          0,
          (await page.locator(".auto-error").allTextContents()).join(" "),
        );
        assert.equal(
          await page.evaluate(() => VibeAuto.session.output.review.passed),
          true,
        );
        await page.waitForFunction(() => {
          const video = document.getElementById("autoVideo");
          return video.videoWidth > 0 && video.videoHeight > 0;
        });
        const geometry = await page.locator("#autoVideo").evaluate((video) => {
          const bounds = video.getBoundingClientRect();
          return {
            shown: bounds.width / bounds.height,
            encoded: video.videoWidth / video.videoHeight,
          };
        });
        assert(
          Math.abs(geometry.shown - geometry.encoded) < 0.01,
          JSON.stringify(geometry),
        );
        await page.locator("#autoVideo").evaluate((video) => {
          video.pause();
          video.currentTime = video.duration - 0.12;
        });
        await page.locator("#autoVideo").evaluate((video) => video.play());
        await page.waitForFunction(() => {
          const video = document.getElementById("autoVideo");
          return (
            video.paused && video.currentTime === 0 && video.readyState >= 1
          );
        });
        assert(await page.locator("#autoVideo").getAttribute("poster"));
        assert.equal(
          await page.locator("#autoAdjust").getAttribute("open"),
          null,
        );
        assert.equal(await page.locator(".auto-actions > *").count(), 4);
        assert.equal(await page.locator(".auto-adjust-grid select").count(), 3);
        await page.fill("#autoCaption", "My retained caption");
        const original = await page.evaluate(() => ({
          id: VibeAuto.session.versionId,
          url: VibeAuto.session.output.url,
          style: VibeAuto.session.plan.style.id,
          bed: VibeAuto.session.output.project.audio.bed,
        }));
        assert.equal(
          await page.evaluate(
            () => VibeAuto.session.output.project.audio.silent,
          ),
          false,
        );
        assert(
          await page.evaluate(() => VibeAuto.session.output.levels.rms > 0.01),
        );
        await page.click("#autoRegenerate");
        await page.waitForSelector("#autoStages");
        await waitForCreation(page);
        assert.equal(
          await page.locator(".auto-error").count(),
          0,
          (await page.locator(".auto-error").allTextContents()).join(" "),
        );
        const regenerated = await page.evaluate(() => ({
          versions: VibeAuto.session.versions.length,
          style: VibeAuto.session.plan.style.id,
          bed: VibeAuto.session.output.project.audio.bed,
        }));
        assert.equal(regenerated.versions, 2);
        assert.notEqual(regenerated.style, original.style);
        assert.notEqual(regenerated.bed, original.bed);
        assert.equal(
          await page.evaluate(
            () => VibeAuto.session.output.project.audio.silent,
          ),
          false,
        );
        assert(
          await page.evaluate(() => VibeAuto.session.output.levels.rms > 0.01),
        );
        await page.selectOption("#autoVersion", original.id);
        assert.equal(
          await page.locator("#autoCaption").inputValue(),
          "My retained caption",
        );
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        await page.waitForFunction(
          () => document.getElementById("autoVideo").readyState >= 2,
        );
        await page.click("#autoRegenerate");
        await page.waitForSelector("#autoCancel");
        await page.click("#autoCancel");
        await page.waitForSelector("#autoVideo");
        assert.equal(
          await page.evaluate(() => VibeAuto.session.versions.length),
          2,
        );
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        await page.screenshot({
          path: path.join(work, `result-${width}.png`),
          fullPage: true,
        });
        {
          await createAnother(page);
          assert.equal(await page.locator("#homeRights").count(), 0);
          const nextChooser = page.waitForEvent("filechooser");
          await page.click("#uploadMedia");
          await (
            await nextChooser
          ).setFiles(path.join(publicRoot, "Peaks.jpg"));
          await page.waitForSelector("#autoStages:not([hidden])");
          assert.equal(await page.locator("#autoRights").isVisible(), false);
          await waitForCreation(page);
          assert.equal(
            await page.evaluate(() => VibeAuto.session.output.review.passed),
            true,
          );
        }
        assert.deepEqual(errors, []);
        results.push({
          permissionWidth: width,
          uploadNotice: true,
          noPostUploadInput: true,
          regenerationPreservesVersions: true,
          cancellationPreservesOutput: true,
          duplicatePromptSkipped: true,
          accessibilityViolations: 0,
        });
        await context.close();
      }
      if (process.env.STUDIO_CHECK === "permission") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (!process.env.STUDIO_CHECK || process.env.STUDIO_CHECK === "journeys") {
      checking("default multi-photo, multi-video and mixed uploads");
      const largePhoto = path.join(work, "large-beach.jpg");
      execFileSync("ffmpeg", [
        "-nostdin",
        "-v",
        "error",
        "-i",
        path.join(publicRoot, "Beach.jpg"),
        "-vf",
        "scale=4096:3072",
        "-frames:v",
        "1",
        largePhoto,
      ]);
      const frozenFile = path.join(work, "frozen.webm");
      execFileSync("ffmpeg", [
        "-nostdin",
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=red:size=320x240:rate=24",
        "-t",
        "4",
        "-c:v",
        "libvpx-vp9",
        frozenFile,
      ]);
      for (const [name, inputs] of [
        ["photos", [path.join(publicRoot, "Peaks.jpg"), largePhoto]],
        ["videos", [videoFile, aacVideoFile]],
        [
          "mixed",
          [
            path.join(publicRoot, "City.jpg"),
            videoFile,
            path.join(publicRoot, "Beach.jpg"),
          ],
        ],
      ]) {
        const context = await browser.newContext({
          viewport: { width: name === "mixed" ? 390 : 1440, height: 1000 },
          serviceWorkers: "block",
          reducedMotion: name === "mixed" ? "reduce" : "no-preference",
        });
        const page = await context.newPage();
        const errors = [];
        const external = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("request", (request) => {
          if (/^https?:/.test(request.url()) && !request.url().startsWith(base))
            external.push(request.url());
        });
        await page.goto(base);
        if (name === "photos") {
          await page.evaluate(
            (files) => {
              const transfer = new DataTransfer();
              for (const file of files)
                transfer.items.add(
                  new File(
                    [
                      Uint8Array.from(atob(file.data), (character) =>
                        character.charCodeAt(0),
                      ),
                    ],
                    file.name,
                    { type: "image/jpeg" },
                  ),
                );
              document.dispatchEvent(
                new DragEvent("drop", {
                  bubbles: true,
                  dataTransfer: transfer,
                }),
              );
            },
            inputs.map((file) => ({
              name: path.basename(file),
              data: fs.readFileSync(file).toString("base64"),
            })),
          );
        } else {
          const chooser = page.waitForEvent("filechooser");
          await page.click("#uploadMedia");
          await (await chooser).setFiles(inputs);
        }
        await waitForCreation(page);
        assert.equal(
          await page.locator(".auto-error").count(),
          0,
          (await page.locator(".auto-error").allTextContents()).join(" "),
        );
        const output = await page.evaluate(() => ({
          clips: VibeAuto.session.output.project.clips.map((clip) => ({
            kind: clip.kind,
            animation: clip.animation,
            transition: clip.transition,
            parallax: !!clip.parallax,
            duration: clip.duration,
            capacity: VibeReel.capacity(clip),
          })),
          passed: VibeAuto.session.output.review.passed,
          audio: VibeAuto.session.output.levels,
          bytes: VibeAuto.session.output.file.size,
          consent: VibeAuto.preferences().consent,
          saved: localStorage.getItem("vibesync-preferences"),
        }));
        assert(
          output.passed && output.audio.rms > 0.01 && output.bytes > 10000,
        );
        assert.equal(output.clips.length, inputs.length);
        assert(
          output.clips.every((clip) => clip.duration <= clip.capacity + 0.001),
        );
        assert.equal(output.consent, false);
        assert.equal(output.saved, null);
        if (name === "photos") {
          const proxy = await page.evaluate(() => {
            const item = batch.find((media) => media.sourceDimensions);
            return {
              source: item.sourceDimensions,
              width: item.el.naturalWidth,
              bytes: item.file.size,
              url: item.proxyUrl,
            };
          });
          assert.deepEqual(proxy.source, { width: 4096, height: 3072 });
          assert.equal(proxy.width, 2048);
          assert.equal(proxy.bytes, fs.statSync(largePhoto).size);
          await page.evaluate((url) => {
            window.testProxyUrl = url;
          }, proxy.url);
        }
        if (name === "mixed")
          assert(
            output.clips.every(
              (clip) =>
                clip.animation === "none" &&
                clip.transition === "cut" &&
                !clip.parallax,
            ),
          );
        const downloadEvent = page.waitForEvent("download");
        await page.click("#downloadMix");
        const download = await downloadEvent;
        const file = path.join(
          work,
          `${name}${path.extname(download.suggestedFilename())}`,
        );
        await download.saveAs(file);
        const decoding = spawnSync(
          "ffmpeg",
          ["-nostdin", "-v", "error", "-i", file, "-f", "null", "-"],
          { encoding: "utf8" },
        );
        assert.equal(decoding.status, 0, decoding.stderr);
        const accessibility = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        assert.deepEqual(
          accessibility.violations.map((violation) => ({
            id: violation.id,
            targets: violation.nodes.map((node) => node.target),
          })),
          [],
        );
        await page.screenshot({
          path: path.join(work, `${name}-result.png`),
          fullPage: true,
        });
        if (name === "videos") {
          const freeze = await page.evaluate(async (data) => {
            const media = batch[0];
            const renderer = new VibeStudio.Renderer(
              document.createElement("canvas"),
              [media],
            );
            const project = VibeDirector.plan(VibeAuto.describe([media]), {
              seconds: 2,
              beds,
            }).project;
            project.clips[0].in = 0;
            project.clips[0].out = 3;
            const file = new File(
              [
                Uint8Array.from(atob(data), (character) =>
                  character.charCodeAt(0),
                ),
              ],
              "frozen.webm",
              { type: "video/webm" },
            );
            try {
              return await VibeAuto.sampleMotion(file, project, renderer);
            } finally {
              await renderer.close();
            }
          }, fs.readFileSync(frozenFile).toString("base64"));
          assert.equal(freeze.checked, 1);
          assert.equal(freeze.frozen, 1);
        }
        if (name === "photos") {
          for (let index = 0; index < 3; index++) {
            await page.click("#autoRegenerate");
            await page.waitForSelector("#autoStages");
            await waitForCreation(page);
            assert.equal(
              await page.locator(".auto-error").count(),
              0,
              (await page.locator(".auto-error").allTextContents()).join(" "),
            );
          }
          assert.equal(
            await page.evaluate(() => VibeAuto.session.versions.length),
            4,
          );
          await page.click("#autoRegenerate");
          assert.match(
            await page.locator("#shareStatus").innerText(),
            /Version storage is full/,
          );
          assert.equal(await page.locator("#autoVideo").count(), 1);
          page.once("dialog", (dialog) => dialog.accept());
          await page.click("#autoRemoveVersion");
          assert.equal(
            await page.evaluate(() => VibeAuto.session.versions.length),
            3,
          );
          const retained = await page
            .locator("#downloadMix")
            .getAttribute("href");
          await clickMenu(page, "Preferences");
          await page.check("#homeLearn");
          await clickMenu(page, "Create");
          assert.equal(
            await page.locator("#downloadMix").getAttribute("href"),
            retained,
          );
          await page.click("#downloadMix");
          assert.equal(
            await page.evaluate(
              () => VibeAuto.preferences().summary().accepted,
            ),
            1,
          );
          await clickMenu(page, "Preferences");
          await page.click("#forgetPreferences");
          assert.equal(
            await page.evaluate(() =>
              localStorage.getItem("vibesync-preferences"),
            ),
            null,
          );
          await clickMenu(page, "Create");
          assert.equal(
            await page.locator("#downloadMix").getAttribute("href"),
            retained,
          );
          await createAnother(page);
          assert.equal(
            await page.evaluate(async () => {
              const image = new Image();
              image.src = window.testProxyUrl;
              try {
                await image.decode();
                return false;
              } catch {
                return true;
              }
            }),
            true,
          );
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(external, []);
        results.push({
          workflow: name,
          noPostUploadInput: true,
          clips: output.clips.length,
          encodedAudioRms: output.audio.rms,
          independentlyDecoded: true,
          accessibilityViolations: 0,
        });
        await context.close();
      }
      if (process.env.STUDIO_CHECK === "journeys") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (!process.env.STUDIO_CHECK || process.env.STUDIO_CHECK === "platform") {
      checking("selected-song preparation and licensed audio import");
      for (const width of [1440, 390]) {
        const context = await browser.newContext({
          viewport: { width, height: 960 },
          serviceWorkers: "block",
        });
        const page = await context.newPage();
        const errors = [];
        const external = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("request", (request) => {
          if (/^https?:/.test(request.url()) && !request.url().startsWith(base))
            external.push(request.url());
        });
        await page.goto(base);
        await page.click("#uploadMedia");
        await page.setInputFiles("#files", path.join(publicRoot, "Peaks.jpg"));
        await waitForCreation(page);
        const original = await page.evaluate(() => ({
          id: VibeAuto.session.versionId,
          url: VibeAuto.session.output.url,
          clips: VibeAuto.session.output.project.clips,
        }));
        await clickMenu(page, "Music");
        await page.locator('[data-collection="Bollywood"]').click();
        await page.locator('[data-catalog-song="10"]').click();
        await page.waitForSelector("#preparePlatformSong");
        assert.equal(
          await page.evaluate(() => VibeAuto.session.output.url),
          original.url,
        );
        await page.click("#preparePlatformSong");
        await page.waitForSelector("#autoStages");
        await waitForCreation(page);
        assert.equal(
          await page.evaluate(
            () => VibeAuto.session.output.project.audio.silent,
          ),
          true,
        );
        assert.equal(
          await page.evaluate(() => VibeAuto.session.platformSong),
          10,
        );
        assert.equal(
          await page.evaluate(() => VibeAuto.session.output.levels.rms),
          0,
        );
        assert.deepEqual(
          await page.evaluate(() => VibeAuto.session.output.project.clips),
          original.clips,
        );
        assert.match(
          await page.locator("#autoSongHandoff").innerText(),
          /Silent Reel ready/,
        );
        await page.evaluate(() => {
          navigator.clipboard.writeText = async (text) => {
            window.copiedSong = text;
          };
        });
        await page.click("#copyPlatformSong");
        assert.match(
          await page.evaluate(() => window.copiedSong),
          /Ilahi.*Arijit Singh/,
        );
        const chooser = page.waitForEvent("filechooser");
        await page.click("#useLicensedSong");
        await (await chooser).setFiles(audioFile);
        await page.waitForSelector("#autoStages");
        await waitForCreation(page);
        assert(
          await page.evaluate(
            () => !!VibeAuto.session.output.project.audio.assetId,
          ),
        );
        assert(
          await page.evaluate(() => VibeAuto.session.output.levels.rms > 0.01),
        );
        assert.equal(
          await page.evaluate(() => VibeAuto.session.versions.length),
          3,
        );
        await page.selectOption("#autoVersion", original.id);
        assert.equal(
          await page.locator("#downloadMix").getAttribute("href"),
          original.url,
        );
        await createAnother(page);
        await clickMenu(page, "Music");
        assert.match(
          await page.locator("#preparePlatformSong").innerText(),
          /Upload media/,
        );
        const cancelled = page.waitForEvent("filechooser");
        await page.click("#preparePlatformSong");
        await cancelled;
        await page
          .locator("#files")
          .evaluate((input) => input.dispatchEvent(new Event("cancel")));
        assert.equal(await page.evaluate(() => pendingPlatformMusic), null);
        const upload = page.waitForEvent("filechooser");
        await page.click("#preparePlatformSong");
        await (await upload).setFiles(path.join(publicRoot, "Peaks.jpg"));
        await waitForCreation(page);
        assert.equal(
          await page.evaluate(
            () => VibeAuto.session.output.project.audio.silent,
          ),
          true,
        );
        assert.equal(
          await page.evaluate(() => VibeAuto.session.platformSong),
          10,
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        const accessibility = await new AxeBuilder({ page })
          .include("#app")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        assert.deepEqual(
          accessibility.violations.map((violation) => ({
            id: violation.id,
            targets: violation.nodes.map((node) => node.target),
          })),
          [],
        );
        await page.locator("#autoVideo").evaluate(async (video) => {
          video.pause();
          await VibeStudio.mediaReady(video, "seeked", () => {
            video.currentTime = 1;
          });
        });
        await page.waitForFunction(() => {
          const video = document.getElementById("autoVideo");
          return (
            !video.seeking &&
            video.readyState >= 2 &&
            Math.abs(video.currentTime - 1) < 0.05
          );
        });
        const frameSpread = await page
          .locator("#autoVideo")
          .evaluate((video) => {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 32;
            const graphics = canvas.getContext("2d");
            graphics.drawImage(video, 0, 0, 32, 32);
            const pixels = graphics.getImageData(0, 0, 32, 32).data;
            const light = [];
            for (let index = 0; index < pixels.length; index += 4)
              light.push(
                (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 3,
              );
            return Math.max(...light) - Math.min(...light);
          });
        assert(
          frameSpread > 30,
          "The prepared Reel preview must contain the actual image, not a flat frame",
        );
        await page.screenshot({
          path: path.join(work, `platform-song-${width}.png`),
          fullPage: true,
        });
        assert.deepEqual(errors, []);
        assert.deepEqual(external, []);
        results.push({
          platformSongWidth: width,
          selectionHasNextAction: true,
          originalPreserved: true,
          silentPlatformVersion: true,
          licensedAudioEmbedded: true,
          selectedBeforeUpload: true,
          externalAudioRequests: 0,
        });
        await context.close();
      }
      if (process.env.STUDIO_CHECK === "platform") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (!process.env.STUDIO_CHECK || process.env.STUDIO_CHECK === "catalog") {
      checking("Indian and Bollywood catalog");
      for (const width of [1440, 390]) {
        const context = await browser.newContext({
          viewport: { width, height: 960 },
          serviceWorkers: "block",
        });
        const page = await context.newPage();
        const errors = [];
        const external = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.addInitScript(
          (dark) => localStorage.setItem("dark", String(dark)),
          width < 500,
        );
        await page.route("**/*", (route) => {
          const url = route.request().url();
          if (/^https?:/.test(url) && !url.startsWith(base)) {
            external.push(url);
            return route.abort();
          }
          return route.continue();
        });
        await page.goto(base);
        await clickMenu(page, "Music");
        assert.equal(await page.locator("[data-catalog-id]").count(), 21);
        assert.equal(await page.evaluate(() => batch.length), 0);
        await page.locator('[data-collection="Bollywood"]').click();
        assert.equal(await page.locator("[data-catalog-id]").count(), 6);
        assert.match(await page.locator("#catalogSongs").innerText(), /Ilahi/);
        await page.fill("#catalogSearch", "ballywood Arijit");
        assert.equal(await page.locator("[data-catalog-id]").count(), 1);
        await page
          .getByRole("button", {
            name: "Choose for platform: Ilahi",
            exact: true,
          })
          .click();
        assert.equal(await page.evaluate(() => selectedPlatformSong()), 10);
        await page.reload();
        assert.equal(
          await page.locator("#catalogSearch").inputValue(),
          "ballywood Arijit",
        );
        assert.equal(await page.locator("[data-catalog-id]").count(), 1);
        assert.match(
          await page.locator("#catalogSelection").innerText(),
          /Ilahi/,
        );
        await page.click("#catalogReset");
        await page.locator('[data-collection="Regional"]').click();
        await page.selectOption("#catalogLanguage", "Telugu");
        assert.equal(await page.locator("[data-catalog-id]").count(), 3);
        assert.match(
          await page.locator("#catalogSongs").innerText(),
          /Naatu Naatu/,
        );
        await page.fill("#catalogSearch", "not-in-the-catalog-7319");
        assert.equal(await page.locator("[data-catalog-id]").count(), 0);
        assert.match(
          await page.locator("#catalogSongs").innerText(),
          /No matching songs/,
        );
        await page.click("#catalogReset");
        const accessibility = await new AxeBuilder({ page })
          .include("#app")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        assert.deepEqual(
          accessibility.violations.map((violation) => ({
            id: violation.id,
            targets: violation.nodes.map((node) => node.target),
          })),
          [],
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
        await page.locator('[data-collection="Bollywood"]').click();
        await page.screenshot({
          path: path.join(work, `bollywood-${width}.png`),
          fullPage: true,
        });
        assert.deepEqual(errors, []);
        assert.deepEqual(external, []);
        results.push({
          catalogWidth: width,
          indian: 21,
          bollywood: 6,
          regional: 15,
          directAccess: true,
          reloadPreserved: true,
          accessibilityViolations: 0,
        });
        await context.close();
      }
      if (process.env.STUDIO_CHECK === "catalog") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (!process.env.STUDIO_CHECK || process.env.STUDIO_CHECK === "audio") {
      checking("original source audio");
      for (const input of [videoFile, aacVideoFile]) {
        console.log(`Source-audio fixture: ${path.basename(input)}`);
        const context = await browser.newContext({ serviceWorkers: "block" });
        const page = await context.newPage();
        await page.goto(base);
        await clickMenu(page, "Music");
        const chooser = page.waitForEvent("filechooser");
        await page
          .getByRole("button", { name: "Open studio", exact: true })
          .click();
        await (await chooser).setFiles(input);
        try {
          await page.waitForFunction(() => !!window.reelEditor?.renderer.audio);
        } catch (error) {
          console.error(
            "Studio readiness:",
            await page.evaluate(() => ({
              note: document.getElementById("note")?.textContent,
              context: window.reelEditor?.renderer.context.state,
              media: batch.map((item) => ({
                video: item.video,
                duration: item.el.duration,
                ready: item.el.readyState,
              })),
              codecs: {
                video: typeof VideoDecoder,
                audio: typeof AudioDecoder,
              },
            })),
          );
          throw error;
        }
        for (const [id, value] of [
          ["gainMix", "0"],
          ["originalVolume", "100"],
        ])
          await page.locator(`#${id}`).evaluate((element, value) => {
            element.value = value;
            element.dispatchEvent(new Event("change", { bubbles: true }));
          }, value);
        await page.fill("#seconds", "2");
        await page.locator("#seconds").press("Tab");
        await page.check("#rights");
        const downloading = page.waitForEvent("download");
        await page.click("#renderMix");
        const download = await downloading;
        const output = path.join(
          work,
          path.basename(input) +
            "-original-audio" +
            path.extname(download.suggestedFilename()),
        );
        await download.saveAs(output);
        const pcm = execFileSync("ffmpeg", [
          "-nostdin",
          "-v",
          "error",
          "-i",
          output,
          "-map",
          "0:a:0",
          "-ss",
          "0.6",
          "-t",
          "0.7",
          "-ar",
          "8000",
          "-ac",
          "1",
          "-f",
          "f32le",
          "pipe:1",
        ]);
        let energy = 0;
        for (let offset = 0; offset < pcm.length; offset += 4)
          energy += pcm.readFloatLE(offset) ** 2;
        const rms = Math.sqrt(energy / (pcm.length / 4));
        assert(
          rms > 0.02,
          `Original video audio is missing with music muted: RMS ${rms}`,
        );
        results.push({
          originalVideoAudio: true,
          input: path.extname(input),
          musicMuted: true,
          decodedRms: rms,
        });
        await context.close();
      }
      if (process.env.STUDIO_CHECK === "audio") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    if (
      !process.env.STUDIO_CHECK ||
      ["auto", "quality"].includes(process.env.STUDIO_CHECK)
    ) {
      const context = await browser.newContext({ serviceWorkers: "block" });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(base);
      checking("quality and lifecycle recovery");
      await clickMenu(page, "Toggle theme");
      const failure = await page.evaluate(async () => {
        await loadMedia(["Peaks.jpg"]);
        VibeAuto.setRights(true);
        window.originalQualityReview = VibeDirector.review;
        window.nativeDeliveries = 0;
        window.deviceDelivery = async () => {
          window.nativeDeliveries++;
        };
        VibeDirector.review = (measurements) => ({
          ...window.originalQualityReview(measurements),
          passed: false,
          failed: ["video"],
        });
        await VibeAuto.start(batch, { seconds: 1 });
        return {
          error: document.querySelector(".auto-error")?.textContent,
          download: !!document.getElementById("downloadMix"),
          preview: !!document.getElementById("autoVideo"),
          deliveries: window.nativeDeliveries,
          output: !!VibeAuto.session?.output,
          retainedMedia: batch.length,
        };
      });
      assert.match(failure.error, /Quality check failed.*Rendered picture/);
      assert.equal(failure.download, false);
      assert.equal(failure.preview, false);
      assert.equal(failure.output, false);
      assert.equal(failure.deliveries, 0);
      assert.equal(failure.retainedMedia, 1);
      await page.evaluate(() => {
        VibeDirector.review = window.originalQualityReview;
        delete window.deviceDelivery;
      });
      await page.click("#autoRetry");
      await page.waitForFunction(
        () =>
          !!document.getElementById("autoVideo") ||
          !!document.querySelector(".auto-error"),
      );
      assert.equal(
        await page
          .locator(".auto-error")
          .allTextContents()
          .then((messages) => messages.join(" ")),
        "",
      );
      assert.equal(
        await page.evaluate(() => VibeAuto.session.output.review.passed),
        true,
      );
      const correction = await page.evaluate(async () => {
        const originalExport = VibeStudio.Renderer.prototype.export;
        const volumes = [];
        let reviews = 0;
        VibeStudio.Renderer.prototype.export = function (project, ...args) {
          volumes.push(project.audio.volume);
          return originalExport.call(this, project, ...args);
        };
        VibeDirector.review = (measurements) => {
          const review = window.originalQualityReview(measurements);
          return reviews++ === 0
            ? { ...review, passed: false, failed: ["clipping"] }
            : review;
        };
        try {
          await VibeAuto.start(batch, { seconds: 1 });
          return { volumes, passed: VibeAuto.session.output?.review.passed };
        } finally {
          VibeStudio.Renderer.prototype.export = originalExport;
          VibeDirector.review = window.originalQualityReview;
        }
      });
      assert.equal(correction.volumes.length, 2);
      assert(correction.volumes[1] < correction.volumes[0]);
      assert.equal(correction.passed, true);
      const encoderRecovery = await page.evaluate(async () => {
        const originalExport = VibeStudio.Renderer.prototype.export;
        let attempts = 0;
        VibeStudio.Renderer.prototype.export = function (...args) {
          if (!attempts++)
            return Promise.reject(
              Object.assign(new Error("Timing fixture"), {
                code: "RENDER_TIMING",
              }),
            );
          return originalExport.apply(this, args);
        };
        try {
          await VibeAuto.start(batch, { seconds: 1 });
          return {
            attempts,
            resolution: VibeAuto.session.output.project.resolution,
            passed: VibeAuto.session.output.review.passed,
          };
        } finally {
          VibeStudio.Renderer.prototype.export = originalExport;
        }
      });
      assert.deepEqual(encoderRecovery, {
        attempts: 2,
        resolution: 720,
        passed: true,
      });
      await musicOptions(page);
      await page.selectOption("#autoSongCollection", "Bollywood");
      assert.equal(
        await page.locator("#autoSongResults [data-song]").count(),
        6,
      );
      await page.selectOption("#autoSongCollection", "Indian");
      await page.click("#autoShowAllSongs");
      assert.equal(
        await page.locator("#autoSongResults [data-song]").count(),
        21,
      );
      await page.fill("#autoCaption", "My own caption stays with this edit.");
      await page.selectOption("#autoSongLanguage", "Hindi");
      await page.fill("#autoSongQuery", "Ilahi");
      assert.equal(await page.locator(".auto-songs li").count(), 1);
      await page.locator("[data-song]").click();
      assert.match(
        await page.locator("#autoSongSelection").innerText(),
        /Ilahi/,
      );
      const beforeMusic = await page.evaluate(
        () => VibeAuto.session.output.project,
      );
      const nextBed = (beforeMusic.audio.bed + 1) % 20;
      await page.click(`[data-listen="${nextBed}"]`);
      await page.waitForFunction(
        () =>
          !document.getElementById("autoListen").paused &&
          document.getElementById("autoListen").currentTime > 0.1,
      );
      await page.locator("#autoVideo").evaluate((element) => element.play());
      assert.equal(
        await page.locator("#autoListen").evaluate((element) => element.paused),
        true,
      );
      await page.click(`[data-use-bed="${nextBed}"]`);
      await page.waitForSelector("#autoVideo");
      const afterMusic = await page.evaluate(
        () => VibeAuto.session.output.project,
      );
      assert.deepEqual(afterMusic.clips, beforeMusic.clips);
      assert.equal(afterMusic.audio.bed, nextBed);
      assert.equal(await page.locator("#autoSeconds").inputValue(), "1");
      assert.equal(
        await page.locator("#autoCaption").inputValue(),
        "My own caption stays with this edit.",
      );
      await musicOptions(page);
      assert.match(
        await page.locator("#autoSongSelection").innerText(),
        /Ilahi/,
      );
      await openDetails(page, "autoMore");
      await page.click("#autoSaveProject");
      await page.waitForFunction(() =>
        document
          .getElementById("autoSaveStatus")
          .textContent.startsWith("Saved in Projects"),
      );
      const savedProject = await page.evaluate(
        async () => (await VibeStudio.drafts.list())[0],
      );
      assert.equal(
        savedProject.postCaption,
        "My own caption stays with this edit.",
      );
      assert.equal(savedProject.platformSong, 10);
      const retainedResult = await page.evaluate(
        () => VibeAuto.session.output.url,
      );
      await clickMenu(page, "Projects");
      await clickMenu(page, "Create");
      assert.equal(
        await page.locator("#autoVideo").getAttribute("src"),
        retainedResult,
      );
      assert.equal(
        await page.locator("#autoCaption").inputValue(),
        "My own caption stays with this edit.",
      );
      await musicOptions(page);
      assert.equal(await page.locator("#soundtrackOptions").isVisible(), true);
      await page
        .getByRole("button", { name: "Browse Bollywood catalog", exact: true })
        .click();
      assert.equal(await page.locator("[data-catalog-id]").count(), 6);
      await page
        .getByRole("button", {
          name: "Choose for platform: Kabira",
          exact: true,
        })
        .click();
      await clickMenu(page, "Create");
      assert.equal(
        await page.locator("#autoVideo").getAttribute("src"),
        retainedResult,
      );
      await musicOptions(page);
      assert.match(
        await page.locator("#autoSongSelection").innerText(),
        /Kabira/,
      );
      const framing = await page.evaluate(async () => {
        const source = document.createElement("canvas");
        source.width = 640;
        source.height = 240;
        const paint = source.getContext("2d");
        paint.fillStyle = "white";
        paint.fillRect(0, 0, 640, 240);
        paint.fillStyle = "red";
        paint.fillRect(0, 0, 120, 240);
        paint.fillStyle = "#00ff00";
        paint.fillRect(520, 0, 120, 240);
        const image = new Image();
        image.src = source.toDataURL();
        await image.decode();
        const renderer = new VibeStudio.Renderer(
          document.createElement("canvas"),
          [{ id: "edges", el: image }],
        );
        const plan = VibeDirector.plan([{ id: "edges", video: false }], {
          seconds: 1,
        });
        try {
          renderer.resize(plan.project);
          await renderer.render(plan.project, 0.5);
          const sample = (position) =>
            Array.from(
              renderer.graphics.getImageData(position, 320, 1, 1).data,
            );
          const whole = [sample(35), sample(325)];
          plan.project.clips[0].fit = "cover";
          await renderer.render(plan.project, 0.5);
          const corners = [
            [1, 1],
            [358, 1],
            [1, 638],
            [358, 638],
          ].map(([horizontal, vertical]) =>
            Array.from(
              renderer.graphics.getImageData(horizontal, vertical, 1, 1).data,
            ),
          );
          return { whole, cropped: [sample(35), sample(325)], corners };
        } finally {
          await renderer.close();
        }
      });
      assert(framing.whole[0][0] > 200 && framing.whole[0][1] < 50);
      assert(framing.whole[1][1] > 200 && framing.whole[1][0] < 50);
      assert(
        framing.cropped.every((pixel) => pixel[0] > 180 && pixel[1] > 180),
      );
      assert(
        framing.corners.every((pixel) => pixel[0] > 180 && pixel[1] > 180),
        "Fill-frame rendering must reach every corner without blurred or dark borders",
      );
      const interrupted = await page.evaluate(async () => {
        const originalExport = VibeStudio.Renderer.prototype.export;
        VibeStudio.Renderer.prototype.export = async function (
          project,
          format,
        ) {
          const exporting = originalExport.call(this, project, format);
          const timer = setInterval(() => {
            if (!this.recording) return;
            clearInterval(timer);
            Object.defineProperty(document, "hidden", {
              configurable: true,
              get: () => true,
            });
            document.dispatchEvent(new Event("visibilitychange"));
          }, 10);
          try {
            return await exporting;
          } finally {
            clearInterval(timer);
          }
        };
        try {
          await VibeAuto.start(batch, { seconds: 1 });
          return {
            error: document.querySelector(".auto-error")?.textContent,
            output: !!VibeAuto.session?.output,
          };
        } finally {
          delete document.hidden;
          VibeStudio.Renderer.prototype.export = originalExport;
        }
      });
      assert.match(interrupted.error, /interrupted/);
      assert.equal(interrupted.output, false);
      await page.evaluate(() => {
        VibeAuto.setRights(false);
        window.cancelledCreationSettled = false;
        VibeAuto.start(batch, { seconds: 1 }).then(() => {
          window.cancelledCreationSettled = true;
        });
      });
      await page.waitForSelector("#autoRights:not([hidden])");
      await page.click("#autoCancel");
      await page.waitForFunction(() => window.cancelledCreationSettled);
      await clickMenu(page, "Projects");
      assert.equal(
        (await page.locator("nav button.active").textContent()).trim(),
        "Projects",
      );
      const retained = await page.evaluate(
        () => getPreference("draftRetention") || "0",
      );
      const declined = page
        .waitForEvent("dialog")
        .then((dialog) => dialog.dismiss());
      await page.selectOption("#draftRetention", "30");
      await declined;
      assert.equal(
        await page.locator("#draftRetention").inputValue(),
        retained,
      );
      assert.equal(
        await page.evaluate(() => getPreference("draftRetention") || "0"),
        retained,
      );
      page.once("dialog", (dialog) => {
        assert.match(dialog.message(), /^Replace the current unsaved/);
        return dialog.accept();
      });
      await page.evaluate(() => {
        const originalAnalyze = analyze;
        window.analysisHeld = false;
        analyze = async (...args) => {
          window.analysisHeld = true;
          await new Promise((resolve) => {
            window.releaseAnalysis = resolve;
          });
          return originalAnalyze(...args);
        };
        window.pendingNavigationAnalysis = loadMedia(["Peaks.jpg"]);
        window.restoreAnalysis = () => {
          analyze = originalAnalyze;
        };
      });
      await page.waitForFunction(() => window.analysisHeld);
      await clickMenu(page, "Projects");
      await page.evaluate(async () => {
        window.releaseAnalysis();
        await window.pendingNavigationAnalysis;
        window.restoreAnalysis();
      });
      assert.equal(await page.locator("#app h1").innerText(), "Projects");
      assert.equal(await page.evaluate(() => pendingWork.items.length), 1);
      page.once("dialog", (dialog) => {
        assert.match(dialog.message(), /^Replace the current unsaved/);
        return dialog.accept();
      });
      await page.evaluate(() => {
        const originalAnalyze = analyze;
        window.analysisHeld = false;
        analyze = async (...args) => {
          window.analysisHeld = true;
          await new Promise((resolve) => {
            window.releaseAnalysis = resolve;
          });
          return originalAnalyze(...args);
        };
        pendingAuto = true;
        window.pendingNavigationAnalysis = loadMedia(["Peaks.jpg"]);
        window.restoreAnalysis = () => {
          analyze = originalAnalyze;
        };
      });
      await page.waitForFunction(() => window.analysisHeld);
      await clickMenu(page, "Preferences");
      await page.evaluate(async () => {
        window.releaseAnalysis();
        await window.pendingNavigationAnalysis;
        window.restoreAnalysis();
      });
      assert.equal(await page.locator("#app h1").innerText(), "Preferences");
      let releaseCompliance;
      await page.route("**/compliance.json", async (route) => {
        await new Promise((resolve) => {
          releaseCompliance = resolve;
        });
        await route.continue();
      });
      const complianceRequest = page.waitForRequest("**/compliance.json");
      await clickMenu(page, "Compliance");
      await complianceRequest;
      await page.locator(".brand").click();
      const complianceResponse = page.waitForResponse("**/compliance.json");
      releaseCompliance();
      await complianceResponse;
      await page.waitForSelector("#uploadMedia");
      assert.deepEqual(errors, []);
      await context.close();
      const fallbackContext = await browser.newContext({
        serviceWorkers: "block",
      });
      const fallbackPage = await fallbackContext.newPage();
      await fallbackPage.route("**/music/*.mp3", (route) =>
        route.fulfill({
          contentType: "audio/mpeg",
          body: "altered soundtrack fixture",
        }),
      );
      await fallbackPage.goto(base);
      const fallback = await fallbackPage.evaluate(async () => {
        await loadMedia(["Peaks.jpg"]);
        VibeAuto.setRights(true);
        await VibeAuto.start(batch, { seconds: 1 });
        return {
          silent: VibeAuto.session.output?.project.audio.silent,
          peak: VibeAuto.session.output?.levels.peak,
          text: document.querySelector(".auto-current-track")?.textContent,
          passed: VibeAuto.session.output?.review.passed,
        };
      });
      assert.equal(fallback.silent, true);
      assert.equal(fallback.peak, 0);
      assert.equal(fallback.passed, true);
      assert.match(fallback.text, /No soundtrack.*rights record/s);
      await fallbackContext.close();
      results.push({
        failedQualityBlocksDelivery: true,
        retryRetainsMedia: true,
        correctedMixRetained: true,
        cancellationSettles: true,
        projectNavigation: true,
        declinedRetentionPreserved: true,
        musicPreservesEdit: true,
        exclusivePreview: true,
        songSelection: true,
        savedCaption: true,
        fullFramePixels: true,
        visibilityInterrupts: true,
        lateAnalysisIgnored: true,
        musicIntegrityFallback: true,
      });
      if (process.env.STUDIO_CHECK === "quality") {
        console.log(JSON.stringify({ evidence: work, results }, null, 2));
        return;
      }
    }
    checking("draft storage");
    const storageContext = await browser.newContext({
      serviceWorkers: "block",
    });
    const storagePage = await storageContext.newPage();
    await storagePage.goto(base);
    const storage = await storagePage.evaluate(async () => {
      const keep = VibeReel.create([{ id: "keep" }], 5);
      keep.name = "Keep this project";
      const image = await (await fetch("City.jpg")).blob();
      await VibeStudio.drafts.save(
        keep,
        [{ id: "keep", name: "City", video: false, file: image }],
        null,
        "",
      );
      const deleted = VibeReel.create([{ id: "deleted" }], 5);
      const originalFetch = window.fetch;
      let resumeFetch, markStarted;
      const gate = new Promise((resolve) => {
        resumeFetch = resolve;
      });
      const started = new Promise((resolve) => {
        markStarted = resolve;
      });
      window.fetch = async (...args) => {
        if (args[0] === "Peaks.jpg") {
          markStarted();
          await gate;
        }
        return originalFetch(...args);
      };
      try {
        const pending = VibeStudio.drafts
          .save(
            deleted,
            [{ id: "deleted", name: "Peaks", video: false, url: "Peaks.jpg" }],
            null,
            "",
          )
          .then(
            () => "saved",
            (error) => error.message,
          );
        await started;
        await VibeStudio.drafts.remove(deleted.id);
        resumeFetch();
        const outcome = await pending;
        const projects = await VibeStudio.drafts.list();
        const database = await VibeVendor.openDB("vibesync-studio", 1);
        return {
          resurrected: projects.some((project) => project.id === deleted.id),
          remainingProjects: projects.length,
          retainedName: projects.find((project) => project.id === keep.id)
            ?.name,
          mediaCount: await database.count("media"),
          outcome,
        };
      } finally {
        window.fetch = originalFetch;
      }
    });
    assert.equal(
      storage.resurrected,
      false,
      "A deleted project must not be restored by a pending save",
    );
    assert.equal(storage.remainingProjects, 1);
    assert.equal(storage.retainedName, "Keep this project");
    assert.equal(storage.mediaCount, 1);
    const expiration = await storagePage.evaluate(async () => {
      const project = (await VibeStudio.drafts.list())[0];
      const database = await VibeVendor.openDB("vibesync-studio", 1);
      const before = Date.now() - 30 * 86400000;
      const changed = await VibeStudio.drafts.remove(project.id, before);
      const preserved = (await VibeStudio.drafts.list()).some(
        (entry) => entry.id === project.id,
      );
      await database.put("projects", {
        ...project,
        updated: Date.now() - 31 * 86400000,
      });
      await VibeStudio.drafts.expire(30);
      return {
        changed,
        preserved,
        remaining: (await VibeStudio.drafts.list()).length,
        media: await database.count("media"),
      };
    });
    assert.equal(expiration.changed, false);
    assert.equal(expiration.preserved, true);
    assert.equal(expiration.remaining, 0);
    assert.equal(expiration.media, 0);
    results.push({
      storageDeletionRace: "passed",
      unrelatedProjectPreserved: true,
    });
    await storageContext.close();
    if (
      !["storage", "renderer", "creation", "manual"].includes(
        process.env.STUDIO_CHECK,
      )
    ) {
      for (const blocked of [false, true]) {
        const context = await browser.newContext({ serviceWorkers: "block" });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.addInitScript((blocked) => {
          if (blocked)
            Object.defineProperty(window, "localStorage", {
              get() {
                throw new DOMException("Storage blocked", "SecurityError");
              },
            });
          else {
            localStorage.saved = "broken JSON";
            localStorage.recent = '[null,999,"2",-1]';
          }
        }, blocked);
        await page.goto(base);
        await clickMenu(page, "Toggle theme");
        await clickMenu(page, "Music");
        await page.getByRole("button", { name: "Saved songs" }).click();
        assert.match(await page.locator("#app").innerText(), /No songs/);
        await page.getByRole("button", { name: "Back to Music" }).click();
        await page
          .getByRole("button", { name: "Adventure", exact: true })
          .click();
        await page.waitForSelector("#bedChoice");
        await page.locator("#results article button").first().click();
        await page.getByRole("button", { name: "Remove media" }).click();
        await page.getByRole("button", { name: "Saved songs" }).click();
        assert.equal(await page.locator("article").count(), 1);
        assert.deepEqual(errors, []);
        results.push({
          preferences: blocked ? "unavailable storage" : "corrupt storage",
          applicationUsable: true,
        });
        await context.close();
      }
      const context = await browser.newContext({ serviceWorkers: "block" });
      const page = await context.newPage();
      let failLabels = true,
        requests = 0;
      await page.route("**/labels.txt", (route) => {
        requests++;
        return failLabels
          ? route.fulfill({ status: 503, body: "Unavailable" })
          : route.continue();
      });
      await page.goto(base);
      await clickMenu(page, "Music");
      await page
        .getByRole("button", { name: "Adventure", exact: true })
        .click();
      await page.waitForSelector("#bedChoice");
      assert.equal(
        await page.evaluate(() => current.scene),
        "Color analysis only",
      );
      failLabels = false;
      await page.getByRole("button", { name: "Remove media" }).click();
      await page
        .getByRole("button", { name: "Adventure", exact: true })
        .click();
      await page.waitForSelector("#bedChoice");
      assert.equal(
        await page.evaluate(() => current.scene),
        "Outdoor adventure",
      );
      assert(requests >= 2);
      await page
        .getByLabel("Occasion", { exact: true })
        .selectOption("Family gathering");
      assert.equal(await page.evaluate(() => current.mood), "Family");
      assert.match(
        await page.locator("#why").innerText(),
        /your selected occasion/,
      );
      results.push({
        sceneModelRecovery: "passed",
        occasionRequiresUserChoice: true,
      });
      await context.close();
    }
    if (
      !["storage", "resilience", "creation", "manual"].includes(
        process.env.STUDIO_CHECK,
      )
    ) {
      const context = await browser.newContext({ serviceWorkers: "block" });
      const page = await context.newPage();
      await page.goto(base);
      await clickMenu(page, "Music");
      await page
        .getByRole("button", { name: "Adventure", exact: true })
        .click();
      await page.waitForSelector("#bedChoice");
      await page
        .getByRole("button", { name: "Open studio", exact: true })
        .click();
      await page.waitForFunction(() => !!window.reelEditor?.renderer.audio);
      const safety = await page.evaluate(async () => {
        const renderer = reelEditor.renderer;
        const large = reelEditor.project;
        VibeReel.fit(large, 180);
        large.resolution = 1080;
        large.quality = "high";
        window.deviceDelivery = async () => {};
        const sizeResult = await renderer.export(large).then(
          () => "unexpected export",
          (error) => error.message,
        );
        delete window.deviceDelivery;
        const originalRender = renderer.render.bind(renderer);
        let release, started;
        const gate = new Promise((resolve) => {
          release = resolve;
        });
        const entered = new Promise((resolve) => {
          started = resolve;
        });
        renderer.render = async (...args) => {
          started();
          await gate;
          return originalRender(...args);
        };
        const play = renderer.play(reelEditor.project);
        await entered;
        renderer.stop();
        release();
        await play;
        renderer.render = originalRender;
        return {
          sizeResult,
          playingAfterCancellation: renderer.playing,
          soundAfterCancellation: !!renderer.sound,
        };
      });
      assert.match(safety.sizeResult, /128.*limit/);
      assert.equal(safety.playingAfterCancellation, false);
      assert.equal(safety.soundAfterCancellation, false);
      results.push({
        nativeExportSizeGuard: true,
        pendingPlaybackCancellation: true,
      });
      await page.evaluate(() => {
        window.originalDraftSave = VibeStudio.drafts.save;
        VibeStudio.drafts.save = async () => {
          throw new DOMException("Device storage full", "QuotaExceededError");
        };
      });
      await page.fill("#projectName", "Unsaved quota check");
      await page.locator("#projectName").press("Tab");
      assert.equal(await page.evaluate(() => reelEditor.save()), false);
      assert.match(
        await page.locator("#draftStatus").innerText(),
        /storage full/,
      );
      const dialog = page.waitForEvent("dialog").then(async (dialog) => {
        assert.match(dialog.message(), /could not be saved/);
        await dialog.dismiss();
      });
      await page.click("#closeStudio");
      await dialog;
      assert.equal(await page.locator("#modal").isVisible(), true);
      await page.evaluate(() => {
        VibeStudio.drafts.save = window.originalDraftSave;
      });
      assert.equal(await page.evaluate(() => reelEditor.save()), true);
      await page.fill("#seconds", "1");
      await page.locator("#seconds").press("Tab");
      await page.check("#rights");
      await page.evaluate(() => {
        window.originalPictureCheck = hasPicture;
        window.hasPicture = async (url) => {
          window.pictureCheckPending = true;
          await new Promise((resolve) => {
            window.releasePictureCheck = resolve;
          });
          return window.originalPictureCheck(url);
        };
      });
      let lateDownload = false;
      const lateDownloadListener = () => {
        lateDownload = true;
      };
      page.on("download", lateDownloadListener);
      await page.click("#renderMix");
      await page.waitForFunction(() => window.pictureCheckPending);
      await page.click("#cancelExport");
      await page.evaluate(() => window.releasePictureCheck());
      await page.waitForFunction(
        () =>
          !document.getElementById("renderMix").disabled &&
          document.getElementById("note").textContent.includes("cancelled"),
      );
      assert.equal(lateDownload, false);
      assert.equal(await page.locator("#delivery").isVisible(), false);
      page.off("download", lateDownloadListener);
      await page.evaluate(() => {
        window.hasPicture = window.originalPictureCheck;
      });
      results.push({ validationStageCancellation: true });
      await page.click("#closeStudio");
      await page.waitForSelector("#modal", { state: "hidden" });
      results.push({
        quotaFailureReported: true,
        unsavedCloseRequiresConfirmation: true,
      });
      await context.close();
    }
    if (
      !["storage", "resilience", "renderer", "manual"].includes(
        process.env.STUDIO_CHECK,
      )
    ) {
      // Autonomous creation: upload → analyse → plan → music → render → QA →
      // share, including duplicate/dark-frame curation and a real export.
      const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [],
        external = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("dialog", async (dialog) => {
        errors.push(`Unexpected dialog: ${dialog.message()}`);
        await dialog.dismiss();
      });
      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (/^https?:/.test(url) && !url.startsWith(base)) {
          external.push(url);
          return route.abort();
        }
        return route.continue();
      });
      const blackPhoto = path.join(work, "black.jpg");
      execFileSync("ffmpeg", [
        "-nostdin",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "color=c=black:size=640x480",
        "-frames:v",
        "1",
        blackPhoto,
      ]);
      await page.goto(base);
      checking("autonomous creation");
      assert.equal(await page.locator("#homeRights").count(), 0);
      await page.evaluate(() => {
        window.creationTimings = [];
        const render = VibeStudio.Renderer.prototype.render;
        VibeStudio.Renderer.prototype.render = async function (...args) {
          const started = performance.now();
          try {
            return await render.apply(this, args);
          } finally {
            if (this.recording)
              window.creationTimings.push(performance.now() - started);
          }
        };
        const exporting = VibeStudio.Renderer.prototype.export;
        VibeStudio.Renderer.prototype.export = async function (...args) {
          const result = await exporting.apply(this, args);
          window.creationRecording = result;
          return result;
        };
      });
      await clickMenu(page, "Preferences");
      await page.check("#homeLearn");
      await clickMenu(page, "Create");
      await page.evaluate(() => {
        platform = "Instagram Story";
        occasion = "Friends";
      });
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.click("#uploadMedia"),
      ]);
      await chooser.setFiles([
        {
          name: "peaks.jpg",
          mimeType: "image/jpeg",
          buffer: fs.readFileSync(path.join(publicRoot, "Peaks.jpg")),
        },
        {
          name: "peaks-copy.jpg",
          mimeType: "image/jpeg",
          buffer: fs.readFileSync(path.join(publicRoot, "Peaks.jpg")),
        },
        {
          name: "black.jpg",
          mimeType: "image/jpeg",
          buffer: fs.readFileSync(blackPhoto),
        },
        {
          name: "beach.jpg",
          mimeType: "image/jpeg",
          buffer: fs.readFileSync(path.join(publicRoot, "Beach.jpg")),
        },
        {
          name: "trail.webm",
          mimeType: "video/webm",
          buffer: fs.readFileSync(videoFile),
        },
      ]);
      await page.waitForSelector("#autoStages");
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 120000 }),
        (async () => {
          await waitForCreation(page);
          if (await page.locator(".auto-error").count()) {
            const diagnostic = await page.evaluate(async () => {
              const result = window.creationRecording;
              if (!result)
                return { metadata: null, timings: window.creationTimings };
              const input = new VibeVendor.Input({
                source: new VibeVendor.BlobSource(result.file),
                formats: VibeVendor.ALL_FORMATS,
              });
              const first = {};
              try {
                for (const [name, track] of [
                  ["video", await input.getPrimaryVideoTrack()],
                  ["audio", await input.getPrimaryAudioTrack()],
                ]) {
                  const packet = await new VibeVendor.EncodedPacketSink(
                    track,
                  ).getFirstPacket();
                  first[name] = {
                    timestamp: packet.timestamp,
                    duration: packet.duration,
                  };
                }
              } finally {
                input.dispose();
              }
              const data = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(",")[1]);
                reader.readAsDataURL(result.file);
              });
              return {
                metadata: result.metadata,
                first,
                timings: window.creationTimings,
                data,
              };
            });
            if (diagnostic.data)
              fs.writeFileSync(
                path.join(work, "failed-creation.mp4"),
                Buffer.from(diagnostic.data, "base64"),
              );
            delete diagnostic.data;
            fs.writeFileSync(
              path.join(work, "failed-creation.json"),
              JSON.stringify(diagnostic, null, 2),
            );
            assert.fail(
              `autonomous pipeline error: ${(await page.locator(".auto-error").allTextContents()).join(" ")}; ${JSON.stringify({ metadata: diagnostic.metadata, first: diagnostic.first, renderFrames: diagnostic.timings.length, lastRenderMs: diagnostic.timings.at(-1), maximumRenderMs: Math.max(...diagnostic.timings) })}`,
            );
          }
          await page.click("#downloadMix");
        })(),
      ]);
      const session = await page.evaluate(() => {
        const current = VibeAuto.session;
        return {
          style: current.plan.style.id,
          removed: current.plan.removed.map((entry) => entry.reason),
          clips: current.output.project.clips.map((clip) => clip.kind),
          platform: current.output.project.platform,
          ratio: current.output.project.ratio,
          duration: VibeReel.duration(current.output.project),
          review: current.output.review,
          levels: current.output.levels,
          variants: current.variants.map((variant) => [
            variant.style.id,
            VibeReel.duration(variant.project),
            variant.project.audio.bed,
          ]),
          caption: document.getElementById("autoCaption").value,
          versions: current.versions.length,
          preferences: VibeAuto.preferences().summary(),
        };
      });
      assert.equal(
        session.style,
        "friendship",
        "explicit occasions must drive the style",
      );
      assert.deepEqual(session.removed.sort(), [
        "almost entirely dark or blown out",
        "near-duplicate photo",
      ]);
      assert.deepEqual(session.clips.sort(), ["photo", "photo", "video"]);
      assert.equal(session.platform, "Instagram Story");
      assert.equal(session.ratio, "9:16");
      assert(
        session.duration >= 4 && session.duration <= 15,
        `duration ${session.duration}`,
      );
      assert.equal(
        session.review.passed,
        true,
        JSON.stringify(session.review.checks),
      );
      assert(
        session.levels &&
          session.levels.peak > 0.01 &&
          session.levels.peak < 0.985,
        JSON.stringify(session.levels),
      );
      assert.equal(new Set(session.variants.map(([style]) => style)).size, 6);
      assert.match(session.caption, /#\w+/);
      assert.match(session.caption, /Friends/);
      assert.equal(session.preferences.consent, true);
      assert(session.preferences.accepted >= 1);
      const autoOutput = path.join(
        work,
        `auto${path.extname(download.suggestedFilename())}`,
      );
      await download.saveAs(autoOutput);
      const autoProbe = JSON.parse(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
            "-show_streams",
            "-show_format",
            "-of",
            "json",
            autoOutput,
          ],
          { encoding: "utf8" },
        ),
      );
      const autoVideo = autoProbe.streams.find(
        (stream) => stream.codec_type === "video",
      );
      assert.equal(autoVideo.width, 1080);
      assert.equal(autoVideo.height, 1920);
      assert(autoProbe.streams.some((stream) => stream.codec_type === "audio"));
      assert(
        Math.abs(Number(autoProbe.format.duration) - session.duration) < 1,
      );
      const autoDecode = spawnSync(
        "ffmpeg",
        ["-nostdin", "-v", "error", "-i", autoOutput, "-f", "null", "-"],
        { encoding: "utf8" },
      );
      assert.equal(autoDecode.status, 0, autoDecode.stderr);
      const accessibility = await new AxeBuilder({ page })
        .include("#app")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        accessibility.violations.map((violation) => ({
          id: violation.id,
          targets: violation.nodes.map((node) => node.target),
        })),
        [],
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(300);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        "autonomous result overflows at 390px",
      );
      await page.screenshot({ path: path.join(work, "auto-390.png") });
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.evaluate(() => {
        navigator.canShare = () => true;
        navigator.share = async ({ files }) => {
          window.sharedAutoBytes = files[0].size;
        };
      });
      await openDetails(page, "autoMore");
      await page.click('#autoDelivery [data-destination="WhatsApp Status"]');
      assert(await page.evaluate(() => window.sharedAutoBytes > 1000));
      assert.match(await page.locator("#instructions").innerText(), /Updates/);
      await musicOptions(page);
      // Soundtrack card: audible previews, one-click track switching.
      assert.equal(await page.locator(".auto-tracks li").count(), 20);
      assert.equal(await page.locator(".auto-tracks li.current").count(), 1);
      assert(
        (await page.locator(".auto-songs li").count()) >= 3,
        "commercial song suggestions",
      );
      const firstBed = await page.evaluate(
        () => VibeAuto.session.output.project.audio.bed,
      );
      const otherBed = (firstBed + 1) % 20;
      await page.click(`[data-listen="${otherBed}"]`);
      await page.waitForFunction(
        () =>
          !document.getElementById("autoListen").paused &&
          document.getElementById("autoListen").currentTime > 0.2,
      );
      assert.equal(
        await page.evaluate(() => document.getElementById("autoVideo").paused),
        true,
        "the reel pauses while a track is previewed",
      );
      await page.click(`[data-use-bed="${otherBed}"]`);
      await waitForCreation(page);
      const switched = await page.evaluate(() => ({
        bed: VibeAuto.session.output.project.audio.bed,
        style: VibeAuto.session.plan.style.id,
        passed: VibeAuto.session.output.review.passed,
        peak: VibeAuto.session.output.levels?.peak,
      }));
      assert.equal(switched.bed, otherBed);
      assert.equal(switched.style, session.style);
      assert.equal(switched.passed, true);
      assert(switched.peak > 0.01, "switched soundtrack is audible in the mix");
      await openDetails(page, "autoAdjust");
      const previousStyle = session.style;
      await page.selectOption("#autoStyle", "minimal");
      await page.selectOption("#autoMusic", "auto");
      await page.click("#autoRegenerate");
      await waitForCreation(page);
      const regenerated = await page.evaluate(() => ({
        style: VibeAuto.session.plan.style.id,
        passed: VibeAuto.session.output.review.passed,
        preferences: VibeAuto.preferences().summary(),
      }));
      assert.equal(regenerated.style, "minimal");
      assert.equal(regenerated.passed, true);
      assert.equal(regenerated.preferences.rejected, 1);
      assert.notEqual(regenerated.style, previousStyle);
      const beforeStudio = await page.evaluate(
        () => VibeAuto.session.output.url,
      );
      await openDetails(page, "autoMore");
      await page.click("#autoOpenStudio");
      await page.waitForFunction(() => !!window.reelEditor?.renderer.audio);
      assert.equal(
        await page.evaluate(() => reelEditor.project.mode),
        "director",
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.style),
        "minimal",
      );
      await page.click("#closeStudio");
      await page.waitForSelector("#modal", { state: "hidden" });
      await page.waitForSelector("#autoVideo");
      assert.equal(
        await page.evaluate(() => VibeAuto.session.output.url),
        beforeStudio,
      );
      await clickMenu(page, "Preferences");
      await page.uncheck("#homeLearn");
      assert.equal(
        await page.evaluate(() => VibeAuto.preferences().consent),
        false,
      );
      assert.equal(
        await page.evaluate(() => localStorage.getItem("vibesync-preferences")),
        null,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      results.push({
        autonomous: {
          style: session.style,
          regenerated: regenerated.style,
          duration: session.duration,
          codec: autoVideo.codec_name,
          bytes: fs.statSync(autoOutput).size,
          qualityChecks: session.review.checks.length,
          warnings: session.review.warnings,
          curated: session.removed.length,
          variants: session.variants.length,
          accessibilityViolations: 0,
          externalRequests: 0,
        },
      });
      await context.close();
    }
    for (const width of [
      "storage",
      "resilience",
      "renderer",
      "creation",
    ].includes(process.env.STUDIO_CHECK)
      ? []
      : [1440, 390].filter(
          (width) =>
            !process.env.STUDIO_WIDTH ||
            width === Number(process.env.STUDIO_WIDTH),
        )) {
      checking(`manual studio at ${width}px`);
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        serviceWorkers: "block",
        hasTouch: width < 500,
        isMobile: width < 500,
      });
      const page = await context.newPage();
      page.setDefaultTimeout(30000);
      const errors = [],
        external = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("dialog", async (dialog) => {
        if (
          dialog.type() === "confirm" &&
          dialog.message().startsWith("Permanently delete")
        )
          await dialog.accept();
        else {
          errors.push(`Unexpected dialog: ${dialog.message()}`);
          await dialog.dismiss();
        }
      });
      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (/^https?:/.test(url) && !url.startsWith(base)) {
          external.push(url);
          return route.abort();
        }
        return route.continue();
      });
      await page.addInitScript((dark) => {
        localStorage.dark = String(dark);
      }, width < 500);
      await page.goto(base);
      for (const viewportWidth of width === 1440
        ? [768, 1024, 1440]
        : [320, 390]) {
        await page.setViewportSize({ width: viewportWidth, height: 1000 });
        const navigation = await page.evaluate(() => {
          const brand = document
            .querySelector(".brand")
            .getBoundingClientRect();
          const menu = document.querySelector("nav").getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth > innerWidth,
            overlap:
              Math.min(brand.right, menu.right) >
                Math.max(brand.left, menu.left) &&
              Math.min(brand.bottom, menu.bottom) >
                Math.max(brand.top, menu.top),
          };
        });
        assert.equal(
          navigation.overflow,
          false,
          `Home overflow at ${viewportWidth}`,
        );
        assert.equal(
          navigation.overlap,
          false,
          `Navigation overlaps brand at ${viewportWidth}`,
        );
      }
      const inputs = Array.from({ length: 10 }, (_, index) => ({
        name: index === 0 ? 'Trip <2026> "photo".jpg' : `Trip-${index}.jpg`,
        mimeType: "image/jpeg",
        buffer: fs.readFileSync(
          path.join(publicRoot, ["Peaks", "Beach", "City"][index % 3] + ".jpg"),
        ),
      }));
      inputs.push(
        {
          name: "Trail-one.webm",
          mimeType: "video/webm",
          buffer: fs.readFileSync(videoFile),
        },
        {
          name: "Trail-two.webm",
          mimeType: "video/webm",
          buffer: fs.readFileSync(videoFile),
        },
      );
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        (async () => {
          await clickMenu(page, "Music");
          await page
            .getByRole("button", { name: "Open studio", exact: true })
            .click();
        })(),
      ]);
      await chooser.setFiles(inputs);
      await page.waitForFunction(
        () =>
          window.reelEditor?.project.clips.length === 12 &&
          !!window.reelEditor.renderer.audio,
      );
      assert.equal(
        await page.evaluate(() => VibeReel.duration(reelEditor.project)),
        30,
      );
      assert.equal(await page.locator(".timeline-clip").count(), 12);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      const accessibility = await new AxeBuilder({ page })
        .include("#modal")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        accessibility.violations.map((violation) => ({
          id: violation.id,
          targets: violation.nodes.map((node) => node.target),
        })),
        [],
      );
      await page.screenshot({ path: path.join(work, `studio-${width}.png`) });
      if (width === 390) {
        for (const viewport of [
          { width: 390, height: 844 },
          { width: 844, height: 390 },
          { width: 320, height: 640 },
        ]) {
          await page.setViewportSize(viewport);
          await page.waitForFunction(
            () =>
              document.getElementById("screenMix").getBoundingClientRect()
                .height >= 100,
          );
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            true,
          );
          await page.screenshot({
            path: path.join(
              work,
              `studio-${viewport.width}x${viewport.height}.png`,
            ),
          });
        }
        await page.setViewportSize({ width: 390, height: 1000 });
      }

      await page.click("#playMix");
      await page.waitForFunction(
        () => reelEditor.renderer.playing && reelEditor.renderer.time > 0.15,
      );
      await page.click("#playMix");
      assert.equal(
        await page.evaluate(() => reelEditor.renderer.playing),
        false,
      );
      await page.locator("#timelineSeek").evaluate((element) => {
        element.value = "1.2";
        element.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await page.waitForFunction(
        () => Math.abs(reelEditor.renderer.time - 1.2) < 0.01,
      );
      await page.click("#splitClip");
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips.length),
        13,
      );
      assert.equal(
        await page.evaluate(() => VibeReel.duration(reelEditor.project)),
        30,
      );
      await page.click("#undoEdit");
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips.length),
        12,
      );
      const duplicate = page.locator("#duplicateClip svg");
      const duplicateBounds = await duplicate.boundingBox();
      await duplicate.evaluate((element) => {
        window.clickedIcon = element;
      });
      await page.mouse.move(
        duplicateBounds.x + duplicateBounds.width / 2,
        duplicateBounds.y + duplicateBounds.height / 2,
      );
      await page.mouse.down();
      await page.evaluate(() => reelEditor.renderer.onState());
      assert.equal(
        await page.evaluate(() => window.clickedIcon.isConnected),
        true,
      );
      await page.mouse.up();
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips.length),
        13,
      );
      await page.click("#undoEdit");
      const firstId = await page.evaluate(() => reelEditor.project.clips[0].id);
      await page.click("#moveClipRight");
      await page.waitForFunction(
        (id) => reelEditor.project.clips[1]?.id === id,
        firstId,
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips[1].id),
        firstId,
      );
      await page.click("#undoEdit");

      if (width === 1440) {
        await page.check("#advancedMode");
        await page.click("#rotateClip");
        assert.equal(
          await page.evaluate(() => reelEditor.project.clips[0].rotation),
          90,
        );
        await page.click("#undoEdit");
        await page.selectOption("#reelRatio", "16:9");
        assert.equal(
          await page.evaluate(() => reelEditor.project.ratio),
          "16:9",
        );
        await page.selectOption("#reelRatio", "9:16");
        await page.locator("#clipZoom").evaluate((element) => {
          element.value = "1.2";
          element.dispatchEvent(new Event("change", { bubbles: true }));
        });
        assert.equal(
          await page.evaluate(() => reelEditor.project.clips[0].zoom),
          1.2,
        );
        await page.click("#resetLook");
        assert.equal(
          await page.evaluate(() => reelEditor.project.clips[0].zoom),
          1,
        );
        await page.uncheck("#advancedMode");
      }
      if (width < 500) await page.locator('button[data-panel="clip"]').click();
      await page.fill("#clipText", "Summer <2026>");
      await page.locator("#clipText").press("Tab");
      await page.fill("#clipSeconds", "2.8");
      await page.locator("#clipSeconds").press("Tab");
      if (width < 500)
        await page.locator('button[data-panel="project"]').click();
      await page.selectOption("#creationMode", "photo");
      await page.click("#autoCreate");
      assert.equal(await page.evaluate(() => reelEditor.project.mode), "photo");
      await page.selectOption("#creationMode", "template");
      await page.selectOption("#templatePreset", "Birthday Countdown");
      await page.click("#autoCreate");
      assert.equal(
        await page.evaluate(() => reelEditor.project.template),
        "Birthday Countdown",
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips[0].text),
        "Summer <2026>",
      );
      await page.selectOption("#creationMode", "cinematic");
      await page.check("#advancedMode");
      await page.selectOption("#resolution", "2160");
      await page.locator("#resolution").press("Tab");
      assert.equal(
        await page.evaluate(() => reelEditor.project.resolution),
        2160,
      );
      assert.deepEqual(
        await page.evaluate(() => {
          const d = VibeReel.dimensions(reelEditor.project);
          return [d.width, d.height];
        }),
        [2160, 3840],
      );
      await page.fill("#reelCommand", "Make this 15 seconds");
      await page.locator("#reelCommand").press("Enter");
      assert.equal(
        await page.evaluate(() => VibeReel.duration(reelEditor.project)),
        15,
      );
      await page.fill("#reelCommand", "Create a 30-second cinematic reel");
      await page.locator("#reelCommand").press("Enter");
      assert.equal(
        await page.evaluate(() => VibeReel.duration(reelEditor.project)),
        30,
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.mode),
        "cinematic",
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips[0].text),
        "Summer <2026>",
      );
      await page.fill(
        "#reelCommand",
        "Keep the original voice and reduce background music volume",
      );
      await page.locator("#reelCommand").press("Enter");
      assert.equal(
        await page.evaluate(() => reelEditor.project.audio.original),
        1,
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.audio.volume),
        0.25,
      );
      await page.fill("#reelCommand", "Publish to every account automatically");
      await page.locator("#reelCommand").press("Enter");
      assert.match(
        await page.locator("#commandResult").innerText(),
        /not supported/,
      );
      await page.check("#rights");
      if (width < 500)
        await page.locator('button[data-panel="project"]').click();
      const beforeMusic = await page.evaluate(() => reelEditor.project.clips);
      await page.setInputFiles("#sound", audioFile);
      await page.waitForFunction(
        () =>
          reelEditor.project.audio.assetId &&
          reelEditor.renderer.audio?.duration === 3,
      );
      assert.deepEqual(
        await page.evaluate(() => reelEditor.project.clips),
        beforeMusic,
      );
      await page.fill("#projectName", `Trip studio ${width}`);
      await page.locator("#projectName").press("Tab");
      await page.click("#saveProject");
      await page.waitForFunction(
        () =>
          document.getElementById("draftStatus").textContent ===
          "Saved locally",
      );
      const projectId = await page.evaluate(() => reelEditor.project.id);
      const savedProject = await page.evaluate(() => reelEditor.project);
      await page.click("#closeStudio");
      await page.reload();
      await clickMenu(page, "Projects");
      await page.locator(`[data-project="${projectId}"]`).click();
      await page.waitForFunction(
        () =>
          window.reelEditor?.project.clips.length === 12 &&
          !!reelEditor.renderer.audio,
      );
      assert.deepEqual(
        await page.evaluate(() => reelEditor.project.clips),
        savedProject.clips,
      );
      assert.equal(
        await page.evaluate(() => reelEditor.project.audio.assetId),
        savedProject.audio.assetId,
      );
      assert.equal(await page.locator("#rights").isChecked(), false);
      await page.check("#rights");

      const exportSeconds =
        width === 1440 ? Number(process.env.STUDIO_EXPORT_SECONDS || 3) : 3;
      assert(
        Number.isFinite(exportSeconds) &&
          exportSeconds >= 3 &&
          exportSeconds <= 90,
      );
      await page.fill("#seconds", String(exportSeconds));
      await page.locator("#seconds").press("Tab");
      if (process.env.STUDIO_EXPORT_FORMAT) {
        await page.check("#advancedMode");
        await page.selectOption(
          "#exportFormat",
          process.env.STUDIO_EXPORT_FORMAT,
        );
      }
      await page.evaluate(() => {
        const renderer = reelEditor.renderer;
        const render = renderer.render.bind(renderer);
        renderer.render = async (...args) => {
          if (renderer.recording && renderer.encodedOutput)
            await new Promise((resolve) => setTimeout(resolve, 40));
          return render(...args);
        };
        const exporting = renderer.export.bind(renderer);
        renderer.export = async (...args) => {
          const result = await exporting(...args);
          window.finalManualMetadata = result.metadata;
          return result;
        };
      });
      const [download] = await Promise.all([
        page.waitForEvent("download", {
          timeout: Math.max(60000, (exportSeconds + 30) * 1000),
        }),
        page.click("#renderMix"),
      ]).catch(async (error) => {
        console.error(
          "Manual export state:",
          await page.evaluate(() => ({
            note: document.getElementById("note")?.textContent,
            recording: reelEditor?.renderer.recording,
            time: reelEditor?.renderer.time,
            seconds: VibeReel.duration(reelEditor.project),
            resolution: reelEditor.project.resolution,
          })),
        );
        throw error;
      });
      const output = path.join(
        work,
        `mixed-${width}${path.extname(download.suggestedFilename())}`,
      );
      await download.saveAs(output);
      const clock = await page.evaluate(() => window.finalManualMetadata);
      assert.equal(clock.encoding, "timestamped");
      assert(clock.sync.startDrift <= 0.25 && clock.sync.endDrift <= 0.25);
      const probe = JSON.parse(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
            "-count_frames",
            "-show_streams",
            "-show_format",
            "-of",
            "json",
            output,
          ],
          { encoding: "utf8" },
        ),
      );
      const video = probe.streams.find(
        (stream) => stream.codec_type === "video",
      );
      assert.equal(video.width, 2160);
      assert.equal(video.height, 3840);
      assert.equal(
        Number(video.nb_read_frames),
        Math.ceil(
          exportSeconds * (await page.evaluate(() => reelEditor.project.fps)),
        ),
      );
      assert(probe.streams.some((stream) => stream.codec_type === "audio"));
      assert(
        Number(probe.format.duration) >= exportSeconds - 0.3 &&
          Number(probe.format.duration) < exportSeconds + 1,
      );
      const decoded = spawnSync(
        "ffmpeg",
        ["-nostdin", "-v", "error", "-i", output, "-f", "null", "-"],
        { encoding: "utf8" },
      );
      assert.equal(decoded.status, 0, decoded.stderr);
      const pcm = execFileSync("ffmpeg", [
        "-nostdin",
        "-v",
        "error",
        "-i",
        output,
        "-map",
        "0:a:0",
        "-t",
        "1",
        "-ar",
        "8000",
        "-ac",
        "1",
        "-f",
        "f32le",
        "pipe:1",
      ]);
      let energy = 0;
      for (let offset = 0; offset < pcm.length; offset += 4)
        energy += pcm.readFloatLE(offset) ** 2;
      assert(
        Math.sqrt(energy / (pcm.length / 4)) > 0.001,
        "The selected soundtrack must be audible in the export",
      );
      assert.match(
        await page.locator("#exportCaption").inputValue(),
        /Summer <2026>/,
      );
      await page.evaluate(() => {
        navigator.canShare = () => true;
        navigator.share = async ({ files }) => {
          window.sharedReelBytes = files[0].size;
        };
      });
      await page.click('#delivery [data-destination="Instagram"]');
      assert(await page.evaluate(() => window.sharedReelBytes > 1000));
      await page.click("#closeDelivery");
      await page.fill("#seconds", "10");
      await page.locator("#seconds").press("Tab");
      let cancelledDownload = false;
      const onDownload = () => {
        cancelledDownload = true;
      };
      page.on("download", onDownload);
      await page.click("#renderMix");
      await page.waitForFunction(
        () => reelEditor.renderer.recording && reelEditor.renderer.time > 0.1,
      );
      assert.equal(
        await page.locator(".timeline-clip").first().isDisabled(),
        true,
      );
      await page.click("#cancelExport");
      await page.waitForFunction(
        () =>
          !reelEditor.renderer.recording &&
          document.getElementById("note").textContent.includes("cancelled"),
      );
      assert.equal(cancelledDownload, false);
      assert.equal(await page.locator("#delivery").isVisible(), false);
      page.off("download", onDownload);
      await page.click("#closeStudio");
      await clickMenu(page, "Projects");
      await page.locator(`[data-delete="${projectId}"]`).click();
      await page.waitForFunction(
        () => document.querySelectorAll(".draft-card").length === 0,
      );
      assert.equal(
        await page.evaluate(async () =>
          (await VibeVendor.openDB("vibesync-studio", 1)).count("media"),
        ),
        0,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      results.push({
        width,
        clips: 12,
        draftRecovery: true,
        editing: true,
        export: {
          codec: video.codec_name,
          encoding: clock.encoding,
          frames: Number(video.nb_read_frames),
          sync: clock.sync,
          duration: probe.format.duration,
          bytes: fs.statSync(output).size,
        },
        cancellation: true,
        accessibilityViolations: 0,
        pageErrors: 0,
        externalRequests: 0,
      });
      await context.close();
    }
    fs.writeFileSync(
      path.join(work, "results.json"),
      JSON.stringify(results, null, 2),
    );
    console.log(JSON.stringify({ evidence: work, results }, null, 2));
  } finally {
    clearTimeout(watchdog);
    await browser.close();
  }
}

main()
  .catch((error) => {
    console.error(error);
    console.error("Evidence:", work);
    process.exitCode = 1;
  })
  .finally(() => server?.close());
