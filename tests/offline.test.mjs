// Reading offline (krizaka-blog#211): the shared core, the manifest written at build, the build check that every chapter can be saved.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  hasRoom,
  isNeverCached,
  listSaved,
  matchSaved,
  migrate,
  offlineUrl,
  removeSaved,
  saveEntries,
  savedCacheName,
} from "../lib/offline-core.mjs";
import { buildManifest, cssAssets, pageAssets, shellEntries } from "../scripts/offline.mjs";
import { offlineProblems } from "../scripts/check-offline.mjs";
import { RENAMED } from "./renamed-chapters.mjs";

/* A CacheStorage in memory: enough of the API for the core (open, keys, delete; match, put, keys, delete on a cache). */
function fakeCaches() {
  const store = new Map();
  const cache = (name) => ({
    async put(url, res) {
      store.get(name).set(String(url), res);
    },
    async match(url) {
      return store.get(name).get(String(url));
    },
    async delete(url) {
      return store.get(name).delete(String(url));
    },
    async keys() {
      return [...store.get(name).keys()].map((u) => ({ url: new URL(u, "https://blog.krizaka.com").href }));
    },
  });
  return {
    store,
    async open(name) {
      if (!store.has(name)) store.set(name, new Map());
      return cache(name);
    },
    async keys() {
      return [...store.keys()];
    },
    async delete(name) {
      return store.delete(name);
    },
    async match(url) {
      return [...store.values()].map((files) => files.get(String(url))).find(Boolean);
    },
  };
}
const okFetch =
  (log = []) =>
  async (url) => {
    log.push(url);
    return { ok: true, status: 200, json: async () => ({}) };
  };
const entry = (slug, assets = []) => ({ slug, title: slug, url: `/en/story/${slug}/`, assets });

test("the newsletter, the admin and the api are never cached, in both languages", () => {
  for (const p of ["/newsletter/", "/en/newsletter/", "/fr/newsletter/confirmed/", "/admin/", "/api/x"])
    assert.ok(isNeverCached(p), p);
  for (const p of ["/story/a/", "/en/story/a/", "/fr/story/a/", "/en/offline/", "/newsletterish/"])
    assert.ok(!isNeverCached(p), p);
});

test("a page that is not saved falls back to the offline page of its language", () => {
  assert.equal(offlineUrl("/en/story/a/"), "/en/offline/");
  assert.equal(offlineUrl("/story/a/"), "/en/offline/", "an old address is English");
  assert.equal(offlineUrl("/fr/story/a/"), "/fr/offline/");
});

test("saving stops when the origin is over 80 % of its quota, and never blocks when the browser does not say", () => {
  assert.equal(hasRoom({ usage: 10, quota: 100 }), true);
  assert.equal(hasRoom({ usage: 85, quota: 100 }), false);
  assert.equal(hasRoom(undefined), true);
});

test("a saved chapter is cached with what it draws, once per file, in the cache of the build", async () => {
  const caches = fakeCaches();
  const log = [];
  const e1 = entry("a", ["/_next/static/x.js", "/_next/static/f.woff2"]);
  const e2 = entry("b", ["/_next/static/x.js"]);
  await saveEntries(caches, "b1", [e1, e2], okFetch(log));
  assert.deepEqual([...caches.store.keys()], [savedCacheName("b1")]);
  assert.equal(log.filter((u) => u === "/_next/static/x.js").length, 1, "a shared script is fetched once");
  const manifest = { build: "b1", chapters: { en: [e1, e2], fr: [] } };
  assert.deepEqual((await listSaved(caches, manifest)).sort(), ["/en/story/a/", "/en/story/b/"]);
  await removeSaved(caches, ["/en/story/a/"]);
  assert.deepEqual(await listSaved(caches, manifest), ["/en/story/b/"]);
});

test("a quota error stops the save and is reported; a missing cover does not", async () => {
  const caches = fakeCaches();
  const quota = async (url) => {
    if (url.endsWith(".webp")) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    return { ok: true };
  };
  await assert.rejects(saveEntries(caches, "b1", [entry("a", ["https://c/x.webp"])], quota), {
    name: "QuotaExceededError",
  });
  const missingCover = async (url) => {
    if (url.endsWith(".webp")) throw new TypeError("network");
    return { ok: true };
  };
  await saveEntries(caches, "b2", [entry("a", ["https://c/x.webp"])], missingCover);
});

test("a new build re-saves what the reader had saved and drops the old cache; one chapter removed from the site goes with it", async () => {
  const caches = fakeCaches();
  const old = { build: "old", chapters: { en: [entry("a"), entry("gone")], fr: [] } };
  await saveEntries(caches, "old", old.chapters.en, okFetch());
  const next = { build: "new", chapters: { en: [entry("a", ["/_next/static/n.js"]), entry("b")], fr: [] } };
  const log = [];
  const fetchFn = async (url, init) =>
    url === "/offline-manifest.json" ? { ok: true, json: async () => next } : okFetch(log)(url, init);
  assert.equal(await migrate(caches, fetchFn), 1);
  assert.deepEqual(await caches.keys(), [savedCacheName("new")]);
  assert.deepEqual(await listSaved(caches, next), ["/en/story/a/"], "b was never saved, gone is no longer published");
  assert.ok(log.includes("/_next/static/n.js"), "the new page's files are saved with it");
  assert.equal(await migrate(caches, fetchFn), 0, "nothing to do the second time");
});

test("a chapter saved at its old address is kept at the new one", async () => {
  const caches = fakeCaches();
  const before = [
    { ...entry("a"), url: "/story/a/" },
    { ...entry("a"), url: "/fr/story/a/" },
  ];
  await saveEntries(caches, "old", before, okFetch());
  const next = {
    build: "new",
    chapters: { en: [entry("a"), entry("b")], fr: [{ ...entry("a"), url: "/fr/story/a/" }] },
  };
  assert.deepEqual((await listSaved(caches, next)).sort(), ["/en/story/a/", "/fr/story/a/"], "read as its twin");
  const fetchFn = async (url, init) =>
    url === "/offline-manifest.json" ? { ok: true, json: async () => next } : okFetch()(url, init);
  assert.equal(await migrate(caches, fetchFn), 2);
  assert.deepEqual(await caches.keys(), [savedCacheName("new")]);
  assert.deepEqual([...caches.store.get(savedCacheName("new")).keys()].sort(), ["/en/story/a/", "/fr/story/a/"]);
});

test("a chapter removed before the move leaves its old address too", async () => {
  const caches = fakeCaches();
  await saveEntries(caches, "old", [{ ...entry("a"), url: "/story/a/" }], okFetch());
  await removeSaved(caches, ["/en/story/a/"]);
  assert.deepEqual([...caches.store.get(savedCacheName("old")).keys()], []);
});

test("a chapter saved at its former address is still saved", async () => {
  const [[old, now]] = Object.entries(RENAMED);
  for (const [locale, home] of [
    ["en", ""],
    ["fr", "/fr"],
  ]) {
    const { out } = renamedBuild(now, locale);
    const next = buildManifest(out, [{ slug: now, title: "T", chapter: 1, locale }]);
    const caches = fakeCaches();
    await saveEntries(caches, "old", [{ ...entry(old), url: `${home}/story/${old}/` }], okFetch());
    const fetchFn = async (url, init) =>
      url === "/offline-manifest.json" ? { ok: true, json: async () => next } : okFetch()(url, init);
    assert.deepEqual(await listSaved(caches, next), [`/${locale}/story/${now}/`]);
    assert.equal(await migrate(caches, fetchFn), 1);
    assert.deepEqual([...caches.store.get(savedCacheName(next.build)).keys()], [`/${locale}/story/${now}/`]);
  }
});

test("a chapter whose move was interrupted still opens with no network, at each of its addresses", async () => {
  const [[old, now]] = Object.entries(RENAMED);
  const manifest = { chapters: { en: [entry("a"), { ...entry(now), former: [`/en/story/${old}/`] }], fr: [] } };
  const caches = fakeCaches();
  await saveEntries(caches, "old", [{ url: "/story/a/", assets: [] }], async () => ({ ok: true, page: "a" }));
  await saveEntries(caches, "old", [{ url: `/story/${old}/`, assets: [] }], async () => ({ ok: true, page: now }));
  for (const path of ["/story/a/", "/en/story/a/"])
    assert.equal((await matchSaved(caches, path, manifest))?.page, "a", path);
  for (const path of [`/story/${old}/`, `/en/story/${old}/`, `/en/story/${now}/`])
    assert.equal((await matchSaved(caches, path, manifest))?.page, now, path);
  assert.equal(await matchSaved(caches, "/en/story/b/", manifest), undefined, "not saved");
  assert.equal(await matchSaved(caches, "/fr/story/a/", manifest), undefined, "saved in English only");
});

test("a chapter saved at its new address opens from its old one with no network", async () => {
  const caches = fakeCaches();
  await saveEntries(caches, "new", [entry("a")], async () => ({ ok: true, page: "a" }));
  assert.equal((await matchSaved(caches, "/story/a/", { chapters: { en: [entry("a")] } }))?.page, "a");
});

/** A build that holds one chapter's page. */
function renamedBuild(slug, locale) {
  const out = mkdtempSync(join(tmpdir(), "offline-"));
  const dir = join(out, locale, "story", slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), "<html><body><p>T</p></body></html>");
  return { out };
}

test("pageAssets reads the files a page draws, not its metadata, its videos or its JSON-LD", () => {
  const html = `<html><head><meta property="og:image" content="https://krizaka-assets.b-cdn.net/og.png"/>
    <link rel="stylesheet" href="/_next/static/chunks/a.css"/><link rel="canonical" href="https://blog.krizaka.com/_next/static/chunks/no.js"/>
    <script type="application/ld+json">{"image":"https://krizaka-assets.b-cdn.net/ld.webp"}</script></head>
    <body><script src="/_next/static/chunks/b.js"></script><img srcset="https://krizaka-assets.b-cdn.net/site/blog/c.1.avif 480w, https://krizaka-assets.b-cdn.net/site/blog/c.2.avif 768w"/>
    <video><source src="https://krizaka-assets.b-cdn.net/site/blog/v.mp4"/></video><p>/_next/static/chunks/%23n</p></body></html>`;
  assert.deepEqual(pageAssets(html).sort(), [
    "/_next/static/chunks/a.css",
    "/_next/static/chunks/b.js",
    "https://krizaka-assets.b-cdn.net/site/blog/c.1.avif",
    "https://krizaka-assets.b-cdn.net/site/blog/c.2.avif",
  ]);
});

test("cssAssets resolves the fonts a stylesheet draws against the stylesheet", () => {
  const css =
    '@font-face{src:url(../media/f.woff2) format("woff2")}a{background:url(data:image/png;base64,AA)}b{filter:url(%23n)}';
  assert.deepEqual(cssAssets(css, "/_next/static/chunks/a.css"), ["/_next/static/media/f.woff2"]);
});

/* A build in a folder: two chapters (one per language), the two offline pages, a stylesheet and its font. */
function fixture({ dropFont = false } = {}) {
  const out = mkdtempSync(join(tmpdir(), "offline-"));
  const put = (path, text) => {
    mkdirSync(join(out, path, ".."), { recursive: true });
    writeFileSync(join(out, path), text);
  };
  put("_next/static/chunks/a.css", "@font-face{src:url(../media/f.woff2)}");
  put("_next/static/chunks/a.js", "1");
  if (!dropFont) put("_next/static/media/f.woff2", "f");
  const page = (t) =>
    `<html><link rel="stylesheet" href="/_next/static/chunks/a.css"/><script src="/_next/static/chunks/a.js"></script><h1>${t}</h1></html>`;
  put("en/story/one/index.html", page("one"));
  put("fr/story/un/index.html", page("un"));
  put("en/offline/index.html", page("offline"));
  put("fr/offline/index.html", page("hors ligne"));
  return out;
}
const chapters = [
  { slug: "one", locale: "en", title: "One", chapter: 1 },
  { slug: "un", locale: "fr", title: "Un", chapter: 1 },
];
const fakeSw = (extra = "") =>
  `(()=>{var p=[{url:"/en/offline/",revision:"a"},{url:"/fr/offline/",revision:"b"},{url:"/offline-manifest.json",revision:"c"},{url:"/_next/static/chunks/a.js",revision:null}${extra}]})()`;

test("the manifest lists every chapter with its page, its script, its style and the font the style draws", () => {
  const out = fixture();
  const m = buildManifest(out, chapters);
  assert.equal(m.build.length, 12);
  assert.deepEqual(m.chapters.en[0].assets, [
    "/_next/static/chunks/a.css",
    "/_next/static/chunks/a.js",
    "/_next/static/media/f.woff2",
  ]);
  assert.equal(m.chapters.fr[0].url, "/fr/story/un/");
  assert.equal(buildManifest(out, chapters).build, m.build, "the same text is the same build");
  const shell = shellEntries(out, JSON.stringify(m)).map((e) => e.url);
  for (const u of ["/en/offline/", "/fr/offline/", "/offline-manifest.json", "/_next/static/media/f.woff2"])
    assert.ok(shell.includes(u), u);
});

test("the build check passes when every chapter can be saved and the worker precache is complete", () => {
  const out = fixture();
  writeFileSync(join(out, "offline-manifest.json"), JSON.stringify(buildManifest(out, chapters)));
  writeFileSync(join(out, "sw.js"), fakeSw());
  assert.deepEqual(offlineProblems(out, chapters), []);
});

test("the build check names a chapter missing from the manifest, a file that is not in the build and a worker that cannot load", () => {
  const out = fixture({ dropFont: true });
  const manifest = buildManifest(out, chapters);
  manifest.chapters.fr = [];
  writeFileSync(join(out, "offline-manifest.json"), JSON.stringify(manifest));
  writeFileSync(join(out, "sw.js"), `import {x} from "y";\nself.__WB_MANIFEST;[{url:"/en/offline/"}]`);
  const problems = offlineProblems(out, chapters).join("\n");
  assert.match(problems, /chapter fr\/un is not in offline-manifest\.json/);
  assert.match(problems, /f\.woff2 is listed but not in the build/);
  assert.match(problems, /sw\.js is not a bundled classic script/);
  assert.match(problems, /sw\.js does not precache \/fr\/offline\//);
});

test("the build check refuses the newsletter in the manifest or in the precache", () => {
  const out = fixture();
  const manifest = buildManifest(out, chapters);
  manifest.chapters.en.push({ slug: "x", title: "x", url: "/en/newsletter/", assets: [] });
  writeFileSync(join(out, "offline-manifest.json"), JSON.stringify(manifest));
  writeFileSync(join(out, "sw.js"), fakeSw(',{url:"/fr/newsletter/",revision:"z"}'));
  const problems = offlineProblems(out, chapters).join("\n");
  assert.match(problems, /\/en\/newsletter\/: the newsletter and the admin are never saved/);
  assert.match(problems, /sw\.js precaches \/fr\/newsletter\/, which is never cached/);
});

test("the worker source never opens a cache of its own for pages: it answers from what was saved", () => {
  const src = readFileSync(new URL("../scripts/sw-src.js", import.meta.url), "utf8");
  assert.ok(!/caches\.open\(/.test(src), "only the reader's save writes pages");
  assert.match(src, /isNeverCached/);
});
