/* The family's SEO check comes from @krizaka/config: a copy here had drifted from it. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("CI runs the SEO check of the installed @krizaka/config, with no copy here", () => {
  assert.match(read("scripts/ci-after-build.sh"), /^timed node_modules\/\.bin\/krizaka-seo-family --base /m);
  assert.ok("krizaka-seo-family" in JSON.parse(read("node_modules/@krizaka/config/package.json")).bin);
  assert.equal(existsSync(new URL("../scripts/check-seo-family.mjs", import.meta.url)), false);
});
