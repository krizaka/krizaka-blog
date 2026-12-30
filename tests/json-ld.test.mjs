import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { jsonLd } from "../lib/json-ld.ts";

test("a closing script tag in a value cannot leave the JSON-LD block", () => {
  const out = jsonLd({ headline: "</script><img src=x onerror=alert(1)>", note: "a & b" });
  assert.ok(!out.includes("<") && !out.includes(">") && !out.includes("&"));
  assert.deepEqual(JSON.parse(out), { headline: "</script><img src=x onerror=alert(1)>", note: "a & b" });
});

test("line separators are escaped and the value round-trips", () => {
  const value = { a: "x y z" };
  const out = jsonLd(value);
  assert.ok(!out.includes(" ") && !out.includes(" "));
  assert.deepEqual(JSON.parse(out), value);
});

test("no page injects a raw JSON.stringify into a script", () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(name)) files.push(p);
    }
  };
  walk(new URL("../app", import.meta.url).pathname);
  const bad = files.filter((f) => /__html:\s*JSON\.stringify/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
});

import { seriesNode } from "../lib/series.ts";

test("the story's series node is the same on every chapter of a language and names Krizaka as publisher", () => {
  const series = { name: "The Krizaka story", url: "https://blog.krizaka.com/" };
  const node = seriesNode("en", series, "https://www.krizaka.com/#organization");
  assert.equal(node["@type"], "CreativeWorkSeries");
  assert.equal(node["@id"], "https://blog.krizaka.com/#series-en");
  assert.notEqual(node["@id"], seriesNode("fr", series, "x")["@id"]);
  assert.deepEqual(node.publisher, { "@id": "https://www.krizaka.com/#organization" });
});

const texts = async () => {
  const { allChapters } = await import("../lib/chapters.ts");
  const { allPosts } = await import("../lib/posts.ts");
  return { chapters: allChapters(), basics: allPosts() };
};

test("only a chapter is a part of the story, at its place", async () => {
  await import("./helpers/render.mjs"); // resolves the site's own imports
  const { postJsonLd } = await import("../lib/seo.ts");
  const { chapters, basics } = await texts();
  assert.doesNotMatch(JSON.stringify(postJsonLd(basics[0])), /"position":\d+,"isPartOf"|CreativeWorkSeries/);
  const series = { position: 7, name: "The story", url: "https://blog.krizaka.com/en/" };
  assert.match(JSON.stringify(postJsonLd(chapters[0], undefined, "/story/x", undefined, series)), /CreativeWorkSeries/);
});

test("the author of every page is the Organization", async () => {
  await import("./helpers/render.mjs"); // resolves the site's own imports
  const { KRIZAKA_URL, ORGANIZATION_ID } = await import("../lib/site.ts");
  const { postJsonLd, postMetadata } = await import("../lib/seo.ts");
  const { atom, feedEntriesOf } = await import("../lib/feeds.ts");
  const { chapters, basics } = await texts();
  assert.ok(
    chapters.some((c) => c.author === "oussama"),
    "a text still names a person in its front matter",
  );
  for (const text of [...chapters, ...basics]) {
    const data = JSON.stringify(postJsonLd(text));
    assert.doesNotMatch(data, /"Person"|Oussama Abid/, text.slug);
    const article = JSON.parse(data)
      .flatMap((node) => node["@graph"] ?? node)
      .find((node) => node.author);
    assert.equal(article.author["@type"], "Organization", text.slug);
    assert.equal(article.author["@id"], ORGANIZATION_ID, text.slug);
    const meta = postMetadata(text, ["en", "fr"]);
    assert.deepEqual(meta.authors, [{ name: "Krizaka", url: KRIZAKA_URL }], text.slug);
    assert.deepEqual(meta.openGraph.authors, [KRIZAKA_URL], text.slug);
  }
  for (const locale of ["en", "fr"]) {
    const feed = atom(locale, feedEntriesOf(locale));
    const authors = [...feed.matchAll(/<author>(.*?)<\/author>/g)].map((m) => m[1]);
    assert.ok(authors.length > 0);
    assert.deepEqual([...new Set(authors)], ["<name>Krizaka</name>"], locale);
  }
});
