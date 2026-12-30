// The files at the old addresses (krizaka-internal#8118): scripts/write-stubs.mjs reads an export and writes, at each address the
// blog had before /en, a small page that leads to where it lives now.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { stubProblems } from "../scripts/check-meta.mjs";
import { writeStubs } from "../scripts/write-stubs.mjs";

const PAGES = {
  "en/index.html": "The story",
  "en/story/x/index.html": "Chapter &amp; X",
  "en/basics/index.html": "The basics",
  "en/basics/live/index.html": "A live post",
  "fr/index.html": "L’histoire",
  "fr/basics/index.html": "Les bases",
  "fr/basics/live/index.html": "Un billet",
};
const REDIRECTS = {
  live: { en: "/en/basics/live/", fr: "/fr/basics/live/" },
  absorbed: { en: "/en/story/x/#the-price", fr: "/fr/#le-résultat" },
  "series:one": { en: "/en/", fr: "/fr/" },
  "page:/tags/ai/": { en: "/en/basics/", fr: "/fr/basics/" },
};

/** An export as `next build` leaves it: the pages of each language under their prefix, and files at the root. */
function exported(extra = {}) {
  const out = mkdtempSync(join(tmpdir(), "stubs-"));
  const files = Object.entries(PAGES).map(([path, title]) => [path, `<html><title>${title}</title></html>`]);
  for (const [path, text] of [...files, ...Object.entries(extra)]) {
    mkdirSync(join(out, path, ".."), { recursive: true });
    writeFileSync(join(out, path), text);
  }
  return { out, read: (path) => readFileSync(join(out, path), "utf8"), has: (path) => existsSync(join(out, path)) };
}

test("every English page gets a file at its old address", () => {
  const { out, read } = exported();
  writeStubs(out, { redirects: REDIRECTS });
  const stub = read("story/x/index.html");
  assert.ok(stub.includes('<link rel="canonical" href="https://blog.krizaka.com/en/story/x/">'));
  assert.doesNotMatch(stub, /noindex/, "a search engine follows it to the page of today");
  assert.ok(stub.includes('<meta http-equiv="refresh" content="0; url=/en/story/x/">'));
  assert.ok(stub.includes('<a href="/en/story/x/">'), "a visible link");
  assert.match(stub, /Chapter &amp; X/, "the link says the title of the page it leads to");
  for (const path of ["index.html", "story/x/index.html", "basics/index.html", "basics/live/index.html"])
    assert.deepEqual(stubProblems(read(path)), [], path);
});

test("the root links both languages and refreshes to English without a script", () => {
  const { out, read } = exported();
  writeStubs(out, { redirects: REDIRECTS });
  const door = read("index.html");
  assert.match(door, /navigator\.languages/);
  assert.ok(door.includes('<a href="/en/"') && door.includes('<a href="/fr/"'));
  assert.ok(door.includes('<noscript><meta http-equiv="refresh" content="0; url=/en/"></noscript>'));
});

test("an old address is closed to search engines only when its page is", () => {
  const closed = '<html><head><title>Expired</title><meta name="robots" content="noindex, follow"/></head></html>';
  const { out, read } = exported({ "en/newsletter/expired/index.html": closed });
  writeStubs(out, { redirects: REDIRECTS });
  assert.ok(read("newsletter/expired/index.html").includes('<meta name="robots" content="noindex, follow">'));
  for (const path of ["index.html", "story/x/index.html", "posts/absorbed/index.html", "fr/series/one/index.html"])
    assert.doesNotMatch(read(path), /noindex/, path);
});

test("a real file is never overwritten", () => {
  const real = "<html><h1>A file Next wrote</h1></html>";
  const { out, read } = exported({ "story/x/index.html": real, "index.html": real });
  writeStubs(out, { redirects: REDIRECTS });
  assert.equal(read("story/x/index.html"), real);
  assert.equal(read("index.html"), real);
  assert.match(read("fr/basics/live/index.html"), /Un billet/, "a live French post keeps its own page");
});

test("a retired address leads where lib/redirects.json says, in each language, with its section", () => {
  const { out, read } = exported();
  writeStubs(out, { redirects: REDIRECTS });
  assert.ok(read("posts/absorbed/index.html").includes("url=/en/story/x/#the-price"));
  assert.ok(read("basics/absorbed/index.html").includes("url=/en/story/x/#the-price"));
  assert.ok(read("fr/posts/absorbed/index.html").includes("url=/fr/#le-résultat"));
  assert.ok(read("fr/series/one/index.html").includes("url=/fr/"));
  assert.ok(read("tags/ai/index.html").includes("url=/en/basics/"));
  assert.ok(read("posts/live/index.html").includes("url=/en/basics/live/"));
  assert.ok(read("basics/live/index.html").includes("url=/en/basics/live/"), "a live post's twin, not a retired one");
  for (const path of ["posts/absorbed", "fr/posts/absorbed", "fr/series/one"])
    assert.deepEqual(stubProblems(read(`${path}/index.html`)), [], path);
});

test("a second run writes the same files", () => {
  const { out, read } = exported();
  const first = writeStubs(out, { redirects: REDIRECTS });
  const before = read("basics/live/index.html");
  assert.equal(writeStubs(out, { redirects: REDIRECTS }), first);
  assert.equal(read("basics/live/index.html"), before);
});

test("the private preview has no stub", () => {
  const { out, has } = exported();
  assert.equal(writeStubs(out, { redirects: REDIRECTS, previewPath: "/preview/token" }), 0);
  for (const path of ["index.html", "story/x/index.html", "posts/absorbed/index.html"]) assert.ok(!has(path), path);
  const build = readFileSync(new URL("../scripts/build.mjs", import.meta.url), "utf8");
  const preview = build.slice(build.indexOf("if (token) {"));
  assert.match(
    preview,
    /run\("node", \["scripts\/postbuild\.mjs"\], preview\)/,
    "the postbuild of the preview knows it is one",
  );
});
