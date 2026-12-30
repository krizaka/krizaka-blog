/* The built site (out/, which `npm run build` writes) as a static host serves it: a folder answers with its index.html, a missing
   address with 404.html. For the tests that need a real browser. */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const OUT = fileURLToPath(new URL("../../out", import.meta.url));
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** The file an address answers with. */
export function fileOf(path) {
  const file = join(OUT, decodeURIComponent(path));
  return existsSync(file) && statSync(file).isDirectory() ? join(file, "index.html") : file;
}

/** Serves out/ on a free port: its address, and how to stop it. */
export async function serveBuiltSite() {
  assert.ok(existsSync(join(OUT, "en/index.html")), "out/ holds the built site: run `npm run build` first");
  const server = createServer((req, res) => {
    const file = fileOf(new URL(req.url, "http://localhost").pathname);
    const found = existsSync(file);
    const answer = found ? file : join(OUT, "404.html");
    res.writeHead(found ? 200 : 404, { "Content-Type": TYPES[extname(answer)] ?? "application/octet-stream" });
    return res.end(readFileSync(answer));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}
