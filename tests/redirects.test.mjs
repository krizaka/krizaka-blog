import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { pageKey, retiredTarget, storyStubSlugs } from "../lib/retired.ts";
import { RENAMED } from "./renamed-chapters.mjs";

/* Two chapters were named after a retired code name (krizaka-internal#8578): they moved once, to the commercial name. The old address
   is a stub in both languages (the permanent move a static host can give); the chapter lives only at the new one. */
test("old slugs redirect", () => {
  const live = new Set(Object.values(RENAMED));
  for (const [old, now] of Object.entries(RENAMED)) {
    for (const locale of ["en", "fr"]) {
      const href = `${locale === "fr" ? "/fr" : ""}/story/${now}/`;
      assert.equal(retiredTarget(locale, pageKey(`/story/${old}/`))?.href, href, `${locale}: ${old}`);
      const file = (slug) => new URL(`../content/chapters/${slug}.${locale}.mdx`, import.meta.url);
      assert.ok(existsSync(file(now)), `${now}.${locale}.mdx is the chapter`);
      assert.ok(!existsSync(file(old)), `${old}.${locale}.mdx is gone`);
    }
    assert.ok(storyStubSlugs(live).includes(old), `/story/${old}/ is built as a stub`);
  }
  assert.ok(
    !storyStubSlugs(new Set(Object.keys(RENAMED))).length,
    "a live chapter never has a stub at its own address",
  );
});

/* The app spec: no ingress redirect for a post merged into a chapter. Its old address is a static stub page built from
   lib/redirects.json (tests/retired-stubs.test.mjs). The ingress stays under the 10-rule limit with /api and the site. */
const spec = readFileSync(new URL("../.do/app.yaml", import.meta.url), "utf8");

test("no ingress redirect for the merged posts: their stubs are static pages (lib/redirects.json)", () => {
  assert.doesNotMatch(spec, /redirect_code/);
  assert.doesNotMatch(spec, /prefix: \/(fr\/)?posts/);
});

test("the sign-in stays under /api and the site answers the rest", () => {
  assert.match(spec, /prefix: \/api \} \}\n\s+component: \{ name: oauth \}/);
  assert.match(spec, /prefix: \/ \} \}\n\s+component: \{ name: site \}/);
  assert.doesNotMatch(spec, /routes:/);
});

test("the site is open to search engines now that posts are published", () => {
  assert.match(spec, /key: APP_INDEXING_ENABLED\n\s+scope: BUILD_TIME\n\s+value: "true"/);
});

test("the spec carries the captcha site key (public by design), never the secret key, and never « unset »", () => {
  assert.match(
    spec,
    /key: NEXT_PUBLIC_ABUSE_CAPTCHA_SITE_KEY\n\s+scope: BUILD_TIME\n\s+value: 0x4[A-Za-z0-9_-]{15,}\n/,
  );
  assert.doesNotMatch(spec, /ABUSE_CAPTCHA_SECRET_KEY\n(\s+\w+: .*\n)*?\s+value:/);
});

test("the live-spec check is documented: `krizaka-deploy drift` (krizaka/.github) must report no difference", () => {
  const readme = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
  assert.match(readme, /krizaka-deploy drift/);
});

test("App Platform allows 10 ingress rules: /api and the site", () => {
  const all = [...spec.matchAll(/^\s+- match:/gm)];
  assert.ok(all.length <= 10, `${all.length} ingress rules`);
});
