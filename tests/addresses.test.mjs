// The addresses the pages put in a link are made of known values only: a language of the blog, a slug (krizaka-internal#8120).
import assert from "node:assert/strict";
import test from "node:test";
import "./helpers/render.mjs";

const { localizedPath } = await import("@/lib/locale");
const { chapterPath, postPath } = await import("@/lib/seo");
const { downloadsOf, SERIES_KEY } = await import("@/lib/downloads");

const NOT_SLUGS = ["", "../admin", "a/b", "a b", "A", "a--b", "a\n", "javascript:alert(1)", '"><script>'];

test("a chapter's and a basic's address hold a slug and nothing else", () => {
  assert.equal(localizedPath("fr", chapterPath("why-krizaka")), "/fr/story/why-krizaka/");
  assert.equal(localizedPath("en", postPath("anatomy-of-an-ai-prompt")), "/en/basics/anatomy-of-an-ai-prompt/");
  for (const wrong of NOT_SLUGS)
    for (const path of [chapterPath, postPath]) assert.throws(() => path(wrong), /not a slug/, JSON.stringify(wrong));
});

test("a page's address starts with a language of the blog and nothing else", () => {
  for (const wrong of ["de", "/evil.example", "__proto__"])
    assert.throws(() => localizedPath(wrong, "/"), /not a language/, wrong);
});

test("a book's address keeps its name, its language and its hash", () => {
  for (const locale of ["en", "fr"])
    for (const { url, format } of downloadsOf(locale, SERIES_KEY))
      assert.match(url, new RegExp(`/story-${locale}\\.[0-9a-f]+\\.${format}$`));
  assert.throws(() => downloadsOf("en", "../admin"), /not a slug/);
});
