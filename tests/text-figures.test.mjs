// The figures made of words (krizaka-internal#8123): a list is a list, a comparison is a table, and every word an author gave a block
// stays in the page. Each chapter and basic is drawn as its page draws it.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import matter from "gray-matter";
import { plain } from "../lib/downloads-core.mjs";
import { readHtml } from "../scripts/html-tree.mjs";
import { renderText } from "./helpers/render.mjs";

const TEXTS = ["content/chapters", "content/posts"].flatMap((dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith(".mdx"))
    .map((name) => ({
      name,
      locale: name.split(".").at(-2),
      body: matter(readFileSync(`${dir}/${name}`, "utf8")).content,
    })),
);

/** The words of the props a block shows, in their order. */
const SHOWN = {
  Stage: ["title", "note"],
  Case: ["topic", "before", "beforeDetail", "after", "afterDetail"],
  Side: ["title", "items"],
  Num: ["value", "label", "hint"],
  Step: ["title"],
  Layer: ["tag", "title", "note", "items"],
  Rail: ["name", "station"],
};
const BLOCKS = ["Pipeline", "Compare", "Split", "Numbers", "Steps", "Layers", "Rails"];
const LABELS = { Compare: ["topic", "before", "after"] };

const attributes = (tag) => Object.fromEntries([...tag.matchAll(/\b(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const pieces = (name, value) =>
  (name === "items" ? value.split("|") : [value]).map((s) => plain(s).trim()).filter(Boolean);

/** What a block of the source must show, in order: its heads, then for each child its props and its text. */
function wordsOf(tag, source) {
  const [open] = source.match(/^<\w+[^>]*>/);
  const own = attributes(open);
  const words = (LABELS[tag] ?? []).flatMap((name) => pieces(name, own[name] ?? ""));
  for (const [, child, props, text = ""] of source
    .slice(open.length)
    .matchAll(/<([A-Z]\w*)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g)) {
    const given = attributes(props);
    for (const name of SHOWN[child] ?? []) words.push(...pieces(name, given[name] ?? ""));
    // The sentence of a step or a beat: its Markdown marks are not words.
    words.push(
      ...text
        .split(/[`*_[\]()]|<[^>]*>/)
        .map((s) => plain(s).trim())
        .filter((s) => /\w{3}/.test(s) && !/^(?:https?:|repo:|site:|\/)/.test(s)),
    );
  }
  return { label: own.label, words };
}

test("no word of a block is lost", async () => {
  let blocks = 0;
  for (const { name, locale, body } of TEXTS) {
    const text = plain((await renderText(body, locale)).replaceAll("><", "> <"));
    let from = 0;
    for (const [source, tag] of body.matchAll(new RegExp(`<(${BLOCKS.join("|")})\\b[\\s\\S]*?</\\1>`, "g"))) {
      const { label, words } = wordsOf(tag, source);
      blocks += 1;
      for (const word of label ? [...words, plain(label)] : words) {
        const at = text.indexOf(word, from);
        assert.notEqual(at, -1, `${name}, <${tag}>: « ${word} » is missing or out of order`);
        from = at + word.length;
      }
    }
  }
  assert.ok(blocks > 150, `${blocks} blocks read`);
});

test("a comparison is a table with headers", async () => {
  const page = readHtml(
    await renderText(
      `<Compare label="What changed" topic="Question" before="Before" after="Now">
  <Case topic="Who decides?" before="Nobody" after="The team" afterDetail="every Monday" />
</Compare>`,
      "en",
    ),
  );
  const heads = page.tags("th").map((th) => [th.attribs.scope, page.text(th)]);
  assert.deepEqual(heads, [
    ["col", "Question"],
    ["col", "Before"],
    ["col", "Now"],
    ["row", "Who decides?"],
  ]);
  assert.deepEqual(
    page.tags("td").map((td) => page.text(td)),
    ["Nobody", "The team every Monday"],
  );
  assert.equal(page.text(page.tags("figcaption")[0]), "What changed");
});

test("a figure stands still and is in the page", async () => {
  const page = readHtml(
    await renderText(
      '<Numbers><Num value="2309" label="files" hint="in one pull request" /><Num value="3 h" label="of work" /></Numbers>',
      "fr",
    ),
  );
  assert.deepEqual(
    page.tags("dt").map((dt) => page.text(dt)),
    ["2309", "3 h"],
  );
  assert.deepEqual(
    page.tags("dd").map((dd) => page.text(dd)),
    ["files, in one pull request", "of work"],
  );
  const mdx = readFileSync("app/components/pages/mdx.tsx", "utf8");
  assert.doesNotMatch(mdx, /number-ticker|@krizaka\/ui\/stat|comparison-table/);
});

test("a figure of words has its caption under it and no number", async () => {
  const page = readHtml(
    await renderText(
      '<Split label="Two sides"><Side title="Mine" items="a | b" /><Side title="Theirs" items="c" /></Split>',
      "en",
    ),
  );
  assert.deepEqual(
    page.tags("li").map((li) => page.text(li)),
    ["a", "b", "c"],
  );
  const [figure] = page.tags("figure");
  assert.equal(page.text(figure).trim(), "MineabTheirscTwo sides");
  assert.match(readFileSync("app/globals.css", "utf8"), /:not\(\.kz-code, \.bl-frame\) > figcaption::before/);
});
