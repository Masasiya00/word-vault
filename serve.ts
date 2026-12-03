// Word Vault — a small static file server for playing the game locally.
//
//   node serve.ts
//
// Serves game/ over HTTP on port 8901 (or $PORT): the page at /, its scripts,
// its dictionary and its assets, each with the right MIME type. Nothing but
// plain files under game/ is ever served, and no request can climb out of it.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number.parseInt(process.env.PORT ?? '8901', 10) || 8901;

/** The content type for each extension the game serves. */
const CONTENT_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.svg', 'image/svg+xml'],
  ['.wasm', 'application/wasm'],
]);

/** The file under game/ a request path names, or null when it escapes the game. */
function fileFor(requestPath) {
  const decoded = decodeURIComponent(requestPath.split(/[?#]/, 1)[0] ?? '/');
  const rel = normalize(decoded.replace(/^\/+/, ''));
  const joined = resolve(gameRoot, rel === '' ? '.' : rel);
  if (joined !== gameRoot && !joined.startsWith(gameRoot + sep)) return null;
  return joined;
}

const server = createServer(async (request, response) => {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Method not allowed.\n');
      return;
    }
    let target = fileFor(new URL(request.url ?? '/', 'http://localhost').pathname);
    if (target === null) {
      response.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Forbidden.\n');
      return;
    }
    let body;
    try {
      body = await readFile(target);
    } catch (error) {
      if (error.code === 'EISDIR') {
        body = await readFile(join(target, 'index.html'));
        target = join(target, 'index.html');
      } else throw error;
    }
    response.writeHead(200, {
      'content-type': CONTENT_TYPES.get(extname(target).toLowerCase()) ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': 'no-cache',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found.\n');
  }
});

server.listen(port, () => {
  console.log(`Word Vault serving game/ at http://localhost:${port}/`);
});
