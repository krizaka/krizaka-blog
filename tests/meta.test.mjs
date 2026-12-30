import test from "node:test";
import assert from "node:assert/strict";
import { metaProblems, pageProblems, homeProblems, removedLinkProblems } from "../scripts/check-meta.mjs";

/* What a built page shows a search engine: a title of at most 60 characters, a description of at most 155, one h1, and an
   alt on every image (empty for a decorative one). */
const page = ({ title = "A short title", description = "A short description.", body = "<h1>Title</h1>" } = {}) =>
  `<html><head><title>${title}</title><meta name="description" content="${description}"/></head><body>${body}</body></html>`;

test("a page within the limits has no problem", () => assert.deepEqual(metaProblems(page()), []));
test("a title over 60 characters is refused", () =>
  assert.match(metaProblems(page({ title: "x".repeat(61) }))[0], /title/));
test("entities count as one character", () =>
  assert.deepEqual(metaProblems(page({ title: "Ce qu&#x27;on a — " + "x".repeat(42) })), []));
test("a description over 155 characters is refused, a missing one too", () => {
  assert.match(metaProblems(page({ description: "y".repeat(156) }))[0], /description/);
  assert.match(metaProblems("<html><head><title>T</title></head><body><h1>T</h1></body></html>")[0], /description/);
});
test("one h1, no more, no less", () => {
  assert.match(metaProblems(page({ body: "<p>no heading</p>" }))[0], /h1/);
  assert.match(metaProblems(page({ body: "<h1>a</h1><h1 class='x'>b</h1>" }))[0], /h1/);
});
test("every image carries an alt", () => {
  assert.match(metaProblems(page({ body: '<h1>T</h1><img src="a.webp">' }))[0], /alt/);
  assert.deepEqual(
    metaProblems(page({ body: '<h1>T</h1><img alt="" src="a.webp"><img src="b.webp" alt="A riad">' })),
    [],
  );
});
test("a NaN or an undefined in the text is refused (not in scripts)", () => {
  assert.match(metaProblems(page({ body: "<h1>T</h1><dd>US$NaN</dd>" }))[0], /NaN/);
  assert.match(metaProblems(page({ body: "<h1>T</h1><p>(undefined s of generation)</p>" }))[0], /undefined/);
  assert.deepEqual(metaProblems(page({ body: "<h1>T</h1><script>self.x = undefined</script>" })), []);
});
test("an undefined inside a code block is the code quoted, not a broken figure (chapter 11 quotes a tsup plugin)", () => {
  assert.deepEqual(
    metaProblems(
      page({ body: "<h1>T</h1><pre><code><span>x</span> ? <span>undefined</span> : y</code></pre><p>After.</p>" }),
    ),
    [],
  );
  assert.match(metaProblems(page({ body: "<h1>T</h1><pre><code>ok</code></pre><p>undefined</p>" }))[0], /undefined/);
});

/* The cover is the LCP of a post: responsive (`srcset` + `sizes`), AVIF first, fetched at high priority and preloaded. */
import { coverProblems } from "../scripts/check-meta.mjs";
const avif =
  "https://c.example/blog/a-480.1.avif 480w, https://c.example/blog/a-768.2.avif 768w, https://c.example/blog/a-1024.3.avif 1024w";
const webp = avif.replaceAll("avif", "webp");
const good = `<html><head><link rel="preload" as="image" imagesrcset="${avif}" imagesizes="100vw" type="image/avif" fetchpriority="high"/></head><body><article><picture><source type="image/avif" srcSet="${avif}" sizes="100vw"/><img class="bl-cover bl-img" src="https://c.example/blog/a-768.2.webp" srcSet="${webp}" sizes="100vw" width="1024" height="1024" alt="x" fetchPriority="high"/></picture></article></body></html>`;
test("a post's cover with AVIF and WebP renditions, high priority and a preload has no problem", () =>
  assert.deepEqual(coverProblems(good), []));
test("a cover without a srcset, an AVIF source, a high priority or a preload is reported", () => {
  assert.equal(coverProblems(good.replace(/ srcSet="[^"]*webp 1024w"/, "")).length, 1);
  assert.equal(coverProblems(good.replace(/<source[^>]*>/, "")).length, 1);
  assert.equal(coverProblems(good.replace('fetchPriority="high"', "")).length, 1);
  assert.equal(coverProblems(good.replace(/<link[^>]*>/, "")).length, 1);
  assert.equal(coverProblems("<html><body><h1>x</h1></body></html>").length, 1, "a post page has a cover");
});

test("a draft basics page does not need a cover; a published one does (krizaka-blog#2912)", () => {
  const draftBasics = page({ body: '<h1>Title</h1><p class="bl-draft">Draft notice</p>' });
  assert.deepEqual(pageProblems(draftBasics, "en/basics/my-post/"), [], "draft basics: no cover required");
  assert.deepEqual(pageProblems(draftBasics, "fr/basics/my-post/"), [], "FR draft basics: no cover required");
  assert.match(pageProblems(page(), "en/basics/my-post/").join(), /cover/, "published basics: cover required");
  assert.match(pageProblems(page(), "fr/basics/my-post/").join(), /cover/, "FR published basics: cover required");
});

/* A retired post's stub (scripts/write-stubs.mjs): it has no title,
   no description and no h1, so it is checked as a stub: a 0-second refresh, a canonical to the same address, a visible
   link, and noindex exactly when the page it leads to is (krizaka-internal#8118). The article checks stay on every live post. */
const stub = (
  path = "/story/why-krizaka/",
  { refresh = path, canonical = `https://blog.krizaka.com${path}`, robots = "", link = path } = {},
) =>
  `<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/>${robots && `<meta name="robots" content="${robots}"/>`}<link rel="canonical" href="${canonical}"/></head>` +
  `<body><meta http-equiv="refresh" content="0; url=${refresh}"/><div><p>This post is now a chapter of the story.</p><p><a href="${link}">Chapter 3</a></p></div></body></html>`;

test("a retired post's stub is a valid page: refresh, canonical and a visible link", () => {
  assert.deepEqual(pageProblems(stub()), []);
  assert.deepEqual(pageProblems(stub("/fr/story/pourquoi-krizaka/#ligne")), []);
});
test("a stub says noindex exactly when the page it leads to does", () => {
  const live = () => page();
  const closed = () => '<html><head><meta name="robots" content="noindex, follow"/></head></html>';
  const noindex = stub("/en/story/x/", { robots: "noindex, follow" });
  assert.deepEqual(pageProblems(stub("/en/story/x/"), "story/x/", live), []);
  assert.deepEqual(pageProblems(noindex, "story/x/", closed), []);
  assert.match(pageProblems(noindex, "story/x/", live).join(), /noindex/);
  assert.match(pageProblems(stub("/en/story/x/"), "story/x/", closed).join(), /noindex/);
});
test("a stub with no refresh, a canonical elsewhere or no visible link is refused", () => {
  assert.match(pageProblems(stub("/story/why-krizaka/", { refresh: "" }))[0], /refresh/);
  assert.match(
    pageProblems(stub("/story/why-krizaka/", { canonical: "https://blog.krizaka.com/story/other/" })).join(),
    /canonical/,
  );
  assert.match(pageProblems(stub("/story/why-krizaka/", { link: "/story/other/" })).join(), /visible link/);
});
test("a live post is still checked as an article: a missing h1 is refused even through pageProblems", () => {
  assert.match(pageProblems(page({ body: "<p>no heading</p>" }))[0], /h1/);
  assert.deepEqual(pageProblems(page()), []);
});
test("a stub's canonical may carry Next's trailing slash after the section anchor (the same address)", () => {
  assert.deepEqual(
    pageProblems(
      stub("/story/what-a-gpu-costs/#the-price-of-a-result", {
        canonical: "https://blog.krizaka.com/story/what-a-gpu-costs/#the-price-of-a-result/",
      }),
    ),
    [],
  );
});

/* The home is the story: check-meta reads the built home (krizaka-internal#8121) and refuses a live page that links to a removed
   address (a stub now). */
const row = (n) => `<li><h4><a href="/en/story/c${n}/">C${n}</a></h4><time datetime="2026-10-0${n}">x</time></li>`;
const homeHtml = ({
  latest = '<img src="c.webp" alt="A cover"/><h2 id="dernier">Latest chapter</h2><h3><a href="/en/story/c3/">C3</a></h3>',
  rows = [row(2), row(1)],
  start = '<p class="bl-start">New here? <a href="/en/story/c1/">chapter 1</a>, <a href="/en/#bases">the basics</a></p>',
  end = "",
} = {}) =>
  `<html><head><title>Krizaka Blog</title><meta name="description" content="d"/></head><body><main><h1>The Krizaka story</h1>${start}` +
  `<section aria-labelledby="dernier">${latest}</section>` +
  `<section aria-labelledby="chapitres"><h2 id="chapitres">The chapters</h2><h3>October</h3><ul>${rows.join("")}</ul></section>${end}</main></body></html>`;

test("the built home: the latest chapter with its cover, the others latest first, none twice", () => {
  for (const path of ["en/", "fr/"]) assert.deepEqual(pageProblems(homeHtml(), path), []);
  const refused = (change) => homeProblems(homeHtml(change)).join();
  assert.match(refused({ latest: "" }), /0 latest chapters.*no cover/);
  assert.match(refused({ latest: '<h2>x</h2><h3><a href="/en/story/c3/">C3</a></h3>' }), /no cover/);
  assert.match(refused({ rows: [row(1), row(2)] }), /not latest first/);
  assert.match(refused({ rows: [row(3), row(2), row(1)] }), /on the home twice: \/en\/story\/c3\//);
  assert.match(refused({ rows: [] }), /lists no chapter/);
  assert.match(refused({ end: '<img src="d.webp" alt=""/>' }), /2 pictures/);
  assert.match(refused({ end: "<h4>x</h4>" }), /^$/, "a level may stay");
  assert.match(refused({ end: "<h2>x</h2><h4>y</h4>" }), /an h4 follows an h2/);
});

test("the built home: a start line links chapter 1 and the basics (krizaka-internal#3600)", () => {
  assert.match(homeProblems(homeHtml({ start: "" })).join(), /does not link chapter 1/);
  const chapterOnly = '<p class="bl-start"><a href="/en/story/c1/">x</a></p>';
  assert.match(homeProblems(homeHtml({ start: chapterOnly })).join(), /does not link the basics/);
});

test("no live page links to a removed address; a chapter, a shelf post, the shelf and the files are fine", () => {
  for (const href of [
    "/tags/",
    "/tags/ai/",
    "/fr/tags/ai/",
    "/series/",
    "/series/measured/",
    "/search/",
    "/saved/",
    "/feed/",
    "/fr/feed/",
    "/story/",
    "/fr/story/",
    "/posts/",
  ]) {
    assert.equal(removedLinkProblems(`<a href="${href}">x</a>`).length, 1, href);
  }
  assert.deepEqual(
    removedLinkProblems(
      '<a href="/story/why-krizaka/">a</a><a href="/basics/">b</a><a href="/basics/anatomy-of-an-ai-prompt/">c</a><a href="/feed.xml">d</a><a href="/atom.xml">e</a><a href="/">f</a>',
    ),
    [],
  );
  assert.match(pageProblems(page({ body: '<h1>x</h1><a href="/tags/ai/">ai</a>' })).join(), /removed address/);
});

/* ADR-026 phase D: the page is read by a parser (scripts/html-tree.mjs), not by regexes. The checks above were recorded from the
   regex version, and 80,000 generated pages (titles, descriptions, images, covers, stubs, homes) gave the same problems. */
import { hasClass, readHtml } from "../scripts/html-tree.mjs";
import { isRemovedAddress } from "../scripts/check-meta.mjs";

test("readHtml: elements by name and test, attributes in any order and quotes, the tag as written", () => {
  const page = readHtml(`<body><img src=a.webp><img alt='x' class="a bl-cover">&amp;<h1 id=t>T &amp; U</h1></body>`);
  assert.equal(page.tags("img").length, 2);
  assert.equal(page.tags("img", (el) => "alt" in el.attribs).length, 1);
  assert.equal(page.source(page.tags("img")[0]), "<img src=a.webp>");
  assert.equal(page.text(page.tags("h1")[0]), "T &amp; U", "entities are left as written");
  assert.equal(hasClass(page.tags("img")[1], "bl-cover"), true);
  assert.equal(hasClass(page.tags("img")[1], "bl"), false, "a whole class name, not a part");
});

test("an attribute in another order or quote is still found (the regexes needed name before content, double quotes)", () => {
  assert.deepEqual(
    metaProblems(
      `<html><head><title>T</title><meta content='d' name='description'></head><body><h1>x</h1></body></html>`,
    ),
    [],
  );
});

test("removed addresses: the sections with anything after, the two indexes exactly, in both languages", () => {
  for (const href of [
    "/tags/",
    "/tags/ai/",
    "/en/tags/ai/",
    "/fr/series/x",
    "/search/",
    "/saved/",
    "/feed/",
    "/fr/feed/",
    "/story/",
    "/en/story/",
    "/fr/story/",
    "/posts/",
  ])
    assert.equal(isRemovedAddress(href), true, href);
  for (const href of [
    "/story/why/",
    "/basics/",
    "/basics/x/",
    "/en/story/why/",
    "/feed.xml",
    "/atom.xml",
    "/",
    "/fr/",
    "/posts/x/",
    "/tags",
  ])
    assert.equal(isRemovedAddress(href), false, href);
});
