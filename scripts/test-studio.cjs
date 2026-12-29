const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { execFileSync, spawnSync } = require("node:child_process");
const { chromium, webkit } = require("playwright");
const AxeBuilder = require("@axe-core/playwright").default;

const root = path.resolve(__dirname, "..");
const publicRoot = path.join(root, "public");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "vibesync-studio-"));
const videoFile = path.join(work, "trip.webm");
const audioFile = path.join(work, "music.wav");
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
  "sine=frequency=440:sample_rate=48000",
  "-t",
  "3",
  audioFile,
]);
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
};
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  const file = path.resolve(
    publicRoot,
    "." + (pathname === "/" ? "/index.html" : pathname),
  );
  if (
    !file.startsWith(publicRoot + path.sep) ||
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

async function main() {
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
  try {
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
    results.push({
      storageDeletionRace: "passed",
      unrelatedProjectPreserved: true,
    });
    await storageContext.close();
    if (!["storage", "renderer"].includes(process.env.STUDIO_CHECK)) {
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
        await page.getByRole("button", { name: "Toggle theme" }).click();
        await page.getByRole("button", { name: "Saved", exact: true }).click();
        assert.match(await page.locator("#app").innerText(), /No songs/);
        await page
          .getByRole("button", { name: "Discover", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Adventure", exact: true })
          .click();
        await page.waitForSelector("#bedChoice");
        await page.locator("#results article button").first().click();
        await page.getByRole("button", { name: "Saved", exact: true }).click();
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
    if (!["storage", "resilience"].includes(process.env.STUDIO_CHECK)) {
      const context = await browser.newContext({ serviceWorkers: "block" });
      const page = await context.newPage();
      await page.goto(base);
      await page
        .getByRole("button", { name: "Adventure", exact: true })
        .click();
      await page.waitForSelector("#bedChoice");
      await page
        .getByRole("button", { name: "Create Reel", exact: true })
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
    for (const width of ["storage", "resilience", "renderer"].includes(
      process.env.STUDIO_CHECK,
    )
      ? []
      : [1440, 390]) {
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
        page.getByRole("button", { name: "Create Reel", exact: true }).click(),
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
      await page.click("#duplicateClip");
      assert.equal(
        await page.evaluate(() => reelEditor.project.clips.length),
        13,
      );
      await page.click("#undoEdit");
      const firstId = await page.evaluate(() => reelEditor.project.clips[0].id);
      await page.click("#moveClipRight");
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
      await page.getByRole("button", { name: "Projects", exact: true }).click();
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
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: (exportSeconds + 30) * 1000 }),
        page.click("#renderMix"),
      ]);
      const output = path.join(
        work,
        `mixed-${width}${path.extname(download.suggestedFilename())}`,
      );
      await download.saveAs(output);
      const probe = JSON.parse(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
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
      assert.equal(video.width, 720);
      assert.equal(video.height, 1280);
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
      await page.getByRole("button", { name: "Projects", exact: true }).click();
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
    await browser.close();
  }
}

main()
  .catch((error) => {
    console.error(error);
    console.error("Evidence:", work);
    process.exitCode = 1;
  })
  .finally(() => server.close());
