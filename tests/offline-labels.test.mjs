// The offline page (krizaka-blog#235, krizaka-internal#8121): what this browser holds, in the words of the site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderAt } from "./helpers/render.mjs";

test("the offline page says that a page is not saved, and offers no save", async () => {
  for (const locale of ["en", "fr"]) {
    const { offline } = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"));
    const html = await renderAt(
      "app/components/pages/OfflinePage.tsx",
      `/${locale}/offline/`,
      { locale },
      "OfflinePage",
    );
    assert.ok(html.includes(offline.notSaved), locale);
    assert.doesNotMatch(html, /<button/);
  }
});
