// Chapter 41 was published too long, and its text did not say plainly that version 2 is not ready (krizaka-internal#8600).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import matter from "gray-matter";

const MAX_WORDS = 1700;
const LANGS = {
  en: { heading: "## So, is it ready?", says: "it is not ready" },
  fr: { heading: "## Alors, elle est prête ?", says: "elle n'est pas prête" },
};

const chapter = (lang) =>
  matter(
    readFileSync(
      new URL(`../content/chapters/we-moved-the-factory-in-three-days.${lang}.mdx`, import.meta.url),
      "utf8",
    ),
  );

/** The words a reader reads: no component, and a link counts for its text. */
const wordsOf = (body) =>
  body
    .replace(/<[^>]*>/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

for (const [lang, { heading, says }] of Object.entries(LANGS)) {
  test(`chapter 41 (${lang}) sends no e-mail`, () => {
    assert.equal(chapter(lang).data.newsletter, "hold");
  });

  test(`chapter 41 (${lang}) says version 2 is not ready, in the section that asks`, () => {
    const [, section] = chapter(lang).content.split(`${heading}\n`);
    assert.ok(section, `the section « ${heading} » exists`);
    assert.ok(section.split("\n## ")[0].includes(says), `it says « ${says} »`);
  });

  test(`chapter 41 (${lang}) stays under ${MAX_WORDS} words`, () => {
    const words = wordsOf(chapter(lang).content);
    assert.ok(words < MAX_WORDS, `${words} words`);
  });
}
