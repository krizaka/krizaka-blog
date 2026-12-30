import test from "node:test";
import assert from "node:assert/strict";
import { readHtml } from "../scripts/html-tree.mjs";
import { renderText } from "./helpers/render.mjs";

test("a pipeline is a list of steps and their sentences", async () => {
  const html = await renderText(
    `<Pipeline label="From an idea to a merge">
  <Stage title="A ticket" note="Backlog">
    It says **what** is wanted.
  </Stage>
  <Stage title="A pull request" tone="gate">
    It says what was done.
  </Stage>
</Pipeline>`,
    "en",
  );
  const page = readHtml(html);
  const words = (tag) => page.tags(tag).map((el) => page.text(el).trim());
  assert.deepEqual(words("dt"), ["A ticket (Backlog)", "A pull request"]);
  assert.deepEqual(words("dd"), ["It says what is wanted.", "It says what was done."]);
  assert.deepEqual(words("figcaption"), ["From an idea to a merge"]);
  assert.equal(page.tags("svg").length, 0);
});
