import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { readHtml } from "../scripts/html-tree.mjs";
import { railState, wagonsOf } from "../lib/rails.ts";
import { renderText } from "./helpers/render.mjs";

// The train figures (Rails, krizaka-internal#2256): what waits on each line, its state in words, then what happens in order.

test("a rail's wagons parse head first, with a known state", () => {
  assert.deepEqual(wagonsOf(" PR 1:go | fix(main):fix |  "), [
    { label: "PR 1", state: "go" },
    { label: "fix(main)", state: "fix" },
  ]);
  assert.throws(() => wagonsOf("PR 1"), /label:state/);
  assert.throws(() => wagonsOf("PR 1:green"), /label:state/);
  assert.throws(() => wagonsOf(""), /at least one wagon/);
  assert.equal(railState(undefined), "open");
  assert.equal(railState("frozen"), "frozen");
  assert.throws(() => railState("closed"), /open or frozen/);
});

test("the rails are read as numbered beats", async () => {
  const html = await renderText(
    `<Rails label="Two lines of work, one of them stopped">
  <Rail name="Product A" wagons="PR 2:go | PR 1:done" />
  <Rail name="Product B" state="frozen" station="alert" wagons="fix(main):fix" />
  <Beat>PR 1 lands.</Beat>
  <Beat>PR 2 follows.</Beat>
</Rails>`,
    "en",
  );
  const page = readHtml(html);
  const words = (tag) => page.tags(tag).map((el) => page.text(el));
  const { states, frozen } = JSON.parse(readFileSync("messages/en.json", "utf8")).rails;
  assert.deepEqual(words("dt"), ["Product A", `Product B · alert · ${frozen}`]);
  assert.deepEqual(words("dd"), [`PR 2: ${states.go} · PR 1: ${states.done}`, `fix(main): ${states.fix}`]);
  assert.equal(page.tags("ol").length, 1);
  assert.deepEqual(words("li"), ["PR 1 lands.", "PR 2 follows."]);
  assert.equal(page.tags("svg").length, 0);
});

const dir = "content/chapters";
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
for (const f of readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
  const body = readFileSync(`${dir}/${f}`, "utf8");
  for (const [i, fig] of [...body.matchAll(/<Rails\b([^>]*)>([\s\S]*?)<\/Rails>/g)].entries())
    test(`${f}: train figure ${i + 1} parses, with its beats in order`, () => {
      assert.ok((attr(fig[1], "label") ?? "").length >= 25, "a caption that says what it shows");
      const rails = [...fig[2].matchAll(/<Rail\b([^>]*)\/>/g)].map((m) => ({
        name: attr(m[1], "name"),
        state: attr(m[1], "state"),
        wagons: attr(m[1], "wagons") ?? "",
      }));
      assert.ok(rails.length > 0);
      for (const rail of rails) assert.ok(wagonsOf(rail.wagons).length > 0 && railState(rail.state));
      assert.ok([...fig[2].matchAll(/<Beat>[^<]{20,}<\/Beat>/g)].length >= 2, "at least two beats in order");
    });
}
