// The addresses of the blog, on the built site and in a real browser (krizaka-internal#8118): the root opens the reader's language,
// and every address published before /en still leads to a page. Reads out/, which `npm run build` writes.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { isRedirectStub } from "../../lib/retired-core.mjs";
import { RENAMED } from "../renamed-chapters.mjs";

const OUT = fileURLToPath(new URL("../../out", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const OLD_PATHS = readFileSync(new URL("old-sitemap.txt", import.meta.url), "utf8")
  .trim()
  .split("\n");

/** The file an address answers with, as a static host does: a folder answers with its index.html. */
function fileOf(path) {
  const file = join(OUT, decodeURIComponent(path));
  return existsSync(file) && statSync(file).isDirectory() ? join(file, "index.html") : file;
}

let server;
let browser;
let base;

before(async () => {
  assert.ok(existsSync(join(OUT, "en/index.html")), "out/ holds the built site: run `npm run build` first");
  server = createServer((req, res) => {
    const file = fileOf(new URL(req.url, "http://localhost").pathname);
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    return res.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
});

/** Where a browser ends when it opens `path`: the address once the page it leads to is loaded. */
async function landing(path, options = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", ...options });
  try {
    const page = await context.newPage();
    await page.goto(`${base}${path}`);
    await page.locator("h1").first().waitFor();
    return page.url().slice(base.length);
  } finally {
    await context.close();
  }
}

test("the root opens the reader's language", async () => {
  assert.equal(await landing("/", { locale: "fr-CA" }), "/fr/");
  assert.equal(await landing("/", { locale: "en-US" }), "/en/");
  assert.equal(await landing("/", { locale: "de-DE" }), "/en/");
  assert.equal(await landing("/", { locale: "fr-CA", javaScriptEnabled: false }), "/en/");
});

test("an old address keeps its query and its anchor", async () => {
  assert.equal(await landing("/story/what-a-gpu-costs/?a=1#top"), "/en/story/what-a-gpu-costs/?a=1#top");
  assert.equal(
    await landing("/posts/why-we-moved-our-15-november-date/?a=1"),
    "/en/story/what-a-gpu-costs/?a=1#why-i-moved-15-november",
    "a retired address brings its own section",
  );
  assert.equal(await landing("/story/what-a-gpu-costs/", { javaScriptEnabled: false }), "/en/story/what-a-gpu-costs/");
});

/** Where a path of the old sitemap is today: under its language, and under its new slug for the two renamed chapters. */
function pageToday(path) {
  const page = path.startsWith("/fr/") ? path : `/en${path}`;
  const slug = page.split("/").at(-2);
  return slug in RENAMED ? page.replace(slug, RENAMED[slug]) : page;
}

test("the two renamed chapters open from their old addresses, in one jump", async () => {
  for (const [old, now] of Object.entries(RENAMED)) {
    assert.equal(await landing(`/story/${old}/`), `/en/story/${now}/`);
    assert.equal(await landing(`/fr/story/${old}/`), `/fr/story/${now}/`);
  }
});

test("every address of the old sitemap leads to a page", async () => {
  assert.ok(OLD_PATHS.length > 90, "the sitemap of main before /en");
  for (const path of OLD_PATHS) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    if (!isRedirectStub(html)) continue;
    const target = /url=([^"#]+)/.exec(html)[1];
    assert.equal(target, pageToday(path), `${path} leads to its page of today`);
    const page = readFileSync(fileOf(target), "utf8");
    assert.ok(!isRedirectStub(page), `${path}: one jump, to a page`);
  }
});

test("the sitemap lists the pages, not the stubs", () => {
  const sitemap = readFileSync(join(OUT, "sitemap.xml"), "utf8");
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(paths.length >= OLD_PATHS.length);
  for (const path of paths) {
    assert.match(path, /^\/(en|fr)\//);
    assert.ok(!isRedirectStub(readFileSync(fileOf(path), "utf8")), `${path} is a page`);
  }
});
