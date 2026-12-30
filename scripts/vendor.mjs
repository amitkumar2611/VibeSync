import { build } from "esbuild";
import { copyFile, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const result = await build({
  absWorkingDir: root,
  stdin: {
    contents: [
      'export { Input, BlobSource, ALL_FORMATS, EncodedPacketSink, AudioBufferSink, CanvasSink, Output, BufferTarget, CanvasSource, AudioBufferSource, Mp4OutputFormat, WebMOutputFormat, canEncodeVideo, canEncodeAudio } from "mediabunny";',
      'export { openDB } from "idb";',
      'export { guess as guessBeat } from "web-audio-beat-detector";',
      'export { default as Sortable } from "sortablejs";',
    ].join("\n"),
    resolveDir: root,
    sourcefile: "studio-vendor-entry.js",
  },
  outfile: join(root, "public/studio-vendor.js"),
  bundle: true,
  minify: true,
  platform: "browser",
  format: "iife",
  globalName: "VibeVendor",
  target: "es2020",
  legalComments: "eof",
  metafile: true,
});

const packages = new Set();
const visionPackage = "node_modules/@techstark/opencv-js";
const visionMetadata = JSON.parse(
  await readFile(join(root, visionPackage, "package.json"), "utf8"),
);
await copyFile(
  join(root, visionPackage, visionMetadata.main),
  join(root, "public/opencv.js"),
);
packages.add(visionPackage);
for (const input of Object.keys(result.metafile.inputs)) {
  if (!input.startsWith("node_modules/")) continue;
  const parts = input.split("/");
  packages.add(parts.slice(0, parts[1].startsWith("@") ? 3 : 2).join("/"));
}
const notices = [];
for (const folder of [...packages].sort()) {
  const directory = join(root, folder);
  const metadata = JSON.parse(
    await readFile(join(directory, "package.json"), "utf8"),
  );
  const licenses = (await readdir(directory)).filter((name) =>
    /^licen[cs]e(?:\.|$)/i.test(name),
  );
  if (!licenses.length)
    throw new Error(`Missing bundled license: ${metadata.name}`);
  notices.push(
    `${metadata.name} ${metadata.version}\n${metadata.license || ""}\n`,
  );
  for (const license of licenses)
    notices.push(await readFile(join(directory, license), "utf8"));
}
await writeFile(
  join(root, "notices/studio-dependencies"),
  notices.join("\n\n"),
);
console.log(
  `Bundled ${packages.size} browser dependencies with license notices.`,
);
