import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "./helpers/render.mjs";

/* A post's card is its own cover, whole, beside the title: the widest file of the library (a clip's poster). */
test("the card's picture is the widest file of the cover, or a clip's poster", async () => {
  const { widestSource, OG_WIDTH, OG_HEIGHT } = await import("../lib/og-cover.ts");
  assert.equal(OG_WIDTH, 1200);
  assert.equal(OG_HEIGHT, 630);
  assert.equal(
    widestSource({
      kind: "image",
      srcs: [
        { w: 480, url: "a" },
        { w: 1536, url: "c" },
        { w: 960, url: "b" },
      ],
    }),
    "c",
  );
  assert.equal(widestSource({ kind: "video", poster: "p.jpg" }), "p.jpg");
});

test("both languages' routes hand the post's cover to the card", async () => {
  const fs = await import("node:fs");
  for (const f of ["../app/(en)/og/[slug]/route.tsx", "../app/fr/og/[slug]/route.tsx"]) {
    assert.match(fs.readFileSync(new URL(f, import.meta.url), "utf8"), /post\?\.cover\)/, f);
  }
});

test("a chapter's share card shows its cover, its title and the mark", async () => {
  const { OgCard } = await import("../lib/og-card.tsx");
  const card = (props) =>
    renderToStaticMarkup(
      createElement(OgCard, { title: "A chapter", site: "Krizaka Blog", mark: "data:mark", ...props }),
    );
  const html = card({ picture: { url: "data:cover", width: 620, height: 349 } });
  assert.match(html, /<img src="data:cover" width="620" height="349"/, "the cover, whole");
  assert.match(html, /A chapter/);
  assert.match(html, /<img src="data:mark"/);
  assert.match(html, /Krizaka Blog/);
  /* No word on the cover: nothing is placed over anything, the words and the picture are two columns. */
  assert.doesNotMatch(html, /position:absolute|gradient|background-image/);
  const bare = card();
  assert.equal(bare.match(/<img/g).length, 1, "without a cover: the title, the name and the mark");
});

test("the mark on the card is today's, in colours the image renderer reads", async () => {
  await import("../scripts/gen-favicon.mjs");
  const mark = (await import("node:fs")).readFileSync(new URL("../.cache/og-mark.svg", import.meta.url), "utf8");
  assert.doesNotMatch(mark, /light-dark|var\(|style=/);
  assert.ok(mark.match(/fill="#[0-9a-f]{6}"/gi)?.length >= 2, "its shapes carry their colours");
});
