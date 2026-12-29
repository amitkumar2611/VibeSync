import { cp, mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
// Only the generated www directory is replaced. Keep the PWA and its service worker separate.
await rm("www", { recursive: true, force: true });
await mkdir("www");
await cp("public", "www", {
  recursive: true,
  filter: (name) =>
    ![
      "public/install.js",
      "public/sw.js",
      "public/manifest.webmanifest",
    ].includes(name),
});
await cp("mobile/bridge.js", "www/bridge.js");
await cp("notices", "www/notices", { recursive: true });
// Older WKWebView versions may report the wrong MIME type for .mjs.
await rename("www/ort-wasm-simd-threaded.mjs", "www/ort-wasm-simd-threaded.js");
const html = (await readFile("www/index.html", "utf8"))
  .replace(/<link rel="manifest" [^>]*>/, "")
  .replace("initial-scale=1", "initial-scale=1,viewport-fit=cover")
  .replace('<script src="install.js" defer></script>', "")
  .replace(
    '<script src="vision.js">',
    '<script src="bridge.js"></script><script src="vision.js">',
  )
  .replace("Install app", "About");
await writeFile("www/index.html", html);
