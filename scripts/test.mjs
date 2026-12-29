import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, execFileSync } from "node:child_process";
import { createStaticServer } from "./serve.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const work = mkdtempSync(join(tmpdir(), "vibesync-web-"));
execFileSync("ffmpeg", [
  "-nostdin",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "anullsrc",
  "-t",
  "2",
  join(work, "silence.wav"),
]);
execFileSync("ffmpeg", [
  "-nostdin",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "testsrc2=size=320x240:rate=15",
  "-t",
  "2",
  join(work, "test.webm"),
]);
const server = createStaticServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const environment = {
  ...process.env,
  VIBESYNC_TEST_DIR: work,
  VIBESYNC_URL:
    process.env.VIBESYNC_URL || `http://127.0.0.1:${server.address().port}/`,
};
const run = (script) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], {
      cwd: root,
      env: environment,
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${script} exited with ${code}`)),
    );
  });
try {
  await run("test.cjs");
  await run("scripts/test-reopen.cjs");
  for (const index of [1, 3]) {
    const output = JSON.parse(
      execFileSync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "stream=codec_type",
          "-of",
          "json",
          join(work, `out${index}.webm`),
        ],
        { encoding: "utf8" },
      ),
    );
    assert(output.streams.some((stream) => stream.codec_type === "audio"));
    assert(output.streams.some((stream) => stream.codec_type === "video"));
  }
  console.log(
    `Web regressions and audio/video stream checks passed. Evidence: ${work}`,
  );
} finally {
  await new Promise((resolve) => server.close(resolve));
}
