import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createStaticServer } from "./serve.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const directory = join(root, "public/home");
const sources = JSON.parse(
  readFileSync(join(directory, "sources.json"), "utf8"),
);
const sha = (data) => createHash("sha256").update(data).digest("hex");
const manifestPath = join(directory, "rights.json");
const record = (file) => ({
  file,
  bytes: readFileSync(join(directory, file)).length,
  sha256: sha(readFileSync(join(directory, file))),
});

function verify(complete = true) {
  const rights = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(
    rights.sourcesSha256,
    sha(readFileSync(join(directory, "sources.json"))),
  );
  assert.equal(rights.photos.length, sources.photos.length);
  for (const photo of rights.photos) {
    assert.equal(photo.license, "Unsplash License");
    assert(photo.source.startsWith("https://images.unsplash.com/photo-"));
    if (complete)
      assert(
        photo.files.some((file) => file.file.endsWith(".mp4")),
        photo.id,
      );
    for (const file of photo.files) assert.deepEqual(record(file.file), file);
  }
  if (complete)
    for (const icon of rights.icons || []) {
      const bytes = readFileSync(join(root, "public", icon.file));
      assert.equal(sha(bytes), icon.sha256);
      assert.equal(bytes.readUInt32BE(16), icon.size);
      assert.equal(bytes.readUInt32BE(20), icon.size);
    }
  console.log(
    `Verified ${rights.photos.length} licensed homepage scenes and ${rights.photos.flatMap((photo) => photo.files).length} local assets.`,
  );
}

if (process.argv.includes("--verify")) verify();
else {
  const work = mkdtempSync(join(tmpdir(), "vibesync-home-assets-"));
  const previous = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, "utf8"))
    : { photos: [] };
  const changed = new Set();
  const photos = [];
  const icons = [];
  let browser;
  let server;
  try {
    for (const photo of sources.photos) {
      const image = join(directory, `${photo.id}.jpg`);
      const source = `https://images.unsplash.com/photo-${photo.photo}`;
      if (
        previous.photos.find((entry) => entry.id === photo.id)?.source !==
        source
      )
        changed.add(photo.id);
      if (!existsSync(image) || changed.has(photo.id)) {
        const response = await fetch(
          `https://images.unsplash.com/photo-${photo.photo}?w=2000&q=85&fit=max&fm=jpg`,
          { signal: AbortSignal.timeout(30000) },
        );
        assert.equal(response.status, 200, photo.id);
        assert(response.headers.get("content-type")?.startsWith("image/"));
        const raw = join(work, `${photo.id}.jpg`);
        writeFileSync(raw, Buffer.from(await response.arrayBuffer()));
        execFileSync("ffmpeg", [
          "-nostdin",
          "-v",
          "error",
          "-y",
          "-i",
          raw,
          "-map_metadata",
          "-1",
          "-frames:v",
          "1",
          "-q:v",
          "4",
          image,
        ]);
      }
      const compact = join(directory, `${photo.id}-small.jpg`);
      if (!existsSync(compact) || changed.has(photo.id))
        execFileSync("ffmpeg", [
          "-nostdin",
          "-v",
          "error",
          "-y",
          "-i",
          image,
          "-vf",
          "scale=960:-2",
          "-map_metadata",
          "-1",
          "-frames:v",
          "1",
          "-q:v",
          "5",
          compact,
        ]);
      const files = [
        record(`${photo.id}.jpg`),
        record(`${photo.id}-small.jpg`),
      ];
      if (Number.isFinite(photo.portraitCrop)) {
        const portrait = `${photo.id}-portrait.jpg`;
        if (!existsSync(join(directory, portrait)) || changed.has(photo.id)) {
          execFileSync("ffmpeg", [
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-i",
            image,
            "-vf",
            `crop=ih*9/16:ih:(iw-ih*9/16)*${photo.portraitCrop}:0`,
            "-map_metadata",
            "-1",
            "-frames:v",
            "1",
            "-q:v",
            "4",
            join(directory, portrait),
          ]);
          changed.add(photo.id);
        }
        files.push(record(portrait));
      }
      photos.push({
        id: photo.id,
        source,
        license: sources.license,
        licenseUrl: sources.licenseUrl,
        files,
      });
    }
    if (!process.argv.includes("--images-only")) {
      server = createStaticServer();
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      browser = await chromium.launch({
        executablePath: process.env.CHROMIUM || undefined,
      });
      const context = await browser.newContext({ serviceWorkers: "block" });
      await context.addInitScript(() => {
        window.VibeHomeBuild = true;
      });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator("#uploadMedia").click({ trial: true });
      await page.mouse.click(20, 120);
      for (const photo of sources.photos) {
        const file = `${photo.id}.mp4`;
        if (!existsSync(join(directory, file)) || changed.has(photo.id)) {
          const data = await page.evaluate(async (photo) => {
            VibeHome.stop();
            pendingAuto = false;
            await loadMedia([
              `home/${photo.id}${Number.isFinite(photo.portraitCrop) ? "-portrait" : ""}.jpg`,
            ]);
            const plan = VibeDirector.plan(VibeAuto.describe(batch), {
              style: photo.style,
              seconds: 6,
              beds,
              framing: "cover",
              resolution: 720,
            });
            plan.project.audio.bed = photo.bed;
            const renderer = new VibeStudio.Renderer(
              document.createElement("canvas"),
              batch,
            );
            try {
              await renderer.loadAudio(plan.project);
              await renderer.beatPromise;
              if (renderer.beat)
                try {
                  VibeReel.align(plan.project, renderer.beats(plan.project));
                } catch {}
              await renderer.prepareVisuals(plan.project);
              const output = await renderer.export(plan.project, "mp4");
              return await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(",")[1]);
                reader.readAsDataURL(output.file);
              });
            } finally {
              await renderer.close();
            }
          }, photo);
          const raw = join(work, file);
          writeFileSync(raw, Buffer.from(data, "base64"));
          execFileSync("ffmpeg", [
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-i",
            raw,
            "-vf",
            "scale=360:640",
            "-c:v",
            "libx264",
            "-profile:v",
            "baseline",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "26",
            "-c:a",
            "aac",
            "-b:a",
            "64k",
            "-movflags",
            "+faststart",
            "-map_metadata",
            "-1",
            join(directory, file),
          ]);
        }
        const probe = JSON.parse(
          execFileSync(
            "ffprobe",
            [
              "-v",
              "error",
              "-show_streams",
              "-of",
              "json",
              join(directory, file),
            ],
            { encoding: "utf8" },
          ),
        );
        assert(
          probe.streams.some(
            (stream) =>
              stream.codec_type === "video" &&
              stream.width === 360 &&
              stream.height === 640,
          ),
        );
        assert(probe.streams.some((stream) => stream.codec_type === "audio"));
        photos.find((entry) => entry.id === photo.id).files.push(record(file));
      }
      for (const [file, size, maskable] of [
        ["icon180.png", 180, false],
        ["icon192.png", 192, false],
        ["icon512.png", 512, false],
        ["mask.png", 512, true],
      ]) {
        await page.evaluate(
          ({ size, maskable }) => {
            const mark = document.querySelector(".brand b");
            mark.parentElement.style.transform = "none";
            Object.assign(mark.style, {
              position: "fixed",
              left: "0",
              top: "0",
              margin: "0",
              padding: "0",
              border: "0",
              transform: "none",
              pointerEvents: "none",
            });
            mark.style.width = mark.style.height = `${size}px`;
            mark.style.flexShrink = "0";
            mark.style.borderRadius = maskable
              ? "0"
              : `${Math.round(size * 0.23)}px`;
            const symbol = mark.querySelector("svg");
            symbol.style.width = symbol.style.height = maskable ? "58%" : "70%";
            symbol.style.animation = "none";
          },
          { size, maskable },
        );
        await page
          .locator(".brand b")
          .screenshot({
            path: join(root, "public", file),
            omitBackground: true,
          });
        icons.push({
          file,
          size,
          sha256: sha(readFileSync(join(root, "public", file))),
        });
      }
    }
    writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          schemaVersion: 1,
          sourcesSha256: sha(readFileSync(join(directory, "sources.json"))),
          verifiedOn: sources.verifiedOn,
          photos,
          icons,
        },
        null,
        2,
      ) + "\n",
    );
    verify(!process.argv.includes("--images-only"));
  } finally {
    await browser?.close();
    server?.close();
    rmSync(work, { recursive: true, force: true });
  }
}
