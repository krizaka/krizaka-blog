import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { itemsOf, rowsOf, seriesOf } from "../lib/figures.ts";
import { readHtml } from "../scripts/html-tree.mjs";
import { renderText } from "./helpers/render.mjs";
import media from "../lib/media.json" with { type: "json" };

// The chapters' figures (krizaka-internal#716, founder 2026-10-30: « 2–3 figures in every chapter, framed with a caption »).
// The posts (« the basics ») draw the same figures and owe the same pairing and captions (krizaka-internal#3024).
const dir = "content/chapters";
const POSTS = "content/posts";
const pathOf = (f) => (f.startsWith("content/") ? f : `${dir}/${f}`);
const body = (f) => readFileSync(pathOf(f), "utf8").split(/^---$/m).slice(2).join("---");
const files = [
  ...readdirSync(dir).filter((f) => f.endsWith(".mdx")),
  ...readdirSync(POSTS)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => `${POSTS}/${f}`),
];
const FIGURE = /<(Figure|Clip|Pipeline|Split|Layers|Bars|IssueCurve|Plate|Rails)\b/g;
const figuresOf = (f) => [...body(f).matchAll(FIGURE)].map((m) => m[1]);
const tagsOf = (f, name) => [...body(f).matchAll(new RegExp(`<${name}\\b([^>]*?)/?>`, "g"))].map((m) => m[1]);
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

// The chapters done so far; a batch adds its chapters here, and the list ends as every chapter.
const DONE = [
  "what-claude-found-auditing-krizaka",
  "krizaka-ui-how-we-cut-it",
  "sovkora-v2-the-architecture-we-build",
  "we-bought-sonarcloud-what-do-we-have-now",
  "the-audit-said-ai-code-we-measured",
  "how-the-founder-and-the-cto-agent-work",
  "how-we-test-our-uis",
  "why-krizaka",
  "building-with-agents",
  "a-curve-that-climbs",
  "how-we-built-our-ci",
  "ci-the-error-never-leaves-the-editor",
  "tchou-tchou-how-our-pull-requests-catch-the-train",
  "how-our-automation-grew",
  "the-trains-second-version-rails-sidings-and-a-repair-train",
];

test("the figure props parse: items, tones, series and rows", () => {
  assert.deepEqual(itemsOf(" a | b |  | c "), ["a", "b", "c"]);
  const s = seriesOf("Green cells:success | Red cells:danger");
  assert.deepEqual(s, [
    { key: "s0", label: "Green cells", color: "success" },
    { key: "s1", label: "Red cells", color: "danger" },
  ]);
  assert.deepEqual(seriesOf("Thousand tokens per PR")[0].color, "accent");
  assert.deepEqual(rowsOf("First run=155,150; 28 October, evening=198,112", s), [
    { label: "First run", s0: 155, s1: 150 },
    { label: "28 October, evening", s0: 198, s1: 112 },
  ]);
  assert.throws(() => rowsOf("A=1", s), /needs 2 number/);
  assert.throws(() => rowsOf("A=x,1", s), /needs 2 number/);
  assert.throws(() => rowsOf("no value", s), /label=value/);
  assert.throws(() => seriesOf(""), /at least one series/);
});

for (const slug of DONE)
  for (const lang of ["en", "fr"])
    test(`${slug} (${lang}) carries at least two figures`, () => {
      assert.ok(figuresOf(`${slug}.${lang}.mdx`).length >= 2, figuresOf(`${slug}.${lang}.mdx`).join(", "));
    });

// The posts whose figures carry the text (founder, 2026-11-10: « surtout des schémas très clairs, en grand nombre »).
const FIGURE_POSTS = ["agents-under-a-coordinator"];
for (const slug of FIGURE_POSTS)
  for (const lang of ["en", "fr"])
    test(`${slug} (${lang}) carries at least two figures`, () => {
      assert.ok(figuresOf(`${POSTS.replace("posts", "chapters")}/${slug}.${lang}.mdx`).length >= 2);
    });

for (const f of files.filter((f) => f.endsWith(".en.mdx") && existsSync(pathOf(f.replace(".en.mdx", ".fr.mdx"))))) {
  const fr = f.replace(".en.mdx", ".fr.mdx");
  test(`${f}: the French version draws the same figures, in the same order`, () => {
    assert.deepEqual(figuresOf(fr), figuresOf(f));
  });
}

for (const f of files) {
  test(`${f}: every drawn figure has a caption that says what it shows`, () => {
    for (const name of ["Pipeline", "Split", "Layers", "Bars", "Plate", "Rails"])
      for (const t of tagsOf(f, name)) assert.ok((attr(t, "label") ?? "").length >= 25, `${name}${t}`);
    for (const t of tagsOf(f, "Side")) assert.ok(itemsOf(attr(t, "items")).length > 0, `Side${t}`);
    for (const t of tagsOf(f, "Layer")) assert.ok(attr(t, "title"), `Layer${t}`);
  });

  test(`${f}: every chart parses, with numbers the reader can check`, () => {
    for (const t of tagsOf(f, "Bars")) {
      const series = seriesOf(attr(t, "series") ?? "");
      const rows = rowsOf(attr(t, "data") ?? "", series);
      if (attr(t, "format") === "percent")
        for (const r of rows) for (const s of series) assert.ok(r[s.key] >= 0 && r[s.key] <= 100, t);
    }
  });

  test(`${f}: every image and clip has its alt text and is in the media library`, () => {
    for (const name of ["Figure", "Clip"])
      for (const t of tagsOf(f, name)) {
        assert.ok((attr(t, "alt") ?? "").length >= 20, `${name}${t}`);
        assert.ok(media[attr(t, "id")], `unknown media ${attr(t, "id")}`);
      }
  });
}

test("how a picture was made shows no internal identifier", async () => {
  const run = Object.entries(media).find(([, m]) => m.kind === "image" && m.made?.runId)?.[0];
  const studio = Object.entries(media).find(([, m]) => m.kind === "image" && m.made?.studio)?.[0];
  assert.ok(run && studio);
  for (const id of [run, studio])
    for (const locale of ["en", "fr"]) {
      const html = await renderText(`<Figure id="${id}" alt="What the picture shows, in words" />`, locale);
      const { runId, studio: studioId, prompt, model } = media[id].made;
      const how = readHtml(html).tags("details")[0];
      assert.ok(how && !("open" in how.attribs), "closed until asked");
      for (const secret of [runId, studioId].filter(Boolean)) assert.ok(!html.includes(secret), `${id}: ${secret}`);
      assert.ok(html.includes("<dt>"), `${id} ${locale} ${model ?? prompt}`);
    }
});

test("the articles carry no icons: steps are a numbered list, scopes and markers are plain text (founder 2026-10-31)", () => {
  const mdx = readFileSync("app/components/pages/mdx.tsx", "utf8");
  assert.doesNotMatch(mdx, /@krizaka\/icons|@krizaka\/ui\/stepper|LoaderGlyph/);
  for (const f of ["Pipeline", "Split", "Layers", "Bars", "Figure", "Clip", "IssueCurve", "Rails"])
    assert.doesNotMatch(readFileSync(`app/components/pages/${f}.tsx`, "utf8"), /@krizaka\/icons/, f);
  assert.doesNotMatch(readFileSync("app/components/TakeStory.tsx", "utf8"), /bl-book/);
  const css = readFileSync("app/globals.css", "utf8");
  assert.doesNotMatch(css, /content:\s*"[✕✓✔✗]/u, "no glyph markers in the figures");
  assert.doesNotMatch(
    css,
    /\.bl-help\s*\{[^}]*border-radius:\s*50%/,
    "the « ? » is a plain text mark, not a drawn badge",
  );
});
