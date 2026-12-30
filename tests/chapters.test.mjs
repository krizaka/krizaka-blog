import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import {
  checkChapters,
  chapterProblems,
  h2Text,
  internalLinkProblems,
  readContext,
} from "../scripts/content-rules.mjs";
import { headingsOf } from "../lib/reading.ts";

const root = new URL("..", import.meta.url).pathname;
const CHAPTERS = join(root, "content/chapters");
const POSTS = join(root, "content/posts");
const read = (f) => matter(readFileSync(join(CHAPTERS, f), "utf8"));

test("the story's chapters follow the rules: a post's, plus chapter, period, sources, versus and stats (check-content)", () => {
  const { files, problems } = checkChapters(CHAPTERS, POSTS, readContext(root));
  assert.deepEqual(problems, []);
  assert.ok(files.length >= 4);
});

test("chapters 1, 2, 5 and 6 exist in FR and EN, with the same number, period and sources", () => {
  for (const [slug, n] of [
    ["why-krizaka", 1],
    ["an-engine-on-a-laptop", 2],
    ["one-interface-everywhere", 5],
    ["the-first-products", 6],
  ]) {
    const fr = read(`${slug}.fr.mdx`).data;
    const en = read(`${slug}.en.mdx`).data;
    assert.equal(fr.chapter, n, slug);
    assert.equal(en.chapter, n, slug);
    assert.match(fr.period, /^\d{4}-\d{2}-\d{2}(\/\d{4}-\d{2}-\d{2})?$/);
    assert.equal(en.period, fr.period);
    assert.deepEqual(en.sources, fr.sources);
    assert.equal(fr.draft, false);
  }
});

test("every chapter's sources are posts of content/posts, retired posts (lib/redirects.json) or itself, in its language", () => {
  const retired = Object.keys(JSON.parse(readFileSync(new URL("../lib/redirects.json", import.meta.url), "utf8")));
  for (const f of readdirSync(CHAPTERS).filter((f) => f.endsWith(".mdx"))) {
    const locale = f.match(/\.(en|fr)\.mdx$/)[1];
    const { sources } = read(f).data;
    assert.ok(Array.isArray(sources) && sources.length > 0, f);
    for (const s of sources)
      assert.ok(
        existsSync(join(POSTS, `${s}.${locale}.mdx`)) || retired.includes(s) || f.startsWith(`${s}.`),
        `${f}: source ${s}`,
      );
  }
});

const good = {
  title: "T",
  description: "D",
  date: "2026-10-23",
  draft: true,
  cover: "series-01-a",
  coverAlt: "A valley at dusk",
  chapter: 1,
  period: "2026-10-16/2026-10-17",
  sources: ["a"],
  versus: { faced: "x", built: "y" },
  stats: [{ value: "62 s", label: "an image", section: "Round one" }],
};
const body = "Text.\n\n## Round one\n\nIt takes 62 seconds.\n";
const slugs = new Set(["en:a", "fr:a"]);

test("a well-formed chapter has no problem", () =>
  assert.deepEqual(chapterProblems("c.en.mdx", good, body, undefined, slugs), []));

test("a piece written as a chapter from the start names itself as its source (krizaka-internal#3905)", () =>
  assert.deepEqual(chapterProblems("c.en.mdx", { ...good, sources: ["c"] }, body, undefined, slugs), []));

test("a chapter without its story's fields, or with a source that is not a post, is refused", () => {
  const p = (data) => chapterProblems("c.en.mdx", { ...good, ...data }, body, undefined, slugs).join("\n");
  assert.match(p({ chapter: undefined }), /"chapter"/);
  assert.match(p({ chapter: 0 }), /"chapter"/);
  assert.match(p({ period: "October" }), /"period"/);
  assert.match(p({ period: "2026-10-17/2026-10-16" }), /ends before/);
  assert.match(p({ sources: [] }), /"sources"/);
  assert.match(p({ sources: ["gone"] }), /source "gone"/);
  assert.match(p({ sources: ["c", "gone"] }), /source "gone"/);
  assert.match(p({ versus: { faced: "x" } }), /versus\.built/);
  assert.match(p({ series: "measured", part: 1 }), /no "series"/);
});

test("a draft chapter needs its cover at lint, with how to render one: the build's meta check renders drafts (krizaka-blog#280)", () => {
  const p = (data) => chapterProblems("c.en.mdx", { ...good, ...data }, body, undefined, slugs).join("\n");
  assert.match(p({ cover: undefined }), /a chapter needs a "cover", even as a draft/);
  assert.match(p({ cover: undefined }), /scripts\/render-image-series\.py --worker .* --only <chapter>/);
  assert.match(p({ coverAlt: " " }), /"coverAlt"/);
  /* A published chapter is told once, by the publication rule. */
  assert.doesNotMatch(p({ draft: false, cover: undefined }), /even as a draft/);
});

test("a chapter period contains real calendar dates, including both ends of a range", () => {
  const p = (period) => chapterProblems("c.en.mdx", { ...good, period }, body, undefined, slugs).join("\n");
  assert.match(p("2026-13-01"), /real calendar dates/);
  assert.match(p("2026-02-30"), /real calendar dates/);
  assert.match(p("2024-02-29/2026-02-30"), /real calendar dates/);
  assert.doesNotMatch(p("2024-02-29/2026-03-01"), /period/);
});

test("a stat is a figure the chapter already gives, from one of its sections, four at most", () => {
  const p = (stats) => chapterProblems("c.en.mdx", { ...good, stats }, body, undefined, slugs).join("\n");
  assert.match(p([{ value: "63 s", label: "l", section: "Round one" }]), /gives 63/);
  assert.match(
    chapterProblems(
      "c.en.mdx",
      { ...good, stats: [{ value: "62 s", label: "l", section: "Round one" }] },
      "## Round one\n162 seconds",
      undefined,
      slugs,
    ).join("\n"),
    /gives 62/,
  );
  assert.match(
    chapterProblems(
      "c.en.mdx",
      { ...good, stats: [{ value: "3.99", label: "l", section: "Round one" }] },
      "## Round one\n13.99",
      undefined,
      slugs,
    ).join("\n"),
    /gives 3\.99/,
  );
  assert.match(p([{ value: "62 s", label: "l", section: "Nowhere" }]), /not an h2/);
  assert.match(p(Array(5).fill(good.stats[0])), /at most 4/);
});

test("no dead internal link: a link leads to a post or a chapter of that language, or a page of the site", () => {
  const known = new Set(["posts:en:a", "posts:fr:a", "story:en:c", "story:fr:c"]);
  assert.deepEqual(
    internalLinkProblems(
      "x.en.mdx",
      "[a](/posts/a/) [b](/fr/posts/a) [c](/story/c/#x) [d](/fr/about/) [e](/) [f](https://x.y/z) [g](/basics/) [h](/fr/newsletter/)",
      known,
    ),
    [],
  );
  assert.match(internalLinkProblems("x.en.mdx", "[a](/posts/gone/)", known)[0], /\/posts\/gone/);
  assert.match(internalLinkProblems("x.en.mdx", "[a](/fr/story/missing/)", known)[0], /missing/);
  assert.match(internalLinkProblems("x.en.mdx", "[a](/nowhere/)", known)[0], /nowhere/);
});

test("a body never links to a page the one-page blog removed (krizaka-blog#123): the topics, the series, search, saved, the feed page, the story's old index", () => {
  const known = new Set(["posts:en:a", "story:en:c"]);
  for (const path of [
    "/tags/",
    "/tags/ai/",
    "/fr/tags/ai/",
    "/series/",
    "/series/building-orazaka/",
    "/search/",
    "/saved/",
    "/feed/",
    "/fr/feed/",
    "/story/",
  ]) {
    assert.equal(internalLinkProblems("x.en.mdx", `[x](${path})`, known).length, 1, `${path} is refused`);
  }
});

test("published chapters cannot link to draft posts or chapters; draft chapters may link to both", () => {
  const known = new Map([
    ["posts:en:published", false],
    ["posts:en:draft-post", true],
    ["story:en:draft-chapter", true],
  ]);
  const links =
    "[published](/posts/published/) [draft post](/posts/draft-post/) [draft chapter](/story/draft-chapter/)";
  assert.equal(internalLinkProblems("c.en.mdx", links, known, false).length, 2);
  assert.deepEqual(internalLinkProblems("c.en.mdx", links, known, true), []);
});

test("chapter links to the removed topic and series pages are refused, even when a post names that topic", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "chapter-routes-"));
  const posts = join(dir, "posts");
  const chapters = join(dir, "chapters");
  mkdirSync(posts);
  mkdirSync(chapters);
  for (const locale of ["en", "fr"]) {
    writeFileSync(
      join(posts, `a.${locale}.mdx`),
      `---\ntitle: T\ndraft: false\ntags: [ai]\nseries: building-orazaka\n---\n`,
    );
    writeFileSync(
      join(chapters, `c.${locale}.mdx`),
      `---\ntitle: T\ndescription: D\ndate: 2026-10-23\ndraft: true\nchapter: 1\nperiod: "2026-10-16"\nsources: [a]\nversus: { faced: x, built: y }\n---\n[Tag](${locale === "fr" ? "/fr" : ""}/tags/ai/) [Series](${locale === "fr" ? "/fr" : ""}/series/building-orazaka/) [Post](${locale === "fr" ? "/fr" : ""}/basics/a/)\n`,
    );
  }
  const { problems } = checkChapters(chapters, posts);
  assert.equal(problems.filter((p) => /\/tags\/ai|\/series\/building-orazaka/.test(p)).length, 4);
  assert.equal(problems.filter((p) => /\/basics\/a/.test(p)).length, 0);
});

test("a chapter's number grows with its publishedAt (krizaka-internal#3906)", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "chapters-"));
  const posts = join(dir, "posts");
  const chapters = join(dir, "chapters");
  mkdirSync(posts);
  mkdirSync(chapters);
  writeFileSync(join(posts, "a.en.mdx"), "---\ntitle: T\n---\n");
  const fm = (n, at) =>
    `---\ntitle: T\ndescription: D\ndate: ${at.slice(0, 10)}\npublishedAt: "${at}"\ndraft: false\nchapter: ${n}\nperiod: "2026-10-16"\nsources: [a]\nversus: { faced: x, built: y }\n---\nText.\n`;
  writeFileSync(join(chapters, "one.en.mdx"), fm(1, "2026-10-24T09:00:00-04:00"));
  writeFileSync(join(chapters, "two.en.mdx"), fm(2, "2026-10-23T09:00:00-04:00"));
  const { problems } = checkChapters(chapters, posts);
  assert.ok(
    problems.some((p) => /chapter 2.*publishedAt|publishedAt.*chapter 2/.test(p)),
    problems.join("\n"),
  );
});

test("the story as a whole: each chapter in both languages, numbers from 1 without a gap", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "chapters-"));
  const posts = join(dir, "posts");
  const chapters = join(dir, "chapters");
  mkdirSync(posts);
  mkdirSync(chapters);
  writeFileSync(join(posts, "a.en.mdx"), "---\ntitle: T\n---\n");
  const fm = (n) =>
    `---\ntitle: T\ndescription: D\ndate: 2026-10-23\ndraft: true\nchapter: ${n}\nperiod: "2026-10-16"\nsources: [a]\nversus: { faced: x, built: y }\n---\nText.\n`;
  writeFileSync(join(chapters, "one.en.mdx"), fm(1));
  writeFileSync(join(chapters, "three.en.mdx"), fm(3));
  const { problems } = checkChapters(chapters, posts);
  assert.ok(problems.some((p) => /one: it must exist in both languages/.test(p)));
  assert.ok(problems.some((p) => /without a gap/.test(p)));
});

test("the redirect anchors planned for the absorbed posts (refonte plan, #108 § 3) are h2 ids of chapter 2", () => {
  assert.ok(
    headingsOf(read("an-engine-on-a-laptop.en.mdx").content).some((h) => h.id === "from-a-monolith-to-services"),
  );
  assert.ok(headingsOf(read("an-engine-on-a-laptop.fr.mdx").content).some((h) => h.id === "du-monolithe-aux-services"));
});

test("a published chapter needs a cover and its text", () => {
  const p = (data) => chapterProblems("c.en.mdx", { ...good, draft: false, ...data }, body, undefined, slugs);
  for (const [field, data] of [
    ["cover", { cover: undefined }],
    ["coverAlt", { coverAlt: undefined }],
    ["coverAlt", { coverAlt: " " }],
  ])
    assert.ok(
      p(data).some((line) => line.startsWith("c.en.mdx") && line.includes(`"${field}"`)),
      `${field}: ${p(data).join("; ")}`,
    );
});

test("a published chapter triggers the newsletter like a post (#177: the workflow watches content/chapters too)", () => {
  assert.match(readFileSync(join(root, ".github/workflows/newsletter.yml"), "utf8"), /content\/chapters/);
});

test("a chapter's search title and description fit check-meta (seoTitle or title + site name; seoDescription or lead)", () => {
  for (const f of readdirSync(CHAPTERS).filter((f) => f.endsWith(".mdx"))) {
    const locale = f.match(/\.(en|fr)\.mdx$/)[1];
    const { data } = read(f);
    const siteName = JSON.parse(readFileSync(join(root, `messages/${locale}.json`), "utf8")).site.name;
    const title = data.seoTitle?.trim() || `${data.title} — ${siteName}`;
    const description = data.seoDescription?.trim() || data.description;
    assert.ok([...title].length <= 60, `${f}: title is ${[...title].length} characters`);
    assert.ok([...description].length <= 155, `${f}: description is ${[...description].length} characters`);
  }
});

test("a chapter links to the krizaka.com home of its own language (/en in English, /fr in French)", () => {
  for (const f of readdirSync(CHAPTERS).filter((f) => f.endsWith(".mdx"))) {
    const locale = f.match(/\.(en|fr)\.mdx$/)[1];
    const wrong = locale === "en" ? /www\.krizaka\.com\/fr\b/ : /www\.krizaka\.com\/en\b/;
    assert.doesNotMatch(read(f).content, wrong, `${f} links to the other language's home`);
  }
});

test("chapter 3 tells the GPU left on once, with the figure of the post it came from: no pod of five billed hours", () => {
  for (const f of ["what-a-gpu-costs.en.mdx", "what-a-gpu-costs.fr.mdx"]) {
    assert.doesNotMatch(read(f).content, /five billed hours|cinq heures facturées/, f);
  }
});

// Sonar S8786: /^##\s+(.+?)\s*$/ backtracked; the expectations below were recorded from it (same answer on 200,000 generated lines).
test("h2Text: the words of a `## ` line, trimmed; not an h3, not `##` glued to its text", () => {
  assert.equal(h2Text("## The first products  "), "The first products");
  assert.equal(h2Text("##\tTabbed"), "Tabbed");
  assert.equal(h2Text("### An h3"), null);
  assert.equal(h2Text("##Glued"), null);
  assert.equal(h2Text("## a\rb"), null);
  assert.equal(h2Text("##   "), " ");
  assert.equal(h2Text("## "), null);
});

test("a published post outside the book is refused unless it is one of the four introductions (krizaka-internal#3941)", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { SHELF_INTRODUCTIONS, shelfProblems } = await import("../scripts/content-rules.mjs");
  assert.equal(SHELF_INTRODUCTIONS.length, 4);
  const dir = mkdtempSync(join(tmpdir(), "chapters-"));
  const posts = join(dir, "posts");
  mkdirSync(posts);
  const chapters = join(dir, "chapters");
  mkdirSync(chapters);
  writeFileSync(join(posts, "a-new-piece.en.mdx"), "---\ntitle: T\ndraft: false\n---\n");
  writeFileSync(join(posts, "a-draft.en.mdx"), "---\ntitle: T\ndraft: true\n---\n");
  writeFileSync(join(posts, `${SHELF_INTRODUCTIONS[0]}.en.mdx`), "---\ntitle: T\ndraft: false\n---\n");
  const { problems } = checkChapters(chapters, posts);
  const shelf = problems.filter((p) => /outside the book/.test(p));
  assert.equal(shelf.length, 1, shelf.join("\n"));
  assert.match(shelf[0], /a-new-piece\.en\.mdx/);
  assert.deepEqual(shelfProblems([]), []);
});

test("the real posts folder holds only the declared introductions", () => {
  const { problems } = checkChapters(CHAPTERS, POSTS, readContext(root));
  assert.deepEqual(
    problems.filter((p) => /outside the book/.test(p)),
    [],
  );
});
