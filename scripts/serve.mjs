import { createServer } from "node:http";
import { createReadStream, existsSync, realpathSync } from "node:fs";
import { stat, realpath } from "node:fs/promises";
import {
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

export function contentSecurityPolicy(pathname) {
  return pathname === "/enhance-worker.js"
    ? "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'none'; object-src 'none'"
    : "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'";
}

export function createStaticServer(directory = join(root, "public")) {
  const base = realpathSync(resolve(directory));
  return createServer(async (request, response) => {
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" });
      response.end();
      return;
    }
    try {
      const pathname = decodeURIComponent(
        new URL(request.url, "http://localhost").pathname,
      );
      if (pathname.split("/").some((part) => part.startsWith("."))) {
        response.writeHead(403);
        response.end();
        return;
      }
      const file = resolve(
        base,
        "." + pathname,
        pathname.endsWith("/") ? "index.html" : "",
      );
      const location = relative(base, await realpath(file));
      const details = await stat(file);
      if (
        location.startsWith(".." + sep) ||
        isAbsolute(location) ||
        !details.isFile()
      ) {
        response.writeHead(404);
        response.end();
        return;
      }
      const headers = {
        "Content-Type": types[extname(file)] || "application/octet-stream",
        "Accept-Ranges": "bytes",
        "Content-Length": details.size,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": contentSecurityPolicy(pathname),
      };
      let start = 0;
      let end = details.size - 1;
      let statusCode = 200;
      if (request.headers.range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range.trim());
        const suffix = match && !match[1] ? Number(match[2]) : 0;
        start = match?.[1]
          ? Number(match[1])
          : Math.max(0, details.size - suffix);
        end =
          match?.[1] && match[2]
            ? Math.min(Number(match[2]), details.size - 1)
            : details.size - 1;
        if (
          !match ||
          (!match[1] && (!Number.isSafeInteger(suffix) || suffix <= 0)) ||
          !Number.isSafeInteger(start) ||
          !Number.isSafeInteger(end) ||
          start > end ||
          start >= details.size ||
          !details.size
        ) {
          response.writeHead(416, {
            ...headers,
            "Content-Length": 0,
            "Content-Range": `bytes */${details.size}`,
          });
          response.end();
          return;
        }
        statusCode = 206;
        headers["Content-Range"] = `bytes ${start}-${end}/${details.size}`;
        headers["Content-Length"] = end - start + 1;
      }
      response.writeHead(statusCode, headers);
      if (request.method === "HEAD" || !details.size) response.end();
      else
        createReadStream(file, { start, end })
          .on("error", () => response.destroy())
          .pipe(response);
    } catch (error) {
      response.writeHead(error instanceof URIError ? 400 : 404);
      response.end();
    }
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const environment = join(root, ".env");
  if (existsSync(environment)) process.loadEnvFile(environment);
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || "127.0.0.1";
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("PORT must be between 1 and 65535.");
  const server = createStaticServer();
  server.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.listen(port, host, () =>
    console.log(`VibeSync: http://${host}:${port}/`),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => server.close());
}
