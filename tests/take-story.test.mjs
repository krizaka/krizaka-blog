// « Take the story with you » (krizaka-blog#225) and the covers of the image series (krizaka-blog#193).
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import matter from "gray-matter";
import { readHtml } from "../scripts/html-tree.mjs";
import { linksOf, renderAt } from "./helpers/render.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const json = (p) => JSON.parse(read(p));
const media = json("lib/media.json");
const downloads = json("lib/downloads.json").books;
const series = json("content/image-series/series.json");
const KEEPS = "a-curve-that-climbs"; // chapter 10 keeps its cover (founder, krizaka-blog#193)
const CDN_HOSTS = /^https:\/\/krizaka-assets\.b-cdn\.net\/sites?\/blog\//;

/* Provenance of a series cover: an Orazaka Studio run id (the default), or one explicit, named exception. A local render passes only
   when it is listed here with its reason AND its own note repeats that it was made outside an Orazaka run. Anything else fails.
   The identifiers are in `source`, which no page shows; the note is shown and holds none (tests/figures.test.mjs). */
const LOCAL_FREE = {
  "series-21-working-with-agents-rules-that-refuse":
    "free local render on the Mac with the media worker's model, no paid run",
  /* Chapters 28 and 29 were first published as posts, each with a cover drawn for it (krizaka-internal#3517). */
  "series-28-why-sovkora-loads-no-plugin-in-the-jvm":
    "the cover drawn for the post on the Mac with the media worker's model, kept when the post became chapter 28, no paid run",
  "series-29-how-our-agent-teams-talk":
    "free local render on the Mac with the media worker's model when the post became chapter 29, no paid run",
  "series-35-one-local-cockpit-to-run-the-whole-company":
    "free local render on the Mac with the media worker's model when the cockpit post became chapter 35, no paid run",
  /* Chapters 36 to 38: covers made with the media worker's engine on the Mac, three seeds each, one kept; no Studio run, no paid run. */
  "series-36-how-the-interface-is-built":
    "free local render on the Mac with the media worker's model, three seeds, one kept, no paid run",
  "series-37-what-grafana-sees-from-outside":
    "free local render on the Mac with the media worker's model, three seeds, one kept, no paid run",
  "series-38-our-posts-are-planned-as-data":
    "free local render on the Mac with the media worker's model, three seeds, one kept, no paid run",
  /* Chapter 40: the same engine on the Mac, ten pictures over two wordings of the scene, one kept; no Studio run, no paid run. */
  "series-40-before-krizaka-agents-1-3-0":
    "free local render on the Mac with the media worker's model, ten pictures, one kept, no paid run",
};
/* The covers redrawn with GPT Image 2.5 Sunburst through Runway (content/image-series/runway.json: prompt, references, takes, credits). */
const RUNWAY = JSON.parse(readFileSync(new URL("../content/image-series/runway.json", import.meta.url), "utf8")).images;
/* The covers drawn with GPT Image 2.5 Sunburst through Runway whose source names the Runway task. */
const RUNWAY_TASK = new Set([
  "series-25-why-we-slowed-down-and-how-we-work-now",
  "series-26-the-big-clean-up-and-our-real-names",
  "series-27-every-agent-starts-in-the-same-world",
]);
/* The covers drawn with GPT Image 2.5 Sunburst through ElevenLabs, each with the id of its generation, which its source repeats. */
const ELEVENLABS = {
  "series-41-we-moved-the-factory-in-three-days": "GRGqqjEvdWlPcbpdGIFl",
};
export function coverProvenance(id, made) {
  if (!made || typeof made.note !== "string") return false;
  const source = made.source ?? "";
  if (
    ELEVENLABS[id] &&
    made.via === "ElevenLabs" &&
    made.model === "GPT Image 2.5 Sunburst" &&
    source.includes(`ElevenLabs generation ${ELEVENLABS[id]}`)
  )
    return true;
  if (
    RUNWAY_TASK.has(id) &&
    made.via === "Runway" &&
    made.model === "GPT Image 2.5 Sunburst" &&
    /^Runway API \(gpt_image_2_5_sunburst\)/.test(made.engine ?? "") &&
    /Runway task [0-9a-f-]{36}/.test(source) &&
    /hand-drawn ink and watercolor/i.test(made.prompt ?? "")
  )
    return true;
  /* A Studio run of the series' model, or (chapter 22) a key frame of the film the chapter tells, a FLUX.2 [klein] Studio run with its run id. */
  if (/Studio run [0-9a-f]{8}\b/.test(source) && made.model === "FLUX.1 [schnell]") return true;
  if (
    made.via === "Orazaka Studio" &&
    /^[0-9a-f-]{36}$/.test(made.runId ?? "") &&
    /^FLUX\.2 \[klein\]/.test(made.model) &&
    source.includes(`Studio run ${made.runId.slice(0, 8)}`)
  )
    return true;
  if (
    made.via === "Runway" &&
    RUNWAY[id] &&
    made.model === "GPT Image 2.5 Sunburst" &&
    made.prompt === RUNWAY[id].prompt &&
    /Runway API \(gpt_image_2_5_sunburst\)/.test(made.engine)
  )
    return true;
  return (
    made.via === "local" &&
    typeof LOCAL_FREE[id] === "string" &&
    LOCAL_FREE[id].length > 20 &&
    /^FLUX\.2 \[klein\]/.test(made.model) &&
    /outside an? (Orazaka|Sovkora) Studio run/.test(made.note)
  );
}

test("a cover without a Studio run id passes only as a listed local-free exception with its note", () => {
  const studio = { model: "FLUX.1 [schnell]", note: "x", source: "Orazaka Studio run 5b9b8a1f" };
  const local = { model: "FLUX.2 [klein] 4B", via: "local", note: "made outside an Orazaka Studio run" };
  const listed = "series-21-working-with-agents-rules-that-refuse";
  assert.ok(coverProvenance("series-01-x", studio));
  assert.ok(!coverProvenance("series-01-x", { ...studio, source: undefined }), "no run");
  assert.ok(coverProvenance(listed, local));
  assert.ok(coverProvenance(listed, { ...local, note: "made outside a Sovkora Studio run" }), "the commercial name");
  assert.ok(!coverProvenance(listed, { ...local, note: "rendered on the Mac" }), "no provenance note");
  assert.ok(!coverProvenance(listed, { model: local.model, via: "local" }), "no note at all");
  assert.ok(!coverProvenance("series-22-unlisted", local), "unlisted id");
  assert.ok(!coverProvenance(listed, { ...local, via: "mac" }), "unnamed kind");
  const runway = {
    model: "GPT Image 2.5 Sunburst",
    via: "Runway",
    engine: "Runway API (gpt_image_2_5_sunburst), text to image",
    prompt: "Hand-drawn ink and watercolor.",
    note: "Runway, 9 credits.",
    source: "Runway task 0f53c8d4-5bcf-433f-b0f3-a61fa604cbf1",
  };
  assert.ok(coverProvenance("series-25-why-we-slowed-down-and-how-we-work-now", runway));
  assert.ok(!coverProvenance("series-26-unlisted", runway), "a Runway cover not listed");
  assert.ok(
    !coverProvenance("series-25-why-we-slowed-down-and-how-we-work-now", { ...runway, source: "Runway" }),
    "no task",
  );
  const eleven = {
    model: "GPT Image 2.5 Sunburst",
    via: "ElevenLabs",
    note: "Made with ElevenLabs.",
    source: "ElevenLabs generation GRGqqjEvdWlPcbpdGIFl",
  };
  assert.ok(coverProvenance("series-41-we-moved-the-factory-in-three-days", eleven));
  assert.ok(!coverProvenance("series-42-unlisted", eleven), "an ElevenLabs cover not listed");
  assert.ok(
    !coverProvenance("series-41-we-moved-the-factory-in-three-days", { ...eleven, source: "ElevenLabs" }),
    "no generation",
  );
  const run = "75cdc9c8-5d06-497d-bd54-9dcdad9ca7e7";
  const klein = {
    model: "FLUX.2 [klein] 4B",
    via: "Orazaka Studio",
    runId: run,
    note: "shot 3 (Sovkora Studio).",
    source: "Orazaka Studio run 75cdc9c8",
  };
  assert.ok(coverProvenance("series-22-x", klein), "a FLUX.2 [klein] Studio run with its run id");
  assert.ok(!coverProvenance("series-22-x", { ...klein, runId: undefined }), "no run id");
  assert.ok(
    !coverProvenance("series-22-x", { ...klein, source: "Orazaka Studio run deadbeef" }),
    "source names another run",
  );
  assert.ok(!coverProvenance("series-22-x", { ...klein, via: "local" }), "not a Studio run");
});

// The pieces that were published as posts before they became chapters (krizaka-internal#3941) keep the cover they came with.
const OWN_COVERS = [
  "let-me-show-you-the-machine",
  "agents-under-a-coordinator",
  "the-architecture-of-krizaka-agents",
  "design-choices-for-architects",
  "five-ergonomics-choices-on-our-real-screens",
];

/* A cover drawn in code in the series' look (krizaka-internal#4502): no model, no cost, made by a script of this repository that the
   entry names, seeded so it draws the same picture again. Chapter 39 first wore a capture of its console, which broke the series. */
const DRAWN = { "series-39-two-agent-teams-on-the-same-files": "scripts/gen-junction-cover.mjs" };
export const isDrawn = (id, made) =>
  typeof DRAWN[id] === "string" &&
  /^none: drawn in code/.test(made?.model ?? "") &&
  made.costUsd === 0 &&
  made.via === "local" &&
  (made.engine ?? "").startsWith(`${DRAWN[id]}: hand-drawn ink and watercolor`) &&
  /seed \d+/.test(made.engine) &&
  made.note?.length > 40;

test("every chapter of the series but the 10th wears its series cover, and each cover is a media entry sold in every size", () => {
  const picked = series.chapters.map((c, i) => {
    const n = String(i + 1).padStart(2, "0");
    /* a chapter renamed after its cover was made says it (krizaka-internal#8578): the picture keeps its name */
    return { ...c, id: c.cover ?? `series-${n}-${c.post}` };
  });
  for (const c of picked) {
    if (c.post === KEEPS || OWN_COVERS.includes(c.post)) continue;
    // a draft owes no cover yet (content-rules: only a published chapter does); its cover is made before it is published
    if (matter(read(`content/chapters/${c.post}.en.mdx`)).data.draft === true) continue;
    for (const loc of ["en", "fr"]) {
      const fm = matter(read(`content/chapters/${c.post}.${loc}.mdx`)).data;
      assert.equal(fm.cover, c.id, `${c.post}.${loc} cover`);
      assert.ok(fm.coverAlt && fm.coverAlt.length > 20, `${c.post}.${loc} has its own alt text`);
    }
    const m = media[c.id];
    assert.ok(m, `${c.id} is in lib/media.json`);
    assert.deepEqual(
      m.srcs.map((s) => s.w),
      [480, 960, 1280],
    );
    assert.ok(m.renditions.avif.length > 0 && m.renditions.webp.length > 0, `${c.id} has renditions`);
    for (const u of [...m.srcs, ...m.renditions.avif, ...m.renditions.webp]) assert.match(u.url, CDN_HOSTS);
    assert.ok(coverProvenance(c.id, m.made) || isDrawn(c.id, m.made), `${c.id} says how it was made`);
  }
});

test("a cover drawn in code names its script, its seed, and that no model or money made it", () => {
  const id = "series-39-two-agent-teams-on-the-same-files";
  const made = media[id].made;
  assert.ok(isDrawn(id, made));
  assert.ok(existsSync(new URL(`../${made.engine.split(":")[0]}`, import.meta.url)), "the script is in the repository");
  assert.ok(!isDrawn("series-40-unlisted", made), "an unlisted id");
  assert.ok(!isDrawn(id, { ...made, model: "FLUX.2 [klein] 4B" }), "a model made it");
  assert.ok(!isDrawn(id, { ...made, costUsd: 0.02 }), "it cost a run");
  assert.ok(!isDrawn(id, { ...made, engine: made.engine.replace(/seed \d+/, "") }), "no seed");
  assert.ok(!isDrawn(id, { ...made, note: "" }), "it does not say what it shows");
});

test("the chapter 39 cover is not the console capture any more (it broke the series)", () => {
  for (const l of ["en", "fr"])
    assert.equal(
      matter(read(`content/chapters/two-agent-teams-on-the-same-files.${l}.mdx`)).data.cover,
      "series-39-two-agent-teams-on-the-same-files",
    );
  assert.ok(!("console-39-two-agent-teams-on-the-same-files" in media));
});

test("chapter 10 keeps its current cover", () => {
  assert.equal(matter(read(`content/chapters/${KEEPS}.en.mdx`)).data.cover, "workshop-table");
});

test("the covers are the founder's picks: no two chapters share a picture, none is a candidate left unpicked", () => {
  const urls = Object.entries(media)
    .filter(([k]) => k.startsWith("series-") && !k.startsWith("series-10"))
    .map(([, m]) => m.srcs[2].url);
  assert.equal(new Set(urls).size, urls.length);
});

test("every download link of the card resolves to a manifest entry, for the story and each chapter, in both languages", () => {
  const chapters = readdirSync(new URL("../content/chapters", import.meta.url))
    .filter((f) => f.endsWith(".en.mdx"))
    /* a draft is not built, so it has no book yet (gen-downloads.mjs skips it the same way) */
    .filter((f) => !/^draft: true$/m.test(readFileSync(new URL(`../content/chapters/${f}`, import.meta.url), "utf8")))
    .map((f) => f.replace(".en.mdx", ""));
  for (const loc of ["en", "fr"]) {
    for (const key of ["story", ...chapters]) {
      const files = downloads[`${loc}/${key}`]?.files;
      assert.ok(files?.epub?.hash && files?.pdf?.hash, `${loc}/${key} has an EPUB and a PDF in lib/downloads.json`);
      assert.ok(files.epub.bytes > 0 && files.pdf.bytes > 0);
    }
  }
});

test("the whole story has two links with their use and size", async () => {
  for (const locale of ["en", "fr"]) {
    const d = json(`messages/${locale}.json`).downloads;
    const html = await renderAt("app/components/TakeStory.tsx", `/${locale}/`, { locale }, "TakeStory");
    const page = readHtml(html);
    const rows = page.tags("li").map((li) => ({ words: page.text(li), href: linksOf(page.source(li))[0].href }));
    const { epub, pdf } = downloads[`${locale}/story`].files;
    for (const [i, { hash, bytes }, format, use] of [
      [0, epub, d.epubShort, d.epubHint],
      [1, pdf, d.pdfShort, d.pdfHint],
    ]) {
      assert.ok(rows[i].words.startsWith(format + use), `${locale}: ${rows[i].words}`);
      assert.match(rows[i].words, bytes < 1024 ** 2 ? /\d+.(KB|ko)$/i : /\d+.(MB|Mo)$/);
      assert.ok(rows[i].href.includes(hash), `${locale}: ${format} is the file of lib/downloads.json`);
    }
    assert.equal(rows.length, 2);
  }
});

test("the latest chapter is out in both languages with its cover and its words, last in date, and its files and the story's are recorded", () => {
  const chapters = readdirSync(new URL("../content/chapters/", import.meta.url))
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => ({ file: f, ...matter(read(`content/chapters/${f}`)).data }))
    .filter((c) => c.draft === false);
  const last = Math.max(...chapters.map((c) => c.chapter));
  const latest = chapters.filter((c) => c.chapter === last);
  assert.deepEqual(latest.map((c) => c.file.split(".")[1]).sort(), ["en", "fr"]);
  const newest = Math.max(...chapters.map((c) => Date.parse(c.publishedAt)));
  for (const c of latest) {
    assert.ok(media[c.cover], c.file);
    assert.ok(c.coverAlt, c.file);
    assert.equal(Date.parse(c.publishedAt), newest, "the featured chapter is the latest published");
    const [slug, locale] = c.file.split(".");
    for (const key of [slug, "story"])
      assert.deepEqual(Object.keys(downloads[`${locale}/${key}`].files).sort(), ["epub", "pdf"], `${locale}/${key}`);
  }
});
