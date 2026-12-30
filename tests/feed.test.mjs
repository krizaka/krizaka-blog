import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { RENAMED } from "./renamed-chapters.mjs";

/* /feed.xml is pure RSS, for readers: no XSLT (Chrome is removing it). RSS and Atom stay as files, not as pages (krizaka-blog#123):
   the human page /feed/ is gone — its address is a stub to the story — and every « RSS » link of the site names the file itself. The
   e-mail form is the main way to follow (the home's newsletter line, the end of every post). */
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the feeds carry no XSLT stylesheet and the stylesheet is gone", () => {
  const feeds = read("lib/feeds.ts");
  assert.doesNotMatch(feeds, /xml-stylesheet|feed\.xsl/);
  assert.match(feeds, /<\?xml version="1\.0" encoding="UTF-8"\?>\\n<rss version="2\.0"/);
  assert.equal(existsSync(new URL("../lib/feed-xsl.ts", import.meta.url)), false);
  assert.equal(existsSync(new URL("../app/(en)/feed.xsl", import.meta.url)), false);
  assert.doesNotMatch(read("scripts/ci-after-build.sh"), /xsltproc|grep -q '<\?xml-stylesheet/);
});

test("/feed.xml stays the raw feed in both languages", () => {
  assert.match(read("app/(en)/feed.xml/route.ts"), /application\/rss\+xml/);
  assert.match(read("app/fr/feed.xml/route.ts"), /application\/rss\+xml/);
  assert.match(read("lib/seo.ts"), /"application\/rss\+xml": `\$\{SITE_URL\}\$\{filePrefix\(locale\)\}\/feed\.xml`/);
});

test("the feed page is gone: /feed/ is a retired address in both languages, and nothing renders it", () => {
  assert.deepEqual(JSON.parse(read("lib/redirects.json"))["page:/feed/"], { en: "/en/", fr: "/fr/" });
  for (const f of ["app/(en)/feed/page.tsx", "app/(en)/en/feed/page.tsx", "app/fr/feed/page.tsx"])
    assert.equal(existsSync(new URL(`../${f}`, import.meta.url)), false, f);
  assert.equal(existsSync(new URL("../app/components/feed/FeedPage.tsx", import.meta.url)), false);
  assert.doesNotMatch(read("app/sitemap.ts"), /"\/feed"/);
  for (const l of ["en", "fr"])
    assert.equal(JSON.parse(read(`messages/${l}.json`)).feedPage, undefined, `${l}: no feedPage words left`);
});

test("every human-facing RSS link names the file (/feed.xml), never the removed /feed/ page", () => {
  const post = read("app/components/pages/PostPage.tsx");
  const footer = read("app/components/SiteFooter.tsx");
  assert.match(post, /\/feed\.xml`/, "PostPage links /feed.xml");
  assert.doesNotMatch(post, /\/feed\/`|localizedPath\(locale, "\/feed"\)/, "PostPage does not link /feed/");
  assert.match(footer, /own\("\/feed\.xml"\)/, "the footer links /feed.xml");
  assert.doesNotMatch(footer, /own\("\/feed\/?"\)/, "the footer does not link /feed/");
  assert.doesNotMatch(read("app/components/TopBar.tsx"), /\/feed/, "the bar carries no feed");
  assert.match(footer, /own\("\/atom\.xml"\)/, "the Atom file stays a file, for readers");
});

test("on a post, « Subscribe » goes to the e-mail form and the feed is a secondary link", () => {
  const page = read("app/components/pages/PostPage.tsx");
  const form = read("app/components/newsletter/NewsletterSection.tsx");
  assert.match(page, /variant="primary"[^]*?href="#subscribe"/);
  assert.match(page, /variant="ghost"[^]*?\/feed\.xml`/);
  assert.match(form, /id="subscribe"/);
  assert.match(page, /<NewsletterSection locale=\{locale\} where="post" \/>/);
});

/* The feeds list the chapters of the story and the posts that remain, each at its own address (lib/feeds.ts feedEntriesOf).
   A retired post is not a post any more, so it is in neither. */
test("the four feed routes read feedEntriesOf: the chapters and the remaining posts, at their own addresses", () => {
  const routes = {
    "app/(en)/feed.xml/route.ts": /rss\("en", feedEntriesOf\("en"\)\)/,
    "app/(en)/atom.xml/route.ts": /atom\("en", feedEntriesOf\("en"\)\)/,
    "app/fr/feed.xml/route.ts": /rss\("fr", feedEntriesOf\("fr"\)\)/,
    "app/fr/atom.xml/route.ts": /atom\("fr", feedEntriesOf\("fr"\)\)/,
  };
  for (const [f, re] of Object.entries(routes)) assert.match(read(f), re, f);
  const feeds = read("lib/feeds.ts");
  assert.match(feeds, /\.\.\.chaptersOf\(locale\)\.map\(\(item\) => \(\{ item, path: chapterPath\(item\.slug\) \}\)\)/);
  assert.match(feeds, /\.\.\.postsOf\(locale\)\.map\(\(item\) => \(\{ item, path: postPath\(item\.slug\) \}\)\)/);
  assert.equal(
    (feeds.match(/absoluteUrl\(locale, path\)/g) ?? []).length,
    3,
    "the RSS item, the Atom entry and the JSON Feed item link to the entry's own path",
  );
});

test("JSON Feed 1.1: both languages, the same entries as the RSS, each with its own address, advertised in the head", () => {
  for (const [f, lang] of [
    ["app/(en)/feed.json/route.ts", "en"],
    ["app/fr/feed.json/route.ts", "fr"],
  ]) {
    assert.match(read(f), new RegExp(`jsonFeed\\("${lang}", feedEntriesOf\\("${lang}"\\)\\)`), f);
    assert.match(read(f), /application\/feed\+json/, f);
  }
  const feeds = read("lib/feeds.ts");
  assert.match(feeds, /https:\/\/jsonfeed\.org\/version\/1\.1/);
  assert.match(feeds, /feed_url: `\$\{SITE_URL\}\$\{filePrefix\(locale\)\}\/feed\.json`/);
  assert.match(read("lib/seo.ts"), /"application\/feed\+json"/);
});

test("the feeds show each entry's publishedAt, the instant they are ordered by (krizaka-internal#3906)", () => {
  const feeds = read("lib/feeds.ts");
  assert.match(feeds, /<pubDate>\$\{new Date\(publishedTime\(p\)\)/);
  assert.match(feeds, /<published>\$\{published\(p\)\}/);
  assert.match(feeds, /date_published: published\(p\)/);
  assert.doesNotMatch(feeds, /iso\(p\.date\)/);
});

/** lib/feeds.ts as the build runs it: bundled, with the imports of the app (`@/…`, no extension) resolved. */
async function loadFeeds() {
  const { build } = await import("esbuild");
  const root = fileURLToPath(new URL("..", import.meta.url));
  const outfile = join(mkdtempSync(join(tmpdir(), "feeds-")), "feeds.mjs");
  await build({
    entryPoints: [join(root, "lib/feeds.ts")],
    outfile,
    bundle: true,
    format: "esm",
    platform: "node",
    logLevel: "error",
    absWorkingDir: root,
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  });
  return import(pathToFileURL(outfile).href);
}

test("an English entry has its new address and its old identifier", async () => {
  const { atom, feedEntriesOf, jsonFeed, rss } = await loadFeeds();
  const site = "https://blog.krizaka.com";
  for (const [locale, oldPrefix] of [
    ["en", ""],
    ["fr", "/fr"],
  ]) {
    const entries = feedEntriesOf(locale);
    assert.ok(entries.length > 40, locale);
    const xml = rss(locale, entries);
    const feed = atom(locale, entries);
    const items = new Map(JSON.parse(jsonFeed(locale, entries)).items.map((i) => [i.id, i.url]));
    for (const { item, path } of entries) {
      if (Object.values(RENAMED).includes(item.slug)) continue; // the next test
      const url = `${site}/${locale}${path}/`;
      const id = `${site}${oldPrefix}${path}/`;
      assert.ok(xml.includes(`<link>${url}</link>\n      <guid isPermaLink="false">${id}</guid>`), `RSS ${path}`);
      assert.ok(feed.includes(`<link href="${url}"/>\n    <id>${id}</id>`), `Atom ${path}`);
      assert.equal(items.get(id), url, `JSON Feed ${path}`);
    }
    assert.ok(feed.includes(`\n  <id>${site}${oldPrefix}/</id>`), "the feed itself keeps its identifier");
  }
});

test("a renamed chapter keeps its identifier in the feeds", async () => {
  const { atom, feedEntriesOf, jsonFeed, rss } = await loadFeeds();
  const site = "https://blog.krizaka.com";
  for (const locale of ["en", "fr"]) {
    const entries = feedEntriesOf(locale);
    const xml = rss(locale, entries);
    const feed = atom(locale, entries);
    const items = new Map(JSON.parse(jsonFeed(locale, entries)).items.map((i) => [i.id, i.url]));
    for (const [old, now] of Object.entries(RENAMED)) {
      const id = `${site}${locale === "fr" ? "/fr" : ""}/story/${old}/`;
      const url = `${site}/${locale}/story/${now}/`;
      assert.ok(xml.includes(`<link>${url}</link>\n      <guid isPermaLink="false">${id}</guid>`), `RSS ${url}`);
      assert.ok(feed.includes(`<link href="${url}"/>\n    <id>${id}</id>`), `Atom ${url}`);
      assert.equal(items.get(id), url, `JSON Feed ${url}`);
    }
  }
});
