// The template of a chapter and of a basic (krizaka-internal#8122): what stands at the head and what comes after the text. The contract of
// the end runs on the built site too (scripts/check-post-pages.mjs, scripts/ci-after-build.sh).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { endProblems } from "../scripts/check-post-pages.mjs";
import { readHtml } from "../scripts/html-tree.mjs";
import { renderAt } from "./helpers/render.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const messages = (locale) => JSON.parse(read(`messages/${locale}.json`));
const PAGE = "app/components/pages/ReadingPage.tsx";
const LOCALES = ["en", "fr"];
const { chaptersOf } = await import("../lib/chapters.ts");
const { postsOf } = await import("../lib/posts.ts");
const { basicsInOrder } = await import("../lib/basics.ts");

const part = (name, text, section) => renderAt(PAGE, `/${text.locale}/${section}/${text.slug}/`, { text }, name);
const hrefs = (html, rel) =>
  readHtml(html)
    .tags("a", (a) => a.attribs.rel === rel)
    .map((a) => a.attribs.href);

test("the end of a chapter is the signature, the pager, the books and the form", async () => {
  for (const locale of LOCALES) {
    const chapters = chaptersOf(locale);
    const d = messages(locale).downloads;
    const chapter = chapters[1];
    const html = await part("ReadingEnd", chapter, "story");
    assert.deepEqual(hrefs(html, "prev"), [`/${locale}/story/${chapters[0].slug}/`]);
    assert.deepEqual(hrefs(html, "next"), [`/${locale}/story/${chapters[2].slug}/`]);
    assert.deepEqual(
      endProblems(`<article class="bl-article"></article>${html}`, { locale, section: "story" }),
      [],
      locale,
    );
    const page = readHtml(html);
    const files = page.tags("a", (a) => "download" in a.attribs).map((a) => page.text(a));
    assert.deepEqual(
      files,
      [d.takeChapter, d.takeStory].flatMap((book) => [`${book}, EPUB`, `${book}, PDF`]),
    );
    assert.equal(page.tags("form").length, 1);
    const [sign, ...others] = page.tags("aside");
    assert.equal(others.length, 0);
    assert.equal(
      page.text(sign).replaceAll("&#x27;", "'"),
      messages(locale).chapter.signature.quote,
      "his line, and no other name",
    );
    assert.deepEqual(page.tags("svg", (el) => el.attribs["aria-label"] === "Wu-sama").length, 1, "signed Wu-sama");
    assert.ok(html.indexOf("<aside") < html.indexOf("<nav"), "right after the text");
    assert.doesNotMatch(html, /linkedin|reddit|ycombinator|mailto:/i, "no share row");
  }
});

test("a basic is read in the same template", async () => {
  for (const locale of LOCALES) {
    const t = messages(locale);
    const path = basicsInOrder(postsOf(locale));
    assert.equal(path.length, 4);
    for (const [i, basic] of path.entries()) {
      const step = t.basics.step.replace("{n}", String(i + 1)).replace("{total}", "4");
      assert.ok((await part("ReadingHead", basic, "basics")).includes(step), step);
      const html = await part("ReadingEnd", basic, "basics");
      const at = (n) => (path[n] ? [`/${locale}/basics/${path[n].slug}/`] : []);
      assert.deepEqual(hrefs(html, "prev"), at(i - 1));
      assert.deepEqual(hrefs(html, "next"), at(i + 1));
      assert.deepEqual(
        endProblems(`<article class="bl-article"></article>${html}`, { locale, section: "basics" }),
        [],
        basic.slug,
      );
      const page = readHtml(html);
      assert.equal(page.tags("aside").length, 0, "a basic is not signed");
      assert.deepEqual(
        page.tags("a", (a) => "download" in a.attribs).map((a) => page.text(a)),
        ["EPUB", "PDF"],
        "the story's books: a basic has none of its own",
      );
    }
  }
});

test("the head of a chapter says its number, its period, its minutes, what was faced then what was built", async () => {
  for (const locale of LOCALES) {
    const t = messages(locale);
    const chapter = chaptersOf(locale)[0];
    const page = readHtml(await part("ReadingHead", chapter, "story"));
    const all = page.text(page.tags("body")[0] ?? page.tags("header")[0]).replaceAll("&#x27;", "'");
    for (const words of [chapter.title, chapter.description, t.chapter.label.replace("{n}", "1"), "2026"])
      assert.ok(all.includes(words), `${locale}: ${words}`);
    assert.deepEqual(
      page.tags("dt").map((dt) => page.text(dt).replaceAll("&#x27;", "'")),
      [t.chapter.faced, t.chapter.built],
    );
    assert.equal(page.tags("a")[0].attribs.href, `/${locale}/`, "the way back");
  }
});

const pager = (links) =>
  `<nav>${links.map(([rel, href]) => `<a ${rel && `rel="${rel}"`} href="${href}">x</a>`).join("")}</nav>`;
const page = (...end) => `<article class="bl-article"></article>${end.join("")}`;
const nav = pager([
  ["prev", "/en/story/a/"],
  ["", "/en/"],
]);
const books = '<section aria-labelledby="emporter"></section>';
const form = '<section aria-labelledby="subscribe"></section>';
const story = { locale: "en", section: "story" };

test("the contract of the end refuses a missing part, another order, a pager that leads elsewhere", () => {
  assert.deepEqual(endProblems(page(nav, books, form), story), []);
  assert.match(endProblems("<p>no text</p>", story).join(), /no text/);
  assert.match(endProblems(page(books, form), story).join(), /the pager is missing/);
  assert.match(endProblems(page(nav, form), story).join(), /the books is missing/);
  assert.match(endProblems(page(nav, books), story).join(), /form is missing/);
  assert.match(endProblems(page(books, nav, form), story).join(), /not in order/);
  assert.match(endProblems(page(pager([["next", "/en/story/a/"]]), books, form), story).join(), /back to the story/);
  const out = pager([
    ["next", "/fr/story/a/"],
    ["", "/en/"],
  ]);
  assert.match(endProblems(page(out, books, form), story).join(), /leads out of \/story\//);
});

test("the visual baselines cover the head and the pager of two texts, light and dark, at 390 and 1440, and each one exists", async () => {
  const { shots, nameOf, visualProblem, TOLERANCE } = await import("../scripts/check-visual.mjs");
  const all = shots();
  assert.equal(all.length, 2 * 2 * 2 * 2);
  for (const part of ["top", "end"])
    for (const theme of ["light", "dark"])
      for (const width of [390, 1440])
        assert.ok(all.some((s) => s.part === part && s.theme === theme && s.width === width));
  for (const s of all)
    assert.ok(
      existsSync(new URL(`visual/${nameOf(s.slug, s.part, s.theme, s.width)}`, import.meta.url)),
      nameOf(s.slug, s.part, s.theme, s.width),
    );
  assert.equal(visualProblem("x", 0.001, true), null);
  assert.match(visualProblem("x", TOLERANCE * 2, true), /pixels differ/);
  assert.match(visualProblem("x", 0, false), /another size/);
  assert.match(read("scripts/ci-after-build.sh"), /check-visual\.mjs/);
  assert.match(read("scripts/ci-after-build.sh"), /check-post-pages\.mjs/);
});

test("a visual baseline is taken inside the window: a full-page picture resizes the page, and the shot falls in between", () => {
  assert.doesNotMatch(read("scripts/check-visual.mjs"), /fullPage/);
});
