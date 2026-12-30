import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import matter from "gray-matter";
import { DomUtils, parseDocument } from "htmlparser2";
import { postsNewestFirst, storyOf } from "../lib/home.ts";
import { linksOf, renderAt } from "./helpers/render.mjs";

/* The home is the story: the latest chapter, large, then the others by month, the latest first. What the built page shows is
   tested in a real browser (tests/browser/home.test.mjs) and by scripts/check-meta.mjs (homeProblems). */
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const messages = { en: JSON.parse(read("messages/en.json")), fr: JSON.parse(read("messages/fr.json")) };

const ch = (chapter, publishedAt, extra = {}) => ({
  slug: `c${chapter}`,
  chapter,
  date: publishedAt.slice(0, 10),
  publishedAt,
  ...extra,
});
const numbers = ({ months }) => months.map(({ id, chapters }) => [id, chapters.map((c) => c.chapter)]);

test("the top of the home is always the newest chapter", () => {
  const before = [
    ch(1, "2026-10-20T09:00:00-04:00", { featured: true }),
    ch(3, "2026-11-20T09:00:00-05:00"),
    ch(2, "2026-10-22T09:00:00-04:00"),
  ];
  assert.equal(storyOf(before).latest.chapter, 3);
  const after = storyOf([ch(4, "2026-12-03T09:00:00-05:00"), ...before]);
  assert.equal(after.latest.chapter, 4, "a new one takes the place, even when an older one is marked `featured`");
  assert.deepEqual(
    numbers(after),
    [
      ["2026-11", [3]],
      ["2026-10", [2, 1]],
    ],
    "the former one is the first row; the month of the latest alone is not drawn",
  );
});

test("the order is the date of publication, whatever the numbers; of two out at the same minute, the later in the story", () => {
  const list = [
    ch(3, "2026-10-20T09:00:00-04:00"),
    ch(1, "2026-10-23T09:00:00-04:00"),
    ch(2, "2026-10-21T09:00:00-04:00"),
  ];
  assert.equal(storyOf(list).latest.chapter, 1);
  assert.deepEqual(numbers(storyOf(list)), [["2026-10", [2, 3]]]);
  const together = storyOf([ch(7, "2026-10-24T09:00:00-04:00"), ch(8, "2026-10-24T09:00:00-04:00")]);
  assert.equal(together.latest.chapter, 8);
  assert.deepEqual(storyOf([]), { latest: undefined, months: [] });
});

test("the home links every chapter of the content once, with what was built and its reading time", async () => {
  for (const locale of ["en", "fr"]) {
    const html = await renderAt("app/components/pages/HomePage.tsx", `/${locale}/`, { locale });
    const published = readdirSync(new URL("../content/chapters/", import.meta.url))
      .filter((f) => f.endsWith(`.${locale}.mdx`))
      .map((f) => ({ path: `/${locale}/story/${f.split(".")[0]}/`, ...matter(read(`content/chapters/${f}`)).data }))
      .filter((c) => c.draft !== true);
    const links = linksOf(html);
    const first = published.find((c) => c.chapter === 1);
    for (const { path, title } of published)
      assert.equal(links.filter((a) => a.href === path && a.words === title).length, 1, path);
    assert.equal(links.filter((a) => a.href === first.path).length, 2, "chapter 1 is also the way in of a new reader");
    const { startPre, startChapter, startMid, startBasics, startPost } = messages[locale].home;
    const words = DomUtils.textContent(parseDocument(html));
    assert.ok(
      words.includes(startPre + startChapter + startMid + startBasics + startPost),
      `${locale}: the start line`,
    );
    assert.ok(links.some((a) => a.href === `/${locale}/#bases` && a.words === startBasics));
  }
});

for (const locale of ["en", "fr"]) {
  test(`${locale}: the home's sentence is in the founder's voice (« I », never « we » or a slogan)`, () => {
    const h = messages[locale].home;
    assert.equal((h.lead.match(/[.!?](\s|$)/g) ?? []).length, 1, "one sentence");
    assert.match(h.lead, locale === "fr" ? /\bmes notes de construction\b/ : /\bmy notes from building Krizaka\b/);
    assert.match(h.lead, locale === "fr" ? /\bj[’']/ : /\bI\b/);
    assert.ok([...h.seoDescription].length <= 155 && [...h.seoTitle].length <= 60);
  });
}

/* The old code names leave the chapter titles (founder, 2026-11-14: commercial names everywhere): the table is
   docs/standards/renames-2026-11-06.md of krizaka/.github (yomizaka → Verikora, akinaza → Folioviv, orazaka → Sovkora,
   kachizaka → Kridoc). History keeps them in the slugs and the bodies; a title and its search title never. */
const OLD_NAMES = /orazaka|yomizaka|akinaza|kachizaka/i;
test("no chapter title (nor its search title) carries an old code name", () => {
  const dir = new URL("../content/chapters/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".mdx"));
  assert.ok(files.length > 20);
  for (const f of files) {
    const { data } = matter(readFileSync(new URL(f, dir), "utf8"));
    for (const key of ["title", "seoTitle"]) assert.doesNotMatch(String(data[key] ?? ""), OLD_NAMES, `${f}: ${key}`);
  }
});

test("the other posts are ordered by publishedAt, so two posts of one day keep their order", () => {
  const a = { slug: "a", date: "2026-10-20", publishedAt: "2026-10-20T08:00:00-04:00" };
  const b = { slug: "b", date: "2026-10-20", publishedAt: "2026-10-20T18:00:00-04:00" };
  assert.deepEqual(
    postsNewestFirst([a, b]).map((p) => p.slug),
    ["b", "a"],
  );
});
