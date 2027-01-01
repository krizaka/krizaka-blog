import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { llmsText, readEntries } from "../scripts/postbuild.mjs";
import { auditLlms } from "../node_modules/@krizaka/config/bin/krizaka-seo-family.mjs";

/* llms.txt says what the blog is now (krizaka-blog#123): one page, the story — the chapters in reading order in each language,
   then « The basics », then the family. It passes the family's shape (krizaka-seo-family of @krizaka/config). */
const root = new URL("..", import.meta.url).pathname;
const chapters = readEntries(join(root, "content/chapters"));
const posts = readEntries(join(root, "content/posts"));
const text = llmsText({ chapters, posts });

test("llms.txt lists every chapter in reading order, per language, at its /story/ address", () => {
  for (const [l, prefix, heading] of [
    ["en", "/en", "## The story (English)"],
    ["fr", "/fr", "## L'histoire (français)"],
  ]) {
    const section = text.slice(text.indexOf(heading), text.indexOf("\n## ", text.indexOf(heading) + 3));
    const numbers = [...section.matchAll(/^(\d+)\. \[/gm)].map((m) => Number(m[1]));
    const expected = chapters
      .filter((c) => c.locale === l)
      .map((c) => c.chapter)
      .sort((a, b) => a - b);
    assert.deepEqual(numbers, expected, `${l}: 1 → N`);
    for (const c of chapters.filter((x) => x.locale === l))
      assert.ok(section.includes(`https://blog.krizaka.com${prefix}/story/${c.slug}/`), `${l}: ${c.slug}`);
  }
});

test("llms.txt lists the basics at /basics/, never a removed address, and passes the family's audit", () => {
  for (const p of posts) assert.ok(text.includes(`https://blog.krizaka.com/${p.locale}/basics/${p.slug}/`), p.slug);
  assert.doesNotMatch(text, /\/(tags|series|search|saved|posts)\/|\/feed\//);
  assert.match(text, /one page, the story/);
  assert.deepEqual(auditLlms(text, { host: "https://blog.krizaka.com" }), []);
});

test("llms.txt presents Krizaka and its four libraries", () => {
  assert.match(text, /The building notes of Krizaka \(https:\/\/www\.krizaka\.com\):/);
  assert.doesNotMatch(text, /github\.com/);
  assert.doesNotMatch(text.split("\n## ")[0], /founder|oussama/i);
  for (const name of ["ui", "ts", "java", "rust"])
    assert.ok(text.includes(`](https://${name}.krizaka.com)`), `${name}.krizaka.com`);
});

import { llmsFullText } from "../scripts/postbuild.mjs";

test("llms-full.txt gives each chapter its sections and figures, in reading order per language", () => {
  const full = llmsFullText({ chapters, posts });
  assert.match(full, /^# Krizaka Blog/);
  for (const [l, prefix, heading] of [
    ["en", "/en", "(English)"],
    ["fr", "/fr", "(français)"],
  ]) {
    const section = full.slice(full.indexOf(heading));
    const own = [...section.matchAll(/^### (\d+)\. .*\n(\S+)/gm)].filter((m) =>
      m[2].startsWith(`https://blog.krizaka.com${prefix}/story/`),
    );
    const expected = chapters
      .filter((c) => c.locale === l)
      .map((c) => c.chapter)
      .sort((a, b) => a - b);
    assert.deepEqual(own.map((m) => Number(m[1])).slice(0, expected.length), expected, l);
  }
  assert.ok(full.includes("Sections: "), "sections listed");
});

test("llmsFullText formats chapters both with and without a period", () => {
  const full = llmsFullText({
    chapters: [
      {
        locale: "en",
        chapter: 1,
        slug: "dated",
        title: "Dated",
        period: "Oct 2026",
        description: "Desc",
        headings: ["One"],
        stats: [{ value: "1", label: "day" }],
      },
      {
        locale: "en",
        chapter: 2,
        slug: "undated",
        title: "Undated",
        description: "Desc 2",
        headings: [],
        stats: [],
      },
    ],
    posts: [],
  });
  assert.ok(full.includes("/story/dated/ (Oct 2026)"));
  assert.ok(full.includes("/story/undated/\nDesc 2"));
});

test("llms.txt lists the pages under their language", () => {
  const full = llmsFullText({ chapters, posts });
  const ROOT_FILES = ["/feed.xml", "/atom.xml"];
  for (const [name, body] of Object.entries({ "llms.txt": text, "llms-full.txt": full })) {
    const paths = [...body.matchAll(/https:\/\/blog\.krizaka\.com(\/[^\s),]*)/g)].map((m) => m[1].replace(/\.$/, ""));
    assert.ok(paths.length > chapters.length, name);
    for (const path of paths) assert.ok(/^\/(en|fr)\//.test(path) || ROOT_FILES.includes(path), `${name}: ${path}`);
  }
});
