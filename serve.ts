// Word Vault — the little file server for local play and screenshots.
// Serves the game directory over HTTP so the dictionary can load with a
// same-origin fetch and headless Chromium can stage the three shots.
// Nothing here is part of the shipped game; the entrypoint only ever
// copies game/ and screenshots/ into the output folder.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const gameRoot = resolve(dirname(fileURLToPath(import.meta.url)), "game");
const port = Number(process.env.PORT ?? 8080);

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// Turn a request path into a file under the game root, or null when the
// path tries to climb out of it.
function fileFor(requestPath) {
  let rel = requestPath.split("?")[0].split("#")[0];
  try {
    rel = decodeURIComponent(rel);
  } catch {
    return null;
  }
  if (rel === "/") rel = "/index.html";
  const joined = normalize(join(gameRoot, rel));
  if (joined !== gameRoot && !joined.startsWith(gameRoot + sep)) return null;
  return joined;
}

const server = createServer(async (request, response) => {
  const target = fileFor(request.url ?? "/");
  if (target === null) {
    response.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
    response.end("Forbidden\n");
    return;
  }
  try {
    const body = await readFile(target);
    const type = CONTENT_TYPES[extname(target).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
    response.end(body);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found\n");
    } else {
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      response.end("Server error\n");
    }
  }
});

server.listen(port, () => {
  console.log(`Word Vault is live at http://localhost:${port}/`);
});
